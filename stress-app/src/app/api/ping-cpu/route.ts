import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  // Carga sintética de CPU para saturar el proceso node
  let acc = 0;
  for (let i = 0; i < 400000; i++) {
    acc += Math.sqrt(i) * Math.sin(i);
  }
  return NextResponse.json({ ok: true, checksum: Number(acc.toFixed(2)) });
}
