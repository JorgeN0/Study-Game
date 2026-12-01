import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { prefersReducedMotion } from './motion';

export type ParticlesHandle = { burst: (x: number, y: number) => void };

type P = { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number };

/** Full-screen canvas overlay for milestone bursts. Does nothing under reduced motion. */
export const Particles = forwardRef<ParticlesHandle>(function Particles(_props, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const parts = useRef<P[]>([]);
  const raf = useRef<number | null>(null);

  useEffect(() => () => {
    if (raf.current !== null) cancelAnimationFrame(raf.current);
  }, []);

  const loop = () => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    g.clearRect(0, 0, c.width, c.height);
    const dpr = window.devicePixelRatio || 1;
    parts.current = parts.current.filter((p) => p.life > 0);
    for (const p of parts.current) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.18;
      p.vx *= 0.985;
      p.life -= 1;
      g.globalAlpha = Math.min(1, p.life / 30);
      g.fillStyle = p.color;
      g.fillRect(p.x * dpr, p.y * dpr, p.size * dpr, p.size * dpr);
    }
    g.globalAlpha = 1;
    raf.current = parts.current.length > 0 ? requestAnimationFrame(loop) : null;
  };

  useImperativeHandle(ref, () => ({
    burst(x, y) {
      if (prefersReducedMotion()) return;
      const c = canvas.current;
      if (!c) return;
      const dpr = window.devicePixelRatio || 1;
      c.width = window.innerWidth * dpr;
      c.height = window.innerHeight * dpr;
      const css = getComputedStyle(document.documentElement);
      const colors = ['--accent', '--good', '--gold', '--accent-2'].map((v) => css.getPropertyValue(v).trim() || '#7c5cff');
      for (let i = 0; i < 48; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 2 + Math.random() * 5;
        parts.current.push({
          x,
          y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s - 3,
          life: 45 + Math.random() * 30,
          color: colors[i % colors.length]!,
          size: 3 + Math.random() * 4,
        });
      }
      if (raf.current === null) raf.current = requestAnimationFrame(loop);
    },
  }));

  return <canvas ref={canvas} className="particles" aria-hidden="true" />;
});
