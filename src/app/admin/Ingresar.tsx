"use client";
import { useActionState } from "react";
import { Marca } from "@/components/Fondo";
import { ingresar } from "./acciones";

export function Ingresar({ configurada }: { configurada: boolean }) {
  const [estado, accion, enviando] = useActionState(ingresar, null);
  return (
    <main className="fondo-noche" style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24 }}>
      <form action={accion} className="vidrio aparece" style={{ width: "100%", maxWidth: 400, boxSizing: "border-box", padding: 28, borderRadius: 28, display: "flex", flexDirection: "column", gap: 20 }}>
        <Marca tam={30} />
        <h1 style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-.03em", margin: 0 }}>
          Panel de definiciones<span style={{ color: "var(--punto)" }}>.</span>
        </h1>
        {configurada ? (
          <>
            <label style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 15, color: "var(--texto-suave)" }}>
              Contraseña
              <input name="clave" type="password" className="campo" autoComplete="current-password" required autoFocus />
            </label>
            {estado?.error && (
              <p role="alert" style={{ margin: 0, color: "var(--mal-claro)" }}>
                {estado.error}
              </p>
            )}
            <button className="boton boton-claro" style={{ minHeight: 50, fontSize: 16 }} disabled={enviando}>
              {enviando ? "Entrando…" : "Entrar"}
            </button>
          </>
        ) : (
          <p style={{ margin: 0, color: "var(--pasa-claro)" }}>Falta configurar la contraseña del panel (variable JCV_PANEL_CLAVE en Vercel).</p>
        )}
        <p style={{ margin: 0, fontSize: 14, color: "var(--texto-tenue)", lineHeight: 1.45 }}>
          La sesión dura 12 horas en este navegador. Entrá también desde la compu del proyector antes de jugar: así baja las definiciones nuevas y las guarda por si se corta el Wi-Fi.
        </p>
      </form>
    </main>
  );
}
