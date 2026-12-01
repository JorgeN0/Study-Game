import type { RuleRushRender } from '../topics/flipflops/generate';
import { INPUT_NAMES, inputValue } from '../topics/flipflops/solve';
import type { Flash } from './types';

type Props = { render: RuleRushRender; result?: { value: string; correct: boolean }; flash?: Flash };

export function RuleCard({ render, result, flash }: Props) {
  const { type, q, inputs } = render;
  const flashCls = flash ? (flash.correct ? 'flash-good' : 'flash-bad') : '';
  return (
    <div className="rule-card">
      <div className="rule-type">{type} flip-flop</div>
      <div className="rule-row">
        <Tile name="q" value={q} />
        {INPUT_NAMES[type].map((n) => (
          <Tile key={n} name={n} value={inputValue(inputs, n)} />
        ))}
        <span className="rule-arrow" aria-hidden="true">→</span>
        <div className={`tile tile-answer ${result ? (result.correct ? 'is-good' : 'is-bad') : 'is-current'} ${flashCls} ${result ? 'pop' : ''}`} key={flash?.key}>
          <span className="tile-name">q★</span>
          <span className="tile-value">
            {result ? result.value : '?'}
            {result && <ResultIcon correct={result.correct} />}
          </span>
        </div>
      </div>
    </div>
  );
}

function Tile({ name, value }: { name: string; value: number }) {
  return (
    <div className="tile">
      <span className="tile-name">{name}</span>
      <span className="tile-value">{value}</span>
    </div>
  );
}

export function ResultIcon({ correct }: { correct: boolean }) {
  return (
    <span className={`result-icon ${correct ? 'good' : 'bad'}`} aria-label={correct ? 'correct' : 'wrong'}>
      {correct ? '✓' : '✗'}
    </span>
  );
}
