// De dónde sale cada definición del rosco. TODO pasa por obtenerDefiniciones().
//
// 1. Al abrir la página, la compu baja las definiciones activas del panel (/admin) y las guarda
//    en el navegador ("banco"), así el juego sigue andando aunque se corte el Wi-Fi.
// 2. Al empezar el rosco de un grupo, para cada letra se elige al azar una del banco que no haya
//    salido antes esta noche. Las que salen se anotan en "usadas" (en esta compu).
// 3. Si la letra no tiene definiciones o ya salieron todas, se usa la del archivo fijo.
// 4. "Empezar noche nueva" borra el registro de usadas.
import { biblicalRoscos } from "@/data/biblical-roscos";

export type Modo = "empieza" | "contiene";
export type Definicion = { id: string; letra: string; modo: Modo; definicion: string; respuesta: string; origen: "panel" | "archivo" };

const CLAVE_BANCO = "rosco-banco";
const CLAVE_USADAS = "rosco-usadas";

type Banco = { bajado: string; lista: Definicion[] };

export function leerBanco(): Banco | null {
  try {
    const b = JSON.parse(localStorage.getItem(CLAVE_BANCO) || "null");
    return b && Array.isArray(b.lista) ? b : null;
  } catch {
    return null;
  }
}

export function leerUsadas(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(CLAVE_USADAS) || "[]"));
  } catch {
    return new Set();
  }
}

function guardarUsadas(u: Set<string>) {
  localStorage.setItem(CLAVE_USADAS, JSON.stringify([...u]));
}

export function empezarNocheNueva() {
  localStorage.removeItem(CLAVE_USADAS);
}

export type ResultadoDescarga = "ok" | "sin-sesion" | "sin-base" | "sin-conexion";

/** Baja las definiciones activas del panel y las guarda en esta compu. Si falla, queda la copia anterior. */
export async function descargarDefiniciones(): Promise<ResultadoDescarga> {
  try {
    const r = await fetch("/api/definiciones", { cache: "no-store" });
    if (r.status === 401) return "sin-sesion";
    if (r.status === 503) return "sin-base";
    if (!r.ok) return "sin-conexion";
    const datos = (await r.json()) as { lista: Omit<Definicion, "origen">[] };
    const banco: Banco = { bajado: new Date().toISOString(), lista: datos.lista.map((d) => ({ ...d, origen: "panel" })) };
    localStorage.setItem(CLAVE_BANCO, JSON.stringify(banco));
    return "ok";
  } catch {
    return "sin-conexion";
  }
}

/** La definición del archivo fijo para un grupo (los grupos 1 a 6 tienen cada uno su rosco). */
export function definicionDelArchivo(grupo: number, letra: string): Definicion | undefined {
  const rosco = biblicalRoscos.find((r) => r.groupId === grupo) ?? biblicalRoscos[(grupo - 1) % biblicalRoscos.length];
  const q = rosco?.questions.find((x) => x.letter === letra);
  if (!q) return undefined;
  return { id: `archivo-${grupo}-${letra}`, letra, modo: q.contains ? "contiene" : "empieza", definicion: q.question, respuesta: q.answer, origen: "archivo" };
}

/**
 * Elige al azar las 26 definiciones para el rosco de un grupo, sin anotarlas todavía como usadas
 * (así el conductor puede leer la primera antes de arrancar). `apartadas` son ids ya reservados
 * para otros grupos, para que no se repitan.
 */
export function elegirDefiniciones(grupo: number, letras: string[], apartadas: Set<string> = new Set()): Record<string, Definicion> {
  const banco = leerBanco()?.lista ?? [];
  const usadas = leerUsadas();
  const elegidas: Record<string, Definicion> = {};
  for (const letra of letras) {
    const opciones = banco.filter((d) => d.letra === letra && !usadas.has(d.id) && !apartadas.has(d.id));
    if (opciones.length) {
      elegidas[letra] = opciones[Math.floor(Math.random() * opciones.length)];
    } else {
      const f = definicionDelArchivo(grupo, letra);
      if (f) elegidas[letra] = f;
    }
  }
  return elegidas;
}

/** Anota como usadas esta noche las definiciones del panel que salieron en un rosco. */
export function marcarUsadas(preguntas: Record<string, Definicion>) {
  const usadas = leerUsadas();
  Object.values(preguntas).forEach((d) => d.origen === "panel" && usadas.add(d.id));
  guardarUsadas(usadas);
}

/** Elige las 26 definiciones para el rosco de un grupo y anota como usadas las del panel. */
export function obtenerDefiniciones(grupo: number, letras: string[]): Record<string, Definicion> {
  const elegidas = elegirDefiniciones(grupo, letras);
  marcarUsadas(elegidas);
  return elegidas;
}

/** La definición que corresponde mostrar (la elegida al empezar, o la del archivo para partidas viejas). */
export function definicionDe(grupo: number, letra: string, preguntas?: Record<string, Definicion>) {
  return preguntas?.[letra] ?? definicionDelArchivo(grupo, letra);
}
