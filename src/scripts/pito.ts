/**
 * La corneta de aire de la mula, hecha con Web Audio. No hay archivo de sonido
 * y nada suena solo: el audio se crea la primera vez que la persona oprime.
 */
const DURA = 0.8;
/** Tres trompetas graves que casi afinan entre sí, como las del techo de una mula. */
const NOTAS = [174.6, 219, 263.5];
const VOLUMEN = 0.16;

export const hayAudio = 'AudioContext' in window;

let audio: AudioContext | null = null;
let salida: GainNode | null = null;

export function pitar() {
  audio ??= new AudioContext();
  void audio.resume();
  const t = audio.currentTime + 0.02;

  // Si todavía suena el pito anterior, se corta suave para que no se amontonen.
  salida?.gain.cancelScheduledValues(t);
  salida?.gain.setTargetAtTime(0, t, 0.015);

  salida = audio.createGain();
  salida.gain.setValueAtTime(0, t);
  salida.gain.linearRampToValueAtTime(VOLUMEN, t + 0.05);
  salida.gain.setValueAtTime(VOLUMEN, t + DURA - 0.22);
  salida.gain.exponentialRampToValueAtTime(0.0001, t + DURA);

  // El filtro le quita lo chillón y se abre cuando entra el aire.
  const tubo = audio.createBiquadFilter();
  tubo.type = 'lowpass';
  tubo.frequency.setValueAtTime(420, t);
  tubo.frequency.linearRampToValueAtTime(1500, t + 0.12);
  tubo.connect(salida).connect(audio.destination);

  for (const nota of NOTAS)
    for (const desafine of [-5, 6]) {
      const o = audio.createOscillator();
      o.type = 'sawtooth';
      o.detune.value = desafine;
      // La presión sube y baja: la nota entra un poco abajo y se cae al soltar.
      o.frequency.setValueAtTime(nota * 0.93, t);
      o.frequency.linearRampToValueAtTime(nota, t + 0.09);
      o.frequency.setValueAtTime(nota, t + DURA - 0.2);
      o.frequency.linearRampToValueAtTime(nota * 0.94, t + DURA);
      const parte = audio.createGain();
      parte.gain.value = 1 / (NOTAS.length * 2);
      o.connect(parte).connect(tubo);
      o.start(t);
      o.stop(t + DURA);
    }
}
