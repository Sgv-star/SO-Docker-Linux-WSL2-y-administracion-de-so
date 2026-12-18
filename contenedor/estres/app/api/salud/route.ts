import { NextResponse } from "next/server";

// Ruta que tambien sirve de objetivo al HTTP Flood (respuesta minima y rapida).
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    app: "estres-app",
    estado: "ok",
    fecha: new Date().toISOString(),
  });
}
