"use server";
// Rosco · acciones del panel. Cada una revisa primero que tengas la sesión del panel.
import { refresh } from "next/cache";
import { datos } from "@/lib/servidor/datos";
import { claveCorrecta, enPanel, iniciarPanel, salirDelPanel } from "@/lib/servidor/sesion";
import { leerRenglones, validar } from "@/lib/validar";
import type { Modo } from "@/lib/definiciones";

type Resultado = { ok: boolean; mensaje: string };

async function exigirPanel() {
  if (!(await enPanel())) throw new Error("Tu sesión del panel se cerró. Recargá la página y volvé a poner la contraseña.");
}

export async function ingresar(_: unknown, form: FormData): Promise<{ error: string } | null> {
  const clave = String(form.get("clave") ?? "");
  if (!claveCorrecta(clave)) {
    await new Promise((r) => setTimeout(r, 800)); // frena a quien prueba contraseñas al azar
    return { error: "Esa contraseña no es." };
  }
  await iniciarPanel();
  refresh();
  return null;
}

export async function salir() {
  await salirDelPanel();
  refresh();
}

export async function agregar(d: { letra: string; modo: Modo; definicion: string; respuesta: string }): Promise<Resultado> {
  await exigirPanel();
  const r = validar(d);
  if (!r.ok) return { ok: false, mensaje: r.error };
  await datos().crear([r.valor]);
  refresh();
  return { ok: true, mensaje: "Agregada." };
}

export async function editar(id: string, d: { letra: string; modo: Modo; definicion: string; respuesta: string }): Promise<Resultado> {
  await exigirPanel();
  const r = validar(d);
  if (!r.ok) return { ok: false, mensaje: r.error };
  const { letra, modo, definicion, respuesta } = r.valor;
  await datos().editar(id, { letra, modo, definicion, respuesta });
  refresh();
  return { ok: true, mensaje: "Guardada." };
}

export async function alternarActiva(id: string, activa: boolean) {
  await exigirPanel();
  await datos().editar(id, { activa });
  refresh();
}

export async function borrar(id: string) {
  await exigirPanel();
  await datos().borrar(id);
  refresh();
}

/** Cargar varias de una vez: solo entran los renglones sin errores. */
export async function importar(texto: string): Promise<Resultado> {
  await exigirPanel();
  const renglones = leerRenglones(texto);
  const buenos = renglones.flatMap((r) => (r.ok ? [r.valor] : []));
  const malos = renglones.length - buenos.length;
  if (!buenos.length) return { ok: false, mensaje: "No hay renglones para cargar." };
  const n = await datos().crear(buenos);
  refresh();
  return { ok: true, mensaje: `Se cargaron ${n}.${malos ? ` ${malos} renglón(es) con errores quedaron afuera.` : ""}` };
}
