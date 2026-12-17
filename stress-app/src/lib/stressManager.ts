import { pool, ensureSchema } from './db';

export type MechanismId = 'http' | 'query' | 'insert' | 'lock';

export interface StressParams {
  connections: number;
  durationSec: number;
  batchSize: number;
}

interface MechanismState {
  running: boolean;
  stopFlag: boolean;
  operations: number;
  errors: number;
  startedAt: number | null;
  activeWorkers: number;
  endsAt: number | null;
  timer?: NodeJS.Timeout;
}

const createInitialState = (): Record<MechanismId, MechanismState> => ({
  http: { running: false, stopFlag: false, operations: 0, errors: 0, startedAt: null, activeWorkers: 0, endsAt: null },
  query: { running: false, stopFlag: false, operations: 0, errors: 0, startedAt: null, activeWorkers: 0, endsAt: null },
  insert: { running: false, stopFlag: false, operations: 0, errors: 0, startedAt: null, activeWorkers: 0, endsAt: null },
  lock: { running: false, stopFlag: false, operations: 0, errors: 0, startedAt: null, activeWorkers: 0, endsAt: null },
});

const globalForStress = global as unknown as {
  stressStates?: Record<MechanismId, MechanismState>;
};

const states = globalForStress.stressStates ?? createInitialState();
globalForStress.stressStates = states;

export function getStressStatus() {
  const result: Record<string, Omit<MechanismState, 'timer' | 'stopFlag'>> = {};
  for (const key of Object.keys(states) as MechanismId[]) {
    const { timer, stopFlag, ...rest } = states[key];
    result[key] = rest;
  }
  return result;
}

export function stopMechanism(id: MechanismId) {
  const st = states[id];
  st.stopFlag = true;
  st.running = false;
  st.endsAt = null;
  if (st.timer) clearTimeout(st.timer);
}

export async function startMechanism(id: MechanismId, params: StressParams) {
  const st = states[id];
  if (st.running) return;

  if (id !== 'http') {
    await ensureSchema();
  }

  const concurrency = Math.max(1, Math.min(params.connections || 5, 50));
  const durationSec = Math.max(5, Math.min(params.durationSec || 60, 600));
  const batchSize = Math.max(10, Math.min(params.batchSize || 200, 2000));

  st.running = true;
  st.stopFlag = false;
  st.operations = 0;
  st.errors = 0;
  st.startedAt = Date.now();
  st.endsAt = Date.now() + durationSec * 1000;
  st.activeWorkers = 0;

  st.timer = setTimeout(() => stopMechanism(id), durationSec * 1000);

  for (let i = 0; i < concurrency; i++) {
    runWorker(id, batchSize);
  }
}

async function runWorker(id: MechanismId, batchSize: number) {
  const st = states[id];
  st.activeWorkers++;
  const baseUrl = process.env.SELF_URL || `http://127.0.0.1:${process.env.PORT || 3005}`;

  try {
    while (!st.stopFlag) {
      try {
        if (id === 'http') {
          // 1. HTTP Flood: satura el event loop y workers de Next.js
          const res = await fetch(`${baseUrl}/api/ping-cpu`, { cache: 'no-store' });
          if (res.ok) st.operations++;
          else st.errors++;
        } else if (id === 'query') {
          // 2. Query Flood: JOINs + agregaciones pesadas sobre PostgreSQL
          await pool.query(`
            SELECT c.city, p.category,
                   COUNT(o.id) AS total_orders,
                   SUM(o.total) AS revenue,
                   AVG(LENGTH(o.payload)) AS avg_payload
            FROM orders o
            JOIN customers c ON c.id = o.customer_id
            JOIN products p ON p.id = o.product_id
            GROUP BY c.city, p.category
            ORDER BY revenue DESC;
          `);
          st.operations++;
        } else if (id === 'insert') {
          // 3. Insert Flood: inserción por lotes (estresa I/O de disco y WAL)
          const values: string[] = [];
          for (let j = 0; j < batchSize; j++) {
            const cid = 1 + Math.floor(Math.random() * 500);
            const pid = 1 + Math.floor(Math.random() * 200);
            const qty = 1 + Math.floor(Math.random() * 5);
            const total = (Math.random() * 500 + 10).toFixed(2);
            values.push(`(${cid},${pid},${qty},${total},repeat('W',250))`);
          }
          await pool.query(
            `INSERT INTO orders (customer_id, product_id, quantity, total, payload) VALUES ${values.join(',')}`
          );
          st.operations += batchSize;
        } else if (id === 'lock') {
          // 4. Lock Contention: transacciones concurrentes compitiendo por la misma fila
          const client = await pool.connect();
          try {
            await client.query('BEGIN');
            await client.query('SELECT counter FROM lock_target WHERE id = 1 FOR UPDATE');
            await client.query('SELECT pg_sleep(1.5)');
            await client.query('UPDATE lock_target SET counter = counter + 1, updated_at = NOW() WHERE id = 1');
            await client.query('COMMIT');
            st.operations++;
          } catch (err) {
            await client.query('ROLLBACK').catch(() => {});
            st.errors++;
          } finally {
            client.release();
          }
        }
      } catch {
        st.errors++;
        await new Promise((r) => setTimeout(r, 100));
      }
    }
  } finally {
    st.activeWorkers--;
  }
}
