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

/** Clic de madera: un golpecito de ruido filtrado, muy corto. */
function clic(c: AudioContext, frec: number, inicio: number, vol: number) {
  const s = c.createBufferSource();
  s.buffer = bufferDeRuido(c);
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 8;
  f.frequency.value = frec;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, inicio);
  g.gain.exponentialRampToValueAtTime(vol, inicio + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.05);
  s.connect(f).connect(g).connect(c.destination);
  s.start(inicio);
  s.stop(inicio + 0.08);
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

// ---------- Música de fondo mientras se juega ----------
// Un colchón suave de acordes (La menor · Fa · Do · Sol, 4 segundos cada uno) con un bajo que late
// despacio. Va bajito, por debajo del reloj; en los últimos 10 segundos baja más para dejar la tensión.
const ACORDES = [
  [220, 261.63, 329.63], // La menor
  [174.61, 220, 261.63], // Fa
  [196, 261.63, 329.63], // Do
  [196, 246.94, 293.66], // Sol
];
const DUR_ACORDE = 4;
const VOL_FONDO = 0.05;
let fondoSalida: GainNode | null = null;
let fondoTimer: ReturnType<typeof setTimeout> | null = null;
let fondoSiguiente = 0;
let fondoPaso = 0;

function acorde(c: AudioContext, salida: AudioNode, notas: number[], inicio: number) {
  const fin = inicio + DUR_ACORDE + 1.2; // se pisa un poco con el siguiente
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.setValueAtTime(700, inicio);
  f.frequency.linearRampToValueAtTime(1100, inicio + DUR_ACORDE / 2);
  f.frequency.linearRampToValueAtTime(700, fin);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, inicio);
  g.gain.linearRampToValueAtTime(1, inicio + 1);
  g.gain.setValueAtTime(1, inicio + DUR_ACORDE);
  g.gain.linearRampToValueAtTime(0.0001, fin);
  f.connect(g).connect(salida);
  notas.forEach((n) =>
    [-6, 6].forEach((cents) => {
      const o = c.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = n;
      o.detune.value = cents;
      const v = c.createGain();
      v.gain.value = 0.18;
      o.connect(v).connect(f);
      o.start(inicio);
      o.stop(fin + 0.05);
    }),
  );
  // bajo: la nota más grave una octava abajo, latiendo cada 2 segundos
  for (let k = 0; k < DUR_ACORDE; k += 2) {
    const o = c.createOscillator();
    const v = c.createGain();
    o.type = "sine";
    o.frequency.value = notas[0] / 2;
    v.gain.setValueAtTime(0.0001, inicio + k);
    v.gain.exponentialRampToValueAtTime(0.9, inicio + k + 0.05);
    v.gain.exponentialRampToValueAtTime(0.0001, inicio + k + 1.6);
    o.connect(v).connect(salida);
    o.start(inicio + k);
    o.stop(inicio + k + 1.7);
  }
}

function programarFondo() {
  const c = ctx;
  if (!c || !fondoSalida) return;
  while (fondoSiguiente < c.currentTime + 1.5) {
    acorde(c, fondoSalida, ACORDES[fondoPaso % ACORDES.length], fondoSiguiente);
    fondoSiguiente += DUR_ACORDE;
    fondoPaso++;
  }
  fondoTimer = setTimeout(programarFondo, 500);
}

export const fondo = {
  /** Arranca la música (si ya suena, solo la vuelve a su volumen normal). */
  iniciar() {
    const c = audio();
    if (!c) return;
    if (fondoSalida) {
      fondoSalida.gain.setTargetAtTime(VOL_FONDO, c.currentTime, 0.4);
      return;
    }
    fondoSalida = c.createGain();
    fondoSalida.gain.setValueAtTime(0.0001, c.currentTime);
    fondoSalida.gain.setTargetAtTime(VOL_FONDO, c.currentTime, 0.6);
    fondoSalida.connect(c.destination);
    fondoSiguiente = c.currentTime + 0.05;
    fondoPaso = 0;
    programarFondo();
  },
  /** Baja la música para los últimos segundos. */
  bajar() {
    if (ctx && fondoSalida) fondoSalida.gain.setTargetAtTime(VOL_FONDO * 0.35, ctx.currentTime, 0.5);
  },
  /** La apaga con un fundido corto. */
  parar() {
    if (fondoTimer) clearTimeout(fondoTimer);
    fondoTimer = null;
    const salida = fondoSalida;
    fondoSalida = null;
    if (!ctx || !salida) return;
    salida.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25);
    setTimeout(() => salida.disconnect(), 2500);
  },
};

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
  /** Incorrecta: las mismas campanitas de vidrio que la correcta, pero bajando y desafinadas
   *  (un salto de tritono, el intervalo que suena "mal"). */
  incorrecta() {
    const c = audio();
    if (!c) return;
    const t = c.currentTime;
    campana(c, 523.25, t, 0.22, 0.9); // Do 5 (una octava más grave que antes)
    campana(c, 370, t + 0.13, 0.24, 1.2); // Fa# 4
  },
  /** Pasapalabra: whoosh. */
  pasa() {
    const c = audio();
    if (!c) return;
    soplido(c, c.currentTime, 0.5, 350, 3200, 0.35);
  },
  /**
   * El reloj, una vez por segundo (`quedan` = segundos que faltan).
   * Más de 10: tic-tac de madera, bajito. Últimos 10: pulso con golpe grave y un pitido que sube
   * de tono y de volumen; en los últimos 5 late dos veces por segundo.
   */
  reloj(quedan: number) {
    const c = audio();
    if (!c) return;
    const t = c.currentTime;
    if (quedan > 10) {
      clic(c, quedan % 2 ? 2200 : 1700, t, 0.09);
      return;
    }
    if (quedan === 10) fondo.bajar();
    const avance = (10 - quedan) / 9; // 0 con 10 segundos, 1 con 1 segundo
    const frec = 660 * Math.pow(2, avance); // sube una octava
    const vol = 0.07 + avance * 0.08;
    const pulso = (inicio: number, fuerza: number) => {
      tono(c, 90, inicio, 0.16, 0.32 * fuerza, "sine", 55);
      tono(c, frec, inicio, 0.12, vol * fuerza, "triangle");
    };
    pulso(t, 1);
    if (quedan <= 5) pulso(t + 0.5, 0.7);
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
