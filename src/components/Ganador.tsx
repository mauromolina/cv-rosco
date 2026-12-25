import { Fondo, Marca } from "./Fondo";
import { formatoTiempo, posiciones } from "@/lib/juego";

type Fila = ReturnType<typeof posiciones>[number];

const PIEZAS = [
  { x: 420, y: 200, t: 40, forma: "violeta" as const, demora: 0 },
  { x: 1460, y: 240, t: 50, forma: "cubo" as const, demora: -3 },
  { x: 1380, y: 560, t: 28, forma: "vidrio" as const, demora: -6 },
  { x: 500, y: 560, t: 30, forma: "cubo" as const, demora: -2 },
];

export function Ganador({ orden }: { orden: Fila[] }) {
  const [primero, ...resto] = orden;
  if (!primero) return null;
  // Nombres largos: la letra se achica para que entre en una línea.
  const tam = Math.min(230, Math.floor(1720 / Math.max(1, primero.nombre.length * 0.56)));
  const empate = resto[0] && resto[0].correct === primero.correct && resto[0].wrong === primero.wrong && resto[0].time === primero.time;
  return (
    <div className="aparece" style={{ position: "absolute", inset: 0 }}>
      <Fondo piezas={PIEZAS} />
      <div aria-hidden className="brillo" style={{ position: "absolute", left: 560, top: 180, width: 800, height: 460, borderRadius: "50%", background: "radial-gradient(ellipse, rgba(172,168,255,.32) 0%, rgba(172,168,255,0) 68%)" }} />
      <div aria-hidden className="brillo" style={{ position: "absolute", left: 660, top: 500, width: 600, height: 4, borderRadius: 4, background: "linear-gradient(90deg, rgba(255,176,102,0), var(--calido) 50%, rgba(255,176,102,0))" }} />

      <div style={{ position: "absolute", left: 72, top: 64 }}>
        <Marca tam={44} />
      </div>

      <div style={{ position: "absolute", left: 0, right: 0, top: 190, display: "flex", flexDirection: "column", alignItems: "center", gap: 18, textAlign: "center" }}>
        <div className="vidrio" style={{ padding: "14px 34px", borderRadius: 999, fontSize: 24, fontWeight: 600, letterSpacing: ".26em" }}>
          {empate ? "EMPATE EN EL PRIMER PUESTO" : "GANADOR DEL ROSCO"}
        </div>
        <div style={{ fontSize: tam, fontWeight: 800, letterSpacing: "-.05em", lineHeight: 0.92, whiteSpace: "nowrap", padding: "0 80px" }}>{primero.nombre}</div>
        <div className="num" style={{ fontSize: 40, fontWeight: 300, color: "var(--texto-suave)", letterSpacing: "-.01em", marginTop: 18 }}>
          <b style={{ fontWeight: 800, color: "var(--texto)" }}>{primero.correct}</b> correctas · <b style={{ fontWeight: 800, color: "var(--texto)" }}>{formatoTiempo(primero.time)}</b> de sobra
        </div>
      </div>

      <div style={{ position: "absolute", left: 0, right: 0, bottom: 84, display: "flex", justifyContent: "center", gap: 20 }}>
        {resto.map((g, i) => (
          <div key={g.id} className="vidrio-tenue" style={{ boxSizing: "border-box", width: 280, padding: "22px 24px", borderRadius: 26, display: "flex", alignItems: "center", gap: 18 }}>
            <div className="antonio" style={{ fontSize: 44, color: "var(--texto-suave)", width: 36 }}>
              {i + 2}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
              <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: "-.02em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{g.nombre}</div>
              <div className="num" style={{ fontSize: 19, color: "var(--texto-tenue)" }}>
                {g.correct} correctas
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
