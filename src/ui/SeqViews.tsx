/** Renderers for the Sequential Lab modes: state trace, design maps, circuit analysis. */
import type { ReactNode } from 'react';
import type { AnalysisRender, DesignMapsRender, StateTraceRender } from '../topics/sequential/generate';
import type { Step } from '../topics/types';
import { ResultIcon } from './RuleCard';
import type { Flash } from './types';

type Common = { steps: Step[]; results: boolean[]; current: number; flash?: Flash };

/** "JA" → J with a subscript A, the book's notation for flip-flop A's J input. */
export function Sig({ s }: { s: string }) {
  return (
    <>
      {s.slice(0, -1)}
      <sub>{s.slice(-1)}</sub>
    </>
  );
}

/** One fillable cell: '?' when current, the answer with ✓/✗ when done, blank when still ahead. */
function AnswerCell({ i, steps, results, current, flash, as = 'td', className = '' }: Common & { i: number; as?: 'td' | 'span'; className?: string }) {
  const answered = i < results.length;
  const f = flash && flash.index === i ? (flash.correct ? 'flash-good' : 'flash-bad') : '';
  const cls = `mono seq-cell ${answered ? (results[i] ? 'is-good' : 'is-bad') : i === current ? 'is-cur' : 'is-future'} ${f} ${className}`;
  const body: ReactNode = answered ? (
    <>
      {steps[i]!.answer}
      <ResultIcon correct={results[i]!} />
    </>
  ) : i === current ? (
    '?'
  ) : (
    ''
  );
  const Tag = as;
  return (
    <Tag className={cls} key={f ? flash!.key : undefined} aria-current={i === current ? 'step' : undefined}>
      {body}
    </Tag>
  );
}

/* ---------------- State Trace ---------------- */

export function StateTraceView({ render, ...c }: Common & { render: StateTraceRender }) {
  const m = render.machine;
  const moore = m.kind === 'moore';
  const n = render.xs.length;
  const idx = new Map(render.cells.map((cell, i) => [`${cell.row}-${cell.t}`, i]));
  // The present state is known before each step: the start state, or the last answered state.
  const cur = render.cells[c.current];
  const tPresent = cur ? (cur.row === 'z' ? cur.t : cur.t - 1) : -1;
  const presentName =
    tPresent < 0 ? null : tPresent === 0 ? m.states[render.start] : c.steps[idx.get(`q-${tPresent}`)!]?.answer ?? null;

  return (
    <div className="seq-view">
      <div className="table-wrap">
        <table className="seq-table state-table">
          <caption>{moore ? 'Moore' : 'Mealy'} state table</caption>
          <thead>
            <tr>
              <th scope="col" rowSpan={2}>
                q
              </th>
              <th scope="colgroup" colSpan={2}>
                q★
              </th>
              <th scope="colgroup" colSpan={moore ? 1 : 2}>
                z
              </th>
            </tr>
            <tr>
              <th scope="col">x=0</th>
              <th scope="col">x=1</th>
              {moore ? (
                <th scope="col" aria-label="z (depends on state only)" />
              ) : (
                <>
                  <th scope="col">x=0</th>
                  <th scope="col">x=1</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {m.states.map((s, i) => (
              <tr key={s} className={s === presentName ? 'is-present' : ''}>
                <th scope="row" className="mono">
                  {s}
                </th>
                <td className="mono">{m.states[m.next[i]![0]]}</td>
                <td className="mono">{m.states[m.next[i]![1]]}</td>
                {moore ? (
                  <td className="mono">{m.out[i]![0]}</td>
                ) : (
                  <>
                    <td className="mono">{m.out[i]![0]}</td>
                    <td className="mono">{m.out[i]![1]}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="table-wrap">
        <table className="seq-table trace-table">
          <caption>Trace</caption>
          <thead>
            <tr>
              <th scope="col">t</th>
              {Array.from({ length: n + 1 }, (_, t) => (
                <th scope="col" key={t} className={t === tPresent ? 'is-present' : ''}>
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">x</th>
              {Array.from({ length: n + 1 }, (_, t) => (
                <td key={t} className={`mono ${t === tPresent ? 'is-present' : ''}`}>
                  {t < n ? render.xs[t] : '–'}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">q</th>
              {Array.from({ length: n + 1 }, (_, t) =>
                t === 0 ? (
                  <td key={t} className={`mono seq-given ${tPresent === 0 ? 'is-present' : ''}`}>
                    {m.states[render.start]}
                  </td>
                ) : (
                  <AnswerCell key={t} i={idx.get(`q-${t}`)!} {...c} />
                ),
              )}
            </tr>
            <tr>
              <th scope="row">z</th>
              {Array.from({ length: n + 1 }, (_, t) => {
                const i = idx.get(`z-${t}`);
                return i === undefined ? (
                  <td key={t} className="mono seq-unknown" title="A Mealy output here depends on the next input, which isn't given">
                    –
                  </td>
                ) : (
                  <AnswerCell key={t} i={i} {...c} />
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- Design Maps ---------------- */

export function DesignMapsView({ render, ...c }: Common & { render: DesignMapsRender }) {
  const signals = Array.from(new Set(render.cells.map((cell) => cell.signal)));
  const idx = new Map(render.cells.map((cell, i) => [`${cell.row}-${cell.signal}`, i]));
  const curRow = render.cells[c.current]?.row ?? -1;
  return (
    <div className="seq-view">
      <p className="seq-ffs">
        {render.ffs.map((f) => (
          <span key={f.name} className="ff-pill">
            {f.name}: <strong>{f.type}</strong> flip-flop
          </span>
        ))}
      </p>
      <div className="table-wrap">
        <table className="seq-table design-table">
          <thead>
            <tr>
              <th scope="col">A</th>
              <th scope="col">B</th>
              {render.hasX && <th scope="col">x</th>}
              <th scope="col" className="sep">
                A★
              </th>
              <th scope="col">B★</th>
              {signals.map((s, k) => (
                <th scope="col" key={s} className={k === 0 ? 'sep' : ''}>
                  <Sig s={s} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {render.rows.map((r, ri) => (
              <tr key={ri} className={ri === curRow ? 'is-current' : ri < curRow ? 'is-done' : 'is-future'}>
                <td className="mono">{r.q[0]}</td>
                <td className="mono">{r.q[1]}</td>
                {render.hasX && <td className="mono">{r.x}</td>}
                <td className="mono sep">{r.next[0]}</td>
                <td className="mono">{r.next[1]}</td>
                {signals.map((s, k) => (
                  <AnswerCell key={s} i={idx.get(`${ri}-${s}`)!} {...c} className={k === 0 ? 'sep' : ''} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- Circuit Analysis ---------------- */

export function AnalysisView({ render, ...c }: Common & { render: AnalysisRender }) {
  const idx = new Map(render.cells.map((cell, i) => [`${cell.row}-${cell.ff}`, i]));
  const curRow = render.cells[c.current]?.row ?? -1;
  return (
    <div className="seq-view">
      <div className="eq-box" aria-label="Flip-flop input equations">
        {render.ffs.map((f) => (
          <div key={f.name} className="eq-ff">
            <span className="eq-type">
              {f.name}: {f.type}
            </span>
            {f.eqs.map((e) => (
              <span key={e.input} className="mono eq">
                <Sig s={`${e.input}${f.name}`} /> = {e.text}
              </span>
            ))}
          </div>
        ))}
      </div>
      <div className="table-wrap">
        <table className="seq-table design-table">
          <thead>
            <tr>
              <th scope="col">A</th>
              <th scope="col">B</th>
              {render.hasX && <th scope="col">x</th>}
              <th scope="col" className="sep">
                A★
              </th>
              <th scope="col">B★</th>
            </tr>
          </thead>
          <tbody>
            {render.rows.map((r, ri) => (
              <tr key={ri} className={ri === curRow ? 'is-current' : ri < curRow ? 'is-done' : 'is-future'}>
                <td className="mono">{r.q[0]}</td>
                <td className="mono">{r.q[1]}</td>
                {render.hasX && <td className="mono">{r.x}</td>}
                <AnswerCell i={idx.get(`${ri}-A`)!} {...c} className="sep" />
                <AnswerCell i={idx.get(`${ri}-B`)!} {...c} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
