// Keeps every picture moving on one shared clock, and only while it can be seen.
import type { CSSProperties } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { state, useStore } from './store.ts';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const moving = () => state.motion ?? !calm.matches;

const seen = new Set<() => void>();
let clock = 20, speed = moving() ? 1 : 0, last = 0, next = 0;

function step(now: number) {
  const passed = Math.min(0.05, (now - last) / 1000), goal = moving() ? 1 : 0;
  last = now;
  // Turning the pictures on or off eases them in or out, instead of stopping them dead.
  speed += (goal - speed) * (1 - Math.exp(-passed * 5));
  if (!goal && speed < 0.02) speed = 0;
  clock += passed * speed;
  for (const paint of seen) paint();
  next = seen.size && (speed || goal) ? requestAnimationFrame(step) : 0;
}
function wake() {
  if (next || (!speed && !moving())) return;
  last = performance.now();
  next = requestAnimationFrame(step);
}
calm.addEventListener('change', wake);

/** `draw` gets a pen already scaled to CSS pixels, the size of the canvas and the time in seconds. */
export function Picture({ draw, class: name, style }: { draw: (g: CanvasRenderingContext2D, width: number, height: number, t: number) => void; class?: string; style?: CSSProperties }) {
  const { motion } = useStore();
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(draw);
  latest.current = draw;
  const paint = useRef(() => {});

  useEffect(() => {
    const c = canvas.current!, g = c.getContext('2d')!;
    let width = 0, height = 0;
    paint.current = () => {
      if (!width || !height) return;
      const scale = c.width / width;
      g.setTransform(scale, 0, 0, scale, 0, 0);
      g.clearRect(0, 0, width, height);
      latest.current(g, width, height, clock);
    };
    const sized = new ResizeObserver(() => {
      width = c.clientWidth; height = c.clientHeight;
      const scale = Math.min(2, devicePixelRatio);
      c.width = Math.round(width * scale); c.height = Math.round(height * scale);
      paint.current();
    });
    const own = () => paint.current();
    const watched = new IntersectionObserver((entries) => {
      if (entries.at(-1)!.isIntersecting) { seen.add(own); wake(); } else seen.delete(own);
    });
    sized.observe(c); watched.observe(c);
    return () => { sized.disconnect(); watched.disconnect(); seen.delete(own); };
  }, []);
  // A change of colours has to show even while nothing moves.
  useEffect(() => { paint.current(); wake(); }, [draw, motion]);

  return <canvas ref={canvas} aria-hidden="true" class={name} style={style} />;
}
