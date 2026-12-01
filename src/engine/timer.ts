/**
 * Block timer as a pure state machine. Time is passed in, so it can be tested
 * and survives tab throttling (remaining time comes from timestamps, not ticks).
 *
 *   idle ──start──▶ block ──0:00 or skip──▶ summary ──startBreak──▶ break ──0:00 or skip──▶ idle
 */
import { BLOCK_MS, LONG_BREAK_EVERY, LONG_BREAK_MS, SHORT_BREAK_MS } from './config';

export type Countdown = {
  durationMs: number;
  /** Time already used before the current run segment. */
  usedMs: number;
  /** When the current run segment started; null while paused. */
  runningSince: number | null;
};

export type TimerState =
  | { phase: 'idle' }
  | { phase: 'block'; cd: Countdown }
  | { phase: 'summary'; completed: boolean; longBreak: boolean }
  | { phase: 'break'; cd: Countdown; long: boolean };

export const idle: TimerState = { phase: 'idle' };

const startCd = (durationMs: number, now: number): Countdown => ({ durationMs, usedMs: 0, runningSince: now });

export function remainingMs(cd: Countdown, now: number): number {
  const used = cd.usedMs + (cd.runningSince === null ? 0 : now - cd.runningSince);
  return Math.max(0, cd.durationMs - used);
}

export function isPaused(s: TimerState): boolean {
  return (s.phase === 'block' || s.phase === 'break') && s.cd.runningSince === null;
}

export function startBlock(now: number, durationMs = BLOCK_MS): TimerState {
  return { phase: 'block', cd: startCd(durationMs, now) };
}

export function pause(s: TimerState, now: number): TimerState {
  if ((s.phase !== 'block' && s.phase !== 'break') || s.cd.runningSince === null) return s;
  return { ...s, cd: { ...s.cd, usedMs: s.cd.usedMs + (now - s.cd.runningSince), runningSince: null } };
}

export function resume(s: TimerState, now: number): TimerState {
  if ((s.phase !== 'block' && s.phase !== 'break') || s.cd.runningSince !== null) return s;
  return { ...s, cd: { ...s.cd, runningSince: now } };
}

/**
 * End the block. `completedBefore` is the number of blocks completed before this one;
 * a skipped block does not count and does not advance the long-break cycle.
 */
export function endBlock(s: TimerState, completed: boolean, completedBefore: number, longEvery = LONG_BREAK_EVERY): TimerState {
  if (s.phase !== 'block') return s;
  const total = completedBefore + (completed ? 1 : 0);
  return { phase: 'summary', completed, longBreak: completed && total > 0 && total % longEvery === 0 };
}

export function startBreak(s: TimerState, now: number): TimerState {
  if (s.phase !== 'summary') return s;
  return { phase: 'break', long: s.longBreak, cd: startCd(s.longBreak ? LONG_BREAK_MS : SHORT_BREAK_MS, now) };
}

export function endBreak(s: TimerState): TimerState {
  return s.phase === 'break' ? idle : s;
}

/** True when the running countdown has reached 0. */
export function expired(s: TimerState, now: number): boolean {
  return (s.phase === 'block' || s.phase === 'break') && remainingMs(s.cd, now) === 0;
}

export function sanitizeTimer(raw: unknown): TimerState {
  if (!raw || typeof raw !== 'object') return idle;
  const r = raw as Record<string, unknown>;
  const cdOk = (c: unknown): c is Countdown => {
    if (!c || typeof c !== 'object') return false;
    const x = c as Record<string, unknown>;
    return (
      typeof x.durationMs === 'number' &&
      typeof x.usedMs === 'number' &&
      (x.runningSince === null || typeof x.runningSince === 'number')
    );
  };
  if (r.phase === 'block' && cdOk(r.cd)) return { phase: 'block', cd: r.cd };
  if (r.phase === 'break' && cdOk(r.cd)) return { phase: 'break', cd: r.cd, long: r.long === true };
  if (r.phase === 'summary')
    return { phase: 'summary', completed: r.completed === true, longBreak: r.longBreak === true };
  return idle;
}

export function formatMs(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
