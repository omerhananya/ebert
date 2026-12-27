// What several of the Guide's pictures share.
import { GROUND, type Cord } from './art.ts';
import { disc, FRAME, line, shape, steps, type Pen } from './scene.ts';

export type Point = [x: number, y: number];
/** `near` draws only what passes in front of the name. */
export type Drawing = (g: Pen, t: number, near: boolean) => void;
export const cord = (points: number[][], width: number, colour: string, front = false): Cord => ({ points, width, front, colour: () => colour });

/** A picture sinks into the page towards its lower edge. */
export function sink(g: Pen, from: number, to: number) {
  const dark = g.createLinearGradient(0, from, 0, to);
  dark.addColorStop(0, GROUND + '00'); dark.addColorStop(0.75, GROUND + 'b0'); dark.addColorStop(1, GROUND);
  g.fillStyle = dark; g.fillRect(0, from, FRAME.width, FRAME.height - from);
}

/** The outline of a box, from its upper left corner. */
export const box = (x: number, y: number, w: number, h: number) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
export const ring = (x: number, y: number, r: number, high = r) => steps(49, (q) => [x + Math.cos(q * Math.PI * 2) * r, y + Math.sin(q * Math.PI * 2) * high]);

// The Guide shows no people. These stand for them: each is a hundred high at size 1, with its foot at `x`, `foot`.
type Put = (points: number[][]) => number[][];
const at = (x: number, foot: number, size: number, lean = 0): Put => (points) => points.map(([u, v]) => [x + (u * Math.cos(lean) - v * Math.sin(lean)) * size, foot + (u * Math.sin(lean) + v * Math.cos(lean)) * size]);
/** A chair, seen from the side. */
export function chair(g: Pen, x: number, foot: number, size: number, colour: string, edge = 0) {
  const put = at(x, foot, size);
  for (const [c, w] of edge ? [[GROUND, 9 * size + edge], [colour, 9 * size]] as const : [[colour, 9 * size]] as const) for (const l of [[[-25, 0], [-25, -100]], [[-25, -50], [25, -50], [25, 0]], [[-25, -72], [-25, -100], [-25, -72]]]) line(g, put(l), c, w);
  line(g, put([[-25, -94], [-25, -72]]), colour, 15 * size);
}
/** A boat with two sails. Its foot is the line of the water. */
export function boat(g: Pen, x: number, foot: number, size: number, colour: string, lean = 0) {
  const put = at(x, foot, size, lean);
  shape(g, put([[-4, -26], [-4, -100], [-40, -26]]), colour); shape(g, put([[5, -26], [5, -84], [34, -26]]), colour);
  shape(g, put([[-46, -18], [46, -18], [30, 4], [-32, 4]]), colour);
}
/** A car from the side, on its way to the right. */
export function car(g: Pen, x: number, foot: number, size: number, colour: string, wheel = colour, outline = 0) {
  const put = at(x, foot, size), body = put([[-92, -22], [-92, -54], [-56, -60], [-34, -94], [30, -94], [58, -60], [94, -54], [94, -22], [-92, -22]]), glass = put([[-36, -61], [-24, -84], [22, -84], [38, -61], [-36, -61]]);
  if (outline) { line(g, body, colour, outline); line(g, glass, colour, outline); } else { shape(g, body, colour); shape(g, glass, GROUND); }
  for (const u of [-52, 54]) { disc(g, x + u * size, foot - 19 * size, 24 * size, GROUND); if (outline) line(g, ring(x + u * size, foot - 18 * size, 17 * size), wheel, outline); else disc(g, x + u * size, foot - 17 * size, 17 * size, wheel); }
}
/** A tree with a round top. */
export function tree(g: Pen, x: number, foot: number, size: number, colour: string, trunk = colour) {
  line(g, [[x, foot], [x, foot - 50 * size]], trunk, 11 * size); disc(g, x, foot - 68 * size, 32 * size, colour);
}
