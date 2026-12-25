"use client";
import { useState } from "react";
import { Modal } from "./Modal";
import { MAX_GRUPOS, TIEMPO_POR_DEFECTO } from "@/lib/juego";
import { empezarNocheNueva, leerBanco, leerUsadas, type ResultadoDescarga } from "@/lib/definiciones";
import { supabaseConfigurado } from "@/lib/conexion";

export type Config = {
  activeGroupsCount: number;
  customTimeLimits: Record<number, number>;
  customGroupNames: Record<number, string>;
};

const TEXTO_DESCARGA: Record<ResultadoDescarga | "bajando", string> = {
  bajando: "Bajando las definiciones del panel…",
  ok: "Definiciones del panel al día.",
  "sin-sesion": "Para bajar las del panel, entrá una vez a /admin en esta compu (con la contraseña) y volvé.",
  "sin-base": "El panel todavía no tiene base de datos: se usa el archivo fijo.",
  "sin-conexion": "Sin conexión: se usa la última copia guardada en esta compu (o el archivo fijo).",
};

type Props = {
  config: Config;
  tiempos: Record<string, number>;
  sala: string;
  nuevaSala: () => void;
  descarga: ResultadoDescarga | "bajando";
  bajar: () => void;
  limpiar: () => void;
  mostrarGanador: () => void;
  aplicar: (c: Config, tiempos: Record<number, number>) => void;
  cerrar: () => void;
};

export function Configuracion({ config, tiempos, sala, nuevaSala, descarga, bajar, limpiar, mostrarGanador, aplicar, cerrar }: Props) {
  const [cantidad, setCantidad] = useState(config.activeGroupsCount);
  const [nombres, setNombres] = useState<Record<number, string>>(() => Object.fromEntries(Array.from({ length: MAX_GRUPOS }, (_, i) => [i + 1, config.customGroupNames[i + 1] || `Grupo ${i + 1}`])));
  const [segundos, setSegundos] = useState<Record<number, number>>(() => Object.fromEntries(Array.from({ length: MAX_GRUPOS }, (_, i) => [i + 1, tiempos[i + 1] ?? config.customTimeLimits[i + 1] ?? TIEMPO_POR_DEFECTO])));
  const [banco] = useState(() => ({ lista: leerBanco(), usadas: leerUsadas().size }));
  const [usadas, setUsadas] = useState(banco.usadas);
  const [confirmar, setConfirmar] = useState<null | "noche" | "limpiar">(null);
  const ids = Array.from({ length: cantidad }, (_, i) => i + 1);
  const link = typeof window !== "undefined" ? `${window.location.origin}/conductor` : "/conductor";

  const seccion: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 10, paddingBottom: 20, marginBottom: 20, borderBottom: "1px solid rgba(255,255,255,.14)" };
  const titulo: React.CSSProperties = { margin: 0, fontSize: 13, fontWeight: 600, letterSpacing: ".2em", color: "var(--texto-suave)", textTransform: "uppercase" };
  const nota: React.CSSProperties = { margin: 0, fontSize: 14, color: "var(--texto-tenue)", lineHeight: 1.45 };

  return (
    <Modal titulo="Configuración" cerrar={cerrar} ancho={620}>
      <div style={seccion}>
        <h3 style={titulo}>Grupos</h3>
        <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          Cantidad de grupos
          <select className="campo" style={{ width: 120 }} value={cantidad} onChange={(e) => setCantidad(Number(e.target.value))}>
            {Array.from({ length: MAX_GRUPOS }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
        {ids.map((id) => (
          <div key={id} style={{ display: "grid", gridTemplateColumns: "1fr 130px", gap: 10, alignItems: "center" }}>
            <input className="campo" aria-label={`Nombre del grupo ${id}`} maxLength={24} value={nombres[id]} onChange={(e) => setNombres({ ...nombres, [id]: e.target.value })} />
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14, color: "var(--texto-tenue)" }}>
              <input className="campo" type="number" min={30} max={1800} aria-label={`Segundos del grupo ${id}`} value={segundos[id]} onChange={(e) => setSegundos({ ...segundos, [id]: parseInt(e.target.value) || 0 })} />
              seg
            </label>
          </div>
        ))}
        <p style={nota}>El tiempo nuevo se aplica también al reloj actual de cada grupo (como antes).</p>
      </div>

      <div style={seccion}>
        <h3 style={titulo}>Conductor</h3>
        <p style={nota}>
          En otra ventana de esta compu, o en el celular, abrí <b style={{ color: "var(--texto)" }}>{link}</b>.
          {supabaseConfigurado ? " En el celular te va a pedir este código:" : " Por ahora solo funciona en otra ventana de esta misma compu (falta configurar Supabase para el celular)."}
        </p>
        {supabaseConfigurado && (
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span className="pildora num" style={{ padding: "8px 18px", fontSize: 28, fontWeight: 800, letterSpacing: ".18em" }}>
              {sala}
            </span>
            <button className="boton" onClick={nuevaSala}>
              Código nuevo
            </button>
          </div>
        )}
        {supabaseConfigurado && <p style={nota}>Este código no se muestra en el proyector, para que nadie del salón se conecte.</p>}
      </div>

      <div style={seccion}>
        <h3 style={titulo}>Definiciones</h3>
        <p style={nota}>{TEXTO_DESCARGA[descarga]}</p>
        <p style={nota}>
          {banco.lista ? `${banco.lista.lista.length} definiciones del panel guardadas en esta compu` : "Todavía no hay definiciones del panel guardadas en esta compu"} · {usadas} ya salieron esta noche.
        </p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button className="boton" onClick={bajar} disabled={descarga === "bajando"}>
            Volver a bajar
          </button>
          {confirmar === "noche" ? (
            <button
              className="boton boton-peligro"
              onClick={() => {
                empezarNocheNueva();
                setUsadas(0);
                setConfirmar(null);
              }}
            >
              Sí, olvidar cuáles salieron
            </button>
          ) : (
            <button className="boton" onClick={() => setConfirmar("noche")}>
              Empezar noche nueva
            </button>
          )}
        </div>
      </div>

      <div style={seccion}>
        <h3 style={titulo}>Partida</h3>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button className="boton" onClick={mostrarGanador}>
            Mostrar ganador (G)
          </button>
          {confirmar === "limpiar" ? (
            <button
              className="boton boton-peligro"
              onClick={() => {
                limpiar();
                setConfirmar(null);
              }}
            >
              Sí, borrar respuestas y tiempos
            </button>
          ) : (
            <button className="boton boton-peligro" onClick={() => setConfirmar("limpiar")}>
              Limpiar progreso
            </button>
          )}
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <button className="boton" onClick={cerrar}>
          Cancelar
        </button>
        <button
          className="boton boton-claro"
          onClick={() => {
            const nombresUsados = Object.fromEntries(Object.entries(nombres).filter(([id, n]) => n.trim() && n.trim() !== `Grupo ${id}`).map(([id, n]) => [id, n.trim()]));
            const t = Object.fromEntries(ids.map((id) => [id, segundos[id]]));
            aplicar({ activeGroupsCount: cantidad, customTimeLimits: { ...config.customTimeLimits, ...t }, customGroupNames: nombresUsados }, t);
          }}
        >
          Aplicar
        </button>
      </div>
    </Modal>
  );
}
