import { pool } from "./db";
import {
  estado,
  iniciarMecanismo,
  detenerMecanismo,
  type MechanismState,
} from "./estado";

/* ============================================================================
 * Los cuatro mecanismos de estres que exige la guia. Cada uno corre su propio
 * intervalo y se detiene solo al cumplir la duracion configurada (0 = manual).
 * ========================================================================== */

/* --- MECANISMO 1 - HTTP FLOOD ------------------------------------------------
 * Inunda el servidor de peticiones HTTP concurrentes contra Next.js (event
 * loop de node) y contra la API Node conectada a PostgreSQL.
 * Tecnica: N fetch() simultaneos cada 50 ms por cada conexion configurada.
 * Metrica observable: CPU% del proceso node y conexiones activas en la BD.
 * -------------------------------------------------------------------------- */
export function iniciarHttpFlood(opts: { conexiones: number; duracionSeg: number }) {
  const conexiones = Math.max(1, Math.min(opts.conexiones || 8, 64));
  const duracion = Math.max(0, opts.duracionSeg || 0);
  const base = process.env.PUBLIC_URL || "http://localhost:3001";
  const objetivoApi = process.env.API_OBJETIVO || "http://api:3000/api";

  const m = iniciarMecanismo(
    "http",
    { conexiones, duracionSeg: duracion },
    duracion,
    async (st: MechanismState) => {
      await Promise.all(
        Array.from({ length: conexiones }, async () => {
          try {
            await fetch(`${base}/api/salud`, { cache: "no-store" });
            await fetch(`${objetivoApi}/visitas`, { cache: "no-store" });
            st.peticiones += 2;
          } catch {
            st.errores += 1;
          }
        })
      );
    },
    50
  );
  return m;
}

/* --- MECANISMO 2 - QUERY FLOOD ----------------------------------------------
 * Inyecta consultas SELECT pesadas con JOINs y agregaciones repetidas.
 * Se genera una tabla auxiliar `series` (20000 filas) para que el JOIN sea
 * real y costoso. Satura la CPU del proceso postgres.
 * Metrica observable: CPU% de postgres y filas activas con queries largas.
 * -------------------------------------------------------------------------- */
export async function iniciarQueryFlood(opts: {
  conexiones: number;
  duracionSeg: number;
}) {
  const conexiones = Math.max(1, Math.min(opts.conexiones || 4, 32));
  const duracion = Math.max(0, opts.duracionSeg || 0);

  await pool
    .query(
      `
    CREATE TABLE IF NOT EXISTS series (
      id SERIAL PRIMARY KEY,
      grupo INT NOT NULL DEFAULT 0,
      valor DOUBLE PRECISION NOT NULL DEFAULT random()
    );
    INSERT INTO series (grupo, valor)
    SELECT (g % 50), random() FROM generate_series(1, 20000) AS g
  `
    )
    .catch(() => undefined);

  const query = `
    SELECT s.grupo,
           count(*)::int AS total,
           avg(s.valor) AS promedio,
           sum(sqrt(abs(s.valor) * s.id)) AS peso
    FROM series s
    JOIN series s2 ON s2.grupo = s.grupo
    WHERE s.valor > 0.1
    GROUP BY s.grupo
    ORDER BY peso DESC
    LIMIT 20
  `;

  const m = iniciarMecanismo(
    "query",
    { conexiones, duracionSeg: duracion },
    duracion,
    async (st: MechanismState) => {
      await Promise.all(
        Array.from({ length: conexiones }, async () => {
          try {
            await pool.query(query);
            st.peticiones += 1;
          } catch {
            st.errores += 1;
          }
        })
      );
    },
    100
  );
  return m;
}

/* --- MECANISMO 3 - INSERT FLOOD ---------------------------------------------
 * Inserta filas en lotes grandes (batch INSERT) para estresar el I/O de disco
 * y la escritura del WAL de PostgreSQL.
 * Metrica observable: I/O wait en iostat y uso de disco en docker stats.
 * -------------------------------------------------------------------------- */
export async function iniciarInsertFlood(opts: {
  sizeLote: number;
  duracionSeg: number;
}) {
  const lote = Math.max(1, Math.min(opts.sizeLote || 500, 5000));
  const duracion = Math.max(0, opts.duracionSeg || 0);

  await pool
    .query(
      `
    CREATE TABLE IF NOT EXISTS carga_insert (
      id SERIAL PRIMARY KEY,
      lote INT NOT NULL,
      valor DOUBLE PRECISION NOT NULL,
      registrada TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `
    )
    .catch(() => undefined);

  const m = iniciarMecanismo(
    "insert",
    { sizeLote: lote, duracionSeg: duracion },
    duracion,
    async (st: MechanismState) => {
      try {
        await pool.query(
          `INSERT INTO carga_insert (lote, valor)
           SELECT $1, random() FROM generate_series(1, $2)`,
          [lote, lote]
        );
        st.peticiones += lote;
      } catch {
        st.errores += 1;
      }
    },
    60
  );
  return m;
}

/* --- MECANISMO 4 - LOCK CONTENTION ------------------------------------------
 * Dos transacciones concurrentes sobre la misma fila: una mantiene el lock y
 * la otra espera. Genera estados 'lock wait' en pg_stat_activity y entradas
 * no concedidas en pg_locks.
 * Metrica observable: estado lock wait en pg_stat_activity, pg_locks.
 * -------------------------------------------------------------------------- */
export async function iniciarLockContention(opts: { duracionSeg: number }) {
  const duracion = Math.max(0, opts.duracionSeg || 0);

  await pool
    .query(
      `
    CREATE TABLE IF NOT EXISTS bloqueo (
      id INT PRIMARY KEY,
      valor INT NOT NULL DEFAULT 0
    );
    INSERT INTO bloqueo (id, valor) VALUES (1, 0) ON CONFLICT (id) DO NOTHING
  `
    )
    .catch(() => undefined);

  const m = iniciarMecanismo(
    "lock",
    { duracionSeg: duracion },
    duracion,
    async (st: MechanismState) => {
      const c1 = await pool.connect();
      const c2 = await pool.connect();
      try {
        await c1.query("BEGIN");
        await c1.query("UPDATE bloqueo SET valor = valor + 1 WHERE id = 1");
        // La segunda transaccion espera el lock de la fila.
        const espera = c2
          .query("BEGIN; UPDATE bloqueo SET valor = valor + 1 WHERE id = 1; COMMIT;")
          .catch(() => undefined);
        await new Promise((r) => setTimeout(r, 400));
        await c1.query("COMMIT");
        await espera;
        st.peticiones += 1;
      } catch {
        st.errores += 1;
        await c1.query("ROLLBACK").catch(() => undefined);
        await c2.query("ROLLBACK").catch(() => undefined);
      } finally {
        c1.release();
        c2.release();
      }
    },
    500
  );
  return m;
}

export function detenerTodos() {
  detenerMecanismo("http");
  detenerMecanismo("query");
  detenerMecanismo("insert");
  detenerMecanismo("lock");
}

