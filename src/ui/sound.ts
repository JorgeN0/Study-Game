/**
 * WebAudio sound effects, synthesized (no audio files).
 * The AudioContext is created only after the first user interaction.
 */
let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(m: boolean): void {
  muted = m;
}

/** Call from a user-gesture handler (click/keydown). Safe to call repeatedly. */
export function unlockAudio(): void {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

function tone(freq: number, at: number, dur: number, type: OscillatorType, peak: number, slideTo?: number): void {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function play(fn: () => void): void {
  if (muted || !ctx) return;
  try {
    fn();
  } catch {
    /* audio is optional */
  }
}

export const sfx = {
  /** Short rising chime; pitch climbs a little with the multiplier. */
  correct(mult = 1) {
    const base = 587 * Math.pow(2, (mult - 1) / 12 * 2);
    play(() => {
      tone(base, 0, 0.12, 'sine', 0.18);
      tone(base * 1.5, 0.07, 0.18, 'sine', 0.16);
    });
  },
  /** Soft low tone. */
  wrong() {
    play(() => tone(220, 0, 0.28, 'triangle', 0.12, 165));
  },
  milestone() {
    play(() => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.22, 'sine', 0.15)));
  },
  unlock() {
    play(() => [784, 988, 1175].forEach((f, i) => tone(f, i * 0.09, 0.3, 'triangle', 0.12)));
  },
  /** Gentle chime when a block or break ends. */
  bell() {
    play(() => {
      tone(880, 0, 0.9, 'sine', 0.14);
      tone(1320, 0.02, 0.7, 'sine', 0.06);
    });
  },
};
