import os from "os";

// Estado en memoria del proceso Next.js. Se reinicia al reiniciar el contenedor.
export type MechanismState = {
  activo: boolean;
  inicio: number | null;
  fin: number | null;
  peticiones: number;
  errores: number;
  duracionMs: number;
  parametros: Record<string, unknown>;
};

export type Metrics = {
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

const vacio = (): MechanismState => ({
  activo: false,
  inicio: null,
  fin: null,
  peticiones: 0,
  errores: 0,
  duracionMs: 0,
  parametros: {},
});

type GlobalState = {
  mecanismos: {
    http: MechanismState;
    query: MechanismState;
    insert: MechanismState;
    lock: MechanismState;
  };
  intervalos: Record<string, ReturnType<typeof setInterval> | null>;
  timers: Record<string, ReturnType<typeof setTimeout> | null>;
  cacheMetrics: Metrics | null;
  cacheAt: number;
};

const g = globalThis as unknown as { __estresEstado?: GlobalState };

export const estado: GlobalState =
  g.__estresEstado ??
  (g.__estresEstado = {
    mecanismos: {
      http: vacio(),
      query: vacio(),
      insert: vacio(),
      lock: vacio(),
    },
    intervalos: {},
    timers: {},
    cacheMetrics: null,
    cacheAt: 0,
  });

export function detenerMecanismo(nombre: keyof GlobalState["mecanismos"]) {
  const m = estado.mecanismos[nombre];
  const iv = estado.intervalos[nombre];
  if (iv) {
    clearInterval(iv as unknown as number);
    estado.intervalos[nombre] = null;
  }
  const tm = estado.timers[nombre];
  if (tm) {
    clearTimeout(tm as unknown as number);
    estado.timers[nombre] = null;
  }
  if (m.activo) {
    m.activo = false;
    m.fin = Date.now();
    m.duracionMs += m.fin - (m.inicio ?? m.fin);
  }
  return m;
}

export function iniciarMecanismo(
  nombre: keyof GlobalState["mecanismos"],
  parametros: Record<string, unknown>,
  duracionSeg: number,
  corre: (m: MechanismState) => void | Promise<void>,
  intervaloMs: number
) {
  detenerMecanismo(nombre);
  const m = estado.mecanismos[nombre];
  m.activo = true;
  m.inicio = Date.now();
  m.fin = null;
  m.peticiones = 0;
  m.errores = 0;
  m.duracionMs = 0;
  m.parametros = parametros;

  // Backpressure: no se lanza una ronda nueva mientras la anterior sigue en
  // curso. Sin esto, un tick lento (p.ej. query flood) acumula rondas sin
  // limite y el mecanismo no se detiene nunca porque el event loop queda
  // saturado y el timer de parada no se ejecuta.
  let enCurso = false;
  const iv = setInterval(() => {
    if (!m.activo || enCurso) return;
    enCurso = true;
    Promise.resolve()
      .then(() => corre(m))
      .catch(() => {
        m.errores += 1;
      })
      .finally(() => {
        enCurso = false;
      });
  }, intervaloMs);
  estado.intervalos[nombre] = iv;

  if (duracionSeg > 0) {
    const tm = setTimeout(() => {
      detenerMecanismo(nombre);
    }, duracionSeg * 1000);
    estado.timers[nombre] = tm;
  }
  return m;
}

// ---- Metricas del sistema (psutil / os) ----
let ultimaCpu = { idle: 0, total: 0 };

function leerCpu(): number {
  const cpus = os.cpus();
  let idle = 0;
  let total = 0;
  for (const c of cpus) {
    const t = c.times;
    idle += t.idle;
    total += t.user + t.nice + t.sys + t.idle + t.irq;
  }
  const dIdle = idle - ultimaCpu.idle;
  const dTotal = total - ultimaCpu.total;
  ultimaCpu = { idle, total };
  if (dTotal <= 0) return 0;
  return Math.max(0, Math.min(100, (1 - dIdle / dTotal) * 100));
}

export function leerMetricas(): Promise<Metrics> {
  return import("./db").then(async ({ pool }) => {
    const cpu = leerCpu();
    const total = os.totalmem();
    const libre = os.freemem();
    const ramUsadaGb = (total - libre) / 1e9;
    const loadAvg = os.loadavg()[0];

    let conexionesDb = 0;
    let activas = 0;
    let espera = 0;
    let bloqueados = 0;
    try {
      const r1 = await pool.query(
        "SELECT count(*)::int AS c FROM pg_stat_activity WHERE datname = current_database()"
      );
      conexionesDb = r1.rows[0].c;
      const r2 = await pool.query(
        "SELECT count(*)::int AS c FROM pg_stat_activity WHERE datname = current_database() AND state = 'active'"
      );
      activas = r2.rows[0].c;
      const r3 = await pool.query(
        "SELECT count(*)::int AS c FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'"
      );
      espera = r3.rows[0].c;
      const r4 = await pool.query(
        "SELECT count(*)::int AS c FROM pg_locks WHERE NOT granted"
      );
      bloqueados = r4.rows[0].c;
    } catch {
      // Si la BD no responde, devolvemos 0 en las metricas de BD.
    }

    return {
      cpuPct: Math.round(cpu * 10) / 10,
      ramPct: Math.round((1 - libre / total) * 1000) / 10,
      ramUsadaGb: Math.round(ramUsadaGb * 100) / 100,
      ramTotalGb: Math.round((total / 1e9) * 100) / 100,
      loadAvg: Math.round(loadAvg * 100) / 100,
      conexionesDb,
      conexionesActivas: activas,
      conexionesEspera: espera,
      procesosBloqueados: bloqueados,
      uptimeSeg: Math.round(os.uptime()),
    };
  });
}
