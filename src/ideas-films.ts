// The drawings beside whole films, how films are made, and nine chapters more. ideas.ts has the others, and says how they are shown.
import { GROUND, mix } from './art.ts';
import type { Idea } from './ideas.ts';
import { between, COOL, disc, ease, INK, line, PALE, shape, steps, turn, WARM, type Pen } from './scene.ts';
import { box, car, ring } from './scene-parts.ts';

const { sin, cos, min, max, abs, floor, exp, PI } = Math, TAU = PI * 2;
const dim = (colour: string, much: number) => mix(colour, GROUND, much);
/** A line as far as it has been drawn, 0 to 1, and where its end is. */
function drawn(g: Pen, points: number[][], q: number, tone: string, wide: number): number[] {
  const till = q * (points.length - 1), i = min(points.length - 2, floor(till)), end = [between(points[i][0], points[i + 1][0], till - i), between(points[i][1], points[i + 1][1], till - i)];
  line(g, points, dim(tone, 0.25), 3); if (q > 0.002) line(g, [...points.slice(0, i + 1), end], tone, wide);
  return end;
}

export const FILM_IDEAS: Record<string, Idea> = {
  // An engine whose carriages have come loose. Above, both are in one picture. Below, one picture comes after the other.
  comedy: {
    high: 306, says: [[20, 134], [20, 290]],
    draw(g, t) {
      const now = turn(t, 9) / 9, wheels = (x: number, y: number, n: number, tone: string, gap = 22) => { for (let i = 0; i < n; i++) { const u = x + i * gap; line(g, ring(u, y, 7), tone, 3.4); line(g, [[u, y], [u + cos(t * 5) * 6, y + sin(t * 5) * 6]], tone, 2.4); } };
      const engine = (x: number, y: number, k: number) => { const c = dim(WARM, k); shape(g, [[x, y - 10], [x, y - 46], [x + 30, y - 46], [x + 30, y - 30], [x + 74, y - 30], [x + 80, y - 10]], c); shape(g, [[x + 7, y - 39], [x + 22, y - 39], [x + 22, y - 28], [x + 7, y - 28]], GROUND); shape(g, [[x + 56, y - 30], [x + 53, y - 50], [x + 71, y - 50], [x + 68, y - 30]], c); wheels(x + 14, y - 7, 3, dim(INK, k), 25); for (let i = 0; i < 4; i++) { const s = turn(t * 0.8 + i / 4, 1); disc(g, x + 62 - s * 46, y - 56 - s * 20, 4 + s * 7, dim(PALE, k * 0.6 * (1 - s))); } };
      const carriages = (x: number, y: number, k: number) => { for (let i = 0; i < 2; i++) { const u = x + i * 74; shape(g, [[u, y - 10], [u, y - 42], [u + 66, y - 42], [u + 66, y - 10]], dim(COOL, k)); for (let j = 0; j < 3; j++) shape(g, box(u + 8 + j * 19, y - 35, 12, 12), GROUND); wheels(u + 15, y - 7, 2, dim(INK, k), 36); } line(g, [[x - 8, y - 14], [x + 148, y - 14]], dim(COOL, k), 4); };
      const rail = (y: number, from: number, to: number) => { line(g, [[from, y], [to, y]], dim(PALE, 0.6), 3); for (let u = from + 6 - turn(t * 46, 18); u < to; u += 18) if (u > from) line(g, [[u, y + 5], [Math.min(to, u + 8), y + 5]], dim(PALE, 0.34), 3); };
      const inside = (x: number, w: number, y: number, h: number, paint: () => void) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = dim(COOL, 0.1); g.fillRect(x, y, w, h); paint(); g.restore(); };
      inside(20, 350, 8, 118, () => { rail(62, 0, 390); carriages(-170 + now * 580, 60, 1); rail(114, 0, 390); engine(150 + sin(t * 0.6) * 8, 112, 1); });
      line(g, box(20, 8, 350, 118), INK, 4);
      const first = 1 - ease((now - 0.46) / 0.05) + ease((now - 0.96) / 0.04), second = 1 - first;
      inside(20, 166, 176, 106, () => { rail(258, 0, 390); engine(62, 256, 0.35 + 0.65 * first); }); line(g, box(20, 176, 166, 106), dim(INK, 0.35 + 0.65 * first), 4);
      inside(204, 166, 176, 106, () => { rail(258, 0, 390); carriages(214, 256, 0.35 + 0.65 * second); }); line(g, box(204, 176, 166, 106), dim(INK, 0.35 + 0.65 * second), 4);
    },
  },
  // One small turn in a day, and what the film makes of it.
  drama: {
    high: 290, says: [[20, 84], [20, 274]],
    draw(g, t) {
      const q = min(1, turn(t, 9) / 7.4), X = 20 + q * 350, turnOf = (x: number) => exp(-(((x - 236) / 34) ** 2)), after = (x: number) => ease((x - 236) / 70), small = (x: number) => 40 + 2 * sin(x * 0.09) - 15 * turnOf(x) + 9 * after(x);
      const way = (f: (x: number) => number) => steps(121, (u) => [20 + u * 350, f(20 + u * 350)]), until = (all: number[][]) => all.filter(([x]) => x <= X);
      line(g, way(small), dim(PALE, 0.34), 3); line(g, until(way(small)), PALE, 5);
      for (let i = 6; i >= 0; i--) for (const s of i ? [-1, 1] : [1]) {
        const tone = [WARM, PALE, COOL][i % 3], big = (x: number) => 190 + 5 * sin(x * 0.05) - 62 * turnOf(x) * (1 - i * 0.03) + 30 * after(x) + s * i * (2 + 12 * exp(-(((x - 236) / 62) ** 2))) * (1 + 0.12 * sin(t * 1.6 + i));
        line(g, way(big), dim(tone, 0.2 - i * 0.015), i ? 2.4 : 4); line(g, until(way(big)), dim(tone, 1 - i * 0.1), i ? 3.6 : 7.5);
      }
      const swell = turnOf(X); disc(g, X, small(X), 12, GROUND); disc(g, X, small(X), 8.5, INK);
      const Y = 190 + 5 * sin(X * 0.05) - 62 * turnOf(X) + 30 * after(X); disc(g, X, Y, 15 + 9 * swell, GROUND); disc(g, X, Y, 11 + 9 * swell, INK);
    },
  },
  // A leap. Above, in pieces that get shorter and shorter. Below, it hangs in the air.
  action: {
    high: 306, says: [[20, 118], [20, 290]],
    draw(g, t) {
      const now = turn(t, 8), cuts = [0, 0.27, 0.47, 0.62, 0.73, 0.81, 0.87, 0.92, 0.96, 1], q = min(1, now / 3.4), X = 20 + q * 350, lit = cuts.findIndex((c, i) => q >= c && q < (cuts[i + 1] ?? 9));
      const leap = (u: number) => [between(0.04, 0.96, u), 4 * u * (1 - u)];
      for (let i = 0; i < 9; i++) {
        const a = 20 + cuts[i] * 350, w = (cuts[i + 1] - cuts[i]) * 350 - 4, on = i === lit && q < 1; g.save(); g.beginPath(); g.rect(a, 12, w, 90); g.clip(); g.fillStyle = dim([WARM, COOL, PALE][i % 3], on ? 0.42 : 0.17); g.fillRect(a, 12, w, 90);
        for (let j = 0; j < 7; j++) { const y = 20 + j * 13, s = turn(j * 71 + t * 190, w + 60) - 40; line(g, [[a + s, y], [a + s + 24, y]], dim([WARM, COOL, PALE][i % 3], on ? 0.95 : 0.36), 3); }
        const [, high] = leap((i + 0.5) / 9); disc(g, a + w / 2, 86 - high * 52, min(10, w * 0.42), on ? INK : dim(INK, 0.5)); g.restore(); line(g, box(a, 12, w, 90), on ? INK : dim(PALE, 0.42), on ? 4 : 2.4);
      }
      if (q < 1) { line(g, [[X, 4], [X, 110]], GROUND, 10); line(g, [[X, 4], [X, 110]], INK, 4); }
      const s = ease((now - 3.3) / 4.4), u = 0.18 + 0.64 * s, put = (v: number) => { const [x, h] = leap(v); return [20 + x * 350, 262 - h * 78]; };
      g.save(); g.beginPath(); g.rect(20, 164, 350, 110); g.clip(); g.fillStyle = dim(COOL, 0.14); g.fillRect(20, 164, 350, 110); line(g, steps(61, put), dim(PALE, 0.45), 2.6);
      for (let i = 1; i < 9; i++) { const [x, y] = put(max(0, u - i * 0.032)); disc(g, x, y, 13 - i, dim(WARM, 0.55 - i * 0.05)); }
      for (let i = 0; i < 22; i++) { const [x, y] = put(0.18), a = -0.2 - ((i * 37) % 100) / 100 * 2.7, far = (18 + ((i * 53) % 70)) * (0.4 + s), S = 2 + (i % 3); disc(g, x + cos(a) * far, y + sin(a) * far + s * s * 34, S, dim(i % 2 ? PALE : WARM, 0.9 - 0.4 * s)); }
      const [x, y] = put(u); disc(g, x, y, 17, GROUND); disc(g, x, y, 13, INK); g.restore(); line(g, box(20, 164, 350, 110), INK, 4);
    },
  },
  // A ship by a planet, visitors, something that divides, and a city.
  'science-fiction': {
    high: 340, says: [[20, 148], [205, 148], [20, 322], [205, 322]],
    draw(g, t) {
      const frame = (x: number, y: number, tone: string, paint: () => void) => { g.save(); g.beginPath(); g.rect(x, y, 165, 118); g.clip(); g.fillStyle = dim(tone, 0.13); g.fillRect(x, y, 165, 118); paint(); g.restore(); line(g, box(x, y, 165, 118), dim(tone, 0.75), 3.6); };
      frame(20, 12, WARM, () => { for (let i = 0; i < 16; i++) disc(g, 20 + turn(i * 61 - t * 5, 165), 18 + ((i * 37) % 106), i % 3 ? 1.5 : 2.5, dim(PALE, 0.8)); const band = (from: number, to: number) => line(g, steps(31, (q) => { const a = between(from, to, q); return [106 + cos(a) * 52, 74 + sin(a) * 13 - cos(a) * 12]; }), PALE, 4.5); band(PI, TAU); disc(g, 106, 74, 31, GROUND); disc(g, 106, 74, 28, WARM); band(0, PI); const a = t * 0.8, x = 106 + cos(a) * 68, y = 70 - sin(a) * 42; line(g, steps(12, (q) => [106 + cos(a - q * 0.7) * 68, 70 - sin(a - q * 0.7) * 42]), dim(INK, 0.4), 2.6); disc(g, x, y, 5, INK); });
      frame(205, 12, COOL, () => { line(g, steps(30, (q) => [205 + q * 165, 118 - 9 * sin(q * 5)]), dim(PALE, 0.9), 4); [[252, 0, 0.8], [326, 1.6, 0.62], [290, 3.1, 1]].forEach(([x, late, size]) => { const y = 38 + size * 18 + sin(t * 1.3 + late) * 5, w = 25 * size, on = 0.18 + 0.14 * sin(t * 2.2 + late); shape(g, [[x - w * 0.4, y], [x + w * 0.4, y], [x + w * 1.05, 126], [x - w * 1.05, 126]], dim(COOL, on)); shape(g, ring(x, y, w, w * 0.32), INK); shape(g, steps(21, (q) => [x + cos(PI + q * PI) * w * 0.5, y - w * 0.12 + sin(PI + q * PI) * w * 0.52]), COOL); }); });
      frame(20, 186, PALE, () => { const k = 0.5 - 0.5 * cos(t * 0.75), X = 102, Y = 245; for (const s of [-1, 1]) for (let i = 0; i < 1 + (k > 0.5 ? 1 : 0); i++) { const x = X + s * k * 31, y = Y + (i ? 1 : k > 0.5 ? -1 : 0) * ease((k - 0.5) / 0.5) * 24, r = 30 - k * 11; disc(g, x, y, r, dim(PALE, 0.42)); line(g, ring(x, y, r), PALE, 4); disc(g, x, y, r * 0.36, WARM); } });
      frame(205, 186, WARM, () => { for (let i = 0; i < 9; i++) { const x = 209 + i * 18, h = 42 + ((i * 53) % 58), tone = [COOL, WARM, PALE][i % 3]; shape(g, box(x, 304 - h, 15, h), dim(tone, 0.55)); for (let y = 304 - h + 7; y < 300; y += 9) if ((floor(t * 1.4 + i * 2.7) + floor(y)) % 3) disc(g, x + 7.5, y, 2.1, INK); } for (let i = 0; i < 3; i++) { const x = 205 + turn(t * (26 + i * 11) + i * 60, 185) - 10, y = 204 + i * 13; line(g, [[x - 15, y], [x, y]], dim(COOL, 0.7), 2.6); disc(g, x, y, 3.6, INK); } });
    },
  },
  // One line of things that happened, of which only the last is known. Whoever looks finds them one by one.
  mystery: {
    high: 262, says: [[20, 98], [20, 246]],
    draw(g, t) {
      const now = turn(t, 13), at = [44, 118, 192, 266, 340], order = [2, 0, 3, 1], X = (i: number) => at[i], found = (i: number) => (i === 4 ? 1 : ease((now - 1.6 - order.indexOf(i) * 2) / 0.7) * (1 - ease((now - 12.2) / 0.7))), low = [74, 162, 250, 338], tones = [COOL, WARM, PALE, COOL];
      line(g, [[20, 48], [370, 48]], dim(PALE, 0.36), 3); for (let i = 0; i < 4; i++) { const k = min(found(i), found(i + 1)); if (k > 0.02) line(g, [[X(i), 48], [between(X(i), X(i + 1), k), 48]], dim(PALE, 0.95), 6); }
      low.forEach((x, n) => { const i = order[n], k = found(i); line(g, steps(31, (q) => [between(x, X(i), ease(q)), between(200, 48, q)]).slice(0, max(2, floor(k * 31))), dim(tones[i], k * 0.7), 3); disc(g, x, 200, 13, dim(tones[i], 0.22 + 0.78 * k)); });
      at.forEach((x, i) => { const k = found(i); disc(g, x, 48, 21, GROUND); line(g, ring(x, 48, 15), dim(i === 4 ? INK : tones[i], 0.45 + 0.55 * k), 3.6); if (k > 0.02) disc(g, x, 48, 14 * k, i === 4 ? INK : tones[i]); });
      const n = min(3, max(0, (now - 1.2) / 2)), i = min(2, floor(n)), x = between(low[i], low[i + 1], ease((n - i - 0.45) / 0.5)); line(g, ring(x, 200, 25), GROUND, 11); line(g, ring(x, 200, 25), INK, 5); line(g, [[x + 18, 218], [x + 34, 234]], INK, 8);
    },
  },
  // A house on a plain. Below, the same house where nothing has to stay on the ground.
  fantasy: {
    high: 316, says: [[20, 116], [20, 300]],
    draw(g, t) {
      const house = (x: number, y: number, k: number, tone: string, lit: string) => { shape(g, box(x - 21 * k, y - 30 * k, 42 * k, 30 * k), tone); shape(g, [[x - 28 * k, y - 29 * k], [x, y - 54 * k], [x + 28 * k, y - 29 * k]], tone); shape(g, box(x - 6 * k, y - 21 * k, 12 * k, 12 * k), lit); };
      const plain = dim(PALE, 0.55); line(g, [[20, 88], [370, 88]], plain, 4); for (let i = 0; i < 4; i++) line(g, [[20, 22 + i * 13], [370, 22 + i * 13]], dim(PALE, 0.14), 2); house(195, 87, 1, plain, GROUND); for (const x of [58, 90, 122, 286, 318, 350]) line(g, [[x, 88], [x, 72]], plain, 3.4); line(g, [[50, 78], [130, 78]], plain, 2.6); line(g, [[278, 78], [358, 78]], plain, 2.6);
      g.save(); g.beginPath(); g.rect(20, 146, 350, 138); g.clip(); g.fillStyle = dim(COOL, 0.13); g.fillRect(20, 146, 350, 138);
      disc(g, 320, 176, 19, WARM); disc(g, 292, 168, 7, PALE); for (let i = 0; i < 22; i++) disc(g, 20 + turn(i * 83, 350), 150 + turn(i * 47, 100), i % 4 ? 1.5 : 2.6, dim(PALE, 0.5 + 0.5 * sin(t * 1.6 + i)));
      [[78, 212, 0.62, COOL], [195, 224, 1, WARM], [304, 238, 0.7, PALE]].forEach(([x, y, k, tone], i) => { const X = x as number, Y = (y as number) + 7 * sin(t * 0.9 + i * 2), K = k as number, c = tone as string; shape(g, [[X - 50 * K, Y], [X + 50 * K, Y], [X + 26 * K, Y + 24 * K], [X + 4 * K, Y + 46 * K], [X - 20 * K, Y + 22 * K]], dim(c, 0.5)); line(g, [[X - 50 * K, Y], [X + 50 * K, Y]], c, 5); if (i === 1) house(X, Y, 0.92, c, INK); else { line(g, [[X, Y], [X, Y - 22 * K]], c, 4); for (let r = 13; r > 2; r -= 5) line(g, ring(X, Y - 32 * K, r), c, 3); } });
      line(g, steps(61, (q) => [20 + q * 350, 268 + 5 * sin(q * 17 + t)]), dim(COOL, 0.85), 4); g.restore(); line(g, box(20, 146, 350, 138), INK, 4);
    },
  },
  // Three stories that take a week, a day, and an hour. All of them arrive together.
  war: {
    high: 340, says: [[20, 92], [20, 208], [20, 324]],
    draw(g, t) {
      const q = min(1, turn(t, 11) / 9.4), end = 350, rows: [number, string, number][] = [[14, PALE, 7], [130, COOL, 3], [246, WARM, 1]];
      rows.forEach(([y, tone, parts], k) => {
        g.save(); g.beginPath(); g.rect(20, y, 350, 62); g.clip(); g.fillStyle = dim(tone, 0.13); g.fillRect(20, y, 350, 62); const X = 20 + q * end;
        g.fillStyle = dim(tone, 0.2); g.fillRect(20, y, X - 20, 62);
        for (let i = 1; i < parts; i++) line(g, [[20 + (i * 350) / parts, y], [20 + (i * 350) / parts, y + 62]], dim(tone, 0.5), 2.4);
        if (k === 0) { line(g, [[20, y + 50], [370, y + 50]], dim(PALE, 0.7), 4); for (let i = 0; i < 26; i++) line(g, [[28 + i * 13.4, y + 48], [28 + i * 13.4, y + 34 - (i * 7) % 5]], 28 + i * 13.4 < X ? PALE : dim(PALE, 0.34), 4.6); }
        if (k === 1) { line(g, steps(61, (u) => [20 + u * 350, y + 46 + 3.4 * sin(u * 40 + t * 2.4)]), COOL, 4); const b = X - 26, bob = 2.5 * sin(t * 2); shape(g, [[b - 24, y + 34 + bob], [b + 24, y + 34 + bob], [b + 15, y + 45 + bob], [b - 16, y + 45 + bob]], INK); shape(g, [[b - 1, y + 30 + bob], [b - 1, y + 9 + bob], [b + 15, y + 30 + bob]], INK); }
        if (k === 2) { const a = X - 24, v = y + 30 + 7 * sin(t * 1.4); for (let i = 0; i < 6; i++) { const u = 20 + turn(i * 67 - t * 90, 350); line(g, [[u, y + 9 + i * 9], [u + 28, y + 9 + i * 9]], dim(WARM, 0.5), 2.6); } shape(g, [[a - 23, v - 3], [a + 17, v - 5], [a + 24, v], [a + 17, v + 4], [a - 23, v + 2]], INK); shape(g, [[a - 2, v], [a - 13, v + 17], [a - 5, v + 17], [a + 9, v]], INK); shape(g, [[a - 22, v - 2], [a - 27, v - 12], [a - 21, v - 12], [a - 13, v - 3]], INK); }
        g.restore(); line(g, box(20, y, 350, 62), dim(tone, 0.95), 4);
      });
    },
  },
  // The three stories, as they go up and down.
  'sports-films': {
    high: 352, says: [[20, 94], [20, 208], [20, 322]],
    draw(g, t) {
      const q = min(1, turn(t, 7) / 5.6), ways: [(u: number) => number, string, number][] = [[(u) => 78 - 56 * ease(u) - 5 * sin(u * 17), WARM, 1], [(u) => 138 + 5 * sin(u * 15), COOL, 0.62], [(u) => 252 + 52 * ease(u / 0.42) - 50 * ease((u - 0.55) / 0.45), PALE, 1]];
      ways.forEach(([at, tone, end], k) => {
        const foot = 84 + k * 114; line(g, [[20, foot], [370, foot]], dim(COOL, 0.4), 2.6);
        const all = steps(61, (u) => [28 + u * end * 326, at(u * end)]), [x, y] = drawn(g, all, min(1, q / end), tone, 6.5), over = k === 1 && q > end;
        if (over) { const f = ease((q - end) / 0.2); line(g, [[x + 6, y - 13], [x + 6, y + 13]], INK, 5); disc(g, x + 6, between(y, foot - 8, f), 8, dim(INK, 1 - 0.5 * f)); } else { disc(g, x, y, 12, GROUND); disc(g, x, y, 8.5, INK); }
      });
    },
  },
  // A table with a glass on it, and the same table for someone who has drunk from it.
  'french-impressionism': {
    high: 214, says: [[20, 184], [205, 184]],
    draw(g, t) {
      const table = (bend: (x: number, y: number) => number[], k: number) => { const put = (a: number[], b: number[], tone: string, wide: number) => line(g, steps(15, (q) => bend(between(a[0], b[0], q), between(a[1], b[1], q))), dim(tone, k), wide); put([18, 104], [148, 104], PALE, 7); put([36, 106], [30, 146], PALE, 6); put([130, 106], [136, 146], PALE, 6); put([64, 60], [68, 100], INK, 5); put([98, 60], [94, 100], INK, 5); put([68, 100], [94, 100], INK, 5); put([66, 78], [96, 78], WARM, 6); put([68, 88], [94, 88], WARM, 9); put([64, 60], [98, 60], INK, 3); for (const y of [30, 44]) put([10, y], [155, y], COOL, 3); };
      for (const x of [20, 205]) { g.save(); g.beginPath(); g.rect(x, 22, 165, 150); g.clip(); g.fillStyle = dim(COOL, 0.1); g.fillRect(x, 22, 165, 150); const a = sin(t * 1.1) * 0.13;
        if (x === 20) table((u, v) => [x + u, 22 + v], 1); else for (const [k, off] of [[0.42, 15], [0.5, -13], [1, 0]]) table((u, v) => { const X = u - 82 + sin(v * 0.045 + t * 1.6) * 8 + off * sin(t * 0.8), Y = v - 80 + sin(u * 0.045 + t * 1.3) * 7; return [x + 82 + X * cos(a) - Y * sin(a), 102 + X * sin(a) + Y * cos(a)]; }, k);
        g.restore(); line(g, box(x, 22, 165, 150), dim(PALE, 0.8), 4); }
    },
  },
  // Three who tell of one person. Each knows a part, and there are gaps between.
  'citizen-kane': {
    high: 300, says: [[20, 96], [146, 96], [272, 96]],
    draw(g, t) {
      const X = 195, now = turn(t, 9), body = [...steps(25, (q) => [X + cos(PI * 0.64 + q * PI * 1.72) * 26, 184 + sin(PI * 0.64 + q * PI * 1.72) * 31]), [X + 15, 220], [X + 58, 236], [X + 70, 290], [X - 70, 290], [X - 58, 236], [X - 15, 220]];
      [[69, COOL, X - 44, 262, 31], [195, PALE, X, 178, 24], [321, WARM, X + 44, 266, 27]].forEach(([x, tone, px, py, r], i) => {
        const a = x as number, c = tone as string, k = ease((now - 0.6 - i * 2) / 1.2) * (1 - ease((now - 8.3) / 0.6)), b = [px as number, py as number];
        line(g, box(a - 49, 26, 98, 60), c, 5); if (i === 0) for (let j = 0; j < 4; j++) line(g, [[a - 36, 38 + j * 12], [a + (j === 3 ? 6 : 36), 38 + j * 12]], dim(c, 0.9), 4); else { const hop = k > 0.05 && k < 0.95 ? abs(sin(t * 6)) * 3 : 0; if (i === 1) { for (const s of [-1, 1]) line(g, ring(a + s * 17, 58 - hop, 11), c, 5); line(g, [[a - 5, 55 - hop], [a + 5, 55 - hop]], c, 4); for (const s of [-1, 1]) line(g, [[a + s * 28, 55 - hop], [a + s * 36, 48 - hop]], c, 4); } else { line(g, [[a - 9, 71 - hop], [a - 9, 41 - hop], [a + 15, 36 - hop], [a + 15, 66 - hop]], c, 5); disc(g, a - 15, 72 - hop, 7, c); disc(g, a + 9, 67 - hop, 7, c); } }
        const path = steps(21, (q) => [between(a, b[0], q), between(118, b[1], ease(q))]); if (k > 0) { line(g, path.slice(0, max(2, floor(k * 21))), dim(c, 0.6), 3); g.save(); g.beginPath(); for (const [u, v] of body) g.lineTo(u, v); g.clip(); disc(g, b[0], b[1], (r as number) * k, dim(c, 0.4)); for (let j = -6; j < 7; j++) { g.save(); g.beginPath(); g.arc(b[0], b[1], (r as number) * k, 0, TAU); g.clip(); line(g, [[b[0] + j * 8 - 30, b[1] - 40], [b[0] + j * 8 + 30, b[1] + 40]], c, 3.4); g.restore(); } g.restore(); }
      });
      line(g, [...body, body[0]], GROUND, 9); line(g, [...body, body[0]], INK, 4.5);
    },
  },
  // A scene: it begins slowly, gets faster, and lets us breathe.
  'his-girl-friday': {
    high: 196, says: [[20, 152], [146, 152], [288, 152]],
    draw(g, t) {
      const at = turn(t * 52, 372) + 10; let x = 14, n = 0;
      while (x < 378) { const u = (x - 14) / 364, busy = exp(-(((u - 0.55) / 0.2) ** 2)), high = 11 + 84 * busy + 7 * sin(n * 2.4), told = x < at; line(g, [[x, 136], [x, 136 - high]], told ? mix(WARM, COOL, busy) : dim(mix(WARM, COOL, busy), 0.34), 4.4); x += between(23, 6.4, busy); n++; }
      line(g, [[10, 140], [380, 140]], dim(PALE, 0.5), 3); line(g, [[at, 22], [at, 146]], GROUND, 9); line(g, [[at, 22], [at, 146]], INK, 4);
    },
  },
  // Rings of what is known. Ours is sometimes as small as Roger's, and never as large as theirs.
  'north-by-northwest': {
    high: 326, says: [[214, 116], [214, 158], [214, 200]],
    draw(g, t) {
      const X = 112, Y = 158, ours = between(37, 82, 0.5 + 0.5 * min(1, max(-1, 1.5 * sin(t * 0.9))));
      const round = (r: number, tone: string, wide: number, fill: number) => { shape(g, ring(X, Y, r), dim(tone, fill)); line(g, ring(X, Y, r), tone, wide); };
      round(94, COOL, 6, 0.16); round(ours, WARM, 7, 0.34); shape(g, ring(X, Y, 32), dim(INK, 0.3)); line(g, ring(X, Y, 32), INK, 5); shape(g, [[X - 11, Y + 4], [X - 9, Y - 12], [X - 3, Y - 14], [X, Y - 11], [X + 3, Y - 14], [X + 9, Y - 12], [X + 11, Y + 4]], INK); line(g, steps(13, (q) => [X - 20 + q * 40, Y + 5 + sin(q * PI) * 4]), INK, 6); line(g, [[X - 9, Y], [X + 9, Y]], WARM, 3.4);
      // From each ring a line goes to its name.
      line(g, [[X + 23, Y - 23], [X + 60, 126], [204, 126]], dim(INK, 0.8), 2.6); line(g, [[X + ours, Y + 8], [204, 168]], dim(WARM, 0.8), 2.6); line(g, [[X + 77, Y + 54], [204, 210]], dim(COOL, 1), 2.6);
    },
  },
  // One radio, and its song goes from window to window, down to the street.
  'do-the-right-thing': {
    high: 296, says: [[20, 112], [150, 112], [20, 266]],
    draw(g, t) {
      const far = turn(t, 6) * 92; for (let i = 0; i < 5; i++) { const r = far - i * 26; if (r > 4) { g.globalAlpha = max(0, 0.75 - r / 640); g.save(); g.beginPath(); g.rect(0, 0, 390, 262); g.clip(); line(g, ring(56, 66, r), WARM, 4); g.restore(); g.globalAlpha = 1; } }
      const lit = (x: number, y: number) => { const d = far - Math.hypot(x - 56, y - 66); return d > 0 ? 0.35 + 0.65 * exp(-d / 210) : 0; };
      shape(g, box(20, 42, 74, 50), GROUND); line(g, box(20, 42, 74, 50), INK, 5); line(g, ring(42, 68, 13), INK, 4); disc(g, 42, 68, 5 + abs(sin(t * 6)) * 2, WARM); for (let i = 0; i < 3; i++) line(g, [[66, 56 + i * 11], [84, 56 + i * 11]], dim(PALE, 0.9), 4); line(g, [[80, 42], [97, 16]], INK, 4);
      for (let i = 0; i < 5; i++) { const x = 150 + i * 44, k = lit(x, 66); shape(g, box(x, 42, 31, 50), k ? mix(WARM, GROUND, 0.25 + 0.75 * k) : dim(COOL, 0.22)); line(g, box(x, 42, 31, 50), dim(PALE, 0.8), 4); line(g, [[x, 67], [x + 31, 67]], dim(PALE, 0.8), 3); }
      line(g, [[10, 250], [380, 250]], dim(PALE, 0.8), 5); for (let i = 0; i < 7; i++) { const x = 44 + i * 51, k = lit(x, 210), tone = k ? mix([WARM, INK, PALE][i % 3], GROUND, 0.5 + 0.5 * k) : dim(COOL, 0.5), high = 72 + [0, 14, 5, 20, 8, 16, 2][i]; shape(g, box(x - 21, 250 - high, 42, high), dim(tone, 0.2)); line(g, [[x - 21, 247], [x - 21, 250 - high], [x + 21, 250 - high], [x + 21, 247]], tone, 4); shape(g, [[x - 9, 247], ...steps(11, (q) => [x - cos(q * PI) * 9, 214 - sin(q * PI) * 9]), [x + 9, 247]], tone); disc(g, x + 4.5, 231, 1.8, GROUND); }
    },
  },
  // Two who sit, seen from above, and all the places around them. From the other side, left and right change.
  'tokyo-story': {
    high: 218, says: [[20, 188], [205, 188]],
    draw(g, t) {
      const now = floor(turn(t / 2.4, 2));
      [20, 205].forEach((x, k) => { const X = x + 82, Y = 96, on = now === k ? 1 : 0.4;
        for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; disc(g, X + cos(a) * 70, Y + sin(a) * 70, 2.6, dim(PALE, 0.55)); }
        const s = k ? -1 : 1, ex = X, ey = Y + s * 70; for (const d of [-1, 1]) line(g, [[ex, ey], [ex + d * 44, ey - s * 96]], dim(COOL, 0.8 * on), 3); shape(g, [[ex, ey], [ex - 44, ey - s * 96], [ex + 44, ey - s * 96]], dim(COOL, 0.22 * on));
        disc(g, X - 23, Y, 14, WARM); disc(g, X + 23, Y, 14, INK); disc(g, ex, ey, 12, GROUND); disc(g, ex, ey, 8.5, dim(COOL, on)); });
      // What is seen from there.
      const L = 158, T = 22; shape(g, box(L, T, 74, 48), GROUND); line(g, box(L, T, 74, 48), INK, 4.5); disc(g, L + 23, T + 24, 11, now ? INK : WARM); disc(g, L + 51, T + 24, 11, now ? WARM : INK);
    },
  },
  // Two loops that never touch. What lies on one lies on the other too.
  'chungking-express': {
    high: 238, says: [[20, 198], [264, 198], [142, 198]],
    draw(g, t) {
      const each = 9, now = turn(t, each) / each, loop = (side: number) => (q: number) => { const a = -PI / 2 + q * TAU * side; return [side < 0 ? 98 + cos(a) * 70 : 292 + cos(a) * 70, 108 + sin(a) * 74]; }, one = loop(1), two = loop(-1);
      const L = (q: number) => { const [x, y] = one(q); return [390 - x, y]; }, R = (q: number) => { const [x, y] = two(q); return [390 - x, y]; };
      const a = min(1, now * 2.3), b = min(1, max(0, now * 2.3 - 1.05)); drawn(g, steps(49, L), a, WARM, 6); drawn(g, steps(49, R), b, COOL, 6);
      [0.14, 0.5, 0.82].forEach((q, i) => { const [x, y] = L(q), [u, v] = R(q), k = ease((a - q) / 0.05), m = ease((b - q) / 0.05); if (m) for (let j = 1; j < 14; j++) disc(g, between(x, u, j / 14), between(y, v, j / 14), 2.2, PALE, m * 0.9);
        for (const [cx, cy, s] of [[x, y, k], [u, v, m]]) { if (!s) continue; disc(g, cx, cy, 20 * s, GROUND); if (i === 0) { shape(g, box(cx - 9, cy - 11, 18, 22), INK); line(g, [[cx - 9, cy - 3], [cx + 9, cy - 3]], WARM, 5); } if (i === 1) { line(g, [[cx - 14, cy], [cx + 14, cy - 1]], INK, 6); line(g, [[cx + 2, cy], [cx - 6, cy + 11]], INK, 4); line(g, [[cx + 2, cy], [cx - 5, cy - 10]], INK, 4); } if (i === 2) { disc(g, cx - 8, cy, 7, INK); disc(g, cx + 8, cy, 7, INK); line(g, [[cx - 14, cy - 4], [cx + 14, cy - 4]], INK, 3); } } });
    },
  },
  // The same jug twice: with three lamps round it, and in front of a window.
  breathless: {
    high: 246, says: [[20, 212], [205, 212]],
    draw(g, t) {
      const jug = (x: number) => [[x - 20, 74], [x + 14, 74], [x + 15, 92], [x + 32, 116], [x + 34, 144], [x + 22, 172], [x - 24, 172], [x - 36, 144], [x - 34, 116], [x - 18, 92]], lit = (k: number) => 0.45 + 0.55 * ease((sin(t * 0.8 - k * 0.9) + 0.6) / 0.8);
      for (const x of [20, 205]) { g.save(); g.beginPath(); g.rect(x, 24, 165, 164); g.clip(); const X = x + 82, all = jug(X); g.fillStyle = dim(COOL, 0.12); g.fillRect(x, 24, 165, 164);
        if (x === 20) { [[x + 22, 46, WARM, -1], [x + 145, 60, COOL, 1], [x + 128, 34, PALE, 1]].forEach(([u, v, tone], k) => { const a = u as number, b = v as number; shape(g, [[a, b], [X - 34, 100 + k * 20], [X + 34, 128 + k * 12]], dim(tone as string, 0.16 * lit(k))); disc(g, a, b, 7 + 2 * lit(k), dim(tone as string, 0.4 + 0.6 * lit(k))); }); }
        else { const sway = sin(t * 0.7) * 4; shape(g, box(x + 26, 32, 112, 108), dim(PALE, 0.85)); line(g, box(x + 26, 32, 112, 108), dim(COOL, 0.9), 5); line(g, [[X, 32], [X, 140]], dim(COOL, 0.9), 5); line(g, [[x + 26, 84], [x + 138, 84]], dim(COOL, 0.9), 4); shape(g, [[x - 2, 24], [x + 30 + sway, 24], [x + 24 + sway * 2, 150], [x - 2, 150]], dim(COOL, 0.45)); shape(g, [[x + 167, 24], [x + 136 + sway, 24], [x + 142 + sway * 2, 150], [x + 167, 150]], dim(COOL, 0.45)); }
        line(g, [[x, 174], [x + 165, 174]], dim(PALE, 0.8), 6); shape(g, all, x === 20 ? dim(PALE, 0.9) : dim(COOL, 0.13)); line(g, steps(17, (q) => [X + 29 + sin(q * PI) * 25, 98 + q * 46]), x === 20 ? dim(PALE, 0.9) : dim(COOL, 0.13), 9);
        if (x === 20) { g.save(); g.beginPath(); for (const [u, v] of all) g.lineTo(u, v); g.clip(); for (let i = 0; i < 6; i++) line(g, [[X - 32 + i * 5, 74], [X - 32 + i * 5, 174]], mix(WARM, INK, 0.55 * lit(0)), 4); for (let i = 0; i < 4; i++) line(g, [[X + 20 + i * 5, 74], [X + 20 + i * 5, 174]], dim(COOL, 0.45 + 0.4 * lit(1)), 4); g.restore(); line(g, [all[0], all[1], all[2], all[3], all[4]], dim(INK, lit(2)), 4); }
        else { line(g, [all[9], all[0], all[1], all[2]], INK, 3); line(g, [all[2], all[3]], dim(INK, 0.6), 3); line(g, [all[8], all[9]], dim(INK, 0.6), 3); }
        g.restore(); line(g, box(x, 24, 165, 164), dim(PALE, 0.8), 4); }
    },
  },
  // Their suitcase and record player, more and more turned, until both are in one picture.
  'moonrise-kingdom': {
    high: 176, says: [[20, 142], [146, 142], [272, 142]],
    draw(g, t) {
      const now = floor(turn(t / 2, 3)), crate = (X: number, Y: number, a: number, s: number, tone: string, k: number, round: boolean) => { const w = 60 * s, h = 44 * s, front = w * cos(a), side = w * 0.8 * sin(a), rise = 12 * s * sin(a), l = X - (front + side) / 2;
        const one = [[l, Y - h], [l + front, Y - h + rise * 0.5], [l + front, Y + rise * 0.5], [l, Y]], two = [[l + front, Y - h + rise * 0.5], [l + front + side, Y - h - rise], [l + front + side, Y - rise], [l + front, Y + rise * 0.5]];
        shape(g, one, GROUND); shape(g, one, dim(tone, 0.5 * k)); line(g, [...one, one[0]], dim(tone, k), 4); if (side > 2) { shape(g, two, dim(tone, 0.22 * k)); line(g, [...two, two[0]], dim(tone, k), 4); }
        const mx = l + front / 2, my = Y - h / 2 + rise * 0.25; if (round) { line(g, ring(mx, my, 13 * s * cos(a), 13 * s), dim(INK, k), 3.6); disc(g, mx, my, 3.4 * s, dim(INK, k)); } else { line(g, [[l + front * 0.28, Y - h + rise * 0.2], [l + front * 0.28, Y + rise * 0.2]], dim(INK, k), 3.6); line(g, [[l + front * 0.72, Y - h + rise * 0.36], [l + front * 0.72, Y + rise * 0.36]], dim(INK, k), 3.6); } };
      [20, 146, 272].forEach((x, i) => { const on = i === now ? 1 : 0.55, a = [0, 0.42, 0.72][i] + (i ? sin(t * 0.8) * 0.05 : 0); g.save(); g.beginPath(); g.rect(x, 26, 98, 90); g.clip(); g.fillStyle = dim(COOL, 0.15 * on); g.fillRect(x, 26, 98, 90); line(g, i ? [[x, 96 + i * 3], [x + 98, 88 - i * 2]] : [[x, 94], [x + 98, 94]], dim(PALE, 0.6 * on), 3);
        crate(x + (i === 2 ? 60 : 49), i === 2 ? 84 : 94, a, i === 2 ? 0.86 : 1, WARM, on, true); if (i === 2) crate(x + 6, 124, 0.72, 1.45, COOL, on, false);
        g.restore(); line(g, box(x, 26, 98, 90), i === now ? INK : dim(PALE, 0.7), i === now ? 5.5 : 4); });
    },
  },
  // Three things that let the light in, and shut it out, at the same moment.
  'man-with-a-movie-camera': {
    high: 178, says: [[20, 146], [146, 146], [272, 146]],
    draw(g, t) {
      const open = ease((cos(t * 1.25) + 0.75) / 1.3), Y = 74;
      { const X = 69, up = 27 * open, lid = (s: number, far: number) => steps(25, (q) => [X - 46 + q * 92, Y + s * sin(q * PI) * far + 4]); const white = [...lid(-1, up), ...lid(1, 20).reverse()]; shape(g, white, dim(INK, 0.9)); g.save(); g.beginPath(); for (const [u, v] of white) g.lineTo(u, v); g.clip(); disc(g, X, Y + 1, 19, COOL); disc(g, X, Y + 1, 8.5, GROUND); g.restore(); line(g, lid(1, 20), INK, 5); line(g, lid(-1, up), INK, 6.5); for (const q of [0.2, 0.36, 0.5, 0.64, 0.8]) { const x = X - 46 + q * 92, y = Y - sin(q * PI) * up + 4; line(g, [[x, y], [x + (q - 0.5) * 22, y - 13 + (1 - open) * 22]], INK, 4); } }
      { const X = 146; g.fillStyle = dim(PALE, 0.86); g.fillRect(X, 30, 98, 88); for (let i = 0; i < 7; i++) { const y = 36.5 + i * 12.6, h = between(12.8, 2.6, open); g.fillStyle = mix(WARM, GROUND, 0.92); g.fillRect(X, y - h / 2, 98, h); line(g, [[X, y - h / 2], [X + 98, y - h / 2]], dim(WARM, 0.5), 1.6); } line(g, box(X, 30, 98, 88), INK, 5); }
      { const X = 321, r = between(3, 30, open); disc(g, X, Y, 44, dim(COOL, 0.42)); const blade = (i: number, d: number) => (i / 7) * TAU + d + open * 0.7; shape(g, steps(8, (_, i) => [X + cos(blade(i, 0)) * r, Y + sin(blade(i, 0)) * r]), dim(PALE, 0.9)); for (let i = 0; i < 7; i++) line(g, [[X + cos(blade(i, 0)) * r, Y + sin(blade(i, 0)) * r], [X + cos(blade(i, 1.15)) * 44, Y + sin(blade(i, 1.15)) * 44]], dim(COOL, 1), 3.6); line(g, ring(X, Y, 44), INK, 6); }
    },
  },
  // The same car on the same road, as three people remember it. What is lit is never quite the same.
  'the-thin-blue-line': {
    high: 214, says: [[20, 180], [146, 180], [272, 180]],
    draw(g, t) {
      const now = turn(t / 2.2, 3);
      [20, 146, 272].forEach((x, i) => { const k = ease(1.25 - abs(turn(now - i + 1, 3) - 1.5) * 1.6), on = 0.42 + 0.58 * k; g.save(); g.beginPath(); g.rect(x, 24, 98, 130); g.clip(); g.fillStyle = dim(COOL, 0.13); g.fillRect(x, 24, 98, 130);
        line(g, [[x + 78, 24], [x + 78, 154]], dim(PALE, 0.5 * on), 4); for (let j = 0; j < 4; j++) line(g, [[x + 8, 30 + j * 36], [x + 8, 48 + j * 36]], dim(PALE, 0.4 * on), 3);
        // Seen from above, with the light of the one behind it.
        const X = x + 44, Y = [84, 76, 92][i]; shape(g, [[X - 8, 154], [X + 8, 154], [X + 34, Y - 30], [X - 34, Y - 30]], mix(WARM, GROUND, 0.1 + 0.22 * k)); const tone = [COOL, COOL, PALE][i], body = [[X - 19, Y - 34], [X - 13, Y - 43], [X + 13, Y - 43], [X + 19, Y - 34], [X + 19, Y + 36], [X + 14, Y + 43], [X - 14, Y + 43], [X - 19, Y + 36]];
        shape(g, body, GROUND); shape(g, body, dim(tone, 0.45 * on)); line(g, [...body, body[0]], dim(tone, on), 4.5); shape(g, box(X - 14, Y - 17, 28, 9), dim(INK, 0.75 * on)); shape(g, box(X - 14, Y + 24, 28, 7), dim(INK, 0.6 * on));
        for (const [s, side] of [[0, -1], [1, 1]]) { const taken = [[1, 1], [1, 0], [0, 1]][i][s]; if (taken) disc(g, X + side * 8, Y + 6, 6, dim(WARM, on)); else line(g, ring(X + side * 8, Y + 6, 5), dim(PALE, 0.6 * on), 2.4); }
        g.restore(); line(g, box(x, 24, 98, 130), k > 0.5 ? INK : dim(PALE, 0.7), k > 0.5 ? 5.5 : 4); });
    },
  },
  // The same scene as a drawing, as a rough film, and as a shot.
  preparing: {
    high: 160, says: [[20, 130], [146, 130], [272, 130]],
    draw(g, t) {
      const q = turn(t, 4) / 4, run = (at: number) => 12 + at * 74;
      [20, 146, 272].forEach((x, k) => {
        g.save(); g.beginPath(); g.rect(x, 26, 98, 90); g.clip(); if (k === 2) { g.fillStyle = dim(COOL, 0.32); g.fillRect(x, 26, 98, 90); disc(g, x + 74, 48, 10, PALE); for (let i = 0; i < 4; i++) line(g, steps(20, (u) => [x + u * 98, 72 + i * 7 - sin(u * PI * 2 + i) * 6]), dim(COOL, 0.95 - i * 0.16), 3); }
        const at = k === 0 ? 0.66 : k === 1 ? floor(q * 6) / 6 : q, X = x + run(at), tone = k === 0 ? dim(PALE, 0.85) : INK; line(g, [[x, 106], [x + 98, 106]], k === 2 ? WARM : dim(PALE, 0.7), k === 2 ? 6 : 3);
        if (k === 2) car(g, X, 104, 0.32, INK, PALE);
        else { car(g, X, 104, 0.32, tone, tone, 3); if (!k) for (let i = 0; i < 3; i++) line(g, [[X - 36 - i * 2, 74 + i * 9], [X - 46 - i * 2, 74 + i * 9]], dim(WARM, 0.8), 3); }
        g.restore(); line(g, box(x, 26, 98, 90), k ? INK : dim(PALE, 0.85), k === 2 ? 5.5 : 4);
      });
    },
  },
  // Shot by place, and seen in another order.
  shooting: {
    high: 238, says: [[20, 80], [20, 208]],
    draw(g, t) {
      const seen = [0, 1, 0, 2, 1, 0, 2, 1], tones = [WARM, COOL, PALE], shot = seen.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, i]) => i), now = turn(t, 11);
      const X = (i: number) => 20 + i * 44.4;
      shot.forEach((scene, i) => { const tone = tones[seen[scene]], k = ease((now - i * 0.95) / 0.8) * (1 - ease((now - 10.2) / 0.6)); shape(g, box(X(i), 28, 38, 40), dim(tone, 0.85)); line(g, box(X(scene), 156, 38, 40), dim(PALE, 0.4), 3);
        if (k) { const path = steps(17, (q) => [between(X(i), X(scene), ease(q)) + 19, between(110, 150, q)]); line(g, path.slice(0, max(2, floor(k * 17))), dim(tone, 0.8), 3.4); if (k > 0.75) { g.globalAlpha = (k - 0.75) * 4; shape(g, box(X(scene), 156, 38, 40), tone); g.globalAlpha = 1; } } });
    },
  },
  // Voices, noises, and music, each by itself and then together.
  finishing: {
    high: 268, says: [[20, 72], [20, 140], [20, 208]],
    draw(g, t) {
      const join = 0.5 + 0.5 * min(1, max(-1, 1.8 * sin(t * 0.6))), M = 236, Y = 134; [WARM, COOL, PALE].forEach((tone, k) => {
        const y0 = 48 + k * 68, wave = (x: number) => (k === 0 ? sin(x * 0.5 + t * 5) * 13 * abs(sin(x * 0.045 + t * 0.9)) : k === 1 ? 0 : sin(x * 0.05 + t * 2) * 10), y = (x: number) => { const q = ease((x - 130) / 105); return between(y0, Y + (k - 1) * between(26, 7, join), q) + wave(x) * (1 - q * 0.6); };
        if (k === 1) for (let x = 20; x < M; x += 13) disc(g, x, y(x), 2.6 + 3.6 * abs(sin(x * 0.21 + floor(t * 3))), tone); else line(g, steps(72, (q) => [20 + q * (M - 20), y(20 + q * (M - 20))]), tone, 5);
      });
      for (const [w, c] of [[25, INK], [15, WARM], [6, COOL]] as const) line(g, [[M + 6, Y], [272, Y]], c, between(5, w, join)); line(g, box(282, 88, 88, 92), INK, 5.5); const beat = abs(sin(t * 3)) * 2 * join; for (const [y, r] of [[111, 10], [148, 20]]) { line(g, ring(326, y, r + beat), PALE, 5); disc(g, 326, y, r * 0.34 + beat, WARM); } g.globalAlpha = 1;
    },
  },
};
