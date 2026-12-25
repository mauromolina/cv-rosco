"use client";
// Celular (o segunda ventana) del que conduce: maneja el juego y ve la respuesta.
// No tiene reloj propio: todo lo decide la compu del proyector y esta pantalla lo muestra.
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ALFABETO, formatoTiempo } from "@/lib/juego";
import { conectar, supabaseConfigurado, type Conexion, type EstadoParaConductor, type Orden } from "@/lib/conexion";

const COLORES = {
  correct: ["var(--ok)", "var(--ok-texto)"],
  wrong: ["var(--mal)", "var(--mal-texto)"],
  pass: ["var(--pasa)", "var(--pasa-texto)"],
} as const;

function salaInicial() {
  const deLaDireccion = new URLSearchParams(window.location.search).get("sala");
  if (deLaDireccion) localStorage.setItem("rosco-sala-conductor", deLaDireccion.toUpperCase());
  return localStorage.getItem("rosco-sala-conductor");
}

export default function Conductor() {
  const [sala, setSala] = useState<string | null>(salaInicial);
  const [codigo, setCodigo] = useState("");
  const [estado, setEstado] = useState<EstadoParaConductor | null>(null);
  const [ultimo, setUltimo] = useState(0);
  const [ahora, setAhora] = useState(() => Date.now());
  // La respuesta se ve sola; si el conductor la oculta, queda oculta solo para esa letra.
  const [oculta, setOculta] = useState<string | null>(null);
  const conexion = useRef<Conexion | null>(null);

  const recibir = useEffectEvent((m: Parameters<Parameters<typeof conectar>[1]>[0]) => {
    if (m.de !== "proyector" || m.tipo !== "estado") return;
    setEstado(m.estado);
    setUltimo(Date.now());
  });

  useEffect(() => {
    const c = conectar(sala, (m) => recibir(m), (enLinea) => enLinea && c.enviar({ de: "conductor", tipo: "orden", orden: "pedir-estado" }));
    conexion.current = c;
    c.enviar({ de: "conductor", tipo: "orden", orden: "pedir-estado" });
    return () => c.cerrar();
  }, [sala]);

  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const mandar = (orden: Orden) => {
    navigator.vibrate?.(15);
    conexion.current?.enviar({ de: "conductor", tipo: "orden", orden });
  };

  const conectado = estado && ahora - ultimo < 8000;

  // Sin señal del proyector todavía
  if (!estado) {
    return (
      <Pantalla>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
          <div style={{ fontSize: 12, fontWeight: 500, letterSpacing: ".26em", color: "var(--texto-suave)" }}>CONDUCTOR · ROSCO</div>
          <h1 style={{ margin: 0, fontSize: 32, fontWeight: 800, letterSpacing: "-.03em" }}>
            {sala ? "Buscando el proyector…" : "Conectate al proyector"}
            <span style={{ color: "var(--punto)" }}>.</span>
          </h1>
          {supabaseConfigurado && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const c = codigo.trim().toUpperCase();
                if (!c) return;
                localStorage.setItem("rosco-sala-conductor", c);
                setSala(c);
              }}
              style={{ display: "flex", flexDirection: "column", gap: 10 }}
            >
              <label style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 15, color: "var(--texto-suave)" }}>
                Código (está en Configuración, en la compu del proyector)
                <input className="campo" value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder={sala ?? "ABCD"} autoCapitalize="characters" autoComplete="off" maxLength={4} style={{ fontSize: 26, fontWeight: 800, letterSpacing: ".18em", textAlign: "center" }} />
              </label>
              <button className="boton boton-claro" style={{ minHeight: 52, fontSize: 17 }}>
                {sala ? "Cambiar código" : "Conectar"}
              </button>
            </form>
          )}
          <p style={{ margin: 0, fontSize: 15, color: "var(--texto-tenue)", lineHeight: 1.5 }}>
            {supabaseConfigurado
              ? "Sin Wi-Fi: abrí esta página en otra ventana de la compu del proyector y se conecta sola."
              : "Abrí esta página en otra ventana de la compu del proyector (con el rosco abierto) y se conecta sola."}
          </p>
        </div>
      </Pantalla>
    );
  }

  const e = estado;
  const puedeResponder = e.activo && !e.pausado;
  const claveLetra = `${e.grupoId}-${e.letra}`;
  const mostrando = oculta !== claveLetra;

  return (
    <Pantalla>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 500, letterSpacing: ".26em", color: conectado ? "var(--texto-suave)" : "var(--mal-claro)" }}>{conectado ? (e.activo ? (e.pausado ? "EN PAUSA" : "JUGANDO") : "LE TOCA") : "SIN SEÑAL DEL PROYECTOR"}</div>
          <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: "-.03em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{e.grupo}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div className="num" style={{ fontSize: 34, fontWeight: 800, letterSpacing: "-.03em", color: e.pausado && e.activo ? "var(--pasa-claro)" : "var(--texto)" }}>
            {formatoTiempo(e.tiempo)}
          </div>
          <button
            onClick={() => mandar("iniciar-pausa")}
            disabled={e.completo || e.tiempo <= 0}
            aria-label={!e.activo ? "Empezar el turno" : e.pausado ? "Seguir el tiempo" : "Pausar el tiempo"}
            style={{ width: 48, height: 48, borderRadius: "50%", border: "1px solid rgba(255,255,255,.35)", background: !e.activo ? "var(--texto)" : "rgba(255,255,255,.12)", color: !e.activo ? "var(--actual-texto)" : "var(--texto)", display: "flex", alignItems: "center", justifyContent: "center" }}
          >
            {!e.activo || e.pausado ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M7 4l13 8-13 8z" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
                <path d="M8 5v14M16 5v14" />
              </svg>
            )}
          </button>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(13, minmax(0, 1fr))", gap: 5 }}>
        {ALFABETO.map((l) => {
          const actual = l === e.letra && !e.completo;
          const s = e.letras[l];
          const c = s && s !== "default" ? COLORES[s] : null;
          return (
            <div
              key={l}
              style={{
                height: 22,
                borderRadius: 7,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 11,
                fontWeight: 700,
                background: actual ? "var(--texto)" : c ? c[0] : "rgba(255,255,255,.08)",
                color: actual ? "var(--actual-texto)" : c ? c[1] : "var(--texto-suave)",
                border: actual ? "1px solid #fff" : c ? "1px solid transparent" : "1px solid rgba(255,255,255,.22)",
              }}
            >
              {l}
            </div>
          );
        })}
      </div>

      <div className="vidrio" style={{ flex: 1, minHeight: 0, boxSizing: "border-box", padding: "min(20px, 2.4dvh) 18px", borderRadius: 28, display: "flex", flexDirection: "column", gap: "min(14px, 1.6dvh)", overflowY: "auto" }}>
        {e.activo || e.definicion ? (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ fontSize: "min(84px, 9dvh)", fontWeight: 800, lineHeight: 0.9, letterSpacing: "-.04em" }}>{e.letra}</div>
              <div className="pildora" style={{ padding: "7px 14px", fontSize: 13, fontWeight: 700, letterSpacing: ".14em" }}>
                {e.modo === "contiene" ? "CONTIENE" : "EMPIEZA CON"}
              </div>
            </div>
            <div style={{ fontSize: e.definicion.length > 140 ? 18 : 22, lineHeight: 1.35, fontWeight: 500 }}>{e.definicion}</div>
            {!e.activo && <div style={{ fontSize: 14, color: "var(--texto-tenue)" }}>{e.completo ? "Rosco completo." : e.tiempo <= 0 ? "Se terminó el tiempo." : "El reloj está parado: tocá ▶ para empezar el turno."}</div>}
            {/* La respuesta y su botón van en una sola caja, para que entre en celulares chicos. */}
            <div style={{ marginTop: "auto", padding: "12px 12px 14px 16px", borderRadius: 18, background: "rgba(5,6,26,.55)", border: "1px dashed rgba(201,195,240,.5)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 500, letterSpacing: ".26em", color: "var(--texto-suave)" }}>RESPUESTA</div>
                <button onClick={() => setOculta(mostrando ? claveLetra : null)} style={{ height: 34, padding: "0 14px", borderRadius: 999, border: "1px solid rgba(255,255,255,.35)", background: "transparent", color: "var(--texto)", fontSize: 14, fontWeight: 600 }}>
                  {mostrando ? "Ocultar" : "Ver"}
                </button>
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-.02em", lineHeight: 1.15, marginTop: 2, color: mostrando ? "var(--texto)" : "var(--texto-tenue)" }}>
                {mostrando ? e.respuesta : "• • • • •"}
              </div>
            </div>
          </>
        ) : null}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
          <BotonGrande onClick={() => mandar("correcta")} disabled={!puedeResponder} fondo="var(--ok-fondo)" color="var(--ok-texto)">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
            Correcta
          </BotonGrande>
          <BotonGrande onClick={() => mandar("incorrecta")} disabled={!puedeResponder} fondo="var(--mal-fondo)" color="var(--mal-texto)">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
            Incorrecta
          </BotonGrande>
        </div>
        <BotonGrande onClick={() => mandar("pasa")} disabled={!puedeResponder} fondo="var(--pasa-fondo)" color="var(--pasa-texto)" alto="min(68px, 8.5dvh)">
          Pasapalabra
        </BotonGrande>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <button onClick={() => mandar("deshacer")} disabled={!e.puedeDeshacer} style={{ height: 44, padding: "0 14px", borderRadius: 999, border: "none", background: "transparent", color: "var(--texto-suave)", fontSize: 15, fontWeight: 600, opacity: e.puedeDeshacer ? 1 : 0.4 }}>
            Deshacer última
          </button>
          {!e.activo && (e.todosTerminaron || e.mostrandoGanador) ? (
            <button className="boton" onClick={() => mandar("ganador")} style={{ minHeight: 40 }}>
              {e.mostrandoGanador ? "Volver al rosco" : "Mostrar ganador"}
            </button>
          ) : !e.activo ? (
            <button className="boton" onClick={() => mandar("siguiente-grupo")} style={{ minHeight: 40 }}>
              Siguiente grupo
            </button>
          ) : (
            <div className="num" style={{ fontSize: 14, color: "var(--texto-tenue)" }}>
              ✓ {e.correctas} · ✕ {e.incorrectas} · ↻ {e.pasadas}
            </div>
          )}
        </div>
      </div>
    </Pantalla>
  );
}

function Pantalla({ children }: { children: React.ReactNode }) {
  return (
    <main
      style={{
        minHeight: "100dvh",
        background: "radial-gradient(circle at 100% 0%, var(--halo-violeta), rgba(112,92,230,0) 55%), radial-gradient(circle at 0% 100%, rgba(56,86,255,.3), rgba(56,86,255,0) 55%), var(--fondo)",
      }}
    >
      <div style={{ maxWidth: 480, height: "100dvh", margin: "0 auto", boxSizing: "border-box", padding: "max(20px, env(safe-area-inset-top)) 18px max(24px, env(safe-area-inset-bottom))", display: "flex", flexDirection: "column", gap: 16 }}>{children}</div>
    </main>
  );
}

function BotonGrande({ children, onClick, disabled, fondo, color, alto = "min(76px, 9.5dvh)" }: { children: React.ReactNode; onClick: () => void; disabled: boolean; fondo: string; color: string; alto?: number | string }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{ height: alto, borderRadius: 22, border: "1px solid rgba(255,255,255,.55)", background: fondo, color, fontSize: 21, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, opacity: disabled ? 0.4 : 1, transition: "opacity .3s, transform .15s", touchAction: "manipulation" }}
    >
      {children}
    </button>
  );
}
