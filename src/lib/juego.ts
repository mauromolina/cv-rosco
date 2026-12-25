// Reglas del rosco. Son las MISMAS del año pasado (antes vivían dentro de page.tsx):
// solo se pasaron a funciones puras para poder usarlas desde el teclado, la pantalla y el conductor.
import type { Definicion } from "./definiciones";

export const ALFABETO = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
export const MAX_GRUPOS = 6;
export const TIEMPO_POR_DEFECTO = 300;

export type EstadoLetra = "default" | "pass" | "correct" | "wrong";

export type EstadoGrupo = {
  letterStates: Record<string, EstadoLetra>;
  currentLetter: string;
  time: number;
  isCompleted: boolean;
  isActive: boolean;
  /** Definición elegida para cada letra al empezar el rosco de este grupo. */
  preguntas?: Record<string, Definicion>;
};

export const letrasVacias = () => Object.fromEntries(ALFABETO.map((l) => [l, "default" as EstadoLetra]));

export function grupoNuevo(tiempo: number): EstadoGrupo {
  return { letterStates: letrasVacias(), currentLetter: "A", time: tiempo, isCompleted: false, isActive: false };
}

export const tieneProgreso = (g: EstadoGrupo) => Object.values(g.letterStates).some((s) => s !== "default");

/** Empezar o seguir el turno de un grupo (tecla espacio cuando no está jugando). */
export function iniciar(g: EstadoGrupo, tiempoLimite: number, preguntas?: Record<string, Definicion>): EstadoGrupo {
  if (tieneProgreso(g)) {
    const estadoActual = g.letterStates[g.currentLetter];
    let siguiente = g.currentLetter;
    if (!(estadoActual === "default" || estadoActual === "pass")) {
      siguiente = "A";
      for (const l of ALFABETO) {
        if (g.letterStates[l] === "default") {
          siguiente = l;
          break;
        }
      }
      if (g.letterStates[siguiente] !== "default") {
        for (const l of ALFABETO) {
          if (g.letterStates[l] === "pass") {
            siguiente = l;
            break;
          }
        }
      }
    }
    return { ...g, isActive: true, currentLetter: siguiente };
  }
  // Arranque de cero
  return { ...g, isActive: true, time: tiempoLimite, currentLetter: "A", letterStates: letrasVacias(), isCompleted: false, preguntas: preguntas ?? g.preguntas };
}

export type ResultadoRespuesta = { grupo: EstadoGrupo; terminaTurno: boolean; completo: boolean };

/** Correcta / incorrecta / pasapalabra sobre la letra actual. */
export function responder(g: EstadoGrupo, estado: EstadoLetra): ResultadoRespuesta {
  const yaEraPasa = g.letterStates[g.currentLetter] === "pass";
  const pasaSobrePasa = yaEraPasa && estado === "pass";
  const nuevas = { ...g.letterStates, [g.currentLetter]: estado };
  const terminaTurno = estado === "wrong" || estado === "pass";

  let siguiente = g.currentLetter;
  const i0 = ALFABETO.indexOf(g.currentLetter);
  for (let i = 1; i < ALFABETO.length; i++) {
    const l = ALFABETO[(i0 + i) % ALFABETO.length];
    if (nuevas[l] === "default") {
      siguiente = l;
      break;
    }
  }
  if (siguiente === g.currentLetter) {
    for (let i = 1; i < ALFABETO.length; i++) {
      const l = ALFABETO[(i0 + i) % ALFABETO.length];
      const saltear = pasaSobrePasa && l === g.currentLetter;
      if (nuevas[l] === "pass" && !saltear) {
        siguiente = l;
        break;
      }
    }
  }

  const completo = !Object.values(nuevas).some((s) => s === "default" || s === "pass");
  return {
    grupo: { ...g, letterStates: nuevas, currentLetter: siguiente, isCompleted: completo, isActive: !terminaTurno && !completo },
    terminaTurno,
    completo,
  };
}

export function estadisticas(g: EstadoGrupo | undefined) {
  if (!g) return { correct: 0, wrong: 0, pass: 0, time: TIEMPO_POR_DEFECTO, quedan: 26 };
  const v = Object.values(g.letterStates);
  return {
    correct: v.filter((s) => s === "correct").length,
    wrong: v.filter((s) => s === "wrong").length,
    pass: v.filter((s) => s === "pass").length,
    quedan: v.filter((s) => s === "default" || s === "pass").length,
    time: g.time,
  };
}

export function formatoTiempo(segundos: number) {
  const s = Math.max(0, Math.floor(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Orden final: más correctas primero; si empatan, menos incorrectas; después, más tiempo de sobra. */
export function posiciones(grupos: { id: number; nombre: string; estado: EstadoGrupo }[]) {
  return grupos
    .map((g) => ({ ...g, ...estadisticas(g.estado) }))
    .sort((a, b) => b.correct - a.correct || a.wrong - b.wrong || b.time - a.time || a.id - b.id);
}
