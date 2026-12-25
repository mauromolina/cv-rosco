"use client";
// El proyector se dibuja solo en el navegador: lee el estado guardado en esta compu al abrir.
import dynamic from "next/dynamic";

const Proyector = dynamic(() => import("./Proyector"), { ssr: false, loading: () => <div className="fondo-noche" style={{ position: "fixed", inset: 0 }} /> });

export default function Page() {
  return <Proyector />;
}
