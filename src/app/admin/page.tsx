import type { Metadata } from "next";
import { connection } from "next/server";
import { datos, datosListos, usaDatosDePrueba } from "@/lib/servidor/datos";
import { claveDelPanelConfigurada, enPanel } from "@/lib/servidor/sesion";
import { Ingresar } from "./Ingresar";
import { PanelCliente } from "./PanelCliente";

export const metadata: Metadata = { title: "Rosco · Panel de definiciones" };

export default async function AdminPage() {
  await connection();
  if (!(await enPanel())) return <Ingresar configurada={claveDelPanelConfigurada()} />;

  if (!datosListos) {
    return (
      <main className="fondo-noche" style={{ minHeight: "100dvh", padding: "80px 24px" }}>
        <div style={{ maxWidth: 560, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
          <h1 style={{ fontSize: 40, fontWeight: 800, letterSpacing: "-.03em", margin: 0 }}>
            Falta conectar la base de datos<span style={{ color: "var(--punto)" }}>.</span>
          </h1>
          <p style={{ color: "var(--texto-tenue)", fontSize: 18, lineHeight: 1.5 }}>
            Agregá la variable JCV_DATABASE_URL en Vercel (Settings → Environment Variables) y volvé a publicar. Mientras tanto, el rosco usa las definiciones del archivo fijo.
          </p>
        </div>
      </main>
    );
  }

  let lista: Awaited<ReturnType<ReturnType<typeof datos>["listar"]>> = [];
  let error = "";
  try {
    lista = await datos().listar();
  } catch (e) {
    console.error("Rosco: no se pudo leer la base", e);
    error = "No se pudo leer la base de datos. Revisá JCV_DATABASE_URL en Vercel.";
  }
  return <PanelCliente lista={lista} datosDePrueba={usaDatosDePrueba} error={error} />;
}
