// Rosco · sesión del panel con cookie firmada (mismo patrón que la votación en cv-web).
// La contraseña está en la variable de entorno JCV_PANEL_CLAVE; nunca en el repo.
import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_PANEL = "rosco_panel"; // organizador con la contraseña (dura 12 horas)
const produccion = process.env.NODE_ENV === "production";

function clave(): string {
  const propia = process.env.JCV_SECRETO;
  if (propia) return propia;
  const panel = process.env.JCV_PANEL_CLAVE;
  if (panel) return createHash("sha256").update(`jcv-rosco:${panel}`).digest("hex");
  if (!produccion) return "solo-para-desarrollo";
  throw new Error("Rosco: falta JCV_PANEL_CLAVE en las variables de entorno.");
}

function firmar(valor: string) {
  return createHmac("sha256", clave()).update(valor).digest("base64url");
}

function crearToken(datos: string, segundos: number) {
  const cuerpo = `${datos}.${Date.now() + segundos * 1000}`;
  return `${cuerpo}.${firmar(cuerpo)}`;
}

function leerToken(token: string | undefined): string | null {
  if (!token) return null;
  const i = token.lastIndexOf(".");
  if (i < 0) return null;
  const cuerpo = token.slice(0, i);
  const firma = Buffer.from(token.slice(i + 1));
  const esperada = Buffer.from(firmar(cuerpo));
  if (firma.length !== esperada.length || !timingSafeEqual(firma, esperada)) return null;
  const j = cuerpo.lastIndexOf(".");
  if (Number(cuerpo.slice(j + 1)) < Date.now()) return null;
  return cuerpo.slice(0, j);
}

const opciones = (segundos: number) => ({ httpOnly: true, secure: produccion, sameSite: "lax" as const, path: "/", maxAge: segundos });

export function claveDelPanelConfigurada() {
  return Boolean(process.env.JCV_PANEL_CLAVE) || !produccion;
}

/** Compara la contraseña sin dar pistas por el tiempo que tarda. En desarrollo sin variable, la clave es "prueba". */
export function claveCorrecta(intento: string) {
  const real = process.env.JCV_PANEL_CLAVE || (produccion ? null : "prueba");
  if (!real) return false;
  const a = createHash("sha256").update(intento).digest();
  const b = createHash("sha256").update(real).digest();
  return timingSafeEqual(a, b);
}
export async function iniciarPanel() {
  (await cookies()).set(COOKIE_PANEL, crearToken("panel", 12 * 3600), opciones(12 * 3600));
}
export async function enPanel(): Promise<boolean> {
  return leerToken((await cookies()).get(COOKIE_PANEL)?.value) === "panel";
}
export async function salirDelPanel() {
  (await cookies()).set(COOKIE_PANEL, "", opciones(0));
}
