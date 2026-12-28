// What the Guide's pictures are drawn with, and its colours. The pictures themselves are in scenes.ts and ideas.ts, and drawings.ts fetches them.
import { GROUND, mix } from './art.ts';

export type Pen = CanvasRenderingContext2D;
export const ease = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
export const between = (a: number, b: number, k: number) => a + (b - a) * k;
export const steps = <T>(count: number, at: (part: number, i: number) => T) => Array.from({ length: count }, (_, i) => at(i / (count - 1), i));

/** The Guide belongs to no film, so its colours are its own. tokens.json has the same. */
export const [WARM, PALE, COOL] = ['#f0a669', '#ecd2a8', '#6cb0e9'];
export const INK = '#e9dccb';
/** The waves under what the book says: what it is, and what it does to you. */
export const WAVES = [mix(COOL, GROUND, 0.72), WARM];
/** What the pictures are drawn on. They are as wide as the page, whatever that is. */
export const FRAME = { width: 390, height: 424 };

/** The rest after dividing, never below nothing. */
export const turn = (a: number, n: number) => ((a % n) + n) % n;
export function line(g: Pen, points: number[][], colour: string, width: number) {
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.strokeStyle = colour; g.lineWidth = width; g.stroke();
}
export function shape(g: Pen, points: number[][], colour: string) {
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.closePath(); g.fillStyle = colour; g.fill();
}
export function disc(g: Pen, x: number, y: number, r: number, colour: string, alpha = 1) {
  g.globalAlpha = alpha; g.fillStyle = colour;
  g.beginPath(); g.arc(x, y, Math.max(0, r), 0, Math.PI * 2); g.fill();
  g.globalAlpha = 1;
}
export const across = (at: (x: number) => number[]) => steps(139, (_, i) => at(i * 3 - 12));
