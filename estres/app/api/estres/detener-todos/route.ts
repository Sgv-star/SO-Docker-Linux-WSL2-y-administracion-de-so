import { NextResponse } from "next/server";
import { detenerTodos } from "@/lib/mecanismos";
import { estado } from "@/lib/estado";

export const dynamic = "force-dynamic";

// Emergencia: detiene los cuatro mecanismos a la vez.
export async function POST() {
  detenerTodos();
  return NextResponse.json({ ok: true, mecanismos: estado.mecanismos });
}
