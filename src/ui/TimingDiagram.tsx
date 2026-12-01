import { useEffect, useRef } from 'react';
import type { WaveformRender } from '../topics/flipflops/generate';
import { sigName } from '../topics/flipflops/explain';
import { INPUT_NAMES, UNITS_PER_PERIOD, inputSpan, inputValue, type Bit } from '../topics/flipflops/solve';
import type { Flash } from './types';

type Props = {
  render: WaveformRender;
  results: boolean[];
  current: number;
  flash?: Flash;
};

const U = 11; // px per time unit (8 units per clock period)
const LABEL_W = 52;
const ROW_H = 44;
const AMP = 24;
const TOP = 30;
const PAD_R = 14;

type Seg = { t: number; v: Bit };

/** SVG path for a digital signal: list of change points, drawn until `until`. */
function wavePath(points: Seg[], until: number, rowTop: number): string {
  const y = (v: Bit) => rowTop + (ROW_H - AMP) / 2 + (v ? 0 : AMP);
  const x = (t: number) => LABEL_W + t * U;
  const pts = points.filter((p) => p.t < until);
  if (pts.length === 0) return '';
  let d = `M ${x(pts[0]!.t)} ${y(pts[0]!.v)}`;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i]!;
    d += ` H ${x(p.t)} V ${y(p.v)}`;
  }
  d += ` H ${x(until)}`;
  return d;
}

/** Path for just the part of a signal between `from` and `until` (for the draw-in animation). */
function wavePathRange(points: Seg[], from: number, until: number, rowTop: number): string {
  if (until <= from) return '';
  let start = points[0]!.v;
  for (const p of points) if (p.t <= from) start = p.v;
  const inner = points.filter((p) => p.t > from && p.t < until);
  return wavePath([{ t: from, v: start }, ...inner], until, rowTop);
}

function merge(points: Seg[]): Seg[] {
  const out: Seg[] = [];
  for (const p of points) if (out.length === 0 || out[out.length - 1]!.v !== p.v) out.push(p);
  return out;
}

export function TimingDiagram({ render, results, current, flash }: Props) {
  const { type, inputs, pulse, solution, stepEvents } = render;
  const n = inputs.length;
  const total = n * UNITS_PER_PERIOD;
  const width = LABEL_W + total * U + PAD_R;

  const clock: Seg[] = [];
  for (let i = 0; i < n; i++) {
    clock.push({ t: i * UNITS_PER_PERIOD, v: 1 }, { t: i * UNITS_PER_PERIOD + UNITS_PER_PERIOD / 2, v: 0 });
  }
  const rows: { label: string; points: Seg[]; cls: string }[] = [{ label: 'Clock', points: clock, cls: 'sig-clk' }];
  for (const name of INPUT_NAMES[type]) {
    rows.push({
      label: name,
      points: merge(inputs.map((ins, i) => ({ t: inputSpan(i + 1, n)[0], v: inputValue(ins, name) }))),
      cls: 'sig-in',
    });
  }
  if (pulse) {
    const pts: Seg[] = [{ t: 0, v: 1 }, { t: pulse.start, v: 0 }, { t: pulse.end, v: 1 }];
    rows.push({ label: sigName(pulse.signal), points: pts, cls: 'sig-async' });
  }
  const qTop = TOP + rows.length * ROW_H;
  const markY = (async: boolean) => qTop + ROW_H + 14 + (async ? 22 : 0);
  const height = qTop + ROW_H + (pulse ? 52 : 30);

  // Reveal Q up to the event the current step asks about (everything before it is known).
  const done = current >= stepEvents.length;
  const revealT = done ? total : stepEvents[current]!.t;
  const qPoints = solution.timeline.map((p) => ({ t: p.t, v: p.q }));
  // Everything up to the previous step is drawn statically; the newest segment draws itself in.
  const prevT = current === 0 ? 0 : stepEvents[current - 1]!.t;
  const qOld = wavePath(qPoints, prevT, qTop);
  const qNew = wavePathRange(qPoints, prevT, revealT, qTop);
  const curEv = done ? undefined : stepEvents[current];
  const levelY = (row: number, v: Bit) => TOP + row * ROW_H + (ROW_H - AMP) / 2 + (v ? 0 : AMP);

  // Keep the current edge in view on narrow screens.
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroller.current;
    if (!el || !curEv) return;
    const x = LABEL_W + curEv.t * U;
    if (x < el.scrollLeft + 40 || x > el.scrollLeft + el.clientWidth - 60) {
      el.scrollTo({ left: Math.max(0, x - el.clientWidth / 2), behavior: 'smooth' });
    }
  }, [curEv]);

  const x = (t: number) => LABEL_W + t * U;

  return (
    <div className="diagram-scroll" ref={scroller} tabIndex={0} aria-label="Timing diagram (scrolls sideways)">
      <svg
        className="timing"
        width={width}
        height={height}
        style={{ width: '100%', height: 'auto', minWidth: width, maxWidth: width * 1.7 }}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Timing diagram: clock, ${INPUT_NAMES[type].join(', ')}${pulse ? `, ${sigName(pulse.signal)}` : ''} and Q over ${n} trailing edges`}
      >
        {/* current-step highlight band */}
        {curEv && <rect className="band" x={x(curEv.t) - U * 1.5} y={TOP - 6} width={U * 3} height={qTop + ROW_H - TOP + 8} rx={6} />}

        {/* trailing-edge markers */}
        {stepEvents.map((ev, i) => {
          const isCur = i === current;
          const answered = i < results.length;
          const f = flash && flash.index === i ? (flash.correct ? 'flash-good' : 'flash-bad') : '';
          const label = ev.kind === 'edge' ? String(ev.k) : '↓';
          return (
            <g key={i} className={`edge ${isCur ? 'is-current' : ''} ${ev.kind === 'async' ? 'is-async' : ''}`}>
              <line x1={x(ev.t)} x2={x(ev.t)} y1={TOP - 4} y2={qTop + ROW_H} className="edge-line" />
              <circle cx={x(ev.t)} cy={14} r={11} className="edge-badge" />
              <text x={x(ev.t)} y={18} className="edge-num" textAnchor="middle">
                {label}
              </text>
              {answered && (
                <g className={`mark ${results[i] ? 'good' : 'bad'} ${f}`} key={f ? flash?.key : undefined}>
                  <circle cx={x(ev.t)} cy={markY(ev.kind === 'async')} r={9} />
                  <text x={x(ev.t)} y={markY(ev.kind === 'async') + 4} textAnchor="middle">
                    {results[i] ? '✓' : '✗'}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* signal rows */}
        {rows.map((r, i) => {
          const top = TOP + i * ROW_H;
          return (
            <g key={r.label} className={r.cls}>
              <text x={8} y={top + ROW_H / 2 + 5} className="row-label">
                {r.label}
              </text>
              <path d={wavePath(r.points, total, top)} className="wave" />
            </g>
          );
        })}

        {/* teaching cue: where the inputs are read (just before the clock drops) */}
        {curEv?.kind === 'edge' && (
          <g className="cue" key={`cue-${current}`}>
            <path
              className="cue-arrow"
              d={`M ${x(curEv.t) - 5} ${levelY(0, 1) + 4} L ${x(curEv.t)} ${levelY(0, 1) + 10} L ${x(curEv.t) + 5} ${levelY(0, 1) + 4}`}
            />
            {INPUT_NAMES[type].map((name, i) => (
              <circle
                key={name}
                className="cue-dot"
                cx={x(curEv.t - 1)}
                cy={levelY(i + 1, inputValue(inputs[curEv.k - 1]!, name))}
                r={4.5}
                style={{ animationDelay: `${i * 0.12}s` }}
              />
            ))}
          </g>
        )}
        {curEv?.kind === 'async' && pulse && (
          <circle className="cue-ring" key={`cue-${current}`} cx={x(pulse.start)} cy={levelY(rows.length - 1, 0)} r={7} />
        )}

        {/* Q row */}
        <g className="sig-q">
          <text x={8} y={qTop + ROW_H / 2 + 5} className="row-label">
            Q
          </text>
          <path d={qOld} className="wave" />
          {qNew && <path d={qNew} className="wave wave-new" pathLength={1} key={`q-${current}`} />}
          {!done && (
            <g className="unknown">
              <rect x={x(revealT)} y={qTop + (ROW_H - AMP) / 2} width={x(total) - x(revealT)} height={AMP} rx={3} />
              <text x={x(revealT) + 10} y={qTop + ROW_H / 2 + 5}>
                ?
              </text>
            </g>
          )}
        </g>
      </svg>
    </div>
  );
}

