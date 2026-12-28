// The drawings beside the chapters about the craft: acting, places, clothes, lenses, sound. ideas.ts has the others, and says how they are shown.
import { GROUND, mix } from './art.ts';
import type { Idea } from './ideas.ts';
import { across, between, COOL, disc, ease, INK, line, PALE, shape, steps, turn, WARM } from './scene.ts';
import { boat, box, chair, ring } from './scene-parts.ts';

const { sin, cos, min, max, abs, floor, exp, PI } = Math, TAU = PI * 2;
const dim = (colour: string, much: number) => mix(colour, GROUND, much);
const beat = (t: number, each: number, at: number, long: number) => { const k = turn(t, each) - at; return ease(k / 0.35) * (1 - ease((k - long) / 0.35)); };

export const CRAFT_IDEAS: Record<string, Idea> = {
  // Three walls on the way to a light, each one higher, while a fuse burns down.
  'goals-and-obstacles': {
    high: 196,
    draw(g, t) {
      const now = turn(t + 2, 9) / 9, q = min(1, now / 0.86), walls = [96, 178, 260], highs = [30, 52, 78], F = 168, X = 24 + q * 310, y = walls.reduce((v, w, i) => { const d = (X - w) / 36; return abs(d) < 1 ? max(v, (highs[i] + 26) * (1 - d * d)) : v; }, 0);
      line(g, [[20, 26], [370, 26]], dim(PALE, 0.3), 4); const end = 20 + 350 * q; line(g, [[min(369, end), 26], [370, 26]], PALE, 6); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + t * 3, r = 8 + 5 * abs(sin(t * 11 + i * 2.3)); line(g, [[end + cos(a) * 4, 26 + sin(a) * 4], [end + cos(a) * r, 26 + sin(a) * r]], WARM, 3.4); }
      const lit = X > 318 ? 1 : 0.55; for (let i = 5; i > 0; i--) disc(g, 350, F - 24, 14 + i * 7, dim(WARM, 0.2 * lit - i * 0.02)); 
      line(g, [[10, F], [380, F]], dim(PALE, 0.8), 5); walls.forEach((x, i) => { const w = box(x - 9, F - highs[i], 18, highs[i]); shape(g, w, dim(COOL, 0.45)); line(g, w, COOL, 5); });
      disc(g, 350, F - 24, 14, dim(WARM, 0.45 + 0.55 * lit)); line(g, [[350, F], [350, F - 12]], PALE, 6);
      disc(g, X, F - 15 - y, 13, INK);
    },
  },
  // Two rows. Because everything else is the same, the one thing that is not stands out.
  parallels: {
    high: 206,
    draw(g, t) {
      const now = floor(turn(t / 1.3 + 0.2, 5));
      for (const [row, y] of [[0, 56], [1, 150]]) for (let i = 0; i < 5; i++) {
        const x = 50 + i * 72.5, on = now === i, odd = i === 3 && row === 1, tone = odd ? WARM : row ? COOL : PALE, k = on ? 1 : odd ? 0.9 : 0.62, s = on ? 1.08 : 1, up = (a: number, b: number) => [x + a * s, y + b * s];
        if (!row) line(g, [[x, y + 34], [x, 116]], dim(INK, on ? 0.9 : 0.25), on ? 4 : 2.6);
        if (i === 0) disc(g, x, y, 22 * s, dim(tone, k)); if (i === 1) shape(g, [up(-24, 20), up(0, -24), up(24, 20)], dim(tone, k)); if (i === 2) shape(g, box(x - 20 * s, y - 20 * s, 40 * s, 40 * s), dim(tone, k)); if (i === 4) line(g, ring(x, y, 18 * s), dim(tone, k), 8);
        if (i === 3) { if (odd) shape(g, steps(11, (_, j) => { const a = -PI / 2 + (j / 10) * TAU + sin(t * 1.3) * 0.12, r = (j % 2 ? 12 : 29) * s; return [x + cos(a) * r, y + sin(a) * r]; }), tone); else for (const a of [0, PI / 2]) line(g, [[x - cos(a) * 21 * s, y - sin(a) * 21 * s], [x + cos(a) * 21 * s, y + sin(a) * 21 * s]], dim(tone, k), 13); }
      }
    },
  },
  // The same pear, of grains that are never twice the same, and of points in a grid.
  'film-or-digital': {
    high: 226, says: [[20, 192], [205, 192]],
    draw(g, t) {
      const n = floor(t * 7), pear = (u: number, v: number) => { const y = v / 60, wide = y < -0.95 || y > 0.95 ? 0 : y < 0 ? 19 + 24 * (1 + y) ** 2 : 43 * Math.sqrt(1 - (y * 0.95) ** 2) + 2; return abs(u) < wide ? 0.42 + 0.58 * ease((22 - u - v * 0.25) / 58) : 0; };
      [20, 205].forEach((x, k) => {
        shape(g, box(x, 20, 165, 160), dim(COOL, 0.13)); g.save(); g.beginPath(); g.rect(x, 20, 165, 160); g.clip();
        for (let j = 0; j < 20; j++) for (let i = 0; i < 21; i++) { const u = i * 8.25 + 4, v = j * 8.25 + 2, a = turn(sin(i * 127.1 + j * 311.7 + n * 3.7) * 43758.5, 1), b = turn(sin(i * 269.5 + j * 183.3 + n * 6.1) * 24634.6, 1), much = pear(u - 82, v - 88), tone = much ? WARM : COOL, c = much || 0.3; if (k) { g.fillStyle = dim(tone, c); g.fillRect(x + u - 3.6, 20 + v - 3.6, 7.2, 7.2); } else disc(g, x + u + (a - 0.5) * 9, 20 + v + (b - 0.5) * 9, 1.8 + 3.1 * a, dim(tone, min(1, c * (0.65 + b * 0.6)))); }
        g.restore(); line(g, [[x + 82, 52], [x + 90, 34]], dim(PALE, 1), 5); line(g, box(x, 20, 165, 160), dim(PALE, 0.8), 4);
      });
    },
  },
  // An eye, the window it looks at, and the eye again.
  'through-a-look': {
    high: 172, says: [[20, 126], [146, 126], [272, 126]],
    draw(g, t) {
      const now = floor(turn(t / 1.7, 3)), dark = 0.5 + 0.5 * sin(t * 1.8);
      [20, 146, 272].forEach((x, i) => { const on = now === i, k = on ? 1 : 0.55, X = x + 49, Y = 68; shape(g, box(x, 26, 98, 86), dim(COOL, 0.14 * k));
        if (i === 1) { const w = box(X - 24, Y - 30, 48, 60); shape(g, w, dim(WARM, 0.9 * k)); g.save(); g.beginPath(); g.rect(X - 24, Y - 30, 48, 60); g.clip(); shape(g, box(X - 24 + 48 * dark, Y - 30, 48, 60), dim(COOL, 0.35 * k)); g.restore(); line(g, w, dim(INK, k), 5); line(g, [[X, Y - 30], [X, Y + 30]], dim(INK, k), 4); }
        else { const open = i ? 1.15 + 0.12 * sin(t * 5) : 0.72, lid = (s: number) => steps(25, (q) => [X - 36 + q * 72, Y + s * sin(q * PI) * 21 * open]); shape(g, [...lid(-1), ...lid(1).reverse()], dim(INK, k)); disc(g, X + (i ? 0 : 9), Y, 13, dim(COOL, k)); disc(g, X + (i ? 0 : 9), Y, i ? 4.5 : 7, GROUND); line(g, lid(-1), dim(WARM, k), 6); line(g, lid(1), dim(WARM, k), 4); if (i) line(g, steps(13, (q) => [X - 34 + q * 68, Y - 30 - sin(q * PI) * 7]), dim(WARM, k), 6); }
        line(g, box(x, 26, 98, 86), on ? INK : dim(PALE, 0.7), on ? 5.5 : 4); });
    },
  },
  // On the left the colours that were not to be had. On the right what light alone can do.
  'watching-old-films': {
    high: 222, says: [[20, 190], [205, 190]],
    draw(g, t) {
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const x = 48 + i * 54, y = 48 + j * 52; for (let k = 0; k < 14; k += 2) line(g, steps(5, (q) => { const a = ((k + q) / 14) * TAU + t * 0.25 * (j % 2 ? 1 : -1); return [x + cos(a) * 18, y + sin(a) * 18]; }), dim(PALE, 0.6), 3.4); }
      const x = 205, lamp = 0.5 + 0.5 * sin(t * 0.8), X = x + between(34, 128, lamp), J = x + 82, side = between(1, -1, lamp); shape(g, box(x, 20, 165, 158), dim(INK, 0.1)); g.save(); g.beginPath(); g.rect(x, 20, 165, 158); g.clip();
      shape(g, [[X, 30], [J - 70, 180], [J + 70, 180]], dim(INK, 0.3)); shape(g, [[J - 26, 152], [J + 26, 152], [J + side * 96, 176], [J + side * 40, 176]], GROUND); line(g, [[x, 152], [x + 165, 152]], dim(INK, 0.5), 4);
      const jug = steps(33, (q) => { const v = q * 88, w = 10 + 22 * sin(min(1, max(0, (v - 14) / 74)) * PI) ** 0.8 + (v > 74 ? 5 : 0) + (v < 12 ? 6 : 0); return [w, 66 + v]; }); shape(g, [...jug.map(([w, y]) => [J - w, y]), ...[...jug].reverse().map(([w, y]) => [J + w, y])], dim(INK, 0.24)); for (let i = 0; i < 17; i++) { const u = -0.94 + i * 0.1175; line(g, jug.map(([w, y]) => [J + u * w, y]), dim(INK, max(0.16, 1 - abs(u + side * 0.8) * 0.72)), 5.5); }
      disc(g, X, 32, 11, INK); g.restore(); line(g, box(x, 20, 165, 158), INK, 5);
    },
  },
  // One thought rests on its reasons, and each reason on moments from the film.
  'writing-about-a-film': {
    high: 316, says: [[232, 42], [20, 86], [20, 288]],
    draw(g, t) {
      const now = turn(t + 7, 12), k = (from: number) => ease((now - from) / 0.6) * (1 - ease((now - 11.4) / 0.5)), tones = [WARM, PALE, COOL], X = (i: number) => 74 + i * 121;
      tones.forEach((tone, i) => { const r = k(4 + i * 0.7); if (r) line(g, [[X(i), 122], [between(X(i), 195, r), between(122, 52, r)]], dim(tone, 0.8), 4);
        for (const s of [-1, 1]) { const m = k(0.4 + i * 1.1 + (s > 0 ? 0.5 : 0)), x = X(i) + s * 28, b = box(x - 23, 222, 46, 54); if (m) line(g, [[x, 222], [between(x, X(i), m), between(222, 146, m)]], dim(tone, 0.8), 4); shape(g, b, dim(tone, 0.12 + 0.2 * m)); line(g, b, dim(tone, 0.35 + 0.65 * m), 4.5); const f = i * 2 + (s > 0 ? 1 : 0), c = dim(INK, 0.3 + 0.7 * m); if (f === 0) disc(g, x, 246, 9, c); if (f === 1) line(g, [[x - 12, 264], [x - 12, 244], [x, 232], [x + 12, 244], [x + 12, 264]], c, 4); if (f === 2) for (let j = 0; j < 3; j++) line(g, steps(9, (q) => [x - 15 + q * 30, 238 + j * 11 + sin(q * 6 + t * 2) * 3]), c, 4); if (f === 3) { line(g, [[x, 266], [x, 240]], c, 4); disc(g, x, 240, 10, c); } if (f === 4) { shape(g, [[x - 7, 262], [x - 7, 236], [x + 9, 249]], c); } if (f === 5) line(g, ring(x, 249, 11), c, 5); } });
      tones.forEach((tone, i) => { const r = k(2.2 + i * 0.7); shape(g, box(X(i) - 42, 118, 84, 28), dim(tone, 0.25 + 0.75 * r)); }); const o = k(6.6); for (let i = 4; i > 0; i--) disc(g, 195, 50, 24 + i * 8, dim(WARM, (0.18 - i * 0.03) * o)); disc(g, 195, 50, 24, dim(INK, 0.35 + 0.65 * o));
    },
  },
  // Three coats as three readers see them, and the one that the film has to choose.
  adaptation: {
    high: 214, says: [[20, 180], [238, 180]],
    draw(g, t) {
      const coat = (x: number, y: number, s: number, tone: string, long: number, collar: number, buttons: number) => { const p = (a: number, b: number) => [x + a * s, y + b * s], body = [p(-12, -40), p(-30, -30), p(-42, 14), p(-29, 18), p(-22, -8), p(-23 - long * 5, 34 + long * 16), p(23 + long * 5, 34 + long * 16), p(22, -8), p(29, 18), p(42, 14), p(30, -30), p(12, -40)]; shape(g, body, dim(tone, 0.55)); line(g, [...body, body[0]], tone, 4 * s); line(g, [p(-12, -40), p(0, -40 + collar), p(12, -40)], tone, 4 * s); line(g, [p(0, -40 + collar), p(0, 34 + long * 16)], tone, 3.4 * s); for (let i = 0; i < buttons; i++) disc(g, x + 8 * s, y + (-8 + i * 15) * s, 2.8 * s, INK); };
      const now = turn(t / 1.6, 3); [[56, 62, WARM, 0, 14, 3], [130, 62, PALE, 1, 26, 2], [92, 142, COOL, 0.4, 8, 4]].forEach(([x, y, tone, long, collar, buttons], i) => { const on = 1 - min(1, abs(turn(now - i + 1.5, 3) - 1.5)) , bob = sin(t * 0.9 + i * 2) * 3; g.globalAlpha = 0.6 + 0.4 * on; coat(x as number, (y as number) + bob, 0.72 + 0.06 * on, tone as string, long as number, collar as number, buttons as number); g.globalAlpha = 1; });
      const B = box(214, 26, 156, 136); shape(g, B, dim(WARM, 0.12)); shape(g, [[292, 26], [236, 162], [348, 162]], dim(PALE, 0.13 + 0.03 * sin(t * 2))); coat(292, 92, 1.12, mix(WARM, PALE, 0.55), 0.5, 20, 3); line(g, B, INK, 5.5);
    },
  },
  // What the tape holds, and the one line that is picked out of it.
  'the-conversation': {
    high: 236, says: [[20, 94], [20, 204]],
    draw(g, t) {
      const n = floor(t * 12), talk = (x: number) => sin(x * 0.16 + t * 3) * 17 * abs(sin(x * 0.021 + 0.4)), rough = (x: number, i: number) => (turn(sin(x * 57.3 + n * 5.1 + i * 71) * 43758, 1) - 0.5) * 52, S = turn(t, 8) / 8, X = 20 + min(1, S * 1.25) * 350;
      for (let i = 0; i < 3; i++) line(g, steps(71, (q) => [20 + q * 350, 52 + rough(20 + q * 350, i) * (0.5 + 0.5 * abs(sin(q * 9 + i)))]), dim([COOL, PALE, COOL][i], 0.75 - i * 0.14), 2.6); line(g, steps(71, (q) => [20 + q * 350, 52 + talk(20 + q * 350)]), dim(WARM, 0.75), 3);
      line(g, [[20, 164], [370, 164]], dim(WARM, 0.3), 3); const many = max(2, floor((X - 20) / 5)); line(g, steps(many, (q) => [20 + q * (X - 20), 164 + talk(20 + q * (X - 20)) * 1.15]), WARM, 6); disc(g, X, 164 + talk(X) * 1.15, 8, INK); line(g, [[X, 22], [X, 84]], INK, 3.4);
    },
  },
  // Far away a whole arm has to swing. Very near, the corner of a mouth is enough.
  acting: {
    high: 214, says: [[20, 184], [205, 184]],
    draw(g, t) {
      const now = beat(t, 4, 1, 1.6);
      for (const x of [20, 205]) { shape(g, box(x, 22, 165, 150), dim(COOL, 0.12)); line(g, box(x, 22, 165, 150), dim(PALE, 0.8), 4); }
      line(g, [[24, 142], [181, 142]], dim(COOL, 0.8), 3); g.save(); g.translate(102, 142); g.rotate(sin(t * 5) * 0.5 * now); line(g, [[0, 0], [0, -17]], INK, 9); disc(g, 0, -22, 8.5, INK); [-0.62, -0.22, 0.16, 0.56, 1.25].forEach((a, i) => line(g, [[0, -22], [sin(a) * [18, 21, 20, 17, 16][i], -22 - cos(a) * [18, 21, 20, 17, 16][i]]], INK, 3.8)); g.restore();
      g.save(); g.beginPath(); g.rect(208, 25, 159, 144); g.clip();
      for (let i = 0; i < 5; i++) line(g, steps(31, (q) => [214 + q * 190, 78 - i * 14 + sin(q * PI) * -12]), dim(PALE, 0.42 - i * 0.07), 3);
// One corner of the mouth goes up, and there is a fold beside it.
      const lift = (q: number) => -17 * now * q ** 3, X = 226, W = 124;
      const mouth = (y: (q: number) => number) => steps(41, (q) => [X + q * W + 4 * now * q, 116 + lift(q) + y(q)]);
      shape(g, [...mouth((q) => -15 * sin(q * PI) ** 0.8 + 5 * exp(-(((q - 0.5) / 0.1) ** 2))), ...mouth((q) => 21 * sin(q * PI) ** 0.9).reverse()], dim(WARM, 0.8)); line(g, mouth((q) => 2.5 * sin(q * PI * 2)), GROUND, 5);
      if (now > 0.02) line(g, steps(11, (q) => [X + W + 7 + sin(q * PI) * 6, 82 + q * 26 * now]), INK, 4.5 * now); g.restore();
    },
  },
  // A chair. Around it there is nothing, or far too much.
  setting: {
    high: 214, says: [[20, 184], [205, 184]],
    draw(g, t) {
      for (const x of [20, 205]) {
        g.save(); g.beginPath(); g.rect(x, 22, 165, 150); g.clip();
        if (x > 20) for (let i = 0; i < 9; i++) for (let j = 0; j < 8; j++) { const u = x + 8 + i * 19, v = 32 + j * 19, tone = [WARM, COOL, PALE][(i * 2 + j) % 3], k = (i + j * 2) % 4, s = 6.5 + sin(t * 1.4 + i + j * 2) * 1.6; if (k === 0) disc(g, u, v, s, tone); else if (k === 1) line(g, ring(u, v, s), tone, 3.4); else if (k === 2) line(g, [[u - s, v + s], [u, v - s], [u + s, v + s]], tone, 4); else { line(g, [[u - s, v], [u + s, v]], tone, 4); line(g, [[u, v - s], [u, v + s]], tone, 4); } }
        else line(g, [[x, 154], [x + 165, 154]], dim(PALE, 0.8), 4);
        chair(g, x + 82, 156, 0.72, INK, 10); g.restore(); line(g, box(x, 22, 165, 150), dim(PALE, 0.8), 4);
      }
    },
  },
  // The same eyes three times. Only the brows are different.
  costume: {
    high: 158, says: [[20, 128], [146, 128], [272, 128]],
    draw(g, t) {
      const blink = 1 - 0.9 * max(0, 1 - abs(turn(t, 4.6) - 2) / 0.16);
      [20, 146, 272].forEach((x, k) => {
        const on = floor(turn(t / 1.7, 3)) === k ? 1 : 0;
        for (const s of [-1, 1]) {
          const X = x + 49 + s * 26, lid = (d: number) => steps(19, (q) => [X - 18 + q * 36, 88 + d * sin(q * PI) * 12 * blink]);
          shape(g, [...lid(-1), ...lid(1).reverse()], INK); disc(g, X, 88, 6.5 * blink, GROUND); line(g, lid(-1), dim(PALE, 0.9), 4);
          const brow = steps(15, (q) => { const u = (q - 0.5) * 2 * s; return [X + (q - 0.5) * 42, k === 0 ? 54 - (1 - ((q - 0.5) * 2) ** 2) * 13 - on * 3 : k === 1 ? 52 + u * 12 + on * 2 : 60 + on * 2]; });
          line(g, brow, WARM, k === 2 ? 15 : 7.5);
        }
      });
    },
  },
  // Three ways to look farther away.
  composition: {
    high: 168, says: [[20, 138], [146, 138], [272, 138]],
    draw(g, t) {
      const jar = (x: number, foot: number, s: number, tone: string, fill: number) => { const b = [[x - 9 * s, foot - 66 * s], [x + 9 * s, foot - 66 * s], [x + 9 * s, foot - 50 * s], [x + 23 * s, foot - 34 * s], [x + 23 * s, foot], [x - 23 * s, foot], [x - 23 * s, foot - 34 * s], [x - 9 * s, foot - 50 * s], [x - 9 * s, foot - 66 * s]]; shape(g, b, GROUND); shape(g, b, dim(tone, fill)); line(g, b, tone, 4.5); };
      const s = sin(t * 0.9) * 0.5 + 0.5;
      for (const x of [20, 146, 272]) line(g, [[x, 122], [x + 98, 122]], dim(PALE, 0.4), 3);
      jar(20 + between(66, 58, s), 116, 1.12, COOL, 0.4); jar(50, 122, 1.12, WARM, 0.85);
      jar(146 + 30, 122, 1.12, WARM, 0.85); jar(146 + 78, 108, between(0.62, 0.4, s), WARM, 0.85);
      jar(272 + 26, 122, 1.12, WARM, 0.85); jar(272 + 76, 122, 1.12, dim(PALE, between(0.55, 0.2, s)), 0.35);
    },
  },
  // A car comes towards us, equally far on both.
  lenses: {
    high: 336, says: [[20, 136], [20, 306]],
    draw(g, t) {
      const q = min(1, turn(t, 7) / 6.2);
      [22, 192].forEach((y, row) => {
        g.save(); g.beginPath(); g.rect(20, y, 350, 104); g.clip(); g.fillStyle = dim(COOL, 0.13); g.fillRect(20, y, 350, 104);
        const near = row ? 9 : 0.55, z = between(near + 5.4, near, q), s = (row ? 0.9 * (near + 1.4) : 0.86) / z, foot = y + (row ? 88 : 50 + 32 * min(3, s));
        if (row) for (let i = 0; i < 9; i++) line(g, across((x) => [x, y + 14 + i * 9 + sin(x * 0.04 + i) * 2]), dim(COOL, 0.3), 2.4); else for (let i = -8; i < 9; i++) line(g, [[195 + i * 9, y + 48], [195 + i * 90, y + 130]], dim(COOL, 0.5), 2.4);
        const k = s * 0.86, put = (points: number[][]) => points.map(([u, v]) => [195 + u * k, foot + v * k]); for (const u of [-34, 34]) line(g, put([[u, -12], [u, -3]]), PALE, 15 * k); shape(g, put([[-48, -10], [-50, -46], [-38, -54], [-27, -88], [27, -88], [38, -54], [50, -46], [48, -10]]), WARM); shape(g, put([[-28, -55], [-20, -79], [20, -79], [28, -55]]), GROUND); for (const u of [-34, 34]) disc(g, 195 + u * k, foot - 34 * k, 8.5 * k, INK); line(g, put([[-17, -28], [17, -28]]), GROUND, 5 * k);
        g.restore(); line(g, box(20, y, 350, 104), dim(PALE, 0.8), 4);
      });
    },
  },
  // A wide picture on a screen that is not so wide.
  'screen-shape': {
    high: 190, says: [[20, 160], [205, 160]],
    draw(g, t) {
      const W = 165, H = 118;
      [20, 205].forEach((x, k) => {
        g.save(); g.beginPath(); g.rect(x, 26, W, H); g.clip(); g.fillStyle = GROUND; g.fillRect(x, 26, W, H);
        const s = k ? H / 70 : 1, w = W * s, X = x + W / 2, Y = 26 + H / 2; g.fillStyle = dim(COOL, 0.34); g.fillRect(X - w / 2, Y - 35 * s, w, 70 * s);
        for (let i = 0; i < 3; i++) line(g, steps(20, (q) => [X - w / 2 + q * w, Y + (20 + i * 6) * s + sin(q * 12 + i) * 2]), dim(PALE, 0.5), 2.4);
        [[-0.41, WARM], [0, INK], [0.41, WARM]].forEach(([u, tone], i) => boat(g, X + (u as number) * w * 0.86, Y + 23 * s, 0.4 * s, tone as string, sin(t * 1.4 + i * 2) * 0.07));
        g.restore(); line(g, box(x, 26, W, H), INK, 5.5);
      });
    },
  },
  // The same beat of two wings, and the same window. Where there are more pictures of it, it takes longer to go by. After an empty one it begins again.
  speed: {
    high: 306, says: [[20, 124], [20, 276]],
    draw(g, t) {
      const W = 46, X = 172;
      [28, 180].forEach((y, row) => {
        const many = row ? 5 : 13, at = t * 1.55, move = turn(at, 1) * W;
        for (let i = -5; i <= 6; i++) {
          const x = X + i * W - move + W; if (x < -W || x > 400) continue; const one = turn(floor(at) + i, many + 1), real = one < many, q = real ? one / (many - 1) : 0, a = cos(q * TAU * 2) * -1.1, here = x > X - W / 2 && x < X + W / 2;
          shape(g, box(x, y, W - 3, 84), dim(real ? PALE : COOL, real ? 0.17 : 0.1)); line(g, box(x, y, W - 3, 84), dim(real ? PALE : COOL, here ? 1 : 0.55), 3.4);
          if (!real) continue; const tone = here ? WARM : dim(WARM, 0.6); for (const s of [-1, 1]) line(g, steps(9, (u) => [x + 21.5 + s * u * 17, y + 44 - a * 6 + a * 15 * u - sin(u * PI) * 6]), tone, 5.5); disc(g, x + 21.5, y + 44 - a * 6, 5, here ? INK : dim(INK, 0.6));
        }
        line(g, box(X, y - 7, W - 3, 98), GROUND, 11); line(g, box(X, y - 7, W - 3, 98), INK, 5);
      });
    },
  },
  // What comes next: the thing we thought of, nothing yet, or something else.
  expectation: {
    high: 330, says: [[20, 82], [20, 192], [20, 302]],
    draw(g, t) {
      [44, 154, 264].forEach((y, row) => {
        const each = 6, now = turn(t, each), come = ease((now - 1.6) / 0.45);
        const thing = (x: number, kind: number, tone: string, k = 1, dy = 0) => { const p = kind ? box(x - 21, y - 21 + dy, 42, 42) : ring(x, y + dy, 22); g.globalAlpha = k; shape(g, p, dim(tone, 0.5)); line(g, p, tone, 5); g.globalAlpha = 1; };
        for (let i = 0; i < 4; i++) thing(42 + i * 68, i % 2, i % 2 ? PALE : COOL);
        const X = 42 + 4 * 68, tremble = row === 1 ? sin(t * 19) * 2.2 * ease((now - 1) / 2) : 0, out = row === 1 ? 1 : 1 - come;
        for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU; disc(g, X + tremble + cos(a) * 23, y + sin(a) * 23, 2.7, INK, row === 2 ? 1 - come * 0.6 : row ? 1 : out); }
        if (row === 0) thing(X, 0, COOL, come, -46 * (1 - come)); if (row === 2 && come > 0) { const p = [[X, y - 27 - 46 * (1 - come)], [X + 27, y + 19 - 46 * (1 - come)], [X - 27, y + 19 - 46 * (1 - come)], [X, y - 27 - 46 * (1 - come)]]; g.globalAlpha = come; shape(g, p, dim(WARM, 0.75)); line(g, p, WARM, 5); g.globalAlpha = 1; }
      });
    },
  },
  // One room, twice. What we hear is what we look at.
  listening: {
    high: 356, says: [[20, 146], [20, 326]],
    draw(g, t) {
      [24, 204].forEach((y, row) => {
        const ball = row === 0, back = ball ? 1 : 0.42, front = ball ? 0.42 : 1, q = turn(t * 0.9, 2), u = q < 1 ? q : 2 - q, bx = between(132, 258, u), by = y + 34 - abs(sin(u * TAU)) * 17;
        g.save(); g.beginPath(); g.rect(20, y, 350, 112); g.clip(); g.fillStyle = dim(COOL, 0.1); g.fillRect(20, y, 350, 112);
        const from = ball ? [195, y + 32] : [195, y + 88]; for (let i = 0; i < 6; i++) { const r = turn(t * 26 + i * 34, 204); g.globalAlpha = max(0, 1 - r / 204) * 0.8; line(g, ring(from[0], from[1], r + 6), WARM, 4); } g.globalAlpha = 1;
        line(g, [[134, y + 45], [256, y + 45]], dim(PALE, back), 6); line(g, [[195, y + 45], [195, y + 35]], dim(PALE, back), 3); for (const s of [-1, 1]) line(g, [[195 + s * 48, y + 48], [195 + s * 48, y + 64]], dim(PALE, back * 0.7), 4);
        for (const s of [-1, 1]) { const lean = max(0, 1 - abs(bx - (195 + s * 63)) / 26) * 5; line(g, [[195 + s * (82 + lean), y + 50], [195 + s * (74 - lean), y + 38]], dim(PALE, back), 5); line(g, [[195 + s * (73 - lean), y + 33], [195 + s * (70 - lean), y + 28]], dim(COOL, back), 19); } disc(g, bx, by, ball ? 5.5 : 4, dim(ball ? INK : PALE, back));
        shape(g, [[92, y + 92], [300, y + 92], [312, y + 114], [80, y + 114]], dim(INK, front * 0.8));
        for (let i = 0; i < 4; i++) for (let j = -1; j < 2; j++) { g.save(); g.translate(122 + i * 49, y + 104 - (ball ? 0 : abs(sin(t * 2.4 + i)) * 3)); g.rotate(j * 0.42); shape(g, box(-8.5, -35, 17, 27), GROUND); shape(g, box(-7, -33, 14, 24), dim([WARM, COOL][i % 2], front * (1 - (j + 1) * 0.16))); g.restore(); } g.restore(); line(g, box(20, y, 350, 112), dim(PALE, 0.8), 4);
      });
    },
  },
  // Quick notes above, and below them a boat that lies quite still.
  'sound-rhythm': {
    high: 252, says: [[20, 94], [20, 222]],
    draw(g, t) {
      const move = t * 74; line(g, [[-6, 74], [396, 74]], dim(WARM, 0.45), 3);
      for (let i = -1; i < 12; i++) { const x = i * 37 - turn(move, 37) + 12, k = floor(move / 37) + i, high = [24, 44, 32, 54, 38, 28][turn(k, 6)], hit = exp(-(((x - 195) / 20) ** 2)); line(g, [[x, 74], [x, 74 - high - hit * 9]], WARM, 6); disc(g, x, 74, 8.5, WARM); if (k % 2) line(g, [[x, 74 - high], [x + 13, 74 - high + 9]], WARM, 5); }
      for (let i = 0; i < 4; i++) line(g, across((x) => [x, 206 + i * 9 + sin(x * 0.02 + i) * 2]), dim(COOL, 0.75 - i * 0.16), i ? 2.4 : 5); boat(g, 195, 203, 0.86, INK);
    },
  },
  // From a round thing to a square one, in three ways.
  'shots-that-match': {
    high: 156, says: [[20, 126], [146, 126], [272, 126]],
    draw(g, t) {
      const q = turn(t, 7) / 7, k = ease((q - 0.18) / 0.2) - ease((q - 0.68) / 0.2);
      [20, 146, 272].forEach((x, way) => {
        const a = (seen: number) => { g.globalAlpha = seen; g.fillStyle = mix(COOL, GROUND, 0.3); g.fillRect(x, 28, 98, 84); disc(g, x + 49, 70, 26, WARM, seen); }, b = (seen: number) => { g.globalAlpha = seen; g.fillStyle = mix(WARM, GROUND, 0.22); g.fillRect(x, 28, 98, 84); g.fillStyle = PALE; g.fillRect(x + 25, 46, 48, 48); g.globalAlpha = 1; };
        g.save(); g.beginPath(); g.rect(x, 28, 98, 84); g.clip();
        if (way === 0) { if (k < 0.5) a(1 - k * 2); else b(k * 2 - 1); } else if (way === 1) { a(1); if (k > 0) b(k); } else { a(1); g.save(); g.beginPath(); g.rect(x, 28, 98 * k, 84); g.clip(); b(1); g.restore(); if (k > 0.01 && k < 0.99) line(g, [[x + 98 * k, 24], [x + 98 * k, 116]], INK, 6); }
        g.restore(); g.globalAlpha = 1; line(g, box(x, 28, 98, 84), INK, 4.5);
      });
    },
  },
  // A piece of a set, and a painting with a hole in it. Together they are one place.
  'special-effects': {
    high: 304, says: [[20, 122], [205, 122], [112, 274]],
    draw(g, t) {
      const set = (x: number, y: number) => { shape(g, [[x + 38, y + 92], [x + 38, y + 34], [x + 118, y + 34], [x + 118, y + 92]], dim(WARM, 0.25)); for (let i = 0; i < 5; i++) line(g, [[x + 40, y + 42 + i * 11], [x + 116, y + 42 + i * 11]], dim(WARM, 0.8), 3); chair(g, x + 78, y + 88, 0.46, INK, 6); };
      const view = (x: number, y: number) => { g.save(); g.beginPath(); g.rect(x, y, 165, 92); g.rect(x + 38 + 80, y + 34, -80, 58); g.clip('evenodd'); g.fillStyle = dim(COOL, 0.26); g.fillRect(x, y, 165, 92); disc(g, x + 132, y + 22, 11, PALE); for (let i = 0; i < 7; i++) line(g, [[x - 6, y + 74 + i * 11], [x + 34, y + 24 + i * 11], [x + 62, y + 52 + i * 11], [x + 98, y + 14 + i * 11], [x + 172, y + 82 + i * 11]], dim(COOL, 1 - i * 0.1), i ? 3 : 5); g.restore(); };
      const now = turn(t + 2, 8), q = ease((now - 1.2) / 1.6) * (1 - ease((now - 7.2) / 0.8));
      set(20, 22); view(205, 22); line(g, box(20, 22, 165, 92), dim(PALE, 0.6), 3.5); line(g, box(205, 22, 165, 92), dim(PALE, 0.6), 3.5); for (let i = 0; i < 6; i++) { line(g, [[245 + i * 13, 56], [250 + i * 13, 56]], PALE, 3); if (i < 4) for (const x of [243, 323]) line(g, [[x, 62 + i * 14], [x, 67 + i * 14]], PALE, 3); }
      const X = 112, Y = 174; g.globalAlpha = q; set(between(20, X, q), between(22, Y, q)); view(between(205, X, q), between(22, Y, q)); g.globalAlpha = 1; line(g, box(X, Y, 165, 92), INK, 5.5);
    },
  },
  // A cat, quite calm, and something about to fall. Either we see both, or first the one and then the other.
  style: {
    high: 318, says: [[20, 142], [20, 288]],
    draw(g, t) {
      const now = turn(t, 5.6), drop = min(1, max(0, (now - 1.2) / 2.6)) ** 2, look = floor(turn(now / 0.7, 2));
      const calm = (x: number, y: number) => { const wag = sin(t * 1.6) * 7; shape(g, [...steps(21, (q) => [x - cos(q * PI) * 21, y + 98 - sin(q * PI) * 50]), [x - 21, y + 98]], INK); shape(g, ring(x + 3, y + 43, 15), INK); for (const s of [-1, 1]) shape(g, [[x + 3 + s * 14, y + 41], [x + 3 + s * 13, y + 21], [x + 3 + s * 1, y + 31]], INK); line(g, steps(15, (q) => [x - 16 - q * 26, y + 94 - sin(q * 2.6) * 16 + wag * q * q]), INK, 6.5); for (const s of [-1, 1]) line(g, [[x + 5 + s * 6 - 2.6, y + 43], [x + 5 + s * 6 + 2.6, y + 43]], GROUND, 2.6); }, thing = (x: number, y: number) => { const v = y + 14 + drop * 64; g.save(); g.translate(x, v); g.rotate(drop * 1.1 + sin(t * 4) * 0.06); shape(g, box(-17, -13, 34, 26), WARM); line(g, [[-17, 0], [17, 0]], GROUND, 3); g.restore(); };
      line(g, box(20, 26, 350, 108), INK, 5); line(g, [[24, 124], [366, 124]], dim(COOL, 0.8), 3); calm(86, 26); thing(300, 26); const ex = look ? 300 : 86; line(g, ring(ex, 26 + (look ? 14 + drop * 64 : 48), look ? 32 : 40), dim(PALE, 0.9), 2.6);
      const which = now < 2.1 || now > 4.3 ? 0 : 1; [20, 205].forEach((x, i) => { const on = i === which; g.globalAlpha = on ? 1 : 0.16; g.save(); g.beginPath(); g.rect(x, 172, 165, 108); g.clip(); if (i) thing(x + 82, 172); else { line(g, [[x, 270], [x + 165, 270]], dim(COOL, 0.8), 3); calm(x + 80, 172); } g.restore(); line(g, box(x, 172, 165, 108), INK, 5); g.globalAlpha = 1; });
    },
  },
};
