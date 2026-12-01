/** One-line explanations for each step. Short, plain, never scolding. */
import {
  INPUT_NAMES,
  action,
  inputValue,
  nextState,
  type AsyncSignal,
  type Bit,
  type FFType,
  type Inputs,
  type WaveEvent,
} from './solve';

export function sigName(signal: AsyncSignal): string {
  return signal === 'CLR' ? 'CLR′' : 'PRE′';
}

export function describeInputs(type: FFType, inputs: Inputs): string {
  return INPUT_NAMES[type].map((n) => `${n}=${inputValue(inputs, n)}`).join(', ');
}

/** "T is an instruction, not a value" — added when reading T as a value gives the wrong answer. */
function tHint(type: FFType, inputs: Inputs, result: Bit): string {
  return type === 'T' && inputValue(inputs, 'T') !== result ? ' (T is an instruction, not a value.)' : '';
}

/** Rule Rush / Tick Chain: one tick from q. */
export function explainTick(type: FFType, q: Bit, inputs: Inputs): string {
  const r = nextState(type, q, inputs);
  const ins = describeInputs(type, inputs);
  const hint = tHint(type, inputs, r);
  switch (action(type, inputs)) {
    case 'copy':
      return `D flip-flop copies D: D=${r}, so q★ = ${r}.`;
    case 'keep':
      return type === 'T'
        ? `T=0 means keep: q stays ${q}.${hint}`
        : `${type} with ${ins} keeps: q stays ${q}.`;
    case 'toggle':
      return type === 'T'
        ? `T=1 means toggle: q was ${q}, so q★ = ${r}.${hint}`
        : `${type} with ${ins} toggles: q was ${q}, so q★ = ${r}.`;
    case 'set':
      return `${type} with ${ins} sets: q★ = 1.`;
    case 'reset':
      return `${type} with ${ins} resets: q★ = 0.`;
  }
}

function edgeOutcome(type: FFType, q: Bit, inputs: Inputs): string {
  const r = nextState(type, q, inputs);
  switch (action(type, inputs)) {
    case 'copy':
      return `so Q copies D: Q = ${r}`;
    case 'keep':
      return `so Q keeps its value: Q stays ${q}`;
    case 'toggle':
      return `so Q toggles from ${q} to ${r}`;
    case 'set':
      return 'so Q is set to 1';
    case 'reset':
      return 'so Q is reset to 0';
  }
}

/** Waveform / Clear Boss: one step per event. */
export function explainWaveEvent(type: FFType, ev: WaveEvent, inputs: Inputs[]): string {
  if (ev.kind === 'async') {
    return `${sigName(ev.signal)} went low, so Q is forced to ${ev.q} right away — no clock edge needed.`;
  }
  if (ev.forcedBy) {
    return `${sigName(ev.forcedBy)} was 0 at edge ${ev.k}, so Q is forced to ${ev.q}. The clock is ignored.`;
  }
  const ins = inputs[ev.k - 1] as Inputs;
  const body = `read the inputs just before the clock drops: ${describeInputs(type, ins)}, ${edgeOutcome(type, ev.qBefore, ins)}.`;
  const hint = tHint(type, ins, ev.q);
  if (ev.afterPulse) {
    return `After the ${sigName(ev.afterPulse)} pulse Q held ${ev.qBefore}. At edge ${ev.k}, ${body}${hint}`;
  }
  return `At edge ${ev.k}, ${body}${hint}`;
}
