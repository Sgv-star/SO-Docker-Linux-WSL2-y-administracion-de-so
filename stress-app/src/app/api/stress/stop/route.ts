import { NextRequest, NextResponse } from 'next/server';
import { MechanismId, stopMechanism } from '@/lib/stressManager';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const id = body.id as MechanismId;
  if (!['http', 'query', 'insert', 'lock'].includes(id)) {
    return NextResponse.json({ error: 'Mecanismo inválido' }, { status: 400 });
  }
  stopMechanism(id);
  return NextResponse.json({ ok: true, id });
}
