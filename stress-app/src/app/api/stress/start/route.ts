import { NextRequest, NextResponse } from 'next/server';
import { MechanismId, startMechanism } from '@/lib/stressManager';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const id = body.id as MechanismId;
  if (!['http', 'query', 'insert', 'lock'].includes(id)) {
    return NextResponse.json({ error: 'Mecanismo inválido' }, { status: 400 });
  }
  await startMechanism(id, {
    connections: Number(body.connections) || 5,
    durationSec: Number(body.durationSec) || 60,
    batchSize: Number(body.batchSize) || 200,
  });
  return NextResponse.json({ ok: true, id });
}
