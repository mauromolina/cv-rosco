"use client";
import dynamic from "next/dynamic";

const Conductor = dynamic(() => import("./Conductor"), { ssr: false, loading: () => <div className="fondo-noche" style={{ minHeight: "100dvh" }} /> });

export default function Page() {
  return <Conductor />;
}
