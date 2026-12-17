'use client';

import { useEffect, useState } from 'react';

type MechId = 'http' | 'query' | 'insert' | 'lock';

interface MechMeta {
  id: MechId;
  title: string;
  desc: string;
}

const MECHANISMS: MechMeta[] = [
  { id: 'http', title: 'HTTP Flood', desc: 'Satura el event loop de Node.js con peticiones concurrentes a /api/ping-cpu.' },
  { id: 'query', title: 'Query Flood', desc: 'SELECTs con JOINs y agregaciones pesadas para elevar el CPU de postgres.' },
  { id: 'insert', title: 'Insert Flood', desc: 'Batch INSERTs masivos para estresar I/O de disco y el WAL de PostgreSQL.' },
  { id: 'lock', title: 'Lock Contention', desc: 'Transacciones FOR UPDATE concurrentes que generan lock waits.' },
];

export default function Dashboard() {
  const [connections, setConnections] = useState(8);
  const [durationSec, setDurationSec] = useState(60);
  const [batchSize, setBatchSize] = useState(250);
  const [data, setData] = useState<any>(null);

  const fetchMetrics = async () => {
    try {
      const res = await fetch('/api/metrics', { cache: 'no-store' });
      if (res.ok) setData(await res.json());
    } catch {}
  };

  useEffect(() => {
    fetchMetrics();
    const id = setInterval(fetchMetrics, 1500);
    return () => clearInterval(id);
  }, []);

  const toggle = async (mechId: MechId, running: boolean) => {
    await fetch(`/api/stress/${running ? 'stop' : 'start'}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: mechId, connections, durationSec, batchSize }),
    });
    fetchMetrics();
  };

  return (
    <main className="container">
      <h1>StressLab — Control de Carga Web &amp; BD</h1>
      <p className="sub">
        Estado PostgreSQL:{' '}
        <strong style={{ color: data?.dbConnected ? '#4ade80' : '#f87171' }}>
          {data?.dbConnected ? 'Conectado' : 'Sin conexión'}
        </strong>
      </p>

      <section className="metrics">
        <div className="card">
          <div className="metric-label">CPU</div>
          <div className="metric-val">{data ? `${data.cpuPercent}%` : '--'}</div>
        </div>
        <div className="card">
          <div className="metric-label">RAM</div>
          <div className="metric-val">{data ? `${data.ramPercent}%` : '--'}</div>
        </div>
        <div className="card">
          <div className="metric-label">Conexiones DB Activas</div>
          <div className="metric-val">{data ? data.activeDbConns : '--'}</div>
        </div>
        <div className="card">
          <div className="metric-label">Lock Waits</div>
          <div className="metric-val">{data ? data.lockWaits : '--'}</div>
        </div>
      </section>

      <section className="card controls">
        <div className="field">
          <label>Conexiones / Workers</label>
          <input type="number" min={1} max={50} value={connections} onChange={(e) => setConnections(Number(e.target.value))} />
        </div>
        <div className="field">
          <label>Duración (seg)</label>
          <input type="number" min={5} max={600} value={durationSec} onChange={(e) => setDurationSec(Number(e.target.value))} />
        </div>
        <div className="field">
          <label>Tamaño de Lote (Insert)</label>
          <input type="number" min={10} max={2000} value={batchSize} onChange={(e) => setBatchSize(Number(e.target.value))} />
        </div>
      </section>

      <section className="grid">
        {MECHANISMS.map((m) => {
          const st = data?.mechanisms?.[m.id];
          const running = Boolean(st?.running);
          return (
            <div key={m.id} className="card">
              <span className={`badge ${running ? 'on' : 'off'}`}>
                {running ? 'ACTIVO' : 'DETENIDO'}
              </span>
              <h2>{m.title}</h2>
              <p className="desc">{m.desc}</p>
              <div className="stat-line">Operaciones: {st?.operations ?? 0}</div>
              <div className="stat-line">Errores: {st?.errors ?? 0}</div>
              <div className="stat-line">Workers activos: {st?.activeWorkers ?? 0}</div>
              <button
                className={`btn ${running ? 'btn-stop' : 'btn-start'}`}
                onClick={() => toggle(m.id, running)}
              >
                {running ? 'Detener' : 'Iniciar'}
              </button>
            </div>
          );
        })}
      </section>
    </main>
  );
}
