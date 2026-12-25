// Las definiciones activas del panel, para que el juego las guarde en esta compu.
// Llevan la respuesta, así que solo se entregan con la sesión del panel abierta en este navegador.
import { NextResponse } from "next/server";
import { datos, datosListos } from "@/lib/servidor/datos";
import { enPanel } from "@/lib/servidor/sesion";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!datosListos) return NextResponse.json({ error: "sin base" }, { status: 503 });
  if (!(await enPanel())) return NextResponse.json({ error: "sin sesión" }, { status: 401 });
  try {
    const lista = (await datos().listar()).filter((d) => d.activa).map(({ id, letra, modo, definicion, respuesta }) => ({ id, letra, modo, definicion, respuesta }));
    return NextResponse.json({ lista }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("Rosco: no se pudieron leer las definiciones", e);
    return NextResponse.json({ error: "error" }, { status: 500 });
  }
}
