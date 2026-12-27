// The drawings beside whole films, how films are made, and two chapters more. ideas.ts has the others, and says how they are shown.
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
