"use client";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Marca } from "@/components/Fondo";
import { ALFABETO } from "@/lib/juego";
import { empezarNocheNueva, leerUsadas, type Modo } from "@/lib/definiciones";
import { avisoRespuesta, leerRenglones } from "@/lib/validar";
import type { FilaDefinicion } from "@/lib/servidor/datos";
import { agregar, alternarActiva, borrar, editar, importar, salir } from "./acciones";

type Borrador = { letra: string; modo: Modo; definicion: string; respuesta: string };

const titulo: React.CSSProperties = { margin: 0, fontSize: 13, fontWeight: 600, letterSpacing: ".2em", color: "var(--texto-suave)", textTransform: "uppercase" };
const nota: React.CSSProperties = { margin: 0, fontSize: 14, color: "var(--texto-tenue)", lineHeight: 1.5 };
const placa: React.CSSProperties = { boxSizing: "border-box", padding: 22, borderRadius: 24, display: "flex", flexDirection: "column", gap: 14 };

function gruposGuardados() {
  if (typeof window === "undefined") return 6;
  const n = Number(localStorage.getItem("rosco-active-groups")) || 6;
  return Math.min(6, Math.max(4, n));
}

export function Panel({ lista, datosDePrueba, error }: { lista: FilaDefinicion[]; datosDePrueba: boolean; error: string }) {
  const [grupos, setGrupos] = useState(gruposGuardados);
  const [letra, setLetra] = useState<string | null>(null);
  const [pegado, setPegado] = useState("");
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);
  const [usadas, setUsadas] = useState(() => (typeof window === "undefined" ? 0 : leerUsadas().size));
  const [confirmarNoche, setConfirmarNoche] = useState(false);
  const [pendiente, iniciar] = useTransition();

  const activas = useMemo(() => {
    const c: Record<string, number> = Object.fromEntries(ALFABETO.map((l) => [l, 0]));
    lista.forEach((d) => d.activa && (c[d.letra] = (c[d.letra] ?? 0) + 1));
    return c;
  }, [lista]);
  const faltan = ALFABETO.filter((l) => activas[l] < grupos);
  const renglones = useMemo(() => leerRenglones(pegado), [pegado]);
  const buenos = renglones.filter((r) => r.ok).length;

  const correr = (fn: () => Promise<{ ok: boolean; mensaje: string } | void>, despues?: () => void) =>
    iniciar(async () => {
      try {
        const r = await fn();
        if (r) setMensaje({ ok: r.ok, texto: r.mensaje });
        if (!r || r.ok) despues?.();
      } catch (e) {
        setMensaje({ ok: false, texto: e instanceof Error ? e.message : "No se pudo guardar." });
      }
    });

  return (
    <main className="fondo-noche" style={{ minHeight: "100dvh", padding: "32px 20px 80px" }}>
      <div style={{ maxWidth: 1080, margin: "0 auto", display: "flex", flexDirection: "column", gap: 22 }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <Marca tam={34} />
            <h1 style={{ margin: 0, fontSize: 38, fontWeight: 800, letterSpacing: "-.03em" }}>
              Definiciones<span style={{ color: "var(--punto)" }}>.</span>
            </h1>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link className="boton" href="/">
              Ir al rosco
            </Link>
            <button className="boton" onClick={() => correr(salir)}>
              Salir
            </button>
          </div>
        </header>

        {datosDePrueba && <p style={{ ...nota, color: "var(--pasa-claro)" }}>Modo prueba: sin base de datos, lo que cargues se guarda en un archivo de esta compu (.rosco-datos).</p>}
        {error && (
          <p role="alert" style={{ ...nota, color: "var(--mal-claro)" }}>
            {error}
          </p>
        )}
        {mensaje && (
          <p role="status" className="aparece" style={{ ...nota, color: mensaje.ok ? "var(--ok-claro)" : "var(--mal-claro)", fontSize: 16 }}>
            {mensaje.texto}
          </p>
        )}

        {/* Grilla de letras */}
        <section className="vidrio" style={placa}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <h2 style={titulo}>Letras · definiciones activas</h2>
            <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 15 }}>
              Grupos esta noche
              <select className="campo" style={{ width: 80, padding: "8px 10px" }} value={grupos} onChange={(e) => setGrupos(Number(e.target.value))}>
                {[4, 5, 6].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(70px, 1fr))", gap: 8 }}>
            {ALFABETO.map((l) => {
              const n = activas[l];
              const corto = n < grupos;
              const elegida = l === letra;
              return (
                <button
                  key={l}
                  onClick={() => setLetra(elegida ? null : l)}
                  aria-pressed={elegida}
                  aria-label={`Letra ${l}: ${n} activas`}
                  style={{
                    height: 76,
                    borderRadius: 18,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 2,
                    color: elegida ? "var(--actual-texto)" : "var(--texto)",
                    background: elegida ? "var(--actual-fondo)" : corto ? "rgba(255,194,77,.14)" : "rgba(47,203,131,.14)",
                    border: elegida ? "2px solid #fff" : corto ? "1px solid rgba(255,211,122,.55)" : "1px solid rgba(123,239,182,.45)",
                  }}
                >
                  <span style={{ fontSize: 28, fontWeight: 800, lineHeight: 1 }}>{l}</span>
                  <span className="num" style={{ fontSize: 13, fontWeight: 600, color: elegida ? "var(--actual-texto)" : corto ? "var(--pasa-claro)" : "var(--ok-claro)" }}>
                    {n}
                  </span>
                </button>
              );
            })}
          </div>
          {faltan.length ? (
            <p style={{ ...nota, color: "var(--pasa-claro)" }}>
              Para {grupos} grupos, cada letra necesita {grupos} definiciones activas. No llegan: <b>{faltan.join(", ")}</b>. En esas letras, cuando se acaben, se usa la del archivo fijo.
            </p>
          ) : (
            <p style={{ ...nota, color: "var(--ok-claro)" }}>Todas las letras tienen al menos {grupos} definiciones activas.</p>
          )}
        </section>

        {letra && <DetalleLetra key={letra} letra={letra} lista={lista.filter((d) => d.letra === letra)} pendiente={pendiente} correr={correr} />}

        {/* Cargar varias */}
        <section className="vidrio" style={placa}>
          <h2 style={titulo}>Cargar varias de una vez</h2>
          <p style={nota}>
            Un renglón por definición: <b style={{ color: "var(--texto)" }}>letra · modo · definición · respuesta</b>. El modo es «empieza» o «contiene». Como separador sirve el punto del medio (·), la barra (|) o pegar columnas de una planilla.
          </p>
          <textarea
            className="campo"
            rows={6}
            value={pegado}
            onChange={(e) => setPegado(e.target.value)}
            placeholder={"J · empieza · Hijo de Jacob, vendido por sus hermanos, que llegó a gobernar Egipto. · José\nK · contiene · … · …"}
            style={{ resize: "vertical", fontSize: 15, lineHeight: 1.5 }}
          />
          {renglones.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 260, overflowY: "auto" }}>
              {renglones.map((r) => (
                <div key={r.n} style={{ fontSize: 14, display: "flex", gap: 10, alignItems: "baseline" }}>
                  <span className="num" style={{ color: "var(--texto-tenue)", width: 28, flexShrink: 0 }}>
                    {r.n}
                  </span>
                  {r.ok ? (
                    <span>
                      <b style={{ color: "var(--ok-claro)" }}>{r.valor.letra}</b> · {r.valor.modo} · {r.valor.definicion} → <b>{r.valor.respuesta}</b>
                      {r.aviso && <span style={{ color: "var(--pasa-claro)" }}> · {r.aviso}</span>}
                    </span>
                  ) : (
                    <span style={{ color: "var(--mal-claro)" }}>
                      {r.error} <span style={{ color: "var(--texto-tenue)" }}>«{r.texto.slice(0, 60)}»</span>
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
          <div>
            <button className="boton boton-claro" disabled={!buenos || pendiente} onClick={() => correr(() => importar(pegado), () => setPegado(""))}>
              {buenos ? `Cargar ${buenos}` : "Cargar"}
            </button>
          </div>
        </section>

        {/* Noche nueva */}
        <section className="vidrio-tenue" style={placa}>
          <h2 style={titulo}>Noche nueva</h2>
          <p style={nota}>
            El juego anota en la compu del proyector qué definiciones ya salieron, para no repetirlas en la noche. En esta compu salieron <b style={{ color: "var(--texto)" }}>{usadas}</b>. Antes de la segunda noche, tocá este botón en la compu del proyector (o en la Configuración del rosco).
          </p>
          <div>
            {confirmarNoche ? (
              <button
                className="boton boton-peligro"
                onClick={() => {
                  empezarNocheNueva();
                  setUsadas(0);
                  setConfirmarNoche(false);
                  setMensaje({ ok: true, texto: "Listo: en esta compu se olvidaron las definiciones que salieron." });
                }}
              >
                Sí, olvidar cuáles salieron
              </button>
            ) : (
              <button className="boton" onClick={() => setConfirmarNoche(true)}>
                Empezar noche nueva
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

type Correr = (fn: () => Promise<{ ok: boolean; mensaje: string } | void>, despues?: () => void) => void;

function DetalleLetra({ letra, lista, pendiente, correr }: { letra: string; lista: FilaDefinicion[]; pendiente: boolean; correr: Correr }) {
  const [nueva, setNueva] = useState<Borrador>({ letra, modo: "empieza", definicion: "", respuesta: "" });
  const [editando, setEditando] = useState<string | null>(null);
  const [borrando, setBorrando] = useState<string | null>(null);

  return (
    <section className="vidrio aparece" style={placa}>
      <h2 style={{ margin: 0, fontSize: 30, fontWeight: 800, letterSpacing: "-.02em" }}>
        Letra {letra} <span style={{ fontSize: 16, fontWeight: 500, color: "var(--texto-tenue)" }}>· {lista.filter((d) => d.activa).length} activas de {lista.length}</span>
      </h2>

      {lista.length === 0 && <p style={nota}>Todavía no hay definiciones para la {letra}. Mientras tanto se usa la del archivo fijo.</p>}

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {lista.map((d) =>
          editando === d.id ? (
            <Formulario
              key={d.id}
              inicial={d}
              texto="Guardar"
              pendiente={pendiente}
              cancelar={() => setEditando(null)}
              enviar={(b) => correr(() => editar(d.id, b), () => setEditando(null))}
            />
          ) : (
            <div key={d.id} className="vidrio-tenue" style={{ padding: "14px 16px", borderRadius: 18, display: "flex", gap: 14, alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", opacity: d.activa ? 1 : 0.55 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: "1 1 320px", minWidth: 0 }}>
                <span className="pildora" style={{ alignSelf: "flex-start", padding: "3px 12px", fontSize: 12, fontWeight: 700, letterSpacing: ".12em" }}>
                  {d.modo === "contiene" ? "CONTIENE" : "EMPIEZA CON"} {!d.activa && "· APAGADA"}
                </span>
                <span style={{ fontSize: 17, lineHeight: 1.4 }}>{d.definicion}</span>
                <span style={{ fontSize: 15, color: "var(--texto-suave)" }}>
                  Respuesta: <b style={{ color: "var(--texto)" }}>{d.respuesta}</b> · <span className="num">{d.definicion.length} caracteres</span>
                </span>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button className="boton" disabled={pendiente} onClick={() => correr(() => alternarActiva(d.id, !d.activa))}>
                  {d.activa ? "Apagar" : "Prender"}
                </button>
                <button className="boton" onClick={() => setEditando(d.id)}>
                  Editar
                </button>
                {borrando === d.id ? (
                  <button className="boton boton-peligro" disabled={pendiente} onClick={() => correr(() => borrar(d.id), () => setBorrando(null))}>
                    Sí, borrar
                  </button>
                ) : (
                  <button className="boton boton-peligro" onClick={() => setBorrando(d.id)}>
                    Borrar
                  </button>
                )}
              </div>
            </div>
          ),
        )}
      </div>

      <h3 style={{ ...titulo, marginTop: 8 }}>Agregar una para la {letra}</h3>
      <Formulario
        key={lista.length}
        inicial={nueva}
        fija
        texto="Agregar"
        pendiente={pendiente}
        enviar={(b) => correr(() => agregar(b), () => setNueva({ letra, modo: b.modo, definicion: "", respuesta: "" }))}
      />
    </section>
  );
}

function Formulario({ inicial, texto, enviar, cancelar, pendiente, fija }: { inicial: Borrador; texto: string; enviar: (b: Borrador) => void; cancelar?: () => void; pendiente: boolean; fija?: boolean }) {
  const [b, setB] = useState<Borrador>({ letra: inicial.letra, modo: inicial.modo, definicion: inicial.definicion, respuesta: inicial.respuesta });
  const aviso = avisoRespuesta(b.letra, b.modo, b.respuesta);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        enviar(b);
      }}
      style={{ display: "flex", flexDirection: "column", gap: 10 }}
    >
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {!fija && (
          <input className="campo" aria-label="Letra" maxLength={1} value={b.letra} onChange={(e) => setB({ ...b, letra: e.target.value.toUpperCase() })} style={{ width: 70, textAlign: "center", fontWeight: 800 }} />
        )}
        <select className="campo" aria-label="Modo" value={b.modo} onChange={(e) => setB({ ...b, modo: e.target.value as Modo })} style={{ width: 170 }}>
          <option value="empieza">Empieza con</option>
          <option value="contiene">Contiene</option>
        </select>
        <input className="campo" aria-label="Respuesta" placeholder="Respuesta" value={b.respuesta} onChange={(e) => setB({ ...b, respuesta: e.target.value })} style={{ flex: "1 1 200px", width: "auto" }} />
      </div>
      <textarea className="campo" aria-label="Definición" placeholder="Definición (ideal: hasta 100 caracteres)" rows={2} value={b.definicion} onChange={(e) => setB({ ...b, definicion: e.target.value })} style={{ resize: "vertical", lineHeight: 1.45 }} />
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <button className="boton boton-claro" disabled={pendiente || !b.definicion.trim() || !b.respuesta.trim()}>
          {texto}
        </button>
        {cancelar && (
          <button type="button" className="boton" onClick={cancelar}>
            Cancelar
          </button>
        )}
        <span className="num" style={{ fontSize: 13, color: b.definicion.length > 100 ? "var(--pasa-claro)" : "var(--texto-tenue)" }}>
          {b.definicion.length} caracteres{b.definicion.length > 100 ? " · en el proyector se va a ver más chica" : ""}
        </span>
        {aviso && <span style={{ fontSize: 13, color: "var(--pasa-claro)" }}>{aviso}</span>}
      </div>
    </form>
  );
}
