import type { Step } from '../topics/types';
import type { TickChainRender } from '../topics/flipflops/generate';
import { INPUT_NAMES, inputValue } from '../topics/flipflops/solve';
import { ResultIcon } from './RuleCard';
import type { Flash } from './types';

type Props = { render: TickChainRender; steps: Step[]; results: boolean[]; current: number; flash?: Flash };

/** Tick Chain: each answer becomes the next row's "q before". */
export function TickTable({ render, steps, results, current, flash }: Props) {
  const names = INPUT_NAMES[render.type];
  return (
    <div className="table-wrap">
      <table className="tick-table">
        <thead>
          <tr>
            <th scope="col">Tick</th>
            <th scope="col">q</th>
            {names.map((n) => (
              <th scope="col" key={n}>
                {n}
              </th>
            ))}
            <th scope="col">q★</th>
          </tr>
        </thead>
        <tbody>
          {render.rows.map((row, i) => {
            const answered = i < results.length;
            const isCur = i === current;
            const qBefore = i === 0 ? String(render.q0) : i <= results.length ? steps[i - 1]!.answer : '';
            const f = flash && flash.index === i ? (flash.correct ? 'flash-good' : 'flash-bad') : '';
            // the answer just given becomes this row's "q before": animate it dropping in
            const carry = !!flash && flash.index === i - 1;
            return (
              <tr key={i} className={isCur ? 'is-current' : answered ? 'is-done' : 'is-future'} aria-current={isCur ? 'step' : undefined}>
                <th scope="row">{i + 1}</th>
                <td className={`mono cell-q ${carry ? 'carry-in' : ''}`} key={carry ? `c${flash!.key}` : 'q'}>
                  {qBefore ? <span className="carry-val">{qBefore}</span> : <span aria-label="not yet known">–</span>}
                </td>
                {names.map((n) => (
                  <td className="mono" key={n}>
                    {inputValue(row, n)}
                  </td>
                ))}
                <td className={`mono cell-answer ${answered ? (results[i] ? 'is-good' : 'is-bad') : ''} ${f}`} key={f ? flash?.key : undefined}>
                  {answered ? (
                    <>
                      {steps[i]!.answer}
                      <ResultIcon correct={results[i]!} />
                    </>
                  ) : isCur ? (
                    '?'
                  ) : (
                    ''
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
