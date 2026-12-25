// Rosco · revisar lo que se carga en el panel (se usa en el navegador para avisar y en el servidor para guardar).
import type { Modo } from "./definiciones";

export type NuevaDefinicion = { letra: string; modo: Modo; definicion: string; respuesta: string; activa?: boolean };

const sinTildes = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();

export function leerModo(t: string): Modo | null {
  const m = sinTildes(t.trim());
  if (["EMPIEZA", "EMPIEZA CON", "COMIENZA", "COMIENZA CON", "E"].includes(m)) return "empieza";
  if (["CONTIENE", "CONTIENE LA", "C"].includes(m)) return "contiene";
  return null;
}

/** Revisa y limpia una definición. Devuelve un error en español si algo no está bien. */
export function validar(d: { letra?: unknown; modo?: unknown; definicion?: unknown; respuesta?: unknown; activa?: boolean }): { ok: true; valor: NuevaDefinicion } | { ok: false; error: string } {
  const letra = sinTildes(String(d.letra ?? "").trim());
  const modo = d.modo === "contiene" || d.modo === "empieza" ? d.modo : leerModo(String(d.modo ?? ""));
  const definicion = String(d.definicion ?? "").replace(/\s+/g, " ").trim();
  const respuesta = String(d.respuesta ?? "").replace(/\s+/g, " ").trim();
  if (!/^[A-Z]$/.test(letra)) return { ok: false, error: "La letra tiene que ser una sola, de la A a la Z." };
  if (!modo) return { ok: false, error: "El modo tiene que ser «empieza» o «contiene»." };
  if (definicion.length < 3) return { ok: false, error: "Falta la definición." };
  if (definicion.length > 300) return { ok: false, error: "La definición es muy larga (máximo 300 caracteres)." };
  if (!respuesta) return { ok: false, error: "Falta la respuesta." };
  if (respuesta.length > 80) return { ok: false, error: "La respuesta es muy larga (máximo 80 caracteres)." };
  return { ok: true, valor: { letra, modo, definicion, respuesta, activa: d.activa ?? true } };
}

/** Aviso (no bloquea): la respuesta no empieza con la letra, o no la contiene. */
export function avisoRespuesta(letra: string, modo: Modo, respuesta: string): string | null {
  const r = sinTildes(respuesta);
  if (!r || !letra) return null;
  if (modo === "empieza" && !r.startsWith(letra)) return `Ojo: «${respuesta}» no empieza con ${letra}.`;
  if (modo === "contiene" && !r.includes(letra)) return `Ojo: «${respuesta}» no tiene la ${letra}.`;
  return null;
}

export type Renglon = { n: number; texto: string } & ({ ok: true; valor: NuevaDefinicion; aviso: string | null } | { ok: false; error: string });

/**
 * Lee renglones "letra · modo · definición · respuesta".
 * Sirven como separador: el punto del medio (·), la barra (|) o el tabulador (al pegar de una planilla).
 */
export function leerRenglones(texto: string): Renglon[] {
  return texto
    .split(/\r?\n/)
    .map((t, i) => ({ t: t.trim(), n: i + 1 }))
    .filter((x) => x.t)
    .map(({ t, n }) => {
      const partes = t.split(/\s*[·|\t]\s*/);
      if (partes.length < 4) return { n, texto: t, ok: false as const, error: "Faltan partes: tiene que ser letra · modo · definición · respuesta." };
      const [letra, modo, ...resto] = partes;
      const respuesta = resto.pop()!;
      const r = validar({ letra, modo, definicion: resto.join(" · "), respuesta });
      return r.ok ? { n, texto: t, ok: true as const, valor: r.valor, aviso: avisoRespuesta(r.valor.letra, r.valor.modo, r.valor.respuesta) } : { n, texto: t, ok: false as const, error: r.error };
    });
}
