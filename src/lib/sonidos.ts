// Sonidos del rosco. Se arman en el momento con el sintetizador del navegador (Web Audio):
// no hay archivos de audio, así que no hay licencias que cuidar ni nada que bajar.
// Se silencian con la tecla M o el botón del parlante; la elección queda guardada en esta compu.

const CLAVE = "rosco-silencio";
let ctx: AudioContext | null = null;
let ruido: AudioBuffer | null = null;

export function silenciado() {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(CLAVE) === "1";
}
export function setSilenciado(v: boolean) {
  localStorage.setItem(CLAVE, v ? "1" : "0");
}

function audio(): AudioContext | null {
  if (typeof window === "undefined" || silenciado()) return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function bufferDeRuido(c: AudioContext) {
  if (!ruido) {
    ruido = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return ruido;
}

/** Un tono con subida rápida y caída exponencial. */
function tono(c: AudioContext, frec: number, inicio: number, dur: number, vol: number, tipo: OscillatorType = "sine", hasta?: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(frec, inicio);
  if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, inicio + dur);
  g.gain.setValueAtTime(0.0001, inicio);
  g.gain.exponentialRampToValueAtTime(vol, inicio + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
  o.connect(g).connect(c.destination);
  o.start(inicio);
  o.stop(inicio + dur + 0.05);
}

/** Campanita de vidrio: fundamental + parciales inarmónicos que se apagan rápido. */
function campana(c: AudioContext, frec: number, inicio: number, vol = 0.18, dur = 1.1) {
  tono(c, frec, inicio, dur, vol);
  tono(c, frec * 2.76, inicio, dur * 0.5, vol * 0.35);
  tono(c, frec * 5.4, inicio, dur * 0.25, vol * 0.15);
}

/** Chicharra: dos ondas apenas desafinadas (eso le da el "zumbido"), con filtro para que no lastime. */
function chicharra(c: AudioContext, frec: number, inicio: number, dur: number, vol: number, tipo: OscillatorType = "square", corte = 1400) {
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = corte;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, inicio);
  g.gain.exponentialRampToValueAtTime(vol, inicio + 0.01);
  g.gain.setValueAtTime(vol, inicio + dur - 0.08);
  g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
  f.connect(g).connect(c.destination);
  [frec, frec * 1.015, frec * 2.003].forEach((fr) => {
    const o = c.createOscillator();
    o.type = tipo;
    o.frequency.value = fr;
    o.connect(f);
    o.start(inicio);
    o.stop(inicio + dur + 0.05);
  });
}

/** Barrido: nota de sintetizador que se desliza hacia arriba, con un filtro que se va abriendo. */
function barrido(c: AudioContext, desde: number, hasta: number, inicio: number, dur: number, vol: number) {
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.Q.value = 6;
  f.frequency.setValueAtTime(600, inicio);
  f.frequency.exponentialRampToValueAtTime(5000, inicio + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, inicio);
  g.gain.exponentialRampToValueAtTime(vol, inicio + 0.02);
  g.gain.setValueAtTime(vol, inicio + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
  f.connect(g).connect(c.destination);
  [1, 1.007].forEach((k) => {
    const o = c.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(desde * k, inicio);
    o.frequency.exponentialRampToValueAtTime(hasta * k, inicio + dur);
    o.connect(f);
    o.start(inicio);
    o.stop(inicio + dur + 0.05);
  });
}

function soplido(c: AudioContext, inicio: number, dur: number, desde: number, hasta: number, vol: number) {
  const s = c.createBufferSource();
  s.buffer = bufferDeRuido(c);
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(desde, inicio);
  f.frequency.exponentialRampToValueAtTime(hasta, inicio + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, inicio);
  g.gain.exponentialRampToValueAtTime(vol, inicio + dur * 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
  s.connect(f).connect(g).connect(c.destination);
  s.start(inicio);
  s.stop(inicio + dur + 0.05);
}

export const sonidos = {
  /** Correcta: campanita de vidrio que sube. */
  correcta() {
    const c = audio();
    if (!c) return;
    const t = c.currentTime;
    campana(c, 1318.5, t); // Mi 6
    campana(c, 1760, t + 0.09); // La 6
    campana(c, 2637, t + 0.18, 0.14); // Mi 7
  },
  /** Incorrecta: chicharra grave y larga, estilo concurso de TV. */
  incorrecta() {
    const c = audio();
    if (!c) return;
    const t = c.currentTime;
    chicharra(c, 98, t, 0.75, 0.22, "sawtooth", 900);
  },
  /** Pasapalabra: barrido de sintetizador que sube rápido y cierra con un brillo, estilo concurso de TV. */
  pasa() {
    const c = audio();
    if (!c) return;
    const t = c.currentTime;
    barrido(c, 330, 1320, t, 0.32, 0.12);
    campana(c, 1760, t + 0.26, 0.12, 0.6);
  },
  /** Tic suave de los últimos 10 segundos. */
  tic() {
    const c = audio();
    if (!c) return;
    tono(c, 1900, c.currentTime, 0.05, 0.06, "sine");
  },
  /** Gong al terminar el tiempo. */
  gong() {
    const c = audio();
    if (!c) return;
    const t = c.currentTime;
    [
      [98, 0.45, 3.2],
      [196.5, 0.2, 2.6],
      [270, 0.16, 2.2],
      [528, 0.07, 1.6],
      [790, 0.04, 1.2],
    ].forEach(([f, v, d]) => tono(c, f, t, d, v));
  },
  /** Festejo para el ganador: acorde de campanitas que sube y destellos. */
  festejo() {
    const c = audio();
    if (!c) return;
    const t = c.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093].forEach((f, i) => campana(c, f, t + i * 0.11, 0.16, 1.6));
    for (let i = 0; i < 14; i++) campana(c, 2400 + Math.random() * 2400, t + 0.8 + Math.random() * 1.4, 0.05, 0.4);
    soplido(c, t + 0.7, 1.2, 800, 6000, 0.08);
  },
};
