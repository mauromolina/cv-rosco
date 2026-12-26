"use client";
// Pantalla del proyector. Es la "dueña" del juego: acá viven el reloj y el estado (guardado en esta compu).
// Se maneja con el teclado (como el año pasado) o desde el conductor (/conductor).
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Escenario } from "@/components/Escenario";
import { Fondo, Marca } from "@/components/Fondo";
import { Ganador } from "@/components/Ganador";
import { Configuracion, type Config } from "@/components/Configuracion";
import { Modal } from "@/components/Modal";
import {
  ALFABETO,
  MAX_GRUPOS,
  TIEMPO_POR_DEFECTO,
  estadisticas,
  formatoTiempo,
  grupoNuevo,
  iniciar as iniciarGrupo,
  posiciones,
  responder,
  tieneProgreso,
  type EstadoGrupo,
  type EstadoLetra,
} from "@/lib/juego";
import { definicionDe, descargarDefiniciones, elegirDefiniciones, marcarUsadas, type Definicion, type ResultadoDescarga } from "@/lib/definiciones";
import { codigoNuevo, conectar, type Conexion, type EstadoParaConductor, type Mensaje, type Orden } from "@/lib/conexion";
import { fondo, setSilenciado, silenciado, sonidos } from "@/lib/sonidos";

type Juego = {
  grupos: Record<number, EstadoGrupo>;
  seleccionado: number;
  pausado: boolean;
  historial: { grupo: number; estado: EstadoGrupo }[];
  ganador: boolean;
};

const leer = <T,>(clave: string, siNo: T): T => {
  try {
    const v = localStorage.getItem(clave);
    return v ? (JSON.parse(v) as T) : siNo;
  } catch {
    return siNo;
  }
};

function configInicial(): Config {
  return {
    activeGroupsCount: Number(localStorage.getItem("rosco-active-groups")) || 6,
    customTimeLimits: leer("rosco-time-limits", {}),
    customGroupNames: leer("rosco-group-names", {}),
  };
}

function juegoInicial(config: Config): Juego {
  const guardado = leer<Record<number, EstadoGrupo>>("rosco-game-state", {});
  const grupos: Record<number, EstadoGrupo> = {};
  for (let i = 1; i <= MAX_GRUPOS; i++) grupos[i] = guardado[i] ? { ...guardado[i] } : grupoNuevo(config.customTimeLimits[i] || TIEMPO_POR_DEFECTO);
  return { grupos, seleccionado: 1, pausado: false, historial: [], ganador: false };
}

function pantallaCompleta() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen().catch(() => {});
}

const nombreDe = (c: Config, id: number) => c.customGroupNames[id] || `Grupo ${id}`;

/** Tamaño de la definición según lo larga que sea (hasta ~100 caracteres se ve enorme; más, se achica sola). */
function tamDefinicion(largo: number) {
  if (largo <= 70) return { texto: 44, letra: 150 };
  if (largo <= 100) return { texto: 40, letra: 140 };
  if (largo <= 140) return { texto: 34, letra: 118 };
  if (largo <= 190) return { texto: 29, letra: 100 };
  return { texto: 25, letra: 88 };
}

const ESTILO_LETRA: Record<EstadoLetra | "actual", { bg: string; fg: string; borde: string; sombra: string }> = {
  correct: { bg: "var(--ok-fondo)", fg: "var(--ok-texto)", borde: "1px solid rgba(255,255,255,.55)", sombra: "0 10px 26px rgba(20,160,100,.35)" },
  wrong: { bg: "var(--mal-fondo)", fg: "var(--mal-texto)", borde: "1px solid rgba(255,255,255,.5)", sombra: "0 10px 26px rgba(220,50,90,.35)" },
  pass: { bg: "var(--pasa-fondo)", fg: "var(--pasa-texto)", borde: "1px solid rgba(255,255,255,.6)", sombra: "0 10px 26px rgba(240,170,30,.35)" },
  default: { bg: "var(--libre-fondo)", fg: "var(--texto)", borde: "1px solid rgba(255,255,255,.42)", sombra: "inset 0 1px 0 rgba(255,255,255,.5), 0 10px 26px rgba(20,8,60,.5)" },
  actual: { bg: "var(--actual-fondo)", fg: "var(--actual-texto)", borde: "2px solid #fff", sombra: "" },
};

export default function Proyector() {
  const [config, setConfig] = useState<Config>(configInicial);
  const [juego, setJuego] = useState<Juego>(() => juegoInicial(config));
  const juegoRef = useRef(juego);
  const configRef = useRef(config);
  const [aviso, setAviso] = useState<{ tipo: "correct" | "wrong" | "pass"; n: number } | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const [verConfig, setVerConfig] = useState(false);
  const [verTeclas, setVerTeclas] = useState(false);
  const [mudo, setMudo] = useState(silenciado);
  const [descarga, setDescarga] = useState<ResultadoDescarga | "bajando">("bajando");
  const [sala, setSala] = useState(() => {
    const guardada = localStorage.getItem("rosco-sala");
    const s = guardada && /^[A-Z]{4}$/.test(guardada) ? guardada : codigoNuevo();
    localStorage.setItem("rosco-sala", s);
    return s;
  });
  const avanceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Definiciones reservadas para los grupos que todavía no arrancaron, así el conductor ya puede
  // leer la primera antes de darle play. Se anotan como usadas recién cuando el grupo arranca.
  const reservadasRef = useRef<Record<number, Record<string, Definicion>>>({});
  const conexionRef = useRef<Conexion | null>(null);

  /** Cambia el juego y deja la última versión a mano para el teclado y el conductor. */
  const actualizar = (fn: (j: Juego) => Juego) => {
    const nuevo = fn(juegoRef.current);
    juegoRef.current = nuevo;
    setJuego(nuevo);
  };
  const cambiarGrupo = (j: Juego, id: number, g: EstadoGrupo): Juego => ({ ...j, grupos: { ...j.grupos, [id]: g } });
  const tiempoLimite = (id: number) => configRef.current.customTimeLimits[id] || TIEMPO_POR_DEFECTO;

  /** Las definiciones de un grupo que todavía no arrancó (las reserva la primera vez que se piden). */
  function reservar(id: number, g: EstadoGrupo) {
    if (g.preguntas || tieneProgreso(g)) return g.preguntas;
    const r = reservadasRef.current;
    if (!r[id]) {
      const apartadas = new Set(Object.entries(r).filter(([k]) => Number(k) !== id).flatMap(([, p]) => Object.values(p).map((d) => d.id)));
      r[id] = elegirDefiniciones(id, ALFABETO, apartadas);
    }
    return r[id];
  }

  // ---------- Acciones (las mismas reglas de siempre) ----------
  function iniciar() {
    const j = juegoRef.current;
    const g = j.grupos[j.seleccionado];
    if (g.isActive || g.isCompleted) return;
    // Al empezar el rosco de un grupo se eligen sus definiciones (una vez: si se reinicia, se eligen otras).
    let preguntas: Record<string, Definicion> | undefined;
    if (!tieneProgreso(g)) {
      preguntas = g.preguntas ?? reservar(j.seleccionado, g);
      if (preguntas) marcarUsadas(preguntas);
      delete reservadasRef.current[j.seleccionado];
    }
    actualizar((x) => ({ ...cambiarGrupo(x, x.seleccionado, iniciarGrupo(g, tiempoLimite(x.seleccionado), preguntas)), pausado: false }));
  }

  function alternarPausa() {
    if (!juegoRef.current.grupos[juegoRef.current.seleccionado].isActive) return;
    actualizar((x) => ({ ...x, pausado: !x.pausado }));
  }

  function espacio() {
    if (juegoRef.current.grupos[juegoRef.current.seleccionado].isActive) alternarPausa();
    else iniciar();
  }

  function contestar(estado: EstadoLetra) {
    const j = juegoRef.current;
    const g = j.grupos[j.seleccionado];
    if (!g.isActive || j.pausado) return;
    if (estado === "correct") sonidos.correcta();
    if (estado === "wrong") sonidos.incorrecta();
    if (estado === "pass") sonidos.pasa();
    if (estado !== "default") setAviso((a) => ({ tipo: estado, n: (a?.n ?? 0) + 1 }));

    const r = responder(g, estado);
    const id = j.seleccionado;
    actualizar((x) => ({
      ...cambiarGrupo(x, id, r.grupo),
      pausado: r.terminaTurno || r.completo ? false : x.pausado,
      historial: [...x.historial, { grupo: id, estado: g }].slice(-30),
    }));

    // Si termina el turno, pasa solo al grupo siguiente (sin arrancar su reloj).
    if (r.terminaTurno && !r.completo) {
      const siguiente = id < configRef.current.activeGroupsCount ? id + 1 : 1;
      if (j.grupos[siguiente] && !j.grupos[siguiente].isCompleted) {
        if (avanceRef.current) clearTimeout(avanceRef.current);
        avanceRef.current = setTimeout(() => actualizar((x) => ({ ...x, seleccionado: siguiente })), 1500);
      }
    }
  }

  /** Deshacer la última respuesta: vuelve al grupo y a la letra, con el reloj en pausa. */
  function deshacer() {
    const j = juegoRef.current;
    const ultimo = j.historial[j.historial.length - 1];
    if (!ultimo) return;
    if (avanceRef.current) clearTimeout(avanceRef.current);
    const ahora = j.grupos[ultimo.grupo];
    actualizar((x) => ({
      ...cambiarGrupo(x, ultimo.grupo, { ...ultimo.estado, time: ahora.time, isActive: ahora.time > 0 }),
      seleccionado: ultimo.grupo,
      pausado: ahora.time > 0,
      historial: x.historial.slice(0, -1),
    }));
  }

  function reiniciarGrupo() {
    const id = juegoRef.current.seleccionado;
    if (avanceRef.current) clearTimeout(avanceRef.current);
    delete reservadasRef.current[id]; // si se reinicia, se eligen otras
    actualizar((x) => ({ ...cambiarGrupo(x, id, grupoNuevo(tiempoLimite(id))), pausado: false, historial: x.historial.filter((h) => h.grupo !== id) }));
  }

  function elegirGrupo(id: number) {
    if (avanceRef.current) clearTimeout(avanceRef.current);
    actualizar((x) => ({ ...x, seleccionado: id }));
  }

  function siguienteGrupo() {
    const j = juegoRef.current;
    if (j.grupos[j.seleccionado].isActive) return;
    const n = configRef.current.activeGroupsCount;
    for (let k = 1; k <= n; k++) {
      const id = ((j.seleccionado - 1 + k) % n) + 1;
      if (!j.grupos[id].isCompleted && j.grupos[id].time > 0) return elegirGrupo(id);
    }
  }

  function alternarGanador() {
    const mostrar = !juegoRef.current.ganador;
    if (mostrar) sonidos.festejo();
    actualizar((x) => ({ ...x, ganador: mostrar }));
  }

  function alternarMudo() {
    const v = !silenciado();
    setSilenciado(v);
    setMudo(v);
  }

  function limpiarTodo() {
    if (avanceRef.current) clearTimeout(avanceRef.current);
    localStorage.removeItem("rosco-game-state");
    reservadasRef.current = {};
    const grupos: Record<number, EstadoGrupo> = {};
    for (let i = 1; i <= MAX_GRUPOS; i++) grupos[i] = grupoNuevo(tiempoLimite(i));
    actualizar(() => ({ grupos, seleccionado: 1, pausado: false, historial: [], ganador: false }));
  }

  function cambiarLetra(letra: string, estado: EstadoLetra) {
    const id = juegoRef.current.seleccionado;
    actualizar((x) => cambiarGrupo(x, id, { ...x.grupos[id], letterStates: { ...x.grupos[id].letterStates, [letra]: estado } }));
    setEditando(null);
  }

  function aplicarConfig(nueva: Config, tiempos: Record<number, number>) {
    configRef.current = nueva;
    setConfig(nueva);
    // Igual que antes: el tiempo nuevo se aplica también al reloj actual de cada grupo.
    actualizar((x) => {
      const grupos = { ...x.grupos };
      Object.entries(tiempos).forEach(([id, t]) => (grupos[Number(id)] = { ...grupos[Number(id)], time: t }));
      return { ...x, grupos };
    });
  }

  // ---------- Reloj ----------
  const tic = useEffectEvent(() => {
    const j = juegoRef.current;
    const id = j.seleccionado;
    const g = j.grupos[id];
    if (!g.isActive || j.pausado) return;
    const t = g.time - 1;
    if (t <= 0) {
      sonidos.gong();
      actualizar((x) => ({ ...cambiarGrupo(x, id, { ...x.grupos[id], time: 0, isActive: false }), pausado: false }));
    } else {
      sonidos.reloj(t);
      actualizar((x) => cambiarGrupo(x, id, { ...x.grupos[id], time: t }));
    }
  });
  const activo = juego.grupos[juego.seleccionado].isActive;
  useEffect(() => {
    if (!activo || juego.pausado) return;
    const id = setInterval(tic, 1000);
    return () => clearInterval(id);
  }, [activo, juego.pausado, juego.seleccionado]);

  // Música de fondo: suena solo mientras el reloj corre (ni en pausa, ni silenciado, ni con el ganador).
  const tiempoActual = juego.grupos[juego.seleccionado].time;
  const enTension = tiempoActual <= 10;
  useEffect(() => {
    if (activo && !juego.pausado && !mudo && !juego.ganador) {
      fondo.iniciar();
      if (enTension) fondo.bajar();
    } else fondo.parar();
  }, [activo, juego.pausado, mudo, juego.ganador, enTension]);
  useEffect(() => () => fondo.parar(), []);

  // ---------- Guardar en esta compu ----------
  useEffect(() => localStorage.setItem("rosco-game-state", JSON.stringify(juego.grupos)), [juego.grupos]);
  useEffect(() => {
    localStorage.setItem("rosco-time-limits", JSON.stringify(config.customTimeLimits));
    localStorage.setItem("rosco-active-groups", String(config.activeGroupsCount));
    localStorage.setItem("rosco-group-names", JSON.stringify(config.customGroupNames));
  }, [config]);

  // ---------- Definiciones del panel: se bajan al abrir ----------
  // Con el banco nuevo, las reservas de los grupos que no arrancaron se vuelven a elegir.
  const alBajar = (r: ResultadoDescarga) => {
    reservadasRef.current = {};
    setDescarga(r);
  };
  const bajar = () => {
    setDescarga("bajando");
    void descargarDefiniciones().then(alBajar);
  };
  useEffect(() => {
    void descargarDefiniciones().then(alBajar);
  }, []);

  // ---------- Teclado (respaldo de siempre) ----------
  const tecla = useEffectEvent((e: KeyboardEvent) => {
    const el = document.activeElement;
    if (el?.tagName === "INPUT" || el?.tagName === "TEXTAREA" || el?.tagName === "SELECT") return;
    if (verConfig || verTeclas || editando) return;
    const acciones: Record<string, () => void> = {
      "1": () => contestar("correct"),
      "2": () => contestar("wrong"),
      "3": () => contestar("pass"),
      " ": espacio,
      Backspace: deshacer,
      m: alternarMudo,
      M: alternarMudo,
      g: alternarGanador,
      G: alternarGanador,
      f: pantallaCompleta,
      F: pantallaCompleta,
    };
    if ((e.key === "Q" || e.key === "q") && e.shiftKey) {
      e.preventDefault();
      return reiniciarGrupo();
    }
    const a = acciones[e.key];
    if (a && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      a();
    }
  });
  useEffect(() => {
    const h = (e: KeyboardEvent) => tecla(e);
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, []);

  // ---------- Conductor ----------
  const estadoConductor = (j: Juego): EstadoParaConductor => {
    const id = j.seleccionado;
    const g = j.grupos[id];
    // Antes de arrancar el turno, el conductor ya ve la letra y la definición con las que va a empezar.
    const espera = !g.isActive && !g.isCompleted && g.time > 0;
    const letra = espera ? iniciarGrupo(g, tiempoLimite(id)).currentLetter : g.currentLetter;
    const d = definicionDe(id, letra, espera ? reservar(id, g) : g.preguntas);
    const e = estadisticas(g);
    const activos = Array.from({ length: configRef.current.activeGroupsCount }, (_, i) => j.grupos[i + 1]);
    return {
      grupo: nombreDe(configRef.current, id),
      grupoId: id,
      tiempo: g.time,
      activo: g.isActive,
      pausado: j.pausado,
      completo: g.isCompleted,
      letras: g.letterStates,
      letra,
      modo: d?.modo ?? "empieza",
      definicion: d?.definicion ?? "",
      respuesta: d?.respuesta ?? "",
      puedeDeshacer: j.historial.length > 0,
      correctas: e.correct,
      incorrectas: e.wrong,
      pasadas: e.pass,
      todosTerminaron: activos.every((x) => x.isCompleted || x.time <= 0),
      mostrandoGanador: j.ganador,
    };
  };
  const enviarEstado = useEffectEvent(() => conexionRef.current?.enviar({ de: "proyector", tipo: "estado", estado: estadoConductor(juegoRef.current) }));
  const recibir = useEffectEvent((m: Mensaje) => {
    if (m.de !== "conductor" || m.tipo !== "orden") return;
    const acciones: Record<Orden, () => void> = {
      correcta: () => contestar("correct"),
      incorrecta: () => contestar("wrong"),
      pasa: () => contestar("pass"),
      "iniciar-pausa": espacio,
      deshacer,
      "siguiente-grupo": siguienteGrupo,
      ganador: alternarGanador,
      "pedir-estado": () => {},
    };
    acciones[m.orden]?.();
    enviarEstado();
  });
  useEffect(() => {
    const c = conectar(sala, (m) => recibir(m));
    conexionRef.current = c;
    const latido = setInterval(() => enviarEstado(), 3000);
    return () => {
      clearInterval(latido);
      c.cerrar();
      conexionRef.current = null;
    };
  }, [sala]);
  useEffect(() => enviarEstado(), [juego, config]);

  // Ocultar el aviso grande después de 2 segundos
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 2000);
    return () => clearTimeout(t);
  }, [aviso]);

  // ---------- Dibujo ----------
  const n = config.activeGroupsCount;
  const id = juego.seleccionado;
  const g = juego.grupos[id];
  const st = estadisticas(g);
  const def = definicionDe(id, g.currentLetter, g.preguntas);
  const alto = n <= 4 ? 150 : n === 5 ? 128 : 112;
  const separacion = n <= 4 ? 22 : 16;
  const listaGrupos = Array.from({ length: n }, (_, i) => ({ id: i + 1, nombre: nombreDe(config, i + 1), estado: juego.grupos[i + 1] }));
  const tam = tamDefinicion(def?.definicion.length ?? 0);

  return (
    <>
      <Escenario>
        {juego.ganador ? (
          <Ganador orden={posiciones(listaGrupos)} />
        ) : (
          <>
            <Fondo />

            {/* Izquierda: marca + grupos */}
            <div style={{ position: "absolute", left: 72, top: 64, width: 440, display: "flex", flexDirection: "column", gap: 28 }}>
              <Marca />
              <div style={{ display: "flex", flexDirection: "column", gap: separacion }}>
                {listaGrupos.map((x) => {
                  const e = estadisticas(x.estado);
                  const esActual = x.id === id;
                  const termino = x.estado.isCompleted || x.estado.time <= 0;
                  const etiqueta = termino ? "Terminó" : esActual && x.estado.isActive ? (juego.pausado ? "En pausa" : "Jugando") : esActual ? "Le toca" : "Espera";
                  const resaltado = esActual && !termino;
                  return (
                    <button
                      key={x.id}
                      onClick={() => elegirGrupo(x.id)}
                      style={{
                        boxSizing: "border-box",
                        height: alto,
                        padding: "0 24px",
                        borderRadius: 24,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 16,
                        color: "var(--texto)",
                        textAlign: "left",
                        background: resaltado ? "var(--vidrio-fuerte)" : "var(--vidrio-tenue)",
                        border: resaltado ? "2px solid rgba(245,243,255,.85)" : "var(--vidrio-borde-tenue)",
                        boxShadow: resaltado ? "inset 0 1px 0 rgba(255,255,255,.6), var(--brillo-activo)" : "inset 0 1px 0 rgba(255,255,255,.3), var(--vidrio-sombra-chica)",
                        backdropFilter: "var(--vidrio-desenfoque)",
                        transition: "background .4s var(--suave), box-shadow .4s var(--suave), border-color .4s var(--suave)",
                      }}
                    >
                      <div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
                        <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: "-.02em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{x.nombre}</div>
                        <div className="num" style={{ display: "flex", gap: 14, fontSize: 20, fontWeight: 600 }}>
                          <span style={{ color: "var(--ok-claro)" }}>✓ {e.correct}</span>
                          <span style={{ color: "var(--mal-claro)" }}>✕ {e.wrong}</span>
                          <span style={{ color: "var(--pasa-claro)" }}>↻ {e.pass}</span>
                        </div>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6, flexShrink: 0 }}>
                        <div style={{ fontSize: 15, fontWeight: 500, letterSpacing: ".2em", textTransform: "uppercase", color: resaltado ? "var(--texto)" : termino ? "var(--ok-claro)" : "var(--texto-tenue)" }}>{etiqueta}</div>
                        <div className="num" style={{ fontSize: 30, fontWeight: 700 }}>
                          {formatoTiempo(x.estado.time)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Centro: el rosco */}
            <div style={{ position: "absolute", left: 1040, top: 548, width: 0, height: 0 }}>
              {ALFABETO.map((letra, i) => {
                const ang = (i / 26) * Math.PI * 2 - Math.PI / 2;
                const actual = letra === g.currentLetter && !g.isCompleted;
                const estado = g.letterStates[letra] ?? "default";
                const look = actual ? ESTILO_LETRA.actual : ESTILO_LETRA[estado];
                const d = actual ? 104 : 84;
                return (
                  <button
                    key={`${letra}-${estado}`}
                    onClick={() => setEditando(letra)}
                    aria-label={`Letra ${letra}`}
                    className={`esfera-letra ${actual ? "late" : estado !== "default" ? "marca" : ""}`}
                    style={{
                      position: "absolute",
                      left: Math.round(Math.cos(ang) * 412),
                      top: Math.round(Math.sin(ang) * 412),
                      width: d,
                      height: d,
                      margin: `${-d / 2}px 0 0 ${-d / 2}px`,
                      padding: 0,
                      borderRadius: "50%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: actual ? 50 : 38,
                      fontWeight: 800,
                      letterSpacing: "-.02em",
                      background: look.bg,
                      color: look.fg,
                      border: look.borde,
                      boxShadow: look.sombra || undefined,
                    }}
                  >
                    {letra}
                  </button>
                );
              })}

              <div style={{ position: "absolute", left: -310, top: -230, width: 620, height: 460, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, textAlign: "center" }}>
                {g.isActive && def ? (
                  <div key={`${id}-${g.currentLetter}`} className="aparece" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
                    <div className="pildora" style={{ padding: "10px 24px", fontSize: 22, fontWeight: 700, letterSpacing: ".16em" }}>
                      {def.modo === "contiene" ? "CONTIENE" : "EMPIEZA CON"}
                    </div>
                    <div style={{ fontSize: tam.letra, fontWeight: 800, lineHeight: 0.9, letterSpacing: "-.04em" }}>{g.currentLetter}</div>
                    <div style={{ maxWidth: 580, fontSize: tam.texto, fontWeight: 600, lineHeight: 1.25, letterSpacing: "-.015em", marginTop: 6, textWrap: "balance" }}>{def.definicion}</div>
                  </div>
                ) : (
                  <div key={`espera-${id}-${g.isCompleted}-${g.time <= 0}`} className="aparece" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
                    <div className="pildora" style={{ padding: "10px 24px", fontSize: 22, fontWeight: 700, letterSpacing: ".16em" }}>
                      {g.isCompleted ? "ROSCO COMPLETO" : g.time <= 0 ? "SE TERMINÓ EL TIEMPO" : "LE TOCA A"}
                    </div>
                    <div style={{ fontSize: 96, fontWeight: 800, lineHeight: 1, letterSpacing: "-.04em", maxWidth: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nombreDe(config, id)}</div>
                    <div style={{ fontSize: 28, color: "var(--texto-tenue)" }}>
                      {g.isCompleted || g.time <= 0 ? `${st.correct} correctas` : tieneProgreso(g) ? "Listos para seguir" : "Listos para empezar"}
                    </div>
                  </div>
                )}
              </div>

              {aviso && (
                <div key={aviso.n} className="aparece" style={{ position: "absolute", left: -260, top: 250, width: 520, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
                  <div
                    style={{
                      padding: "14px 34px",
                      borderRadius: 999,
                      fontSize: 30,
                      fontWeight: 800,
                      letterSpacing: ".04em",
                      background: aviso.tipo === "correct" ? "var(--ok-fondo)" : aviso.tipo === "wrong" ? "var(--mal-fondo)" : "var(--pasa-fondo)",
                      color: aviso.tipo === "correct" ? "var(--ok-texto)" : aviso.tipo === "wrong" ? "var(--mal-texto)" : "var(--pasa-texto)",
                      border: "1px solid rgba(255,255,255,.6)",
                      boxShadow: "var(--vidrio-sombra)",
                    }}
                  >
                    {aviso.tipo === "correct" ? "¡Correcta!" : aviso.tipo === "wrong" ? "Incorrecta" : "Pasapalabra"}
                  </div>
                </div>
              )}
            </div>

            {/* Derecha: quién juega, tiempo, letras que quedan, leyenda */}
            <div style={{ position: "absolute", right: 72, top: 64, width: 300, display: "flex", flexDirection: "column", gap: 24 }}>
              <div className="vidrio" style={{ boxSizing: "border-box", padding: "28px 24px 30px", borderRadius: 32, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, textAlign: "center" }}>
                <div style={{ fontSize: 17, fontWeight: 500, letterSpacing: ".26em", color: "var(--texto-suave)" }}>{g.isActive ? (juego.pausado ? "EN PAUSA" : "JUGANDO") : "LE TOCA"}</div>
                <div style={{ fontSize: 46, fontWeight: 800, letterSpacing: "-.04em", lineHeight: 1, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nombreDe(config, id)}</div>
                <div className="num" style={{ fontSize: 118, fontWeight: 800, letterSpacing: "-.05em", lineHeight: 1, marginTop: 10, color: juego.pausado && g.isActive ? "var(--pasa-claro)" : g.isActive && g.time <= 10 ? "var(--mal-claro)" : "var(--texto)", transition: "color .4s" }}>
                  {formatoTiempo(g.time)}
                </div>
                <div style={{ fontSize: 20, color: "var(--texto-tenue)" }}>{st.quedan === 1 ? "Queda 1 letra" : `Quedan ${st.quedan} letras`}</div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 14, fontSize: 22, color: "var(--texto-tenue)" }}>
                {[
                  ["linear-gradient(160deg,#7BEFB6,#1FA56A)", "Correcta"],
                  ["linear-gradient(160deg,#FF8FA3,#D9304F)", "Incorrecta"],
                  ["linear-gradient(160deg,#FFE19A,#F2A81D)", "Pasapalabra"],
                ].map(([bg, t]) => (
                  <div key={t} style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <span style={{ width: 28, height: 28, borderRadius: "50%", background: bg }} />
                    {t}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Botones discretos (abajo a la izquierda): se ven poco para no distraer en el proyector */}
        <div style={{ position: "absolute", left: 72, bottom: 24, display: "flex", gap: 10, opacity: juego.ganador ? 0 : 0.4 }} onMouseEnter={(e) => (e.currentTarget.style.opacity = "1")} onMouseLeave={(e) => (e.currentTarget.style.opacity = juego.ganador ? "0" : ".4")}>
          <button className="boton" onClick={() => setVerConfig(true)}>
            Configuración
          </button>
          <button className="boton" onClick={pantallaCompleta}>
            Pantalla completa
          </button>
          <button className="boton" onClick={alternarMudo} aria-label={mudo ? "Activar sonido" : "Silenciar"}>
            {mudo ? "Sonido: no" : "Sonido: sí"}
          </button>
          <button className="boton" onClick={() => setVerTeclas(true)}>
            Teclas
          </button>
        </div>
      </Escenario>

      {editando && (
        <Modal titulo={`Cambiar la letra ${editando}`} cerrar={() => setEditando(null)}>
          <div style={{ display: "grid", gap: 10 }}>
            {(
              [
                ["default", "Sin responder"],
                ["correct", "✓ Correcta"],
                ["wrong", "✕ Incorrecta"],
                ["pass", "↻ Pasapalabra"],
              ] as const
            ).map(([e, t]) => (
              <button key={e} className={`boton ${g.letterStates[editando] === e ? "boton-claro" : ""}`} style={{ minHeight: 52, fontSize: 17 }} onClick={() => cambiarLetra(editando, e)}>
                {t}
              </button>
            ))}
          </div>
        </Modal>
      )}

      {verTeclas && (
        <Modal titulo="Teclas" cerrar={() => setVerTeclas(false)}>
          <div style={{ display: "grid", gap: 10, fontSize: 16 }}>
            {[
              ["1", "Correcta"],
              ["2", "Incorrecta"],
              ["3", "Pasapalabra"],
              ["Espacio", "Empezar / pausar"],
              ["Borrar (⌫)", "Deshacer la última"],
              ["Shift + Q", "Reiniciar el grupo"],
              ["G", "Mostrar / ocultar ganador"],
              ["M", "Silenciar / activar sonido"],
              ["F", "Pantalla completa"],
            ].map(([k, t]) => (
              <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
                <span>{t}</span>
                <span className="pildora" style={{ padding: "2px 12px", fontWeight: 700 }}>
                  {k}
                </span>
              </div>
            ))}
            <p style={{ color: "var(--texto-tenue)", fontSize: 14, margin: "6px 0 0" }}>Las teclas no hacen nada mientras escribís en un campo o hay una ventana abierta.</p>
          </div>
        </Modal>
      )}

      {verConfig && (
        <Configuracion
          config={config}
          tiempos={Object.fromEntries(Object.entries(juego.grupos).map(([k, v]) => [k, v.time]))}
          sala={sala}
          nuevaSala={() => {
            const s = codigoNuevo();
            localStorage.setItem("rosco-sala", s);
            setSala(s);
          }}
          descarga={descarga}
          bajar={bajar}
          limpiar={limpiarTodo}
          mostrarGanador={() => {
            setVerConfig(false);
            alternarGanador();
          }}
          aplicar={(c, t) => {
            aplicarConfig(c, t);
            setVerConfig(false);
          }}
          cerrar={() => setVerConfig(false)}
        />
      )}
    </>
  );
}
