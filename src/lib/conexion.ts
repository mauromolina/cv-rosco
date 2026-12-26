// Cómo se hablan el proyector y el celular del conductor.
//
// - Siempre: BroadcastChannel. Es un "canal" del navegador entre pestañas/ventanas de la MISMA compu.
//   No usa internet: es el plan B si se cae el Wi-Fi (proyector en una ventana, conductor en otra).
// - Si están las variables de Supabase: además, Supabase Realtime (un canal de mensajes por internet),
//   para que el conductor use su celular. Cada partida tiene un código de sala; solo quien lo sabe se conecta.
//
// La compu del proyector es la "dueña" del juego: el conductor solo manda órdenes y muestra lo que recibe.
import type { EstadoLetra } from "./juego";
import type { Modo } from "./definiciones";

export type Orden = "correcta" | "incorrecta" | "pasa" | "iniciar-pausa" | "deshacer" | "siguiente-grupo" | "ganador" | "pedir-estado";

export type EstadoParaConductor = {
  grupo: string;
  grupoId: number;
  tiempo: number;
  activo: boolean;
  pausado: boolean;
  completo: boolean;
  letras: Record<string, EstadoLetra>;
  letra: string;
  modo: Modo;
  definicion: string;
  respuesta: string;
  puedeDeshacer: boolean;
  correctas: number;
  incorrectas: number;
  pasadas: number;
  todosTerminaron: boolean;
  mostrandoGanador: boolean;
};

type Cuerpo = { de: "proyector"; tipo: "estado"; estado: EstadoParaConductor } | { de: "conductor"; tipo: "orden"; orden: Orden };
export type Mensaje = Cuerpo & { id: string };

// Se limpian espacios y saltos de línea: si al pegar la clave en Vercel se cuela un "Enter",
// la conexión del celular falla sin avisar.
const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
const SUPABASE_CLAVE = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
export const supabaseConfigurado = Boolean(SUPABASE_URL && SUPABASE_CLAVE);

/** Código de sala: 4 letras fáciles de dictar (sin I ni O, que se confunden con números). */
export function codigoNuevo() {
  const letras = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  return Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => letras[n % letras.length]).join("");
}

export type Conexion = { enviar: (m: Cuerpo) => void; cerrar: () => void };

export function conectar(sala: string | null, alRecibir: (m: Mensaje) => void, alCambiarRed?: (enLinea: boolean) => void): Conexion {
  const vistos: string[] = [];
  const recibir = (m: Mensaje) => {
    if (!m || !m.id || vistos.includes(m.id)) return; // el mismo mensaje puede llegar por los dos caminos
    vistos.push(m.id);
    if (vistos.length > 200) vistos.shift();
    alRecibir(m);
  };

  const bc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("jcv-rosco") : null;
  if (bc) bc.onmessage = (e) => recibir(e.data as Mensaje);

  let canal: import("@supabase/supabase-js").RealtimeChannel | null = null;
  let cerrado = false;
  if (sala && supabaseConfigurado) {
    void import("@supabase/supabase-js").then(({ createClient }) => {
      if (cerrado) return;
      const sb = createClient(SUPABASE_URL, SUPABASE_CLAVE, { auth: { persistSession: false } });
      const ch = sb.channel(`rosco-${sala}`, { config: { broadcast: { self: false } } });
      ch.on("broadcast", { event: "m" }, ({ payload }) => recibir(payload as Mensaje)).subscribe((estado) => alCambiarRed?.(estado === "SUBSCRIBED"));
      canal = ch;
    });
  }

  return {
    enviar(m) {
      const completo: Mensaje = { ...m, id: crypto.randomUUID() };
      vistos.push(completo.id);
      bc?.postMessage(completo);
      void canal?.send({ type: "broadcast", event: "m", payload: completo });
    },
    cerrar() {
      cerrado = true;
      bc?.close();
      void canal?.unsubscribe();
    },
  };
}
