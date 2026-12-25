// The drawings that stand beside an idea in the Guide and show it, one for each chapter. The large picture at the top is in scene.ts.
import { GROUND, mix, wear } from './art.ts';
import { across, between, COOL, disc, ease, INK, line, PALE, shape, steps, turn, WARM, type Pen } from './scene.ts';

const { sin, cos, min, max, abs, PI } = Math, TAU = PI * 2;
const dim = (colour: string, much: number) => mix(colour, GROUND, much);

/** How high each drawing is on a sheet 390 wide, and where the words under its parts begin: from the left and from the top. */
interface Idea { high: number; says?: [x: number, y: number][]; draw(g: Pen, t: number): void }
export const IDEAS: Record<string, Idea> = {
  // The same talk twice. Above, nothing, and then a bang. Below we know of it, and wait.
  suspense: {
    high: 254, says: [[20, 94], [20, 232]],
    draw(g, t) {
      const X = 340, at = min(X, turn(t, 12) / 12 * 350 + 20), over = turn(t, 12) / 12 * 350 + 20 - X;
      const talk = (y: number, grows: number, tone: (x: number) => string) => {
        for (let x = 20; x < X - 26; x += 7) {
          const half = (3 + abs(sin(x * 0.31) * sin(x * 0.13)) * 15) * (0.7 + grows * ((x - 20) / 300) ** 1.6);
          line(g, [[x, y - half], [x, y + half]], x < at ? tone(x) : dim(tone(x), 0.38), 3.6);
        }
        const loud = over > -6 ? 1 + 0.3 * sin(over * 0.9) : 0.55;
        for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, r = (15 + (i % 2) * 12) * loud; line(g, [[X + cos(a) * 9, y + sin(a) * 9], [X + cos(a) * r, y + sin(a) * r]], WARM, 3.4); }
        disc(g, at, y, 9, GROUND); disc(g, at, y, 6, INK);
      };
      talk(58, 0, () => dim(PALE, 0.8));
      talk(186, 1.9, (x) => mix(WARM, PALE, ease((x - 10) / 180)));
    },
  },
  // Three trees, near and far. Above, the lens chooses one after the other. Below, all of them are sharp.
  focus: {
    high: 388, says: [[20, 172], [20, 362]],
    draw(g, t) {
      const which = turn(t / 4.5, 3), near = (i: number) => { const off = abs(turn(which - i + 1.5, 3) - 1.5); return 1 - ease((off - 0.41) / 0.18); };
      const tree = (x: number, foot: number, size: number, sharp: number, tone: string) => {
        const soft = 1 - sharp, lines: [number[][], number][] = [[[[x, foot], [x + 2 * size, foot - 56 * size]], 7 * size]];
        for (let i = 0; i < 5; i++) for (const side of [-1, 1]) lines.push([[[x, foot - (22 + i * 11) * size], [x + side * (27 - i * 4.6) * size, foot - (36 + i * 13) * size]], 4 * size]);
        // Out of focus, a line becomes many faint ones beside each other.
        const spread = soft * 9 * (0.6 + size * 0.4), copies = soft > 0.03 ? 9 : 1;
        g.globalAlpha = copies > 1 ? between(1, 0.15, min(1, soft * 3)) : 1;
        for (let k = 0; k < copies; k++) { const a = (k / 8) * TAU, r = k < 8 && copies > 1 ? spread : 0; for (const [points, width] of lines) line(g, points.map(([px, py]) => [px + cos(a) * r, py + sin(a) * r]), tone, width + soft * 5); }
        g.globalAlpha = 1;
      };
      [0, 190].forEach((y, row) => {
        for (let i = 0; i < 5; i++) line(g, across((x) => [x, y + 100 + i * i * 3.4 + i * 3 + sin(x * 0.012 + i) * 3]), dim(COOL, 0.6 - i * 0.05), 1.8);
        ([[318, 106, 0.62, COOL], [208, 124, 1.02, PALE], [82, 152, 1.62, WARM]] as const).forEach(([x, foot, size, tone], i) => tree(x, y + foot, size, row ? 1 : near(i), tone));
      });
    },
  },
  // All of a place, and a frame that closes in on one window of it. What is outside goes on without us.
  framing: {
    high: 268,
    draw(g, t) {
      const much = ease(0.5 + 0.8 * sin(t * 0.42)), x = between(195, 254, much), y = between(130, 152, much), w = between(166, 33, much), h = between(104, 21, much);
      const place = (bright: boolean) => {
        const tone = (colour: string, k: number) => dim(colour, bright ? k : k * 0.36);
        for (let i = 0; i < 7; i++) line(g, across((at) => [at, 78 + i * 12 - 46 * Math.exp(-(((at - 110) / (60 + i * 9)) ** 2)) + sin(at * 0.02 + i) * 4]), tone(COOL, 0.75 - i * 0.06), 2);
        const moon = turn(t * 5, 470) - 40; disc(g, moon, 40 - sin((moon / 390) * PI) * 12, 13, tone(PALE, 0.95));
        shape(g, [[212, 206], [212, 122], [254, 88], [296, 122], [296, 206]], GROUND);
        for (let i = 0; i < 7; i++) line(g, [[218 + i * 12, 200], [218 + i * 12, 122 - (3 - abs(i - 3)) * 9]], tone(COOL, 0.6), 2);
        line(g, [[212, 206], [212, 122], [254, 88], [296, 122], [296, 206]], tone(PALE, 1), 5);
        shape(g, [[238, 136], [270, 136], [270, 168], [238, 168]], tone(WARM, 1));
        line(g, [[254, 136], [254, 168]], GROUND, 3); line(g, [[238, 152], [270, 152]], GROUND, 3);
        for (let i = 0; i < 5; i++) line(g, across((at) => [at, 208 + i * 11 + sin(at * 0.02 + i * 0.7) * 3]), tone(WARM, 0.8 - i * 0.12), i ? 2 : 4);
        for (const [at, size] of [[44, 1.2], [92, 0.9], [350, 1.3]]) { line(g, [[at, 208], [at, 208 - 62 * size]], tone(PALE, 0.75), 4.5); for (let i = 0; i < 4; i++) for (const side of [-1, 1]) line(g, [[at, 208 - (24 + i * 11) * size], [at + side * (19 - i * 3.6) * size, 208 - (34 + i * 12) * size]], tone(PALE, 0.75), 2.8); }
      };
      place(false);
      g.save(); g.beginPath(); g.rect(x - w, y - h, w * 2, h * 2); g.clip();
      g.fillStyle = GROUND; g.fillRect(0, 0, 390, 268); place(true); g.restore();
      const edge = [[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h], [x - w, y - h]];
      line(g, edge, GROUND, 11); line(g, edge, INK, 4.5);
    },
  },
  // One calm shot, twice. It is the same drawing, before soup and before a coffin.
  'close-up': {
    high: 330, says: [[20, 128], [20, 290]],
    draw(g, t) {
      const now = Math.floor(turn(t / 1.6, 8)), W = 106, H = 84;
      const eye = (x: number, y: number) => {
        const lid = (up: number) => steps(31, (q) => [x - 40 + q * 80, y + up * sin(q * PI) * (up < 0 ? 23 : 17)]);
        g.save(); g.beginPath(); for (const [px, py] of [...lid(-1), ...lid(1).reverse()]) g.lineTo(px, py); g.clip();
        for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; line(g, [[x + cos(a) * 9, y + sin(a) * 9], [x + cos(a) * 19, y + sin(a) * 19]], dim(i % 2 ? COOL : PALE, 0.9), 1.8); }
        disc(g, x, y, 8, INK); g.restore();
        line(g, lid(-1), INK, 5); line(g, lid(1), INK, 3.5); line(g, steps(21, (q) => [x - 38 + q * 76, y - 16 - sin(q * PI) * 23]), dim(PALE, 0.6), 2);
      };
      [66, 228].forEach((y, row) => {
        for (let i = 0; i < 3; i++) {
          const x = 73 + i * 122, on = now === row * 4 + i || (now === row * 4 + 3 && i === 2);
          shape(g, [[x - W / 2, y - H / 2], [x + W / 2, y - H / 2], [x + W / 2, y + H / 2], [x - W / 2, y + H / 2]], dim(i === 1 ? WARM : COOL, i === 1 ? 0.2 : 0.16));
          if (i !== 1) eye(x, y);
          else if (row) { shape(g, [[-13, -33], [13, -33], [22, -14], [12, 33], [-12, 33], [-22, -14]].map(([a, b]) => [x + a, y + b]), WARM); line(g, [[x, y - 22], [x, y + 16]], GROUND, 3); line(g, [[x - 9, y - 11], [x + 9, y - 11]], GROUND, 3); }
          else { shape(g, steps(25, (q) => [x + cos(q * PI) * 32, y + 2 + sin(q * PI) * 27]), WARM); for (const a of [-13, 0, 13]) line(g, steps(14, (q) => [x + a + sin(q * 6 + t * 1.6 + a) * 3, y - 7 - q * 23]), PALE, 2.6); }
          line(g, [[x - W / 2, y - H / 2], [x + W / 2, y - H / 2], [x + W / 2, y + H / 2], [x - W / 2, y + H / 2], [x - W / 2, y - H / 2]], on ? INK : dim(PALE, 0.42), on ? 4.5 : 2.4);
        }
      });
    },
  },
  // Four shots from The Birds, as long as they last there.
  cut: {
    high: 172, says: [[20, 142]],
    draw(g, t) {
      const long = [41, 13, 7 / 3, 1.5], all = long.reduce((a, b) => a + b), gap = 6, wide = 350 - gap * 3;
      const at = min(1, turn(t, 14) / 12.5) * all;
      let x = 20, from = 0;
      long.forEach((seconds, i) => {
        const w = (seconds / all) * wide, gone = min(1, max(0, (at - from) / seconds)), tone = [PALE, WARM, COOL, WARM][i];
        const box = (part: number, colour: string) => shape(g, [[x, 26], [x + w * part, 26], [x + w * part, 122], [x, 122]], colour);
        box(1, dim(tone, 0.3));
        if (gone) box(gone, tone);
        if (gone > 0 && gone < 1) { line(g, [[x + w * gone, 14], [x + w * gone, 134]], GROUND, 11); line(g, [[x + w * gone, 14], [x + w * gone, 134]], INK, 4.5); }
        x += w + gap; from += seconds;
      });
    },
  },
  // Two low notes, again and again, and something under the water that comes closer with them.
  score: {
    high: 268, says: [[20, 234]],
    draw(g, t) {
      const step = 98, gone = t * 26, pulse = (x: number) => Math.exp(-(((x - 195) / 40) ** 2));
      const near = (x: number) => 0.45 + 0.75 * ease((390 - x) / 400), sea = (x: number, i: number) => 96 + i * 17 + sin(x * 0.018 + t * 0.6 + i * 0.7) * (5 + i);
      for (let i = 0; i < 7; i++) line(g, across((x) => [x, sea(x, i)]), dim(i % 3 === 1 ? PALE : COOL, 0.66 - i * 0.04), i === 0 ? 4.5 : 2);
      for (let k = -1; k < 6; k++) for (const second of [0, 1]) {
        const x = 440 - turn(gone, step) - k * step + second * 36 - 40, size = near(x), y = sea(x, 2) + second * -12, r = 11.5 * size + pulse(x) * 2;
        if (x < -40 || x > 430) continue;
        line(g, [[x + r * 0.95, y - 2], [x + r * 0.95, y - 62 * size]], second ? WARM : INK, 4 * size);
        g.save(); g.translate(x, y); g.rotate(-0.35); g.scale(1.2, 0.86); disc(g, 0, 0, r + 3.5, GROUND); disc(g, 0, 0, r, second ? WARM : INK); g.restore();
      }
    },
  },
  // One more shape leans, until it belongs to the trees.
  expressionism: {
    high: 306,
    draw(g, t) {
      const tree = (x: number, lean: number, top: number, width: number, colour: string, arms: number[][], sway: number) => {
        const s = sin(t * 0.4 + x) * sway, on = (q: number) => [x + lean * q + s * q * q + sin(q * 3 + x) * 5, 262 - q * top];
        line(g, steps(21, on), colour, width);
        for (const [q, dx, dy] of arms) { const [a, b] = on(q); line(g, [[a, b], [a + dx * 0.55, b - dy * 0.3], [a + dx, b - dy]], colour, width * 0.5); line(g, [[a + dx * 0.55, b - dy * 0.3], [a + dx * 0.95, b - dy * 0.2]], colour, width * 0.3); }
      };
      for (let i = 0; i < 5; i++) line(g, across((x) => [x, 262 + i * 9 + sin(x * 0.02 + i * 0.4) * 5]), dim(COOL, i ? 0.5 - i * 0.08 : 0.8), i ? 1.8 : 4);
      [[18, 62, 250, 9], [78, 74, 230, 12], [146, 66, 262, 8], [286, 58, 250, 12], [344, 60, 238, 9]].forEach(([x, lean, top, width], i) => tree(x, lean, top, width, dim(COOL, 0.55 + (i % 2) * 0.3), [[0.5, 38, 34], [0.66, -30, 30], [0.8, 30, 30]], 3));
      const k = ease(0.5 + 0.8 * sin(t * 0.35)), to = (a: number, b: number) => between(a, b, k);
      tree(218, to(2, 66), to(172, 160), 14, WARM, [[0.7, to(16, 42), to(-34, 38)], [0.74, to(-16, -34), to(-34, 34)]], 0);
    },
  },
  // A road that means nothing until somebody needs it.
  interpretation: {
    high: 294,
    draw(g, t) {
      const middle = (q: number) => 195 + sin(q * 5.2 + 0.6) * 92 * (1 - q * 0.62), wide = (q: number) => between(98, 5, q ** 0.62), at = (q: number, u: number) => [middle(q) + u * wide(q), 282 - q ** 0.8 * 238];
      for (let i = 0; i < 9; i++) line(g, across((x) => [x, 44 + i * 4 + i * i * 2.9 + sin(x * 0.012 + i) * (3 + i)]), dim(COOL, 0.62 - i * 0.04), 1.8);
      shape(g, [...steps(61, (q) => at(q, -1)), ...steps(61, (q) => at(q, 1)).reverse()], GROUND);
      for (let row = 0; row < 30; row++) {
        const a = (row / 30) ** 0.82, b = ((row + 0.82) / 30) ** 0.82, colour = dim(WARM, 0.5 + 0.5 * ease(0.5 + 0.9 * sin(t * 0.9 - row * 0.32)));
        for (let i = 0; i < 6; i++) {
          const from = max(0, (i + (row % 2) * 0.5 - 0.5) / 5) * 2 - 1, to = min(1, (i + (row % 2) * 0.5 + 0.42) / 5) * 2 - 1;
          if (to > from) shape(g, [at(a, from), at(a, to), at(b, to), at(b, from)], colour);
        }
      }
      disc(g, middle(1), 38, 9, PALE);
    },
  },
};

/** One of them, on a sheet 390 wide. */
export function drawIdea(name: string, g: Pen, t: number) {
  g.lineJoin = g.lineCap = 'round';
  IDEAS[name].draw(g, t);
  wear(g, 390, IDEAS[name].high, 130);
}
