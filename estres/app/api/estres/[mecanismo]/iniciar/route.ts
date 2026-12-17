import { NextResponse } from "next/server";
import {
  iniciarHttpFlood,
  iniciarQueryFlood,
  iniciarInsertFlood,
  iniciarLockContention,
} from "@/lib/mecanismos";

export const dynamic = "force-dynamic";

type Params = { params: { mecanismo: string } };

// Inicia un mecanismo con sus parametros: conexiones, duracionSeg, sizeLote.
export async function POST(request: Request, { params }: Params) {
  const { mecanismo } = await params;
  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }

  const conexiones = Number(body.conexiones ?? 4);
  const duracionSeg = Number(body.duracionSeg ?? 0);
  const sizeLote = Number(body.sizeLote ?? 500);

  try {
    let estadoMecanismo;
    switch (mecanismo) {
      case "http":
        estadoMecanismo = iniciarHttpFlood({ conexiones, duracionSeg });
        break;
      case "query":
        estadoMecanismo = await iniciarQueryFlood({ conexiones, duracionSeg });
        break;
      case "insert":
        estadoMecanismo = await iniciarInsertFlood({ sizeLote, duracionSeg });
        break;
      case "lock":
        estadoMecanismo = await iniciarLockContention({ duracionSeg });
        break;
      default:
        return NextResponse.json(
          { error: `Mecanismo desconocido: ${mecanismo}` },
          { status: 400 }
        );
    }
    return NextResponse.json({ ok: true, mecanismo, estado: estadoMecanismo });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: String(err) },
      { status: 500 }
    );
  }
}
