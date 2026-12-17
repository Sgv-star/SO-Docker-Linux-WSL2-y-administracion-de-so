import { NextResponse } from 'next/server';
import os from 'os';
import { pool } from '@/lib/db';
import { getStressStatus } from '@/lib/stressManager';

export const dynamic = 'force-dynamic';

let prevCpu = os.cpus();

function getCpuPercent() {
  const curr = os.cpus();
  let idleDiff = 0;
  let totalDiff = 0;
  for (let i = 0; i < curr.length; i++) {
    const p = prevCpu[i].times;
    const c = curr[i].times;
    const prevTotal = p.user + p.nice + p.sys + p.idle + p.irq;
    const currTotal = c.user + c.nice + c.sys + c.idle + c.irq;
    idleDiff += c.idle - p.idle;
    totalDiff += currTotal - prevTotal;
  }
  prevCpu = curr;
  if (totalDiff === 0) return 0;
  return Number((((totalDiff - idleDiff) / totalDiff) * 100).toFixed(1));
}

export async function GET() {
  const cpuPercent = getCpuPercent();
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const ramPercent = Number((((totalMem - freeMem) / totalMem) * 100).toFixed(1));

  let activeDbConns = 0;
  let lockWaits = 0;
  let dbConnected = false;

  try {
    const { rows } = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE state = 'active')::int AS active,
        COUNT(*) FILTER (WHERE wait_event_type = 'Lock')::int AS locks
      FROM pg_stat_activity;
    `);
    activeDbConns = rows[0]?.active ?? 0;
    lockWaits = rows[0]?.locks ?? 0;
    dbConnected = true;
  } catch {
    dbConnected = false;
  }

  return NextResponse.json({
    cpuPercent,
    ramPercent,
    activeDbConns,
    lockWaits,
    dbConnected,
    loadAvg1m: Number(os.loadavg()[0].toFixed(2)),
    mechanisms: getStressStatus(),
    timestamp: new Date().toISOString(),
  });
}
