// Halos de luz y esferitas/cubos de vidrio flotando (decorado, no se lee en voz alta).
type Pieza = { x: number; y: number; t: number; forma: "violeta" | "vidrio" | "cubo"; demora: number };

const PIEZAS: Pieza[] = [
  { x: 600, y: 70, t: 34, forma: "violeta", demora: 0 },
  { x: 1480, y: 930, t: 46, forma: "cubo", demora: -3 },
  { x: 580, y: 940, t: 26, forma: "vidrio", demora: -6 },
  { x: 1500, y: 110, t: 28, forma: "cubo", demora: -2 },
  { x: 1860, y: 560, t: 30, forma: "violeta", demora: -5 },
];

export function Fondo({ piezas = PIEZAS, quietos = false }: { piezas?: Pieza[]; quietos?: boolean }) {
  return (
    <>
      <div
        aria-hidden
        className={quietos ? "" : "deriva"}
        style={{ position: "absolute", left: -260, bottom: -320, width: 980, height: 980, borderRadius: "50%", background: "radial-gradient(circle, var(--halo-azul) 0%, rgba(56,86,255,0) 65%)", pointerEvents: "none" }}
      />
      <div
        aria-hidden
        className={quietos ? "" : "deriva"}
        style={{ position: "absolute", right: -240, top: -300, width: 1000, height: 1000, borderRadius: "50%", background: "radial-gradient(circle, var(--halo-violeta) 0%, rgba(112,92,230,0) 65%)", animationDelay: "-13s", pointerEvents: "none" }}
      />
      {piezas.map((p, i) => (
        <div
          key={i}
          aria-hidden
          className={`flota ${p.forma === "violeta" ? "esfera-violeta" : p.forma === "vidrio" ? "esfera-vidrio" : "cubo-vidrio"}`}
          style={{ position: "absolute", left: p.x, top: p.y, width: p.t, height: p.t, animationDelay: `${p.demora}s`, pointerEvents: "none" }}
        />
      ))}
    </>
  );
}

export function Marca({ tam = 56 }: { tam?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ fontSize: tam, lineHeight: 0.95, letterSpacing: "-.045em" }}>
        <span style={{ fontWeight: 800 }}>JCV</span> <span style={{ fontWeight: 250 }}>Awards</span>
        <span style={{ color: "var(--punto)", fontWeight: 800 }}>.</span>
      </div>
      <div className="antonio" style={{ fontSize: Math.round(tam * 0.46), letterSpacing: ".5em", color: "var(--texto-suave)" }}>
        ROSCO
      </div>
    </div>
  );
}
