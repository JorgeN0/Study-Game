import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from './motion';

/** Animates a displayed number toward `target` (eased, ~450ms). */
export function useCountUp(target: number, ms = 450): number {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  const shownRef = useRef(target);
  useEffect(() => {
    if (target === shownRef.current) return;
    if (prefersReducedMotion() || target < shownRef.current) {
      shownRef.current = target;
      setShown(target);
      return;
    }
    from.current = shownRef.current;
    const start = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      const eased = 1 - Math.pow(1 - k, 3);
      const v = Math.round(from.current + (target - from.current) * eased);
      shownRef.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return shown;
}
