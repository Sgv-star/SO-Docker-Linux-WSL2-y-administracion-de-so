import { NextResponse } from "next/server";
import { estado, leerMetricas } from "@/lib/estado";

export const dynamic = "force-dynamic";

// Devuelve el estado de los cuatro mecanismos y las metricas del sistema.
export async function GET() {
  try {
    const metricas = await leerMetricas();
    return NextResponse.json({
      mecanismos: estado.mecanismos,
      metricas,
      fecha: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: String(err), mecanismos: estado.mecanismos },
      { status: 500 }
    );
  }
}
