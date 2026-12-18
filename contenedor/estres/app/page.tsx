"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Mecanismo from "@/components/Mecanismo";

type EstadoMecanismo = {
  activo: boolean;
  inicio: number | null;
  fin: number | null;
  peticiones: number;
  errores: number;
  duracionMs: number;
  parametros: Record<string, unknown>;
};

type Metricas = {
  cpuPct: number;
  ramPct: number;
  ramUsadaGb: number;
  ramTotalGb: number;
  loadAvg: number;
  conexionesDb: number;
  conexionesActivas: number;
  conexionesEspera: number;
  procesosBloqueados: number;
  uptimeSeg: number;
};

type RespuestaMetricas = {
  mecanismos: Record<string, EstadoMecanismo>;
  metricas: Metricas;
};

const MECANISMOS = [
  {
    id: "http",
    titulo: "HTTP Flood",
    descripcion:
      "Inunda el servidor con peticiones HTTP concurrentes contra Next.js y la API Node (event loop de node).",
    parametros: [
      { clave: "conexiones", etiqueta: "Conexiones", defecto: 8, max: 64 },
      { clave: "duracionSeg", etiqueta: "Duración (s)", defecto: 0, max: 3600 },
    ],
  },
  {
    id: "query",
    titulo: "Query Flood",
    descripcion:
      "SELECTs pesados con JOINs y agregaciones repetidas sobre PostgreSQL; satura la CPU de postgres.",
    parametros: [
      { clave: "conexiones", etiqueta: "Conexiones", defecto: 4, max: 32 },
      { clave: "duracionSeg", etiqueta: "Duración (s)", defecto: 0, max: 3600 },
    ],
  },
  {
    id: "insert",
    titulo: "Insert Flood",
    descripcion:
      "Inserciones en lote (batch INSERT) que estresan el I/O de disco y el WAL de PostgreSQL.",
    parametros: [
      { clave: "sizeLote", etiqueta: "Tamaño del lote", defecto: 500, max: 5000 },
      { clave: "duracionSeg", etiqueta: "Duración (s)", defecto: 0, max: 3600 },
    ],
  },
  {
    id: "lock",
    titulo: "Lock Contention",
    descripcion:
      "Transacciones concurrentes que generan bloqueos y esperas: estado lock wait en pg_stat_activity.",
    parametros: [{ clave: "duracionSeg", etiqueta: "Duración (s)", defecto: 0, max: 3600 }],
  },
] as const;

export default function Home() {
  const [datos, setDatos] = useState<RespuestaMetricas | null>(null);
  const [error, setError] = useState<string | null>(null);
  const intervalo = useRef<number | null>(null);

  const consultar = useCallback(async () => {
    try {
      const r = await fetch("/api/metricas", { cache: "no-store" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = (await r.json()) as RespuestaMetricas;
      setDatos(j);
      setError(null);
    } catch (e) {
      setError(String(e));
    }
  }, []);

  useEffect(() => {
    consultar();
    intervalo.current = window.setInterval(consultar, 2000);
    return () => {
      if (intervalo.current) window.clearInterval(intervalo.current);
    };
  }, [consultar]);

  const detenerTodos = async () => {
    await fetch("/api/estres/detener-todos", { method: "POST" });
    consultar();
  };

  const m = datos?.metricas;
  const estado = datos?.mecanismos ?? {};

  return (
    <main>
      <header className="cabecera">
        <div>
          <h1>Panel de Estrés - Servidor de Aplicaciones</h1>
          <p className="subtitulo">
            Generador de carga controlada (Actividad 1 y 2) · actualiza cada 2 s
          </p>
        </div>
        <div className="acciones-globales">
          <button onClick={detenerTodos}>Detener todos</button>
        </div>
      </header>

      {error && (
        <p style={{ color: "var(--peligro)", marginBottom: 12 }}>
          Error consultando métricas: {error}
        </p>
      )}

      <section className="metricas">
        <TarjetaMetrica
          etiqueta="CPU del sistema"
          valor={m ? `${m.cpuPct}%` : "--"}
          pct={m?.cpuPct ?? 0}
        />
        <TarjetaMetrica
          etiqueta="RAM usada"
          valor={m ? `${m.ramPct}%` : "--"}
          pct={m?.ramPct ?? 0}
        />
        <TarjetaMetrica
          etiqueta="RAM (GB)"
          valor={m ? `${m.ramUsadaGb} / ${m.ramTotalGb}` : "--"}
          pct={m ? (m.ramUsadaGb / m.ramTotalGb) * 100 : 0}
        />
        <TarjetaMetrica
          etiqueta="Load average"
          valor={m ? `${m.loadAvg}` : "--"}
          pct={m ? Math.min(100, (m.loadAvg / 4) * 100) : 0}
        />
        <TarjetaMetrica
          etiqueta="Conexiones BD"
          valor={m ? `${m.conexionesDb}` : "--"}
          pct={0}
        />
        <TarjetaMetrica
          etiqueta="Consultas activas"
          valor={m ? `${m.conexionesActivas}` : "--"}
          pct={0}
        />
        <TarjetaMetrica
          etiqueta="Espera de lock"
          valor={m ? `${m.conexionesEspera}` : "--"}
          pct={0}
        />
      </section>

      <section className="mecanismos">
        {MECANISMOS.map((cfg) => (
          <Mecanismo
            key={cfg.id}
            id={cfg.id}
            titulo={cfg.titulo}
            descripcion={cfg.descripcion}
            parametros={cfg.parametros.map((p) => ({ ...p }))}
            estado={estado[cfg.id]}
            alCambiar={consultar}
          />
        ))}
      </section>

      <p className="pie">
        Monitor de recursos · Actividad 2 · Sistemas Operativos
      </p>
    </main>
  );
}

function TarjetaMetrica({
  etiqueta,
  valor,
  pct,
}: {
  etiqueta: string;
  valor: string;
  pct: number;
}) {
  return (
    <div className="tarjeta-metrica">
      <div className="etiqueta">{etiqueta}</div>
      <div className="valor">{valor}</div>
      <div className="barra">
        <div style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
      </div>
    </div>
  );
}
