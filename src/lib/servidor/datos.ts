// Rosco · dónde se guardan las definiciones del panel.
// - Con JCV_DATABASE_URL (la misma base Postgres de Supabase que usa la votación; también sirven
//   POSTGRES_URL o DATABASE_URL): tabla `rosco_definiciones`, que se crea sola la primera vez.
// - Sin base, en `npm run dev`: archivo de prueba .rosco-datos/prueba.json (fuera de git).
// - Sin base en la web publicada: el panel avisa que falta conectarla y el juego usa el archivo fijo.
import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import type { Modo } from "@/lib/definiciones";

export type FilaDefinicion = { id: string; letra: string; modo: Modo; definicion: string; respuesta: string; activa: boolean; creada: string; actualizada: string };
import type { NuevaDefinicion } from "@/lib/validar";
type Cambios = Partial<Pick<FilaDefinicion, "letra" | "modo" | "definicion" | "respuesta" | "activa">>;

type Datos = {
  listar(): Promise<FilaDefinicion[]>;
  crear(nuevas: NuevaDefinicion[]): Promise<number>;
  editar(id: string, cambios: Cambios): Promise<void>;
  borrar(id: string): Promise<void>;
};

const URL_BASE = process.env.JCV_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
const produccion = process.env.NODE_ENV === "production";

export const usaDatosDePrueba = !URL_BASE;
export const datosListos = Boolean(URL_BASE) || !produccion;

// RLS ("seguridad por filas") encendida y sin permisos: la clave pública de Supabase no puede leer
// la tabla (así nadie ve las respuestas). El servidor entra con el usuario dueño y no le afecta.
const ESQUEMA = `
create table if not exists rosco_definiciones (
  id uuid primary key default gen_random_uuid(),
  letra text not null check (letra ~ '^[A-Z]$'),
  modo text not null check (modo in ('empieza', 'contiene')),
  definicion text not null,
  respuesta text not null,
  activa boolean not null default true,
  creada timestamptz not null default now(),
  actualizada timestamptz not null default now()
);
create index if not exists rosco_definiciones_letra on rosco_definiciones (letra);
alter table rosco_definiciones enable row level security;
`;

const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString());
const aFila = (f: Record<string, unknown>): FilaDefinicion => ({
  id: String(f.id),
  letra: String(f.letra),
  modo: f.modo === "contiene" ? "contiene" : "empieza",
  definicion: String(f.definicion),
  respuesta: String(f.respuesta),
  activa: Boolean(f.activa),
  creada: iso(f.creada),
  actualizada: iso(f.actualizada),
});

function datosSql(url: string): Datos {
  const local = /localhost|127\.0\.0\.1/.test(url);
  // prepare: false para que funcione también con el "pooler" de Supabase.
  const sql = postgres(url, { ssl: local ? false : "require", max: 3, prepare: false, idle_timeout: 20 });
  let listo: Promise<unknown> | null = null;
  const preparar = () => (listo ??= sql.unsafe(ESQUEMA).catch((e) => ((listo = null), Promise.reject(e))));
  return {
    async listar() {
      await preparar();
      return (await sql`select * from rosco_definiciones order by letra, creada`).map(aFila);
    },
    async crear(nuevas) {
      await preparar();
      if (!nuevas.length) return 0;
      const filas = nuevas.map((n) => ({ letra: n.letra, modo: n.modo, definicion: n.definicion, respuesta: n.respuesta, activa: n.activa ?? true }));
      await sql`insert into rosco_definiciones ${sql(filas, "letra", "modo", "definicion", "respuesta", "activa")}`;
      return filas.length;
    },
    async editar(id, c) {
      await preparar();
      const campos = Object.fromEntries(Object.entries(c).filter(([, v]) => v !== undefined));
      if (!Object.keys(campos).length) return;
      await sql`update rosco_definiciones set ${sql(campos)}, actualizada = now() where id = ${id}`;
    },
    async borrar(id) {
      await preparar();
      await sql`delete from rosco_definiciones where id = ${id}`;
    },
  };
}

const RUTA = path.join(process.cwd(), ".rosco-datos", "prueba.json");
let cola: Promise<unknown> = Promise.resolve();
async function leerArchivo(): Promise<FilaDefinicion[]> {
  try {
    return JSON.parse(await fs.readFile(RUTA, "utf8")) as FilaDefinicion[];
  } catch {
    return [];
  }
}
function cambiarArchivo<T>(fn: (l: FilaDefinicion[]) => T): Promise<T> {
  const p = cola.then(async () => {
    const l = await leerArchivo();
    const r = fn(l);
    await fs.mkdir(path.dirname(RUTA), { recursive: true });
    await fs.writeFile(RUTA, JSON.stringify(l, null, 2));
    return r;
  });
  cola = p.catch(() => {});
  return p;
}
const datosArchivo: Datos = {
  listar: async () => (await leerArchivo()).sort((a, b) => a.letra.localeCompare(b.letra) || a.creada.localeCompare(b.creada)),
  crear: (nuevas) =>
    cambiarArchivo((l) => {
      const ahora = new Date().toISOString();
      nuevas.forEach((n) => l.push({ id: randomUUID(), activa: true, ...n, creada: ahora, actualizada: ahora }));
      return nuevas.length;
    }),
  editar: (id, c) =>
    cambiarArchivo((l) => {
      const f = l.find((x) => x.id === id);
      if (f) Object.assign(f, Object.fromEntries(Object.entries(c).filter(([, v]) => v !== undefined)), { actualizada: new Date().toISOString() });
    }),
  borrar: (id) =>
    cambiarArchivo((l) => {
      const i = l.findIndex((x) => x.id === id);
      if (i >= 0) l.splice(i, 1);
    }),
};

const global = globalThis as unknown as { __roscoDatos?: Datos };
export function datos(): Datos {
  if (!datosListos) throw new Error("Rosco: falta configurar la base de datos (JCV_DATABASE_URL).");
  return (global.__roscoDatos ??= URL_BASE ? datosSql(URL_BASE) : datosArchivo);
}
