/**
 * Faint oscilloscope graticule behind everything, with two slow traces
 * scrolling across it. Low contrast on purpose so it never competes with a problem.
 */
function squareWave(period: number, low: number, high: number, width: number): string {
  let d = `M0 ${low}`;
  for (let x = 0; x < width; x += period) d += ` H${x + period / 2} V${high} H${x + period} V${low}`;
  return d;
}

function triangleWave(period: number, low: number, high: number, width: number): string {
  let d = `M0 ${low}`;
  for (let x = 0; x < width; x += period) d += ` L${x + period / 2} ${high} L${x + period} ${low}`;
  return d;
}

// Each path covers two screen widths and repeats exactly, so a -50% slide loops seamlessly.
const SQUARE = squareWave(160, 70, 20, 1600);
const TRIANGLE = triangleWave(200, 80, 30, 1600);

export function Backdrop() {
  return (
    <div className="backdrop" aria-hidden="true">
      <div className="bd-grid" />
      <svg className="bd-trace bd-trace-a" viewBox="0 0 1600 100" preserveAspectRatio="none">
        <path d={SQUARE} vectorEffect="non-scaling-stroke" />
      </svg>
      <svg className="bd-trace bd-trace-b" viewBox="0 0 1600 100" preserveAspectRatio="none">
        <path d={TRIANGLE} vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}
