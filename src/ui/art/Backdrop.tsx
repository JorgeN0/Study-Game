/**
 * Faint hand-drawn doodles drifting behind everything: waveforms, gates,
 * bits, a clock. Low contrast on purpose so it never competes with a problem.
 */
const ITEMS: { d: string; x: string; y: string; s: number; r: number; delay: number; text?: string }[] = [
  { d: 'M0 30 H14 V6 H30 V30 H46 V6 H62 V30 H76', x: '4%', y: '12%', s: 1.2, r: -6, delay: 0 },
  { d: 'M4 4 H26 C44 4 50 18 50 24 C50 30 44 44 26 44 H4 Z M50 24 H66 M-12 14 H4 M-12 34 H4', x: '82%', y: '18%', s: 0.9, r: 8, delay: 3 },
  { d: '', text: '1', x: '12%', y: '62%', s: 1.6, r: -10, delay: 6 },
  { d: '', text: '0', x: '90%', y: '58%', s: 1.6, r: 12, delay: 2 },
  { d: 'M24 2 A22 22 0 1 0 24.01 2 M24 10 V24 L33 30', x: '70%', y: '82%', s: 1, r: 0, delay: 5 },
  { d: 'M20 2 L25 15 L39 15 L28 24 L32 38 L20 29 L8 38 L12 24 L1 15 L15 15 Z', x: '40%', y: '6%', s: 0.7, r: 14, delay: 8 },
  { d: 'M0 20 H10 V4 H24 V20 H34 V4 H48', x: '30%', y: '88%', s: 1, r: 4, delay: 4 },
  { d: 'M4 4 C20 4 30 14 34 24 C30 34 20 44 4 44 C12 34 12 14 4 4 Z M34 24 H48', x: '2%', y: '86%', s: 0.8, r: -4, delay: 7 },
];

export function Backdrop() {
  return (
    <div className="backdrop" aria-hidden="true">
      {ITEMS.map((it, i) => (
        <svg
          key={i}
          className="bd-item"
          viewBox="-14 -2 92 52"
          style={{
            left: it.x,
            top: it.y,
            width: 92 * it.s,
            ['--r' as string]: `${it.r}deg`,
            animationDelay: `-${it.delay * 2}s`,
          }}
        >
          {it.text ? (
            <text x="18" y="40" className="bd-text">
              {it.text}
            </text>
          ) : (
            <path d={it.d} />
          )}
        </svg>
      ))}
    </div>
  );
}
