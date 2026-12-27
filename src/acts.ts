// The picture of the Glossary: one stage on which every term is acted out. Each has a drawing of its own, made of lines,
// and the lines of one move to where the next one needs them, so that it stays one picture.
import { GROUND, mix, wear } from './art.ts';
import { between, COOL, ease, FRAME, INK, PALE, steps, turn, WARM, type Pen } from './scene.ts';

const { sin, cos, min, max, abs, floor, sqrt, exp, PI } = Math, TAU = PI * 2;
/** One line. A dot is a line as short as it is wide, and `full` fills what the line goes round. Those with one key turn into each other. */
interface Stroke { key?: string; at: number[][]; tone: string; wide: number; seen: number; full: number }
/** What the lines are seen through: from its middle, with what lies outside it as clear as `out`. */
interface View { x: number; y: number; w: number; h: number; round: number; out: number; edge: number }
interface Stage { lines: Stroke[]; view: View }

const ln = (at: number[][], tone: string, wide = 5, seen = 1, key?: string): Stroke => ({ at, tone, wide, seen, full: 0, key });
const full = (at: number[][], tone: string, seen = 1, key?: string): Stroke => ({ at, tone, wide: 2, seen, full: 1, key });
const dot = (x: number, y: number, r: number, tone: string, seen = 1, key?: string): Stroke => ln([[x, y], [x + 0.01, y]], tone, max(0, r * 2), seen, key);
const ring = (x: number, y: number, r: number, from = 0, to = TAU) => steps(33, (q) => { const a = between(from, to, q); return [x + cos(a) * r, y + sin(a) * r]; });
const box = (x: number, y: number, w: number, h: number) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
const wave = (y: number, high: number, long: number, move: number, from = -10, to = 400) => steps(33, (q) => { const x = between(from, to, q); return [x, y + sin(x / long + move) * high]; });
const dim = (tone: string, much: number) => mix(tone, GROUND, much);
/** A part of a round of `each` seconds, 0 to 1. */
const round = (t: number, each: number) => turn(t, each) / each;
/** There and back within a round, with a rest at both ends. */
const swing = (t: number, each: number) => 0.5 - 0.5 * min(1, max(-1, 1.5 * cos((t / each) * TAU)));
const step = (t: number, from: number, long = 0.4) => ease((t - from) / long);

const ALL: View = { x: 195, y: 150, w: 460, h: 380, round: 0, out: 1, edge: 0 };
const SCREEN: View = { x: 195, y: 146, w: 312, h: 196, round: 0, out: 0, edge: 1 };
const open = (...lines: Stroke[]): Stage => ({ lines, view: ALL });
/** On a screen, with nothing to be seen beside it. */
const screen = (...lines: Stroke[]): Stage => ({ lines, view: SCREEN });
const seenIn = (view: Partial<View>, ...lines: Stroke[]): Stage => ({ lines, view: { ...SCREEN, ...view } });

/** A ball with a seam, on the ground at `foot`. It rolls as it moves. `soft` is how blurred it is. */
function ball(who: 'a' | 'b' | 'c' | 'd', x: number, foot: number, size: number, tone: string, { soft = 0, seen = 1 }: { soft?: number; seen?: number } = {}): Stroke[] {
  const r = 38 * size, y = foot - r, a = x / max(8, r), much = seen * (1 - soft * 0.72), seam = (side: number) => steps(13, (q) => { const b = between(-0.95, 0.95, q); return [x + (cos(a) * (side * 0.62 - side * 0.3 * cos(b)) - sin(a) * sin(b) * 0.92) * r, y + (sin(a) * (side * 0.62 - side * 0.3 * cos(b)) + cos(a) * sin(b) * 0.92) * r]; });
  return [dot(x, y, r * (1 + soft * 0.35), tone, much, `${who}-ball`), ...(size > 0.3 ? [-1, 1].map((s) => ln(seam(s), GROUND, 0.13 * r, seen * max(0, 1 - soft * 1.6))) : [])];
}
/** An eye that looks to one side, -1 to 1. */
const eye = (x: number, y: number, r: number, look: number, open = 1, tone = WARM, key = 'eye'): Stroke[] => {
  const lid = (d: number) => steps(21, (q) => [x - r + q * 2 * r, y + d * sin(q * PI) * r * 0.62 * open]);
  return [full([...lid(-1), ...lid(1).reverse()], INK, 1, `${key}-white`), dot(x + look * r * 0.42, y, r * 0.43 * open, COOL, 1, `${key}-ring`), dot(x + look * r * 0.42, y, r * 0.2 * open, GROUND), ln(lid(-1), tone, r * 0.16, 1, `${key}-lid`)];
};
const car = (x: number, foot: number, s: number, tone: string): Stroke[] => [full([[-58, -14], [-58, -34], [-34, -38], [-20, -60], [22, -60], [38, -38], [60, -34], [60, -14], [-58, -14]].map(([u, v]) => [x + u * s, foot + v * s]), tone, 1, 'car'), full([[-20, -40], [-12, -53], [16, -53], [26, -40], [-20, -40]].map(([u, v]) => [x + u * s, foot + v * s]), GROUND), ...[-32, 34].flatMap((d, i) => [dot(x + d * s, foot - 12 * s, 14 * s, GROUND), dot(x + d * s, foot - 12 * s, 10 * s, INK, 1, `wheel-${i}`)])];

/** A house by night, with a tree and the moon, from as near as you like: the point `x`, `y` stands in the middle of the screen. The house is a hundred high, and stands at 0, 0. */
function place(size: number, x: number, y: number, { t = 0, tilt = 0 }: { t?: number; tilt?: number } = {}): Stroke[] {
  const put = ([u, v]: number[]) => { const a = (u - x) * size, b = (v - y) * size; return [195 + a * cos(tilt) - b * sin(tilt), 146 + a * sin(tilt) + b * cos(tilt)]; };
  const thick = (w: number) => max(1.8, min(26, w * size)), far = size < 0.8, wall = [[-36, 0], [-36, -62], [0, -100], [36, -62], [36, 0], [-36, 0]].map(put);
  const hills = [0, 1, 2, 3].map((i) => ln(steps(33, (q) => { const u = x + (q - 0.5) * (460 / size); return put([u, (far ? -34 - i * 95 : -30 - i * 36) + sin(u / (far ? 160 : 46) + i * 1.9 + t * 0.06) * (far ? 34 : 9)]); }), dim(COOL, 0.62 - i * 0.1), 3.4, 1, `line-${i}`));
  const ground = [0, 1].map((i) => ln([put([x - 250 / size, i * 11]), put([x + 250 / size, i * 11])], dim(PALE, 0.7 - i * 0.3), i ? 2.6 : 5, 1, `ground-${i}`));
  const [mx, my] = put([66, -142]);
  return [dot(mx, my, max(4, 17 * size), INK, 1, 'moon'), ...hills, ...ground,
    ln([put([-84, 0]), put([-84, -64])], dim(PALE, 0.8), thick(6), 1, 'tree'), ...[0, 1, 2].map((i) => ln([put([-104 + i * 5, -46 - i * 17]), put([-84, -28 - i * 17]), put([-64 - i * 5, -46 - i * 17])], dim(PALE, 0.8), thick(5), 1, `branch-${i}`)),
    full(wall, GROUND), ...[-24, -12, 0, 12, 24].map((u, i) => ln([put([u, -2]), put([u, -94 + abs(u) * 1.05])], dim(COOL, 0.75), thick(1.8), 1, `plank-${i}`)), ln(wall, PALE, thick(4.4), 1, 'house'),
    full([[-14, -26], [14, -26], [14, -54], [-14, -54], [-14, -26]].map(put), WARM, 0.88 + 0.12 * sin(t * 3), 'window'), ln([put([0, -26]), put([0, -54])], GROUND, thick(3)), ln([put([-14, -40]), put([14, -40])], GROUND, thick(3))];
}
const plain = (t = 0) => [0, 1, 2, 3].map((i) => ln(wave(84 + i * 34, 9, 46 + i * 9, i * 1.7 + t * 0.2), dim(COOL, 0.6 - i * 0.08), 3.4, 1, `line-${i}`));
const floor2 = (y = 236) => ln([[-10, y], [400, y]], dim(PALE, 0.7), 5, 1, 'ground-0');

/** Beads in a row, joined in the order given. */
function beads(xs: number[], lit: (i: number) => number, y = 160): Stroke[] {
  return [...xs.slice(1).map((x, i) => { const from = xs[i], high = abs(x - from) > 60 ? abs(x - from) * 0.42 : 0; return ln(steps(17, (q) => [between(from, x, q), y - sin(q * PI) * high]), COOL, 5, 1, `link-${i}`); }),
    ...xs.map((x, i) => dot(x, y, 16 + i * 1.5, GROUND, 1, `gap-${i}`)), ...xs.map((x, i) => dot(x, y, 8 + i * 1.7, i === 5 ? WARM : PALE, lit(i), `bead-${i}`))];
}
const ROW = [0, 1, 2, 3, 4, 5].map((i) => 48 + i * 59), TOLD = [2, 0, 3, 1, 4, 5].map((i) => 48 + i * 59);

/** A ball and the light on it: from where, how much of the ball it reaches, and how dark the rest is. */
function lit(from: number, reach: number, dark: number, { rays = 1, tone = WARM, all = 0 }: { rays?: number; tone?: string; all?: number } = {}): Stroke[] {
  const X = 200, Y = 156, R = 76, out: Stroke[] = [];
  for (let j = -4; j <= 4; j++) { const o = j * 18, px = X + cos(from) * 250 - sin(from) * o, py = Y + sin(from) * 250 + cos(from) * o, end = sqrt(R * R - o * o) + 12; out.push(ln([[px, py], [X + cos(from) * end - sin(from) * o, Y + sin(from) * end + cos(from) * o]], j % 3 ? tone : PALE, 4, rays, `ray-${j}`)); }
  for (let i = 0; i < 7; i++) { const r = 10 + i * 11; out.push(ln(ring(X, Y, r), COOL, 4.4, dark, `dark-${i}`), ln(ring(X, Y, r, from - reach * max(all, r / R), from + reach * max(all, r / R)), PALE, 5.4, 1, `lit-${i}`)); }
  return out;
}
/** Rings that go out from where a sound is made. */
const sound = (x: number, y: number, t: number, tone: string, { far = 280, wide = 5, pace = 48, seen = 1 } = {}): Stroke[] => [
  ...steps(6, (_, i) => { const r = turn(t * pace + i * (far / 6), far); return ln(ring(x, y, r + 8), i % 2 ? tone : PALE, wide, seen * max(0, 1 - r / far) * min(1, r / 14), `ring-${i}`); }), dot(x, y, 11 + abs(sin(t * 5)) * 2, tone, seen, 'source')];
/** A voice as a line. */
const voice = (x0: number, x1: number, y: number, t: number, high: number, tone: string, key: string, seen = 1) => ln(steps(48, (q) => { const x = between(x0, x1, q); return [x, y + sin(x * 0.33 + t * 5) * high * abs(sin(x * 0.041 + t * 1.1)) * min(1, q * 9, (1 - q) * 9)]; }), tone, 5, seen, key);
const camera = (x: number, y: number, a: number, tone = INK): Stroke[] => { const put = (u: number, v: number) => [x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a)]; return [full([put(-15, -10), put(9, -10), put(9, 10), put(-15, 10), put(-15, -10)], tone, 1, 'camera'), full([put(9, -4), put(21, -10), put(21, 10), put(9, 4), put(9, -4)], tone, 1, 'camera-front')]; };
const tree = (x: number, foot: number, s: number, tone = COOL, seen = 1): Stroke[] => [ln([[x, foot], [x, foot - 62 * s]], tone, 6 * s, seen), ln([[x - 24 * s, foot - 34 * s], [x, foot - 66 * s], [x + 24 * s, foot - 34 * s]], tone, 7 * s, seen), ln([[x - 18 * s, foot - 56 * s], [x, foot - 90 * s], [x + 18 * s, foot - 56 * s]], tone, 7 * s, seen)];
const three = (i: number) => 28 + i * 116;
const panel = (i: number, tone = INK, seen = 1) => ln(box(three(i), 92, 102, 108), tone, 5, seen, `panel-${i}`);

type Act = (t: number) => Stage;
/** What each term does. `t` is how long it has been on, in seconds. */
export const ACTS: Record<string, Act> = {
  // The story
  Story: (t) => open(...beads(ROW, (i) => 0.3 + 0.7 * step(turn(t, 5), 0.5 + i * 0.45))),
  Plot: (t) => open(...beads(TOLD, (i) => 0.3 + 0.7 * step(turn(t, 5), 0.5 + i * 0.45))),
  Order: (t) => { const k = swing(t, 5); return open(...beads(ROW.map((x, i) => between(x, TOLD[i], k)), () => 1)); },
  Duration: (t) => { const q = round(t, 4), pieces = [[0.08, 0.2], [0.44, 0.52], [0.76, 0.96]], X = (u: number) => 28 + u * 334; return open(ln([[28, 116], [362, 116]], COOL, 6), dot(X(q), 116, 10, INK, 1, 'bead-5'), ...pieces.flatMap(([a, b], i) => { const x = 74 + [0, 58, 100][i] * 1.1, w = (b - a) * 334 * 1.1; return [ln([[X(a), 116], [X(b), 116]], WARM, 13), ln([[X(a), 128], [x, 196]], dim(PALE, 0.4), 3), ln([[X(b), 128], [x + w, 196]], dim(PALE, 0.4), 3), ln([[x, 206], [x + w, 206]], WARM, 13)]; })); },
  Frequency: (t) => { const n = floor(turn(t, 4.2)), on = (i: number) => (n === i ? 1 : 0.4); return open(dot(195, 84, 15, WARM, 1, 'bead-5'), ...[80, 195, 310].flatMap((x, i) => [ln(steps(17, (q) => [between(195, x, q), between(104, 196, q) - sin(q * PI) * (i === 1 ? 0 : 22)]), COOL, 5, on(i)), dot(x, 216, n === i ? 16 : 12, WARM, on(i))])); },
  Narration: (t) => { const x = 60 + swing(t, 5) * 290; return open(...ROW.flatMap((u, i) => [dot(u, 156, 11 + i, u < x ? PALE : dim(COOL, 0.3), 1, `bead-${i}`)]), ...[0, 1, 2, 3, 4].map((i) => ln(steps(17, (q) => [x + i * 13 + sin(q * 9 + t + i) * 4, 60 + q * 190]), i ? dim(COOL, 0.9 - i * 0.14) : INK, i ? 7 : 6))); },
  'Narrative form': (t) => { const now = turn(t, 4.4); return open(floor2(226), ...ROW.map((x, i) => { const a = step(now, 0.4 + i * 0.32, 0.5) * 1.02 * (1 - step(now, 3.7, 0.5)); return ln([[x - 14, 222], [x - 14 + sin(a) * 104, 222 - cos(a) * 104]], i === 5 ? WARM : PALE, 12, 1, `bead-${i}`); })); },
  Flashforward: (t) => { const now = turn(t, 4.6), ahead = step(now, 1.3, 0.6) - step(now, 3, 0.6), here = 60 + min(1.3, now) * 62 + max(0, now - 3.6) * 62, x = between(here, 322, ahead); return open(ln([[20, 190], [370, 190]], COOL, 6), ln(steps(21, (q) => [between(here, 322, q), 190 - sin(q * PI) * 104]), dim(PALE, 0.55), 3.4, 1, 'link-0'), dot(322, 190, 20, GROUND), ln(ring(322, 190, 13), WARM, 5), dot(x, 190 - sin(ahead * PI) * 104, 11, INK, 1, 'bead-5')); },
  Motif: (t) => { const move = turn(t * 34, 118); return open(...plain(t), ...[0, 1, 2, 3, 4].map((i) => { const x = i * 118 - 50 - move + 40, s = 1 + 0.3 * exp(-(((x - 195) / 50) ** 2)); return ln([[x, 128], [x + 21 * s, 128 + 38 * s], [x - 21 * s, 128 + 38 * s], [x, 128]], WARM, 7, 1, `bead-${i}`); }), ...[0, 1, 2, 3].map((i) => dot(i * 118 + 49 - move, 148 + sin(i * 2.4) * 30, [13, 8, 17, 10][i], PALE, 0.7))); },
  Unity: (t) => { const apart = 1 - swing(t, 5); return open(...[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * TAU + t * 0.25, x = 195 + cos(a + 0.6) * 46 * apart, y = 154 + sin(a + 0.6) * 46 * apart; return ln(ring(x, y, 68, a + 0.1 * apart, a + TAU / 5 - 0.1 * apart), [WARM, PALE, COOL, INK, WARM][i], 13, 1, `bead-${i}`); })); },
  Form: (t) => open(...steps(10, (_, i) => ln(steps(33, (q) => { const x = -10 + q * 410, pull = exp(-(((x - 195) / 88) ** 2)); return [x, between(48 + i * 23, 154 + sin(t * 0.7 + i * 0.63 + x * 0.05) * 32, pull)]; }), [WARM, PALE, COOL][i % 3], 5.5))),
  'Transmedia storytelling': (t) => open(...[[70, 86], [320, 86], [70, 226], [320, 226]].flatMap(([x, y], i) => [ln([[195, 156], [x, y]], dim(PALE, 0.45), 3.4), dot(between(195, x, round(t + i * 0.7, 2.8)), between(156, y, round(t + i * 0.7, 2.8)), 5, INK)]), ...[box(28, 62, 84, 48), box(299, 52, 42, 68), [[36, 208], [70, 216], [104, 208], [104, 246], [70, 254], [36, 246], [36, 208]], ring(320, 226, 29)].map((at, i) => full(at, dim([COOL, PALE, WARM, COOL][i], 0.7))), dot(195, 156, 24, WARM, 1, 'bead-5')),

  // The light
  'Side lighting': () => open(...lit(PI, 1.2, 0.5)), 'Top lighting': () => open(...lit(-PI / 2, 1.2, 0.5)), Underlighting: () => open(...lit(PI / 2, 1.2, 0.5)), 'Key light': () => open(...lit(-2.35, 1.35, 0.55)),
  'Frontal lighting': (t) => open(...lit(-PI / 2, PI, 0.1, { rays: 0, all: 1 }), ...steps(12, (_, i) => { const a = (i / 12) * TAU, q = turn(t * 0.5 + i * 0.13, 1); return ln([[200 + cos(a) * between(205, 104, q), 156 + sin(a) * between(150, 92, q)], [200 + cos(a) * between(228, 116, q), 156 + sin(a) * between(172, 104, q)]], WARM, 5, sin(q * PI)); })),
  Backlighting: (t) => open(...steps(16, (_, i) => { const a = (i / 16) * TAU, r = 100 + turn(t * 26 + i * 23, 60); return ln([[200 + cos(a) * 92, 156 + sin(a) * 92], [200 + cos(a) * r, 156 + sin(a) * r]], i % 2 ? WARM : PALE, 4.4, 0.9); }), ...[0, 1, 2, 3, 4, 5].map((i) => ln(ring(200, 156, 10 + i * 11), COOL, 4.4, 0.24, `dark-${i}`)), ln(ring(200, 156, 80), INK, 7, 1, 'lit-6')),
  'Fill light': (t) => { const k = swing(t, 5); return open(...lit(-2.35, 1.35, between(0.6, 0.18, k)), ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const r = 10 + i * 11; return ln(ring(200, 156, r, 0.4 - 1.3 * (r / 76), 0.4 + 1.3 * (r / 76)), PALE, 5, 0.42 * k); }), ...[-1, 0, 1].map((j) => ln([[384, 226 + j * 22], [292, 190 + j * 22]], PALE, 4, 0.6 * k))); },
  'Three-point lighting': (t) => { const now = turn(t, 5.4), lamps: [number, number, string, number][] = [[48, 60, WARM, 0.2], [350, 96, PALE, 1.2], [300, 36, COOL, 2.2]]; return open(...lamps.flatMap(([x, y, tone, from], i) => { const k = step(now, from, 0.6) * (1 - step(now, 5, 0.4)); return [...[-1, 0, 1].map((j) => ln([[x, y], [between(x, 200 + j * 26, 0.72), between(y, 166 + j * 22, 0.72)]], tone, i ? 4 : 6, k)), dot(x, y, 15, tone, 0.35 + 0.65 * k)]; }), ...ball('a', 200, 254, 1.3, mix(INK, GROUND, 0.4 + 0.3 * step(now, 0.2, 0.6) + 0.15 * step(now, 1.2) + 0.1 * step(now, 2.2)))); },
  'High-key lighting': () => open(...lit(-2.1, 2.1, 0.62, { tone: PALE, all: 0.7 }).map((l) => (l.key?.startsWith('dark') ? { ...l, tone: dim(PALE, 0.7) } : l))), 'Low-key lighting': () => open(...lit(-2.5, 0.72, 0.13, { rays: 0.4 })),
  Contrast: (t) => { const k = between(0.12, 1, swing(t, 4.4)); return open(...steps(9, (q, i) => { const v = 0.5 + (q - 0.5) * k; return full(box(24 + i * 38.4, 74, 35, 160), v > 0.5 ? mix(INK, PALE, (v - 0.5) * 2) : dim(PALE, v * 2), 1, `lit-${i}`); })); },
  'Monochromatic colour design': (t) => open(...steps(8, (_, i) => ln(wave(54 + i * 28, 10, 48, i * 1.3 + t * 0.4), dim(COOL, 0.35 + ((i * 3) % 8) * 0.08), 13, 1, `lit-${i}`)), ...ball('a', 200, 232, 1.7, mix(COOL, INK, 0.72))),
  Exposure: (t) => { const k = swing(t, 5), r = between(12, 40, k); return open(...steps(8, (_, i) => { const a = (i / 8) * TAU + k; return ln([[92 + cos(a) * 58, 156 + sin(a) * 58], [92 + cos(a + 1.1) * r, 156 + sin(a + 1.1) * r]], PALE, 6); }), ln(ring(92, 156, 58), PALE, 6), ...[0, 1, 2, 3, 4].map((i) => ln(wave(96 + i * 30, 7, 24, i + t * 0.3, 196, 372), mix(INK, COOL, k), 6, between(0.18, 1, k), `line-${i}`)), ln(box(186, 74, 188, 166), INK, 5)); },
  Filter: (t) => open(...steps(7, (_, i) => ln([[-8, 84 + i * 24], [186, 84 + i * 24]], WARM, 5)), ...steps(7, (_, i) => ln([[204, 84 + i * 24], [400, 84 + i * 24]], COOL, 5)), ...steps(7, (_, i) => { const x = turn(t * 70 + i * 97, 410) - 10; return dot(x, 84 + i * 24, 6.5, x < 195 ? INK : mix(COOL, INK, 0.6)); }), full(box(186, 58, 18, 196), COOL, 0.9)),

  // The frame
  'Extreme long shot': (t) => screen(...place(0.24, 40, -190, { t })), 'Long shot': (t) => screen(...place(1.72, 0, -48, { t })), 'Medium long shot': (t) => screen(...place(2.25, 0, -54, { t })), 'Medium shot': (t) => screen(...place(3, 0, -58, { t })), 'Medium close-up': (t) => screen(...place(4.1, 0, -46, { t })), 'Close-up': (t) => screen(...place(6, 0, -40, { t })),
  'Extreme close-up': (t) => { const look = sin(t * 1.3) * 16, lid = 1 - 0.92 * max(0, 1 - abs(turn(t, 3.4) - 2.4) / 0.13), eye = (d: number) => steps(25, (q) => [72 + q * 246, 146 + d * sin(q * PI) * 66 * lid]); return screen(dot(195, 146, 240, WARM, 1, 'a-ball'), full([...eye(-1), ...eye(1).reverse()], INK), dot(195 + look, 146, 40 * lid, GROUND), dot(195 + look + 10, 134, 8 * lid, INK), ln(eye(-1), dim(WARM, 0.35), 9)); },
  'Canted framing': (t) => screen(...place(1.5, -22, -52, { t, tilt: 0.3 + sin(t * 0.8) * 0.03 })),
  Framing: (t) => { const k = floor(turn(t / 1.5, 3)), [x, y, w] = [[105, 156, 104], [139, 150, 216], [173, 104, 66]][k], q = ease((turn(t, 1.5)) / 0.7), [u, v, z] = [[173, 104, 66], [105, 156, 104], [139, 150, 216]][k]; return seenIn({ x: between(u, x, q), y: between(v, y, q), w: between(z, w, q), h: between(z, w, q) * 0.63, out: 0.25 }, ...place(1.1, 20, -46, { t })); },
  Frontality: (t) => { const k = step(turn(t, 4.4), 1) - step(turn(t, 4.4), 3.9); return open(...[78, 195, 312].flatMap((x, i) => eye(x, 150, 46, between([0.9, -0.9, 0.8][i], 0, k), 1, [PALE, WARM, COOL][i], `eye-${i}`))); },
  'Mise-en-scène': (t) => { const now = turn(t, 5.6), k = (i: number) => step(now, 0.3 + i * 0.75, 0.5) * (1 - step(now, 5.2, 0.4)); return screen(ln([[30, 224], [360, 224]], PALE, 6, k(0), 'ground-0'), full(box(62, 104, 56, 118), COOL, k(0)), dot(108, 166, 4, WARM, k(0)), ln([[262, 44], [262, 78]], PALE, 4, k(1)), full([[242, 98], [252, 76], [272, 76], [282, 98], [242, 98]], WARM, k(1)), ...[-1, 0, 1].map((j) => ln([[262 + j * 9, 106], [262 + j * 30, 178]], WARM, 3.4, 0.55 * k(1))), ln([[182, 138], [182, 222]], INK, 7, k(2)), ln([[182, 182], [226, 182], [226, 222]], INK, 7, k(2)), full([[184, 176], [226, 176], [226, 170], [218, 170], [216, 152], [194, 152], [192, 170], [184, 170], [184, 176]], WARM, k(3))); },
  'Aspect ratio': (t) => { const k = floor(turn(t / 1.7, 3)), q = ease(turn(t, 1.7) / 0.6), S = [[210, 158], [290, 157], [340, 145]], [a, b] = [S[(k + 2) % 3], S[k]]; return seenIn({ w: between(a[0], b[0], q), h: between(a[1], b[1], q), out: 0.16 }, ...place(1.35, -18, -50, { t })); },
  'Academy ratio': (t) => { const k = step(turn(t, 4.6), 0.5, 1.4); return seenIn({ w: 233, h: 170 }, ...place(1.4, -18, -50, { t }), ln([[94, 214], [94, 214 - 136 * k]], INK, 7), ln([[94, 214], [94 + 186 * k, 214]], INK, 7), ln([[88, 78], [100, 78]], INK, 6, k), ln([[280, 208], [280, 220]], INK, 6, k)); },
  'Anamorphic lens': (t) => { const k = swing(t, 5), s = between(0.42, 1, k), X = (x: number) => 195 + (x - 195) * s; return seenIn({ w: 312 * s, h: 150 }, ...[0, 1, 2].map((i) => ln(wave(110 + i * 34, 8, 46, i * 1.7).map(([x, y]) => [X(x), y]), dim(COOL, 0.65), 3.6, 1, `line-${i}`)), ln(ring(195, 146, 52).map(([x, y]) => [X(x), y]), WARM, 9), ...[-108, 108].map((d) => full(ring(195 + d, 160, 26).map(([x, y]) => [X(x), y]), PALE, 0.9))); },
  Mask: (t) => { const x = 195 + sin(t * 0.7) * 52; return seenIn({ x, y: 146, w: 172, h: 172, round: 1, out: 0.05 }, ...place(1.5, -22, -50, { t })); },
  Masking: (t) => { const k = swing(t, 5), h = between(1, 34, k); return screen(...place(1.5, -22, -52, { t }), full(box(30, 48, 330, h), GROUND), full(box(30, 244 - h, 330, h), GROUND), ln([[39, 48 + h], [351, 48 + h]], WARM, 6), ln([[39, 244 - h], [351, 244 - h]], WARM, 6)); },
  Overlap: (t) => { const x = 236 - swing(t, 5) * 50; return open(...plain(t), floor2(246), ...ball('b', x, 240, 1.55, PALE), dot(148, 176, 74, GROUND), ...ball('a', 148, 246, 1.85, WARM)); },
  'Size diminution': (t) => open(ln([[-10, 268], [262, 118]], dim(COOL, 0.7), 3.4), ln([[400, 268], [262, 118]], dim(COOL, 0.7), 3.4), ...[4, 3, 2, 1, 0].flatMap((i) => { const z = 1 / (1 + (i + 1 - round(t, 2.6)) * 0.62), x = 262 - 176 * z, foot = 118 + 142 * z; return [ln([[x, foot], [x, foot - 118 * z]], i % 2 ? PALE : WARM, 11 * z, min(1, (4.6 - i) * 0.6), `bead-${i}`), dot(x, foot - 140 * z, 32 * z, i % 2 ? PALE : WARM, min(1, (4.6 - i) * 0.6))]; })),
  'Aerial perspective': (t) => open(...[4, 3, 2, 1, 0].map((i) => full([...steps(33, (q) => { const x = -12 + q * 414; return [x, 212 - i * 34 - 24 * abs(sin(x / (58 + i * 9) + i * 2.1)) + sin(t * 0.5 + i) * 2]; }), [402, 300], [-12, 300]], dim([WARM, PALE, COOL, COOL, COOL][i], [0.95, 0.62, 0.62, 0.36, 0.18][i]), 1, `line-${i}`))),
  'Deep space': (t) => open(...[0, 1, 2, 3].map((i) => { const z = 1 / (1 + i * 0.75); return ln(box(195 - 184 * z, 130 - 104 * z, 368 * z, 224 * z), dim(COOL, 0.85 - i * 0.14), 7 * z + 1); }), ...ball('b', 200 + sin(t * 0.8) * 9, 172, 0.27, PALE), ...ball('a', 108, 262, 2, WARM)),
  'Shallow space': (t) => open(...steps(9, (_, i) => ln([[14 + i * 45, 44], [14 + i * 45, 224]], dim(COOL, 0.6), 9)), floor2(232), ...ball('b', 84 + sin(t) * 5, 232, 1.3, PALE), ...ball('a', 196, 232, 1.3, WARM), ...ball('c', 306 - sin(t) * 5, 232, 1.3, INK)),
  'Deep focus': (t) => open(...[0, 1, 2, 3].map((i) => ln([[195 + (i - 1.5) * 26, 132], [195 + (i - 1.5) * 260, 290]], dim(COOL, 0.6), 3.4, 1, `line-${i}`)), ...ball('c', 268 + sin(t) * 5, 150, 0.36, INK), ...ball('b', 220, 198, 0.9, PALE), ...ball('a', 98, 274, 2.1, WARM)),
  'Depth of field': (t) => { const at = 2 + 1.5 * sin(t * 0.8), X = (i: number) => 52 + i * 72; return open(floor2(242), ...[0, 1, 2, 3].flatMap((i) => ball((['a', 'b', 'c', 'd'] as const)[i], X(i) + 30, 240, 1.05 - i * 0.14, [WARM, PALE, INK, PALE][i], { soft: ease(abs(i + 0.5 - at) - 0.55) })), ...[-1, 1].map((s) => ln([[X(at) + s * 52, 62], [X(at) + s * 52, 252]], COOL, 5))); },
  'Racking focus': (t) => { const k = swing(t, 4.4); return open(...plain(t).map((l) => ({ ...l, seen: 0.5 })), ...ball('b', 288, 206, 0.95, PALE, { soft: 1 - k }), ...ball('a', 116, 262, 2, WARM, { soft: k })); },
  'Focal length': (t) => { const F = between(74, 208, swing(t, 5)), X = 116; return open(...lens(X), ...rays(X, F, t), ln([[X, 254], [X + F, 254]], INK, 5), ...[X, X + F].map((x) => ln([[x, 246], [x, 262]], INK, 5))); },
  Lens: (t) => open(...lens(176), ...rays(176, 128, t)),
  'Zoom lens': (t) => { const k = swing(t, 4.6); return screen(...place(between(1.15, 5, k), between(-24, 0, k), between(-50, -40, k), { t })); },
  Cinematography: (t) => open(...[[110, 92, 46], [198, 96, 38]].flatMap(([x, y, r], k) => [ln(ring(x, y, r), k ? PALE : COOL, 6), ...[0, 1, 2, 3].map((i) => { const a = (i / 4) * TAU + t * (k ? 1.6 : 1.3); return ln([[x + cos(a) * 9, y + sin(a) * 9], [x + cos(a) * (r - 6), y + sin(a) * (r - 6)]], k ? PALE : COOL, 5); })]), full(box(78, 142, 154, 84), dim(INK, 0.9), 1, 'camera'), full([[232, 168], [262, 152], [262, 216], [232, 200], [232, 168]], WARM, 1, 'camera-front'), ...[-3, -2, -1, 0, 1, 2, 3].map((i) => ln([[272, 184 + i * 7], [396, 184 + i * 28]], i % 2 ? WARM : PALE, 4.4, 0.55 + 0.4 * sin(t * 2 + i), `ray-${i}`))),
  'Point-of-view shot': (t) => { const shut = max(0, 1 - abs(turn(t, 3.2) - 2.2) / 0.22), lid = (s: number) => [...steps(25, (q) => [30 + q * 330, 146 + s * (100 - 34 * (1 - sin(q * PI)) * 2) * (1 - shut)]), [360, 146 + s * 130], [30, 146 + s * 130]]; return screen(...place(1.9, -30 + sin(t * 0.9) * 34, -56, { t }), full(lid(-1), dim(WARM, 0.5)), full(lid(1), dim(WARM, 0.5))); },

  // The camera moves
  Pan: (t) => screen(...place(1.7, between(-84, 40, swing(t, 4.8)), -52, { t })), Tilt: (t) => screen(...place(2.1, between(0, 44, swing(t, 4.8)), between(-26, -132, swing(t, 4.8)), { t })),
  'Crane shot': (t) => { const k = swing(t, 5.4); return screen(...place(between(2.4, 0.62, k), between(0, -30, k), between(-52, -120, k), { t })); },
  'Handheld camera': (t) => screen(...place(1.9, -22 + sin(t * 6.1) * 5 + sin(t * 10.3) * 3, -52 + cos(t * 7.7) * 4, { t, tilt: sin(t * 4.7) * 0.045 })),
  'Whip pan': (t) => { const now = turn(t, 3), k = step(now, 1.2, 0.34) - step(now, 2.7, 0.3), quick = max(0, 1 - abs(now - 1.37) / 0.24, 1 - abs(now - 2.85) / 0.2); return screen(...place(2.2, between(-84, 0, k), -52, { t }).map((l) => ({ ...l, seen: l.seen * (1 - quick * 0.85) })), ...steps(9, (_, i) => ln([[36, 62 + i * 21], [354, 62 + i * 21]], [WARM, PALE, COOL][i % 3], 9, quick))); },
  'Tracking shot': (t) => { const go = t * 46; return screen(...[0, 1, 2].flatMap((i) => tree(turn(i * 150 - go * 0.45, 450) - 40, 204, 1.05, dim(COOL, 0.8))), ln([[30, 212], [360, 212]], PALE, 5, 1, 'ground-0'), ...ball('a', 196, 212, 1.05, WARM).map((l, i) => (i ? { ...l, at: rolled(l.at, 196, 172, t * 2.4) } : l)), ...[0, 1, 2, 3].map((i) => ln([[turn(i * 120 - go * 1.7, 480) - 50, 40], [turn(i * 120 - go * 1.7, 480) - 50, 250]], dim(PALE, 0.32), 13))); },
  Dolly: (t) => { const x = between(96, 292, swing(t, 5)); return open(ln([[10, 236], [380, 236]], PALE, 5, 1, 'ground-0'), ...steps(9, (_, i) => ln([[26 + i * 42, 244], [26 + i * 42, 254]], dim(PALE, 0.5), 7)), ln([[x - 56, 206], [x + 56, 206]], WARM, 14), ...[-40, 40].flatMap((d) => [ln(ring(x + d, 222, 12), INK, 6), ln([[x + d, 222], [x + d + cos(x / 12) * 10, 222 + sin(x / 12) * 10]], INK, 4)]), ln([[x, 200], [x, 140]], PALE, 8), full(box(x - 34, 96, 56, 42), INK, 1, 'camera'), full([[x + 22, 110], [x + 44, 98], [x + 44, 136], [x + 22, 124], [x + 22, 110]], WARM, 1, 'camera-front')); },
  Reframing: (t) => { const walk = sin(t * 1.1) * 74, late = sin(t * 1.1 - 0.55) * 74; return screen(...[0, 1, 2, 3].map((i) => ln([[70 + i * 96 - late * 1.3, 40], [70 + i * 96 - late * 1.3, 216]], dim(COOL, 0.7), 15, 1, `line-${i}`)), ln([[30, 216], [360, 216]], PALE, 5, 1, 'ground-0'), ...ball('a', 195 + (walk - late) * 1.3, 214, 1.3, WARM)); },
  'Long take': (t) => { const q = round(t, 7), at = (u: number) => [20 + u * 350, 150 + sin(u * 11) * 44 * (0.5 + 0.5 * sin(u * 5))], [x, y] = at(q); return open(ln(steps(60, at), dim(COOL, 0.8), 4), ln(steps(60, (u) => at(u * q)), WARM, 8), ln(box(x - 36, y - 24, 72, 48), INK, 5), dot(x, y, 8, INK)); },
  Rate: (t) => { const row = (y: number, n: number, k: string): Stroke[] => steps(n, (q, i) => full(box(24 + q * (342 - 300 / n), y, 300 / n, 52), floor(turn(t * 3, n)) === i ? WARM : dim(PALE, 0.4), 1, `${k}-${i}`)); return open(...row(84, 12, 'many'), ...row(178, 4, 'few')); },
  Ramping: (t) => { const now = turn(t, 3.6) / 3.6, warp = now < 0.3 ? now * 1.5 : now < 0.72 ? 0.45 + (now - 0.3) * 0.26 : 0.56 + (now - 0.72) * 1.57, at = (q: number) => [20 + q * 350, 226 - abs(sin(q * PI * 2)) * 140]; return open(floor2(240), ...steps(14, (_, i) => { const n = max(0, now - i * 0.02), w = n < 0.3 ? n * 1.5 : n < 0.72 ? 0.45 + (n - 0.3) * 0.26 : 0.56 + (n - 0.72) * 1.57, [x, y] = at(w); return dot(x, y, 13 - i * 0.7, WARM, 0.5 * (1 - i / 14)); }), dot(at(warp)[0], at(warp)[1], 14, INK, 1, 'a-ball')); },

  // From shot to shot
  Cut: (t) => screen(...(turn(t, 3) < 1.5 ? place(1.35, -20, -52, { t }) : place(5.4, 0, -40, { t }))),
  'Jump cut': (t) => { const i = floor(turn(t / 0.95, 4)); return screen(...plain(), floor2(222), ...ball('a', [82, 158, 236, 312][i], [222, 176, 222, 196][i], 1.15, WARM)); },
  'Shot/reverse shot': (t) => { const one = turn(t, 3.2) < 1.6, s = one ? 1 : -1, talk = abs(sin(t * 6)) * 5; return screen(dot(195 - s * 118, 214, 78, one ? PALE : WARM, 1, one ? 'b-ball' : 'a-ball'), dot(195 + s * 62, 138, 44 + talk * 0.4, one ? WARM : PALE, 1, one ? 'a-ball' : 'b-ball'), ...[1, 2].map((i) => ln(ring(195 + s * 62, 138, 50 + i * 13 + talk, s > 0 ? PI * 0.75 : -PI * 0.25, s > 0 ? PI * 1.25 : PI * 0.25), INK, 4, 0.9 - i * 0.3))); },
  'Eyeline match': (t) => screen(...(turn(t, 3.6) < 1.8 ? eye(180, 146, 92, ease(turn(t, 3.6) / 0.6)) : [...plain(t), floor2(222), ...tree(140, 220, 1.4), dot(258, 96, 24, INK, 1, 'moon')])),
  'Match on action': (t) => { const q = turn(t, 3) / 3, near = q > 0.5, at = (u: number) => [between(74, 316, u), 214 - sin(u * PI) * 138], big = (u: number) => { const [x, y] = at(u); return [195 + (x - 256) * 1.9, 146 + (y - 138) * 1.9]; }, put = near ? big : at; return screen(floor2(near ? 290 : 224), ln(steps(25, put), dim(COOL, 0.8), near ? 6 : 4), dot(put(q)[0], put(q)[1], near ? 32 : 17, WARM, 1, 'a-ball')); },
  'Graphic match': (t) => { const one = turn(t, 3.2) < 1.6; return screen(...(one ? [ln(ring(195, 146, 62), PALE, 11), ...steps(9, (_, i) => { const a = (i / 8) * TAU + t; return ln([[195, 146], [195 + cos(a) * 58, 146 + sin(a) * 58]], PALE, 5); })] : [dot(195, 146, 66, WARM), ...steps(13, (_, i) => { const a = (i / 12) * TAU; return ln([[195 + cos(a) * 78, 146 + sin(a) * 78], [195 + cos(a) * (90 + sin(t * 3 + i) * 5), 146 + sin(a) * (90 + sin(t * 3 + i) * 5)]], WARM, 6); })])); },
  Crosscutting: (t) => { const one = turn(t, 2) < 1, go = t * 60; return open(ln(box(18, 74, 168, 160), INK, 5, one ? 1 : 0.25), ln(box(204, 74, 168, 160), INK, 5, one ? 0.25 : 1), ...ball('a', 102, 214, 1.05, WARM, { seen: one ? 1 : 0.25 }).map((l, i) => (i ? { ...l, at: rolled(l.at, 102, 174, t * 4) } : l)), ln([[24, 216], [180, 216]], PALE, 4, one ? 0.8 : 0.2), ...[0, 1, 2].map((i) => full(box(214 + i * 50, 150 + sin(t * 9 + i) * 1.5, 44, 44), COOL, one ? 0.25 : 1)), ...[0, 1, 2, 3].map((i) => ln([[212 + turn(i * 42 - go, 150), 210], [228 + turn(i * 42 - go, 150), 210]], PALE, 5, one ? 0.2 : 0.9))); },
  'Continuity editing': (t) => { const x = -20 + round(t, 3.6) * 430, y = 170 - abs(sin(x / 38)) * 46; return open(...[0, 1, 2].map((i) => { const on = x > three(i) && x < three(i) + 102; return panel(i, INK, on ? 1 : 0.4); }), ln([[24, 184], [366, 184]], dim(PALE, 0.6), 4), dot(x, y, 14, WARM, 1, 'a-ball')); },
  '180° system': (t) => { const a = PI / 2 + sin(t * 0.8) * 1.15; return open(...above(), ln(ring(195, 128, 122, 0.1, PI - 0.1), dim(PALE, 0.55), 4), ...camera(195 + cos(a) * 122, 128 + sin(a) * 122, a + PI)); },
  'Axis of action': (t) => { const now = turn(t, 4), up = step(now, 0.4, 0.9) * (1 - step(now, 2.6, 0.9)), hit = max(0, 1 - abs(now - 1.35) / 0.3); return open(ln([[-10, 128], [400, 128]], mix(WARM, INK, 1 - hit), 6 + hit * 6, 1, 'axis'), dot(126, 128, 19, GROUND), dot(264, 128, 19, GROUND), dot(126, 128, 15, WARM, 1, 'a-ball'), dot(264, 128, 15, PALE, 1, 'b-ball'), ...camera(195, between(236, 166, up), -PI / 2)); },
  'Screen direction': (t) => { const q = round(t, 1.9), side = floor(turn(t / 1.9, 2)); return open(...[0, 1].flatMap((i) => { const x0 = 18 + i * 186, on = side === i; return [ln(box(x0, 84, 168, 136), INK, 5, on ? 1 : 0.35, `panel-${i}`), ln([[x0 + 118, 196], [x0 + 146, 206], [x0 + 118, 216]].map(([x, y]) => [x, y - 6]), WARM, 5, on ? 1 : 0.35)]; }), ...ball('a', 46 + side * 186 + q * 112, 186, 0.75, WARM)); },
  'Constructive editing': (t) => { const n = floor(turn(t, 4.2)), k = (i: number) => (n >= i ? 1 : 0), x = three(1) + 34; return open(...[0, 1, 2].map((i) => panel(i, INK, n >= i ? 1 : 0.3)), ...eye(three(0) + 51, 146, 34, 1), ln(ring(x, 146, 14), WARM, 7, k(1)), ln([[x + 14, 146], [x + 54, 146], [x + 54, 160]], WARM, 7, k(1)), ln([[x + 40, 146], [x + 40, 157]], WARM, 7, k(1)), full(box(three(2) + 28, 106, 46, 92), COOL, k(2)), dot(three(2) + 65, 152, 4.5, INK, k(2))); },
  'Establishing shot': (t) => screen(...(turn(t, 4) < 2.6 ? place(0.5, -10, -110, { t }) : place(3.6, 0, -46, { t }))), 'Reestablishing shot': (t) => { const k = turn(t, 4.4); return screen(...(k < 1 ? place(3.6, 0, -46, { t }) : k < 2 ? place(3.6, -84, -52, { t }) : place(0.72, -10, -74, { t }))); },
  'Elliptical editing': (t) => { const now = turn(t, 3.4), q = now < 1.3 ? (now / 1.3) * 0.28 : 0.74 + min(1, (now - 1.3) / 1.4) * 0.26, X = (u: number) => 30 + u * 330, Y = (u: number) => 230 - floor(u * 8) * 17; return open(ln(steps(65, (u) => [X(u), Y(min(0.999, u))]), dim(PALE, 0.7), 5), ...steps(9, (_, i) => dot(X(0.32 + i * 0.045), Y(0.32 + i * 0.045) - 26, 3, dim(PALE, 0.5))), ...ball('a', X(q), Y(min(0.999, q)) - 3, 0.46, WARM)); },
  'Overlapping editing': (t) => { const now = turn(t, 3.6), q = now < 1.5 ? now / 1.5 * 0.72 : 0.36 + min(1, (now - 1.5) / 1.5) * 0.64, at = (u: number) => [36 + u * 318, 214 - sin(u * PI) * 134]; return open(floor2(240), ln(steps(33, at), dim(COOL, 0.7), 4), ln(steps(17, (u) => at(0.36 + u * 0.36)), COOL, 11), dot(at(q)[0], at(q)[1], 15, WARM, 1, 'a-ball')); },
  'Cheat cut': (t) => { const two = turn(t, 3.4) > 1.7; return screen(...plain(), floor2(two ? 236 : 222), ...ball('a', two ? 134 : 104, two ? 236 : 222, two ? 1.7 : 1, WARM), ...ball('b', two ? 262 : 300, two ? 236 : 222, two ? 1.7 : 1, PALE), ln([[150, 236], [254, 236]], WARM, 5, two ? 0 : 0.9)); },
  Dissolve: (t) => { const k = swing(t, 5); return screen(...place(1.6, -26, -52, { t }).map((l) => ({ ...l, seen: l.seen * (1 - k) })), ...sunset(t).map((l) => ({ ...l, seen: l.seen * k }))); },
  Superimposition: (t) => screen(...sunset(t).map((l) => ({ ...l, seen: l.seen * 0.55 })), ...eye(195, 140, 104, sin(t * 0.8)).map((l) => ({ ...l, seen: 0.5 }))),
  'Fade-in': (t) => { const k = step(turn(t, 4), 0.5, 2); return screen(...place(1.6, -26, -52, { t }).map((l) => ({ ...l, seen: l.seen * k }))); }, 'Fade-out': (t) => { const k = 1 - step(turn(t, 4), 0.7, 2); return screen(...place(1.6, -26, -52, { t }).map((l) => ({ ...l, seen: l.seen * k }))); },
  Wipe: (t) => { const x = 40 + ease(turn(t, 3.6) / 2.4) * 312; return screen(...place(1.6, -26, -52), full(box(30, 40, x - 30, 220), GROUND), ...steps(8, (_, i) => ln([[34, 62 + i * 24], [max(34, x), 62 + i * 24]], [WARM, PALE][i % 2], 10)), ln([[x, 40], [x, 252]], INK, 8)); },
  Iris: (t) => { const s = between(14, 420, swing(t, 5)); return seenIn({ x: 195, y: 118, w: s, h: s, round: 1, edge: 1 }, ...place(1.9, 0, -54, { t })); },
  'Montage sequence': (t) => { const n = floor(turn(t / 0.62, 5)); return screen(...[() => sunset(t), () => [ln(ring(195, 146, 58), PALE, 10), ...steps(7, (_, i) => { const a = (i / 6) * TAU + t * 5; return ln([[195, 146], [195 + cos(a) * 54, 146 + sin(a) * 54]], PALE, 5); })], () => [...steps(4, (_, i) => ln([[195 + (i - 1.5) * 18, 60], [195 + (i - 1.5) * 96, 250]], COOL, 6)), ...steps(5, (_, i) => ln([[120 - i * 12, 90 + i * 34], [270 + i * 12, 90 + i * 34]], WARM, 6))], () => eye(195, 146, 92, -0.8), () => steps(9, (_, i) => dot(92 + (i % 3) * 102, 84 + floor(i / 3) * 62, 20, [WARM, PALE, COOL][i % 3]))][n]()); },
  'Nondiegetic insert': (t) => { const now = turn(t, 3.6); return screen(...(now > 1.5 && now < 2.5 ? [full(box(30, 40, 330, 212), WARM), ...steps(8, (_, i) => { const a = (i / 7) * TAU; return ln([[195 + cos(a) * 26, 146 + sin(a) * 26], [195 + cos(a) * 82, 146 + sin(a) * 82]], GROUND, 13); }), dot(195, 146, 20, GROUND)] : place(1.6, -26, -52, { t }))); },
  Editing: (t) => { const k = step(turn(t, 5), 0.8, 1.3) * (1 - step(turn(t, 5), 4.4, 0.6)), to = [2, 0, 3, 1]; return open(...[0, 1, 2, 3].flatMap((i) => { const x = between(56 + i * 92, 100 + to[i] * 62, k), y = between(150 + sin(i * 2.1) * 52, 152, k), tone = [WARM, PALE, COOL, INK][i]; return [full(box(x - 28, y - 40, 56, 80), dim(tone, 0.75), 1, `panel-${i}`), ...[-30, 30].map((d) => ln([[x - 20, y + d], [x + 20, y + d]], GROUND, 5))]; })); },

  // The sound
  'Diegetic sound': (t) => seenIn({ out: 0.12 }, ...sound(236, 196, t, WARM), ln([[236, 200], [236, 240]], INK, 7), ln([[222, 240], [250, 240]], INK, 7)),
  'Nondiegetic sound': (t) => seenIn({ x: 236, w: 246, h: 170, out: 1 }, ...ball('a', 236, 222, 1, dim(PALE, 0.8)), ...sound(26, 76, t, WARM, { far: 380, pace: 64 })),
  'External diegetic sound': (t) => { const hear = max(0, sin(t * 5)) * 5; return open(...sound(102, 156, t, WARM, { far: 270 }), dot(102, 156, 40, WARM, 1, 'a-ball'), dot(292, 156, 40 + hear, PALE, 1, 'b-ball'), ...[0, 1].map((i) => ln(ring(292, 156, 54 + i * 13 + hear, PI * 0.78, PI * 1.22), INK, 5, 0.9 - i * 0.35))); },
  'Internal diegetic sound': (t) => open(dot(146, 154, 96, WARM, 1, 'a-ball'), ...sound(146, 154, t, GROUND, { far: 82, pace: 30 }).map((l) => ({ ...l, tone: GROUND })), dot(318, 196, 40, PALE, 1, 'b-ball')),
  'Simultaneous sound': (t) => rails(t, 0), 'Nonsimultaneous sound': (t) => rails(t, -112),
  'Synchronous sound': (t) => mouth(t, 0), 'Asynchronous sound': (t) => mouth(t, 0.75),
  Fidelity: (t) => { const now = turn(t, 1.4), odd = turn(t, 2.8) > 1.4, hit = ease(now / 0.2), a = between(-1.5, -0.35, hit) - 1.1 * ease((now - 0.5) / 0.8); return open(ln([...steps(17, (q) => [118 + q * 154, 170 - sin(q * PI) * 13])], INK, 6), ln([[118, 170], [118, 226], [272, 226], [272, 170]], PALE, 7), ln([[300, 70], [195 + cos(a) * 34, 168 + min(0, sin(a)) * 60]], WARM, 8), ...[0, 1, 2].map((i) => { const r = 34 + now * 74 + i * 22, seen = max(0, 1 - now * 0.8) * hit; return ln(odd ? steps(33, (q) => { const b = -PI + q * PI, s = r + (floor(q * 32) % 2 ? 11 : -4); return [195 + cos(b) * s, 160 + sin(b) * s * 0.8]; }) : steps(33, (q) => { const b = -PI + q * PI; return [195 + cos(b) * r, 160 + sin(b) * r * 0.8]; }), odd ? COOL : WARM, 5, seen, `ring-${i}`); })); },
  'Sound bridge': (t) => { const x = turn(t * 70, 480) - 20; return open(ln(box(18, 62, 168, 106), INK, 5, 1, 'panel-0'), ln(box(204, 62, 168, 106), INK, 5, 1, 'panel-1'), ...tree(102, 160, 0.92), dot(288, 118, 28, WARM, 1, 'a-ball'), ln([[214, 154], [364, 154]], PALE, 4), voice(116, 372, 214, t, 24, WARM, 'voice'), voice(18, 108, 214, t, 14, COOL, 'voice-2'), ln([[x, 190], [x, 240]], INK, 4)); },
  'Dialogue overlap': (t) => { const one = turn(t, 4) < 2, s = one ? 1 : -1; return seenIn({ y: 122, h: 156, w: 300, out: 1 }, dot(195 - s * 112, 184, 66, one ? PALE : WARM, 1, one ? 'b-ball' : 'a-ball'), dot(195 + s * 58, 116, 38, one ? WARM : PALE, 1, one ? 'a-ball' : 'b-ball'), full(box(-10, 202, 410, 90), GROUND, 1, 'under'), full(box(-10, -20, 50, 230), GROUND, 1, 'side-0'), full(box(350, -20, 50, 230), GROUND, 1, 'side-1'), voice(24, 366, 242, t, 24, WARM, 'voice')); },
  'Sound perspective': (t) => { const k = swing(t, 5.4), s = between(0.3, 1.5, k), x = between(284, 150, k), foot = between(150, 272, k); return open(...[0, 1, 2, 3].map((i) => ln([[300 + (i - 1.5) * 12, 128], [150 + (i - 1.5) * 230, 300]], dim(COOL, 0.45), 3, 1, `line-${i}`)), ...sound(x, foot - 86 * s, t, WARM, { far: 60 + 200 * s, wide: 1.5 + 6 * s, pace: 20 + 40 * s }), dot(x, foot - 86 * s, 24 * s, INK, 1, 'a-ball')); },
  Mixing: (t) => open(...[WARM, PALE, COOL].map((tone, i) => ln(steps(60, (q) => { const x = -8 + q * 210, k = ease((x - 70) / 120); return [x, between(76 + i * 78, 154 + (i - 1) * 8, k) + sin(x * [0.32, 0.12, 0.06][i] + t * [5, 3, 2][i]) * [11, 14, 17][i] * (1 - k * 0.8)]; }), tone, 6, 1, `voice-${i}`)), voice(196, 400, 154, t, 38, INK, 'voice')),

  // How it is made
  Preproduction: (t) => { const q = step(turn(t, 5), 0.3, 3), all = [[120, 226], [120, 150], [195, 92], [270, 150], [270, 226], [120, 226]]; return open(full(box(56, 46, 278, 214), dim(PALE, 0.16)), ln(box(56, 46, 278, 214), PALE, 4), ...[0, 1, 2, 3, 4, 5].map((i) => ln([[56, 78 + i * 30], [334, 78 + i * 30]], dim(COOL, 0.32), 2)), ln(all, dim(INK, 0.28), 3), ln(partly(all, q), INK, 7), ...pencil(partly(all, q).at(-1)!)); },
  Storyboard: (t) => { const n = turn(t, 5) / 1; return open(...[0, 1, 2, 3].flatMap((i) => { const x = 36 + (i % 2) * 166, y = 46 + floor(i / 2) * 110, k = step(n, 0.2 + i * 0.8, 0.5); const draws = [[ln([[x + 14, y + 78], [x + 138, y + 78]], PALE, 4, k), dot(x + 108, y + 28, 10, WARM, k)], [ln([[x + 46, y + 80], [x + 46, y + 48], [x + 76, y + 20], [x + 106, y + 48], [x + 106, y + 80], [x + 46, y + 80]], PALE, 5, k), full(box(x + 67, y + 48, 18, 16), WARM, k)], [full(box(x + 38, y + 18, 76, 60), WARM, k), ln([[x + 76, y + 18], [x + 76, y + 78]], GROUND, 6, k), ln([[x + 38, y + 48], [x + 114, y + 48]], GROUND, 6, k)], [ln([[x + 22, y + 66], [x + 112, y + 34]], PALE, 5, k), ln([[x + 94, y + 30], [x + 114, y + 33], [x + 104, y + 50]], PALE, 5, k)]][i]; return [ln(box(x, y, 152, 94), INK, 4.5, 0.35 + 0.65 * k, `panel-${i}`), ...draws]; })); },
  Postproduction: (t) => { const go = turn(t * 40, 62); return open(...steps(8, (_, i) => { const x = i * 62 - 40 - go; return full(box(x, 78, 56, 72), dim([WARM, PALE, COOL][turn(i + floor((t * 40) / 62), 3)], 0.75)); }), voice(-10, 400, 204, t, 26, INK, 'voice'), ln([[195, 60], [195, 246]], WARM, 6)); },
  'Special effects': (t) => { const k = 1 - swing(t, 5); return screen(...[0, 1, 2, 3].map((i) => ln([[40, 206 + i * 12], [100, 110 + i * 12], [150, 160 + i * 12], [220, 84 + i * 12], [352, 214 + i * 12]].map(([x, y]) => [x + 210 * k, y]), dim(COOL, 1 - i * 0.18), i ? 4 : 7)), dot(300, 92 - 110 * k, 24, PALE, 1, 'moon'), ...cabin(126 - 170 * k, 232, 0.95), ln([[40, 234], [352, 234]], PALE, 5, 1, 'ground-0')); },
  'Matte work': (t) => { const k = 1 - swing(t, 5), dx = 236 * k; return screen(dot(195 + sin(t * 1.6) * 16, 206, 26, WARM, 1, 'a-ball'), ln([[140, 234], [250, 234]], PALE, 4), ...[[38, 46, 100, 198], [252, 46, 100, 198], [138, 46, 114, 62]].map(([x, y, w, h]) => full(box(x + dx, y, w, h), dim(COOL, 0.5))), ln([[138 + dx, 244], [138 + dx, 108], [252 + dx, 108], [252 + dx, 244]], PALE, 5), ...[70, 100, 290, 320].map((x, i) => ln([[x + dx, 84], [x + dx, 236]], dim(PALE, 0.5), 5, 1, `line-${i}`))); },
  'Rear projection': (t) => { const go = t * 90; return open(ln(box(34, 48, 250, 154), INK, 5), ...[0, 1, 2].flatMap((i) => { const x = turn(i * 92 - go, 276) + 24; return x > 46 && x < 272 ? [ln([[x, 188], [x, 100]], COOL, 9)] : []; }), ln([[40, 190], [278, 190]], dim(PALE, 0.6), 4), ...[-1, 1].map((s) => ln([[382, 124], [290, 124 + s * 68]], PALE, 3.4, 0.7)), ...car(160, 262 + sin(t * 11) * 1.4, 1.5, WARM)); },
  'Computer-generated imagery': (t) => { const k = step(turn(t, 5), 0.3, 2.6), P = [[214, 238], [252, 128], [292, 188], [330, 92], [382, 238]]; return open(floor2(240), ...cabin(98, 238, 1.15), ln(partly(P, k), COOL, 6), ...[1, 2, 3, 4].map((i) => ln(P.map(([x, y]) => [between(300, x, 1 - i * 0.2), between(238, y, 1 - i * 0.2)]), COOL, 2.4, step(turn(t, 5), 0.8 + i * 0.4, 0.5))), ...P.map(([x, y], i) => dot(x, y, 6, INK, step(turn(t, 5), 0.3 + i * 0.6, 0.3)))); },
  '2D computer animation': (t) => { const a = sin(t * 2.6), P = [[262, 150], [214, 112], [150, 112], [104, 150], [150, 190], [214, 190], [262, 150]], tail = [[262, 150], [318, 112 + a * 22], [318, 190 + a * 22], [262, 150]]; return open(...steps(9, (_, i) => ln([[i * 48, 40], [i * 48, 264]], dim(COOL, 0.3), 2)), ...steps(6, (_, i) => ln([[0, 46 + i * 43], [390, 46 + i * 43]], dim(COOL, 0.3), 2)), full(tail, PALE), full(P, WARM), dot(140, 142, 7, GROUND), ...[...P.slice(1), ...tail.slice(1, 3)].map(([x, y]) => full(box(x - 5, y - 5, 10, 10), INK))); },
  '3D computer animation': (t) => open(...[-2, -1, 0, 1, 2].map((i) => { const y = i * 30, r = sqrt(82 * 82 - y * y); return ln(steps(33, (q) => [195 + cos(q * TAU) * r, 154 + y + sin(q * TAU) * r * 0.24]), COOL, 3.6); }), ...steps(6, (_, i) => { const a = t * 0.8 + (i / 6) * PI; return ln(steps(33, (q) => { const b = q * TAU; return [195 + cos(b) * 82 * sin(a), 154 + sin(b) * 82 + cos(b) * 82 * cos(a) * 0.24]; }), i % 2 ? WARM : PALE, 4.4); })),
  'Cel animation': (t) => { const n = floor(turn(t * 4, 5)); return open(...[4, 3, 2, 1, 0].flatMap((i) => { const x = 46 + i * 34, y = 118 - i * 16, on = n === i; return [full(box(x, y, 150, 118), GROUND, 0.55), ln(box(x, y, 150, 118), on ? INK : dim(PALE, 0.45), on ? 5 : 3.4), dot(x + 30 + i * 23, y + 88 - abs(sin(i * 0.8)) * 54, 12, WARM, on ? 1 : 0.35)]; })); },
  Pixillation: (t) => { const n = floor(t * 4), x = 66 + turn(n * 37, 258), a = [-0.2, 0.16, 0, 0.3, -0.12][turn(n, 5)], put = (at: number[][]) => at.map(([u, v]) => [x + u * cos(a) - v * sin(a), 236 + u * sin(a) + v * cos(a)]); return open(floor2(240), ...steps(5, (_, i) => dot(66 + turn((n - i - 1) * 37, 258), 254, 3.4, PALE, 0.8 - i * 0.14)), ln(put([[-24, -106], [-24, 0]]), WARM, 9), ln(put([[-24, -50], [26, -50], [26, 0]]), WARM, 9), ln(put([[-24, -84], [-24, -84.1]]), WARM, 14)); },

  // What it all means
  'Abstract form': (t) => open(...steps(12, (_, i) => { const x = 60 + (i % 4) * 90, y = 78 + floor(i / 4) * 76, k = (i + floor(i / 4)) % 3, a = t * 0.8 + i * 0.4, s = 21 + sin(t * 1.6 + i) * 4; return k === 0 ? dot(x, y, s, WARM) : k === 1 ? ln(steps(5, (_, j) => [x + cos(a + (j / 4) * TAU) * s, y + sin(a + (j / 4) * TAU) * s]), COOL, 7) : ln(ring(x, y, s, a, a + 4.2), PALE, 7); })),
  'Associational form': (t) => { const n = floor(turn(t, 3.6) / 1.2); return open(ln(steps(33, (q) => [68 + q * 254, 154 - sin(q * PI) * 78 - 44]), dim(PALE, 0.4), 3.4), ...[0, 1, 2].flatMap((i) => { const x = 72 + i * 123, r = n === i ? 45 : 38; return [[dot(x, 160, r * 0.7, WARM), ...steps(9, (_, j) => { const a = (j / 8) * TAU + t * 0.3; return ln([[x + cos(a) * r * 0.9, 160 + sin(a) * r * 0.9], [x + cos(a) * r * 1.2, 160 + sin(a) * r * 1.2]], WARM, 5); })], [ln([...steps(13, (q) => [x - r + q * 2 * r, 160 - sin(q * PI) * r * 0.62]), ...steps(13, (q) => [x + r - q * 2 * r, 160 + sin(q * PI) * r * 0.62])], INK, 6), dot(x, 160, r * 0.42, COOL)], [ln(ring(x, 160, r), PALE, 7), ...steps(7, (_, j) => { const a = (j / 6) * TAU + t; return ln([[x, 160], [x + cos(a) * r, 160 + sin(a) * r]], PALE, 4); })]][i]; })); },
  'Categorical form': (t) => { const n = floor(turn(t, 3.6) / 0.9); return open(...steps(16, (_, i) => { const c = i % 4, x = 60 + c * 90, y = 70 + floor(i / 4) * 56, on = n === c ? 1 : 0.4, s = 14 + floor(i / 4) * 2.4; return c === 0 ? dot(x, y, s, WARM, on) : c === 1 ? full(box(x - s, y - s, s * 2, s * 2), COOL, on) : c === 2 ? ln([[x, y - s], [x + s, y + s], [x - s, y + s], [x, y - s]], PALE, 6, on) : ln(ring(x, y, s), INK, 6, on); })); },
  'Rhetorical form': (t) => { const now = turn(t, 5), k = (i: number) => step(now, 0.3 + i * 0.7, 0.5) * (1 - step(now, 4.6, 0.4)); return open(floor2(246), ...[0, 1, 2].map((i) => ln([[104 + i * 91, 240], [104 + i * 91, 240 - 108 * k(i)]], [COOL, PALE, COOL][i], 24)), full([[64, 122], [195, between(20, 62, k(3))], [326, 122], [64, 122]].map(([x, y]) => [x, y - 40 * (1 - k(3))]), WARM, 0.25 + 0.75 * k(3))); },
  Auteur: (t) => { const q = round(t, 5), n = min(2, floor(q * 3)), u = min(1, (q * 3 - n) * 1.15), sign = (x: number) => steps(40, (v) => [x + v * 76 + cos(v * 15) * 10, 146 + sin(v * 15) * 22]); return open(...[0, 1, 2].flatMap((i) => [panel(i, [COOL, PALE, COOL][i], 0.8), ln(sign(three(i) + 13), dim(WARM, 0.25), 3), ln(partly(sign(three(i) + 13), i < n ? 1 : i === n ? u : 0), WARM, 6, i <= n ? 1 : 0)]), dot(...(partly(sign(three(n) + 13), u).at(-1) as [number, number]), 10, INK, 1, 'bead-5')); },
  'Film noir': (t) => { const smoke = steps(24, (q) => [324 + sin(q * 6 + t * 1.4) * 15 * q, 206 - q * 130]); return open(...steps(9, (_, i) => ln([[-10, 40 + i * 27], [400, 74 + i * 27]], dim(WARM, 0.55), 9, 1, `lit-${i}`)), full([[62, 232], [104, 216], [122, 142], [148, 134], [170, 146], [192, 134], [216, 142], [232, 216], [276, 232], [168, 250], [62, 232]], GROUND), full([[74, 230], [110, 216], [128, 148], [148, 142], [170, 154], [190, 142], [210, 148], [226, 216], [264, 230], [168, 242], [74, 230]], dim(COOL, 0.6), 1, 'hat'), ln([[116, 204], [168, 212], [222, 204]], INK, 11), ln([[282, 238], [332, 238]], INK, 7), ln([[300, 232], [322, 216]], INK, 5), dot(323, 215, 4, WARM), ln(smoke, PALE, 5, 0.7)); },
  Ideology: (t) => { const a = sin(t * 0.7) * 1.1 - 0.4; return open(...steps(24, (_, i) => { const x = 45 + (i % 6) * 60, y = 64 + floor(i / 6) * 58, b = a + sin(t * 0.7 - i * 0.05) * 0.06; return [ln([[x - cos(b) * 20, y - sin(b) * 20], [x + cos(b) * 20, y + sin(b) * 20]], [WARM, PALE, COOL][i % 3], 7), dot(x + cos(b) * 20, y + sin(b) * 20, 8, [WARM, PALE, COOL][i % 3])]; }).flat()); },
  Interpretation: (t) => { const k = swing(t, 5), s = between(1, 0, k); return open(full(steps(41, (q) => { const a = q * TAU, c = cos(a), d = sin(a), sq = 1 / max(abs(c), abs(d)); return [195 + c * 58 * between(sq, 1, s), 150 + d * 58 * between(sq, 1, s)]; }), WARM), dot(40, 226, 15, PALE, between(0.35, 1, s)), dot(350, 226, 15, COOL, between(1, 0.35, s)), ...[-1, 1].map((d) => ln([[54, 216], [136, 150 + d * 46]], PALE, 3.4, 0.8 * s)), ...[-1, 1].map((d) => ln([[336, 216], [254, 150 + d * 46]], COOL, 3.4, 0.8 * (1 - s)))); },
  Meaning: (t) => { const y = 112 + sin(t * 1.1) * 4; return open(full([[195, y - 62], [224, y - 22], [248, y], [142, y], [166, y - 30], [195, y - 62]], INK), ...[0, 1, 2].map((i) => full([[142 - i * 22, y + 8 + i * 48], [248 + i * 20, y + 8 + i * 48], [258 + i * 12, y + 48 + i * 48], [128 - i * 10, y + 48 + i * 48], [142 - i * 22, y + 8 + i * 48]], dim([WARM, PALE, COOL][i], [0.75, 0.5, 0.42][i]))), ln(wave(116, 5, 30, t * 1.2), COOL, 6, 1, 'line-0')); },
  Style: (t) => { const go = t * 1.4; return open(...[0, 1, 2].map((i) => ln(steps(90, (q) => { const x = -6 + q * 402, a = x * 0.13 + go; return [x + cos(a) * 11, 86 + i * 66 + [sin(x / 60) * 16, (x - 195) * 0.12, -sin(x / 44) * 20][i] + sin(a) * 15]; }), [WARM, PALE, COOL][i], 6))); },
  Typage: (t) => { const n = floor(turn(t, 3.6) / 1.2), on = (i: number) => (n === i ? 1 : 0.42), up = (i: number) => (n === i ? 6 : 0); return open(...[78, 195, 312].map((x, i) => ln([[x - 44, 214], [x + 44, 214]], dim(PALE, 0.7), 5, 1, `ground-${i}`)), full([[34, 200], [50, 164], [78, 152], [108, 166], [114, 188], [136, 200], [34, 200]].map(([x, y]) => [x, y - up(0)]), COOL, on(0)), dot(78, 150 - up(0), 6, COOL, on(0)), full(box(168, 92 - up(1), 54, 108), INK, on(1)), ln([[146, 200 - up(1)], [244, 200 - up(1)]], INK, 9, on(1)), ln([[170, 180 - up(1)], [220, 180 - up(1)]], COOL, 11, on(1)), full([...steps(17, (q) => [312 - cos(q * PI) * 44, 200 - sin(q * PI) * 78 - up(2)])], WARM, on(2)), full([[338, 196], [366, 214], [346, 222], [330, 200]].map(([x, y]) => [x, y - up(2)]), WARM, on(2)), ...[0, 1, 2].map((i) => dot(292 + i * 20, 164 + (i % 2) * 14 - up(2), 5, GROUND, on(2)))); },
};
/** A small house with a light in it. */
function cabin(x: number, foot: number, s: number): Stroke[] { const w = [[-34, 0], [-34, -56], [0, -92], [34, -56], [34, 0], [-34, 0]].map(([u, v]) => [x + u * s, foot + v * s]); return [full(w, dim(PALE, 0.3), 1, 'cabin'), ln(w, PALE, 6 * s, 1, 'house'), full(box(x - 12 * s, foot - 48 * s, 24 * s, 24 * s), WARM, 1, 'window')]; }
/** Points turned round another. */
function rolled(at: number[][], x: number, y: number, a: number): number[][] { return at.map(([u, v]) => [x + (u - x) * cos(a) - (v - y) * sin(a), y + (u - x) * sin(a) + (v - y) * cos(a)]); }
function lens(x: number): Stroke[] { return [full([...steps(17, (q) => [x - 13 * sin(q * PI) - 3, 62 + q * 176]), ...steps(17, (q) => [x + 13 * sin(q * PI) + 3, 238 - q * 176])], COOL, 0.9)]; }
/** Light through a lens at `x`, that meets `F` behind it. */
function rays(x: number, F: number, t: number): Stroke[] {
  return [...[-3, -2, -1, 0, 1, 2, 3].flatMap((i) => { const y = 150 + i * 24, q = turn(t * 0.55 + i * 0.31, 1) * (x + F + 10) - 10; return [ln([[-10, y], [x, y], [x + F, 150], [x + F + 90, 150 - (i * 24 * 90) / F]], i % 2 ? PALE : WARM, 4, 0.75, `ray-${i}`), dot(q, q < x ? y : between(y, 150, (q - x) / F), 5, INK)]; }), dot(x + F, 150, 11, INK)];
}
/** Two people from above, and the line between them. */
function above(): Stroke[] { return [ln([[20, 128], [370, 128]], WARM, 5, 1, 'axis'), dot(140, 128, 20, GROUND), dot(250, 128, 20, GROUND), dot(140, 128, 15, WARM, 1, 'a-ball'), dot(250, 128, 15, PALE, 1, 'b-ball')]; }
/** What is seen on one line, and what is heard on the other. */
function rails(t: number, off: number): Stage {
  const x = 60 + round(t, 4) * 270, y = x + off, seen = off && y < 24 ? 0.25 : 1;
  return open(ln([[20, 108], [370, 108]], dim(COOL, 0.8), 5), ln([[20, 214], [370, 214]], dim(WARM, 0.8), 5), ln([[x, 124], [max(24, y), 196]], PALE, 3.4, 0.7), full(box(x - 20, 84, 40, 48), INK, 1, 'panel-0'), ...[0, 1, 2].map((i) => ln(ring(max(24, y), 214, 10 + turn(t * 24 + i * 12, 36)), WARM, 4.4, seen * (1 - turn(t * 24 + i * 12, 36) / 36))), dot(max(24, y), 214, 10, WARM, seen, 'source'));
}
/** A mouth, and the voice that belongs to it, or does not. */
function mouth(t: number, late: number): Stage {
  const say = (u: number) => max(0, sin(u * 4.2)) ** 0.7, wide = say(t);
  return open(ln([...steps(17, (q) => [96 + q * 198, 112 - sin(q * PI) * (12 + wide * 26)]), ...steps(17, (q) => [294 - q * 198, 112 + sin(q * PI) * (12 + wide * 30)])], WARM, 15), ...steps(33, (q, i) => { const x = 22 + q * 346, h = say(t - late - (1 - q) * 3) * 27 + 1; return ln([[x, 222 - h], [x, 222 + h]], i === 32 ? INK : COOL, 5.4); }));
}
/** A line as far as it is drawn, 0 to 1. */
function partly(points: number[][], q: number): number[][] {
  const long = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
  let left = long.reduce((a, b) => a + b, 0) * q;
  const out = [points[0]];
  for (let i = 0; i < long.length && left > 0; i++) { const u = min(1, left / (long[i] || 1)); out.push([between(points[i][0], points[i + 1][0], u), between(points[i][1], points[i + 1][1], u)]); left -= long[i]; }
  return out.length > 1 ? out : [points[0], points[0]];
}
function pencil([x, y]: number[]): Stroke[] { return [ln([[x + 8, y - 11], [x + 40, y - 56]], WARM, 11), ln([[x, y], [x + 7, y - 10]], INK, 5)]; }
function sunset(t: number): Stroke[] { return [dot(195, 150, 48, WARM), ...steps(6, (_, i) => ln(wave(164 + i * 16, 4, 20, t + i * 1.4), i % 2 ? PALE : COOL, 6))]; }

const POINTS = 40;
/** The same line in a fixed number of points, all as far apart, so that any line can turn into any other. */
function even(at: number[][]): number[][] {
  const far = [0];
  for (let i = 1; i < at.length; i++) far.push(far[i - 1] + Math.hypot(at[i][0] - at[i - 1][0], at[i][1] - at[i - 1][1]));
  let i = 0;
  return steps(POINTS, (q) => { const d = q * far.at(-1)!; while (i < at.length - 2 && far[i + 1] < d) i++; const k = far[i + 1] - far[i]; return at[i].map((v, n) => between(v, at[i + 1][n], k ? min(1, (d - far[i]) / k) : 0)); });
}
const keyed = (lines: Stroke[]) => new Map(lines.filter((l) => l.tone !== GROUND).map((l, i) => [l.key ?? i, l]));
/** A few places along a line, to compare it with another. */
const few = (l: Stroke) => { const p = even(l.at); return [0, 1, 2, 3, 4, 5, 6].map((i) => p[Math.round(i * (p.length - 1) / 6)]); };
/** How far one line has to go to become another, and whether it gets there sooner from its other end. */
function way(a: Stroke, b: Stroke, p = few(a), r = few(b)): { far: number; turned: boolean } {
  let there = 0, back = 0;
  for (let i = 0; i < 7; i++) { there += Math.hypot(p[i][0] - r[i][0], p[i][1] - r[i][1]); back += Math.hypot(p[i][0] - r[6 - i][0], p[i][1] - r[6 - i][1]); }
  return { far: min(there, back) / 7 + abs(a.wide - b.wide) * 0.8 + (a.tone === b.tone ? 0 : 14) + (a.full === b.full ? 0 : 40), turned: back < there - 1 };
}
interface Pairs { come: Map<Key, { from: Stroke; alone: boolean; turned: boolean }>; go: { from: Stroke; to: Key }[]; count: number; far: number }
type Key = string | number;
/** Which line becomes which. Those with one key belong together, and of the others always the two that are nearest. Where there are more on one side, several come out of one line, or go into one. */
function pairs(from: Stage, to: Stage): Pairs {
  const a = [...keyed(from.lines)], b = [...keyed(to.lines)], places = new Map([...a, ...b].map(([, l]) => [l, few(l)])), names = new Map(a), come: Pairs['come'] = new Map(), go: Pairs['go'] = [];
  const measure = (l: Stroke, m: Stroke) => way(l, m, places.get(l), places.get(m)), used = new Set<Stroke>();
  let far = 0;
  const take = (key: Key, l: Stroke, was: Stroke, alone: boolean) => { const w = measure(was, l); come.set(key, { from: was, alone, turned: w.turned }); far += w.far + (alone ? 0 : 45); if (alone) used.add(was); };
  for (const [key, l] of b) { const was = typeof key === 'string' ? names.get(key) : undefined; if (was) take(key, l, was, true); }
  const all = b.flatMap(([key, l]) => (come.has(key) ? [] : a.flatMap(([, was]) => (used.has(was) ? [] : [{ key, l, was, far: measure(was, l).far }])))).sort((x, y) => x.far - y.far);
  for (const { key, l, was } of all) if (!come.has(key) && !used.has(was)) take(key, l, was, true);
  const nearest = <T,>(them: [T, Stroke][], l: Stroke) => them.reduce<{ one: [T, Stroke]; far: number } | undefined>((best, one) => { const d = measure(one[1], l).far; return best && best.far <= d ? best : { one, far: d }; }, undefined);
  for (const [key, l] of b) if (!come.has(key)) { const near = nearest(a, l); if (near) take(key, l, near.one[1], false); }
  for (const [, was] of a) if (!used.has(was)) { const near = nearest(b, was); if (near) { go.push({ from: was, to: near.one[0] }); far += near.far + 45; } }
  return { come, go, count: b.length, far: far / max(1, b.length + go.length) };
}
const known = new WeakMap<Stage, Pairs>();
/** Between two stages, `q` of the way. What is cut out of a drawing, in the colour of the ground, waits until the rest has arrived. */
function meet(from: Stage, to: Stage, q: number): Stage {
  let set = known.get(from);
  if (!set || set.count !== keyed(to.lines).size) known.set(from, (set = pairs(from, to)));
  const move = (was: Stroke, l: Stroke, seen: number, turned = false): Stroke => {
    const x = even(was.at), y = even(l.at); if (turned) x.reverse();
    return { key: l.key, at: x.map((p, i) => [between(p[0], y[i][0], q), between(p[1], y[i][1], q)]), tone: mix(l.tone, was.tone, q), wide: between(was.wide, l.wide, q), seen, full: between(was.full, l.full, q) };
  };
  const b = keyed(to.lines), keys = new Map([...b].map(([key, l]) => [l, key]));
  const lines = [
    ...set.go.flatMap(({ from: was, to: key }) => { const l = b.get(key); return l ? [move(was, l, l.seen * was.seen * (1 - q))] : []; }),
    // Each in the order in which it is drawn at the end, with what is cut out in its place.
    ...to.lines.map((l) => {
      if (l.tone === GROUND) return { ...l, seen: l.seen * max(0, q * 4 - 3) };
      const was = set.come.get(keys.get(l)!);
      return was ? move(was.from, l, was.alone ? between(was.from.seen, l.seen, q) : l.seen * q, was.turned) : { ...l, seen: l.seen * q };
    }),
  ];
  const view = Object.fromEntries(Object.entries(to.view).map(([k, v]) => [k, between(from.view[k as keyof View], v, q)])) as unknown as View;
  return { lines, view };
}

const SOME = 2.2; // a moment at which every drawing can be told, in seconds
const costs = new Map<string, number>(), stood = new Map<string, Stage>();
const still = (term: string) => { const one = stood.get(term) ?? (ACTS[term] ?? ACTS.Form)(SOME); stood.set(term, one); return one; };
/** How much has to move for one term to become another. */
export function effort(a: string, b: string): number {
  const key = `${a}|${b}`, was = costs.get(key); if (was !== undefined) return was;
  const from = still(a), to = still(b), cost = pairs(from, to).far + (from.view.edge === to.view.edge ? 0 : 12);
  costs.set(key, cost); return cost;
}
/** Finds out one of the efforts that `follower` will ask for. Called while a drawing rests, so that nothing stands still when it has to choose. */
export function weigh(now: string, names: string[]) { const to = names.find((n) => n !== now && !costs.has(`${now}|${n}`)); if (to) effort(now, to); }
const CLOSE = 5;
/** The term to go on with: any one of the few that `now` turns into with the least effort, leaving out those of `past`, latest last, that were on not long ago. */
export function follower(now: string, names: string[], past: string[] = [], chance = Math.random()): string | undefined {
  const others = names.filter((n) => n !== now), lately = new Set(past.slice(-floor(others.length * 0.8)));
  const near = others.filter((n) => !lately.has(n)).sort((a, b) => effort(now, a) - effort(now, b)).slice(0, CLOSE);
  return near[floor(chance * near.length)];
}

function put(g: Pen, lines: Stroke[], much: number) {
  for (const { at, tone, wide, seen, full: fill } of lines) {
    if (seen * much < 0.01) continue;
    g.beginPath();
    for (const [x, y] of at) g.lineTo(x, y);
    g.globalAlpha = min(1, seen * much);
    if (fill > 0.01) { g.save(); g.globalAlpha *= fill; g.fillStyle = tone; g.fill(); g.restore(); }
    if (wide > 0) { g.strokeStyle = tone; g.lineWidth = wide; g.stroke(); }
  }
  g.globalAlpha = 1;
}
function paint(g: Pen, { lines, view }: Stage) {
  const { x, y, w, h, round: r, out, edge } = view, path = () => { g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, (r * min(w, h)) / 2); };
  if (out > 0.99) put(g, lines, 1);
  else { if (out > 0.01) put(g, lines, out); g.save(); path(); g.clip(); if (out > 0.01) { g.fillStyle = GROUND; g.fillRect(-20, -20, 430, 480); } put(g, lines, 1); g.restore(); }
  if (edge > 0.01) { path(); g.globalAlpha = edge; g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); g.globalAlpha = 1; }
}

const TURNS = 1; // how long the lines take from one term to the next, in seconds
/** A stage of its own for a page. `show` draws a term, and leads the lines there from whatever is drawn at that moment. */
export function newStage() {
  let on = '', since = 0, from: Stage | undefined, last: Stage | undefined;
  return (g: Pen, term: string, t: number, calm: boolean) => {
    if (term !== on) { from = calm ? undefined : last; on = term; since = t; }
    const at = calm ? SOME : max(0, t - since), to = (ACTS[term] ?? ACTS.Form)(at), q = from ? ease(at / TURNS) : 1;
    last = q < 1 ? meet(from!, to, q) : to;
    g.lineJoin = g.lineCap = 'round';
    paint(g, last);
    wear(g, FRAME.width, FRAME.height, 130);
  };
}
