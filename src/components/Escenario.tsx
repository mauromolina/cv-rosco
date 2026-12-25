"use client";
// Dibuja todo en una "hoja" fija de 1920×1080 (16:9) y la agranda o achica para que entre
// entera en la pantalla. Así se ve igual en cualquier proyector, y los tamaños son los del diseño.
// El fondo y los halos de luz son de la pantalla entera, no de la hoja: los halos se pegan a las
// esquinas de la pantalla, así nunca se cortan en el borde de la hoja aunque no sea justo 16:9.
import { useSyncExternalStore } from "react";

function suscribir(cb: () => void) {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
}
const escalaActual = () => Math.min(window.innerWidth / 1920, window.innerHeight / 1080);

export function Escenario({ children }: { children: React.ReactNode }) {
  const escala = useSyncExternalStore(suscribir, escalaActual, () => 1);
  return (
    <div className="fondo-noche" style={{ position: "fixed", inset: 0, overflow: "hidden", display: "grid", placeItems: "center" }}>
      <div
        aria-hidden
        className="deriva"
        style={{ position: "absolute", left: -260 * escala, bottom: -320 * escala, width: 980 * escala, height: 980 * escala, borderRadius: "50%", background: "radial-gradient(circle, var(--halo-azul) 0%, rgba(56,86,255,0) 65%)", pointerEvents: "none" }}
      />
      <div
        aria-hidden
        className="deriva"
        style={{ position: "absolute", right: -240 * escala, top: -300 * escala, width: 1000 * escala, height: 1000 * escala, borderRadius: "50%", background: "radial-gradient(circle, var(--halo-violeta) 0%, rgba(112,92,230,0) 65%)", animationDelay: "-13s", pointerEvents: "none" }}
      />
      <div style={{ width: 1920 * escala, height: 1080 * escala, position: "relative" }}>
        <div style={{ width: 1920, height: 1080, position: "absolute", left: 0, top: 0, transform: `scale(${escala})`, transformOrigin: "0 0" }}>
          {children}
        </div>
      </div>
    </div>
  );
}
