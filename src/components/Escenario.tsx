"use client";
// Dibuja todo en una "hoja" fija de 1920×1080 (16:9) y la agranda o achica para que entre
// entera en la pantalla. Así se ve igual en cualquier proyector, y los tamaños son los del diseño.
// El fondo es uno solo para toda la pantalla: si la pantalla no es justo 16:9, los halos siguen
// por las franjas de los costados en vez de cortarse en el borde de la hoja.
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
      <div style={{ width: 1920 * escala, height: 1080 * escala, position: "relative" }}>
        <div style={{ width: 1920, height: 1080, position: "absolute", left: 0, top: 0, transform: `scale(${escala})`, transformOrigin: "0 0" }}>
          {children}
        </div>
      </div>
    </div>
  );
}
