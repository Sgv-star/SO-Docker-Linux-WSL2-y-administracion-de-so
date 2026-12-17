import { NextResponse } from "next/server";
import { detenerMecanismo, estado } from "@/lib/estado";

export const dynamic = "force-dynamic";

type Params = { params: { mecanismo: string } };

// Detiene un mecanismo de estres individual.
export async function POST(_request: Request, { params }: Params) {
  const { mecanismo } = await params;
  if (!["http", "query", "insert", "lock"].includes(mecanismo)) {
    return NextResponse.json(
      { error: `Mecanismo desconocido: ${mecanismo}` },
      { status: 400 }
    );
  }
  const m = detenerMecanismo(mecanismo as keyof typeof estado.mecanismos);
  return NextResponse.json({ ok: true, mecanismo, estado: m });
}
