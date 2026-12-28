// Keeps every picture moving on one shared clock, and only while it can be seen, or is about to be.
import type { CSSProperties } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { EACH, EASE, turn } from './motion.ts';
import { state, useStore } from './store.ts';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const moving = () => state.motion ?? !calm.matches;
/** Brings lines of words up after a picture, one after another down the page. */
export function inTurn(lines: Iterable<Element>) {
  [...lines].forEach((line, n) => line.animate({ opacity: [0, 1] }, { duration: EACH, delay: turn(n), easing: EASE, fill: 'backwards' }));
}

const NEAR = '320px 0px'; // a picture goes on a little beyond the screen, so that it never comes back with an old frame and then jumps to the present
const seen = new Set<() => void>();
let clock = 20, speed = moving() ? 1 : 0, last = 0, next = 0;

/** The time on that clock. Set back to where it was, the pictures go on from there. */
export const timeNow = () => clock;
export const setTime = (t: number) => { clock = t; };

let hushed = false;
/** While something lies over the whole page, only the pictures in it go on. */
export const hush = (on: boolean) => { hushed = on; };

function step(now: number) {
  const passed = Math.min(0.05, (now - last) / 1000), goal = moving() ? 1 : 0;
  last = now;
  // Turning the pictures on or off eases them in or out, instead of stopping them dead.
  speed += (goal - speed) * (1 - Math.exp(-passed * 5));
  if (!goal && speed < 0.02) speed = 0;
  if (!hushed) clock += passed * speed;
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
    const own = () => { if (!hushed || c.closest('dialog')) paint.current(); };
    const watched = new IntersectionObserver((entries) => {
      if (entries.at(-1)!.isIntersecting) { seen.add(own); wake(); } else seen.delete(own);
    }, { rootMargin: NEAR });
    sized.observe(c); watched.observe(c);
    return () => { sized.disconnect(); watched.disconnect(); seen.delete(own); };
  }, []);
  // A change of colours has to show even while nothing moves.
  useEffect(() => { paint.current(); wake(); }, [draw, motion]);

  return <canvas ref={canvas} aria-hidden="true" class={name} style={style} />;
}

/** The beads that stand in `box`, for a picture to draw them: where each one ends, how far down it is, and how full. They fill and empty softly, towards their `data-full`. */
export function useBeads() {
  const box = useRef<HTMLElement>(null), full = useRef<number[]>([]);
  const beads = (g: CanvasRenderingContext2D) => {
    const { top, left } = g.canvas.getBoundingClientRect();
    return [...box.current?.querySelectorAll<HTMLElement>('[data-full]') ?? []].map((bead, i) => {
      const at = bead.getBoundingClientRect(), goal = Number(bead.dataset.full), now = full.current[i] ?? goal;
      full.current[i] = moving() ? now + (goal - now) * 0.16 : goal;
      return { x: at.right - left, y: at.top + at.height / 2 - top, full: full.current[i] };
    });
  };
  return { box, beads };
}
