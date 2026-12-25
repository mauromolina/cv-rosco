"use client";
// El panel lee datos de esta compu (grupos, definiciones que ya salieron): se dibuja solo en el navegador.
import dynamic from "next/dynamic";

export const PanelCliente = dynamic(() => import("./Panel").then((m) => m.Panel), { ssr: false, loading: () => <div className="fondo-noche" style={{ minHeight: "100dvh" }} /> });
