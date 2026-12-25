/** Short synthesised cues, so they need no audio files. */

let context: AudioContext | null = null;

/** Must first run after a tap, because mobile browsers block sound until then. */
export function unlockSfx() {
  try {
    context ??= new AudioContext();
    if (context.state !== 'running') void context.resume().catch(() => {});
  } catch {
    // The game works without sound.
  }
}

interface Tone {
  from: number;
  to?: number;
  at?: number;
  length: number;
  volume?: number;
  type?: OscillatorType;
}

function play(tones: Tone[]) {
  unlockSfx();
  if (context?.state !== 'running') return;
  for (const { from, to = from, at = 0, length, volume = 0.15, type = 'sine' } of tones) {
    const start = context.currentTime + at;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + length + 0.02);
  }
}

export const sfx = {
  /** A lump of clay landing on the wheel. */
  slap: () => play([{ from: 170, to: 70, length: 0.14, volume: 0.25 }]),
  keep: () =>
    play([
      { from: 587, length: 0.22, type: 'triangle' },
      { from: 880, at: 0.1, length: 0.4, type: 'triangle' },
    ]),
  dip: () =>
    play([
      { from: 260, to: 520, length: 0.12, volume: 0.12 },
      { from: 330, to: 640, at: 0.09, length: 0.12, volume: 0.08 },
    ]),
  sell: () => play([988, 1319].map((from, i) => ({ from, at: i * 0.08, length: 0.3, volume: 0.1, type: 'square' as const }))),
  night: () => play([440, 349, 262].map((from, i) => ({ from, at: i * 0.22, length: 0.5, volume: 0.1 }))),
  collapse: () =>
    play([
      { from: 210, to: 60, length: 0.5, volume: 0.25 },
      { from: 120, to: 45, at: 0.18, length: 0.5, volume: 0.25, type: 'triangle' },
    ]),
};
