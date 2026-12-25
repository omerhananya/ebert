// The drawings that stand beside an idea in the Guide and show it, one for each chapter. The large picture at the top is in scene.ts.
import { GROUND, mix, wear } from './art.ts';
import { across, between, COOL, disc, ease, INK, line, PALE, shape, steps, turn, WARM, type Pen } from './scene.ts';

const { sin, cos, min, max, abs, PI } = Math, TAU = PI * 2;
const dim = (colour: string, much: number) => mix(colour, GROUND, much);

/** How high each drawing is on a sheet 390 wide, and where the words under its parts begin: from the left and from the top. */
interface Idea { high: number; says?: [x: number, y: number][]; draw(g: Pen, t: number): void }
/** With animations off each is seen as it is at 14 seconds, so there it has to show what it is for. */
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
  // The magician's trick. On the film there is a place where the camera stood still. On the screen there is not.
  'early-cinema': {
    high: 330, says: [[20, 98], [20, 296]],
    draw(g, t) {
      const W = 66, all = 12, gone = turn(t * 0.9 + 6.6, all), dark = (x: number, y: number, w: number, h: number, colour: string) => shape(g, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], colour);
      const picture = (x: number, y: number, w: number, h: number, now: number) => {
        const s = w / 66, bus = now < all / 2, at = x + w * (1.6 * (now / all) - 0.3), foot = y + h * 0.8;
        g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
        dark(x, y, w, h, dim(PALE, 0.2));
        for (let i = 0; i < 6; i++) dark(x + i * 12 * s - 3 * s, y + (8 + ((i * 5) % 9)) * s, 10 * s, h, dim(COOL, 0.34));
        line(g, [[x, foot + 3 * s], [x + w, foot + 3 * s]], dim(PALE, 0.7), 1.5 * s);
        if (bus) { dark(at - 14 * s, foot - 21 * s, 28 * s, 18 * s, WARM); for (let i = 0; i < 4; i++) dark(at + (i * 6.4 - 11.5) * s, foot - 18 * s, 4 * s, 6 * s, GROUND); }
        else { dark(at - 14 * s, foot - 8 * s, 28 * s, 5 * s, INK); dark(at - 10 * s, foot - 14 * s, 20 * s, 5 * s, INK); for (const a of [-13, 13]) line(g, [[at + a * s, foot - 6 * s], [at + a * s, foot - 21 * s]], INK, 1.8 * s); line(g, steps(13, (q) => [at + (q * 30 - 15) * s, foot - (21 + sin(q * PI) * 5) * s]), INK, 2.4 * s); }
        for (const a of [-9, 9]) { disc(g, at + a * s, foot, 4.2 * s, GROUND); disc(g, at + a * s, foot, 3 * s, PALE); }
        g.restore();
      };
      for (let i = -4; i < 5; i++) {
        const n = Math.floor(gone) + i, x = 195 + (n - gone) * W;
        picture(x + 2, 20, W - 4, 54, turn(n + 0.5, all));
        for (let k = 0; k < 6; k++) for (const y of [12, 82]) dark(x + 4 + k * 11, y - 2, 5, 4, dim(PALE, 0.6));
      }
      for (let i = -4; i < 6; i++) { const n = Math.floor(gone) + i, x = 195 + (n - gone) * W; if (turn(n, all) === all / 2) { line(g, [[x, 4], [x, 90]], GROUND, 12); line(g, [[x, 4], [x, 90]], INK, 5); } }
      picture(95, 134, 200, 148, gone);
      line(g, [[95, 134], [295, 134], [295, 282], [95, 282], [95, 134]], INK, 4.5);
    },
  },
  // One film goes from hand to hand, and each adds a part.
  'studio-years': {
    high: 158, says: [0, 1, 2, 3].map((i) => [20 + i * 90, 122] as [number, number]),
    draw(g, t) {
      const now = turn(t / 1.7 + 1, 5);
      for (let i = 0; i < 4; i++) {
        const x = 20 + i * 90, on = ease((now - i) * 2.4) * (1 - ease((now - 4.6) * 2.5)), tone = (c: string) => dim(c, 0.28 + 0.72 * on);
        const box = [[x, 20], [x + 80, 20], [x + 80, 108], [x, 108]];
        g.save(); g.beginPath(); for (const [a, b] of box) g.lineTo(a, b); g.clip();
        if (!i) for (let k = 0; k < 7; k++) line(g, [[x + 12, 33 + k * 10.5], [x + 12 + 56 * [1, 0.8, 0.95, 0.4, 1, 0.9, 0.6][k], 33 + k * 10.5]], tone(PALE), 3);
        const house = (at: number, foot: number, s: number, lit: boolean) => { shape(g, [[at - 19 * s, foot], [at - 19 * s, foot - 28 * s], [at, foot - 46 * s], [at + 19 * s, foot - 28 * s], [at + 19 * s, foot]], tone(dim(COOL, lit ? 0.6 : 0.28))); line(g, [[at - 19 * s, foot], [at - 19 * s, foot - 28 * s], [at, foot - 46 * s], [at + 19 * s, foot - 28 * s], [at + 19 * s, foot]], tone(PALE), 3); if (lit) shape(g, [[at - 6 * s, foot - 24 * s], [at + 6 * s, foot - 24 * s], [at + 6 * s, foot - 12 * s], [at - 6 * s, foot - 12 * s]], tone(WARM)); };
        if (i === 1 || i === 2) { line(g, [[x, 95], [x + 80, 95]], tone(PALE), 3); if (i === 2) { for (let k = 0; k < 7; k++) line(g, [[x + 74, 26], [x + 6 + k * 9, 95]], tone(dim(WARM, 0.6)), 2); disc(g, x + 72, 28, 9, tone(WARM)); } house(x + 36, 95, 1, i === 2); }
        if (i === 3) { house(x + 21, 58, 0.62, true); house(x + 86, 84, 1.7, true); shape(g, [[x, 66], [x + 40, 66], [x + 40, 108], [x, 108]], GROUND); shape(g, steps(25, (q) => [x + 20 + cos(q * TAU) * 13, 87 + sin(q * TAU) * 13]), tone(WARM)); line(g, [[x + 40, 20], [x + 40, 108]], GROUND, 6); line(g, [[x, 64], [x + 40, 64]], GROUND, 6); }
        g.restore();
        line(g, [...box, box[0]], tone(on > 0.5 ? INK : PALE), 3.4);
        if (i) line(g, [[x - 9, 64], [x - 1, 64]], tone(WARM), 4);
      }
    },
  },
  // Dominoes. Above, each one pushes the next. Below, each goes its own way, and none of them touches another.
  surrealism: {
    high: 330, says: [[20, 116], [20, 292]],
    draw(g, t) {
      const now = turn(t + 5.5, 11), back = 1 - ease((now - 9.6) / 1.2), leans = (at: number, most: number) => ease((now - at) / 0.55) * most * back;
      const stone = (x: number, foot: number, lean: number, tone: string, alpha = 1) => { g.save(); g.globalAlpha = alpha; g.translate(x + 5, foot); g.rotate(lean); shape(g, [[-10, 0], [-10, -62], [0, -62], [0, 0]], tone); g.restore(); };
      for (const y of [98, 274]) line(g, [[20, y + 3], [370, y + 3]], dim(COOL, 0.8), 3);
      for (let i = 0; i < 9; i++) stone(34 + i * 33, 98, leans(1 + i * 0.42, i < 8 ? 1.02 : 1.5), i % 2 ? PALE : WARM);
      const F = 274, tone = (i: number) => (i % 2 ? PALE : WARM), into = (at: number) => ease((now - at) / 1.6) * back;
      stone(34, F, leans(1, 1.02), tone(0));
      // It grows leaves.
      const leaf = into(2); stone(102, F, 0, tone(1)); for (let i = 0; i < 5; i++) for (const side of [-1, 1]) line(g, steps(9, (q) => [97 + side * (5 + q * 21 * leaf), F - 12 - i * 11 - sin(q * 2) * 11 * leaf]), COOL, 3.4 * leaf + 0.01);
      // It floats away.
      const up = into(3.4); stone(166, F - up * 62, sin(t * 1.4) * 0.22 * up, tone(2)); if (up > 0.05) line(g, steps(15, (q) => [161 + sin(q * 7 + t) * 4 * up, F - up * 60 + q * 50 * up]), dim(PALE, 0.7), 1.8);
      // It becomes a moon.
      const moon = into(4.8); stone(232, F, 0, tone(3), 1 - moon); disc(g, 227, F - 31 - moon * 24, 23 * moon, PALE); disc(g, 236, F - 36 - moon * 24, 19 * moon, GROUND);
      // It melts into water.
      const wet = into(6.2); stone(300, F, 0, tone(4), 1 - wet); if (wet > 0.02) for (let i = 0; i < 5; i++) line(g, steps(25, (q) => [262 + q * 68, F - 6 - i * 11 * wet + sin(q * 13 + t * 2 + i) * 4]), dim(i % 2 ? WARM : COOL, wet), 3);
      stone(352, F, 0, tone(5));
    },
  },
  // Two shots, never the same place. Together, the one comes down on the other.
  'soviet-montage': {
    high: 258, says: [[20, 212], [208, 212]],
    draw(g, t) {
      const now = turn(t, 9), k = ease((now - 1.5) / 3.6) * (1 - ease((now - 7.4) / 1.4)), W = 162, top = 18, low = 200;
      [20, 208].forEach((x, i) => {
        const box = [[x, top], [x + W, top], [x + W, low], [x, low]];
        shape(g, box, dim(i ? COOL : WARM, 0.12));
        g.save(); g.beginPath(); for (const [a, b] of box) g.lineTo(a, b); g.clip();
        if (!i) {
          const y = between(52, 148, k), X = x + 81;
          for (let j = 0; j < 6; j++) line(g, [[x + 12 + j * 28, top], [x + 12 + j * 28, low]], dim(COOL, 0.32), 2);
          for (const a of [-44, 40]) line(g, [[X + a, top - 4], [X + a, y - 14]], PALE, 3);
          shape(g, [[X - 66, y - 9], [X + 68, y - 17], [X + 68, y + 17], [X - 66, y + 9]], WARM);
          disc(g, X + 22, y + 12, 31, GROUND); disc(g, X + 22, y + 12, 27, WARM); disc(g, X + 22, y + 12, 19, GROUND);
          for (let j = 0; j < 8; j++) { const a = (j / 8) * TAU; line(g, [[X + 22, y + 12], [X + 22 + cos(a) * 21, y + 12 + sin(a) * 21]], WARM, 3.4); }
        } else {
          for (let j = 0; j < 7; j++) line(g, steps(21, (q) => [x + q * W, 178 + j * 7 + sin(q * 9 + j) * 2]), dim(WARM, 0.5), 2);
          for (let j = 0; j < 6; j++) {
            const X = x + 16 + j * 26, down = k * (0.8 + ((j * 7) % 5) * 0.05) + sin(t * 2 + j) * 0.012, y = between(74, 150, down), bend = 15 * down;
            line(g, steps(13, (q) => [X + sin(q * PI) * bend, between(182, y + 8, q)]), PALE, 5.5);
            disc(g, X, y, 10.5, PALE);
          }
        }
        g.restore();
        line(g, [...box, box[0]], INK, 4);
      });
    },
  },
  // Two ways through a story. One goes to its end. The other stands still while it rains, and is not over when it stops.
  'italian-neorealism': {
    high: 296, says: [[20, 78], [20, 258]],
    draw(g, t) {
      const now = turn(t + 6.5, 14), go = ease((now - 0.5) / 5), at = 24 + go * 336;
      line(g, [[24, 46], [360, 46]], dim(PALE, 0.4), 4); line(g, [[24, 46], [at, 46]], WARM, 6);
      for (let i = 0; i < 6; i++) { const x = 24 + i * 56; disc(g, x, 46, 11, GROUND); disc(g, x, 46, 7.5, at >= x - 1 ? WARM : dim(PALE, 0.5)); }
      const end = ease((now - 5) / 0.8); disc(g, 360, 46, 13 + end * 5, GROUND); disc(g, 360, 46, 9 + end * 6, end > 0.5 ? WARM : dim(PALE, 0.5));
      // It wanders, waits under a roof, and goes on.
      const way = (q: number): [number, number] => [24 + q * 346 + sin(q * 21) * 11, 206 + sin(q * 9.5) * 28];
      const wet = ease((now - 3.4) / 0.7) * (1 - ease((now - 8.6) / 0.9)), q = now < 4.6 ? ease(now / 4.6) * 0.5 : now < 9 ? 0.5 : between(0.5, 0.9, ease((now - 9) / 4.6));
      for (let i = 0; i < 72; i++) { const x = 118 + ((i * 47) % 169), y = 116 + turn(t * 190 + i * 61, 116), under = x > 158 && x < 246 && y > 150; if (!under) line(g, [[x, y], [x - 3, y + 11]], dim(COOL, wet * 0.95), 2.4); }
      const [hx] = way(0.5); line(g, [[hx - 46, 164], [hx, 146], [hx + 46, 164]], PALE, 5); for (const a of [-36, 36]) line(g, [[hx + a, 162], [hx + a, 214]], PALE, 3);
      for (let i = 0; i < 60; i++) if (i % 2 === 0) line(g, [way(i / 60), way((i + 1) / 60)], dim(PALE, 0.4 * (1 - max(0, i / 60 - 0.7) * 2.6)), 3);
      line(g, steps(90, (k) => way(k * q)), WARM, 6);
      const [x, y] = way(q); disc(g, x, y, 12, GROUND); disc(g, x, y, 8, INK);
    },
  },
  // Somebody wanders. On rails the camera passes them by. In the hand it goes along.
  'french-new-wave': {
    high: 372, says: [[20, 152], [20, 340]],
    draw(g, t) {
      const u = t * 0.42, walk = [195 + sin(u) * 104 + sin(u * 2.7) * 34, 82 + sin(u * 1.9 + 1) * 13];
      [0, 188].forEach((y, held) => {
        const x = held ? walk[0] + sin(t * 1.9) * 7 : 195 + 118 * sin(t * 0.3 + 2.2), Y = held ? walk[1] - 14 + sin(t * 2.6) * 6 : 78, tilt = held ? sin(t * 1.5) * 0.07 : 0;
        const street = (bright: boolean) => {
          const tone = (c: string, k: number) => dim(c, bright ? k : k * 0.34);
          for (let i = 0; i < 9; i++) { const a = i * 46 - 12, high = 46 + ((i * 29) % 34); shape(g, [[a, 118], [a, 118 - high], [a + 41, 118 - high], [a + 41, 118]], tone(COOL, 0.42)); for (let k = 0; k < 2; k++) for (const w of [11, 28]) line(g, [[a + w, 118 - high + 13 + k * 20], [a + w, 118 - high + 21 + k * 20]], tone(PALE, 0.8), 6); }
          for (let i = 0; i < 3; i++) line(g, across((a) => [a, 120 + i * 8]), tone(PALE, 0.7 - i * 0.18), i ? 2 : 3.4);
          disc(g, walk[0], walk[1] + 6, 12, bright ? GROUND : dim(WARM, 0)); disc(g, walk[0], walk[1] + 6, 8.5, tone(WARM, 1));
        };
        g.save(); g.translate(0, y);
        street(false);
        if (!held) for (const r of [139, 146]) line(g, [[20, r], [370, r]], dim(PALE, 0.75), 2.6);
        const edge = [[-54, -40], [54, -40], [54, 40], [-54, 40]].map(([a, b]) => [x + a * cos(tilt) - b * sin(tilt), Y + a * sin(tilt) + b * cos(tilt)]);
        g.save(); g.beginPath(); for (const [a, b] of edge) g.lineTo(a, b); g.closePath(); g.clip(); g.fillStyle = GROUND; g.fillRect(0, 0, 390, 180); street(true); g.restore();
        line(g, [...edge, edge[0]], GROUND, 10); line(g, [...edge, edge[0]], INK, 4.5);
        if (!held) for (const a of [-34, 34]) { line(g, [[x + a, 120], [x + a, 136]], INK, 4); disc(g, x + a, 138, 6, INK); }
        g.restore();
      });
    },
  },
  // It rains. One pole holds the cloth up, and under it there is room for many.
  'new-hollywood': {
    high: 272, says: [[20, 240]],
    draw(g, t) {
      const lift = sin(t * 0.7) * 2, cloth = (x: number) => { const k = min(1, abs(x - 195) / 170); return 34 + lift + 122 * (1 - (1 - k) ** 2.1) + sin(x * 0.05 + t * 1.3) * 1.8 * k; };
      for (let i = 0; i < 90; i++) { const x = (i * 71) % 398, y = turn(t * 170 + i * 97, 262) - 24, end = x > 25 && x < 365 ? cloth(x) - 6 : 224; if (y < end) line(g, [[x, y], [x, min(end, y + 13)]], dim(COOL, 0.75), 2.2); }
      line(g, across((x) => [x, 224 + sin(x * 0.03) * 2]), dim(PALE, 0.6), 3);
      const roof = steps(81, (q) => [25 + q * 340, cloth(25 + q * 340)]);
      shape(g, [...roof, [365, 222], [25, 222]], GROUND);
      for (let i = 1; i < 10; i++) if (i !== 5) { const x = 25 + i * 34; line(g, steps(21, (q) => { const a = between(195, x, q); return [a, cloth(a) + 3]; }), dim(WARM, 0.4), 2); }
      line(g, [[195, 14 + lift], [195, 224]], WARM, 10); line(g, roof, WARM, 7); for (const x of [25, 365]) line(g, [[x, cloth(x)], [x + (x < 195 ? -13 : 13), 224]], dim(WARM, 0.8), 3);
      [62, 100, 138, 240, 282, 324].forEach((x, i) => {
        const s = [0.62, 0.86, 1.02, 1.05, 0.88, 0.62][i], h = 38 * s, w = 13 * s, tone = [PALE, COOL, PALE, COOL, PALE, COOL][i], y = 220 - abs(sin(t * 0.9 + i * 1.7)) * 2.4;
        shape(g, [[x - w, y - h], [x + w, y - h], [x + w, y], [x - w, y]], dim(tone, 0.34)); line(g, [[x - w, y - h], [x + w, y - h], [x + w, y], [x - w, y], [x - w, y - h]], tone, 3.2);
        disc(g, x, y - h * 0.55, 5 * s, WARM);
      });
    },
  },
  // Three shots, slowed down. Two turns, and then nothing moves.
  'hong-kong': {
    high: 296, says: [[20, 262]],
    draw(g, t) {
      const shots = [7, 15, 17], frame = min(39, turn(t * 9, 66)), X = 195, Y = 108;
      const angle = (f: number) => (f < 7 ? -2.2 + (f / 7) * 4.6 : f < 22 ? 2.4 + ((f - 7) / 15) * 6.2 : 8.6 + 1.62 * (1 - (1 - min(1, (f - 22) / 8)) ** 3));
      const rod = (a: number, tone: string, width: number) => line(g, [[X - cos(a) * 44, Y - sin(a) * 44], [X + cos(a) * 90, Y + sin(a) * 90]], tone, width);
      const quick = frame < 1 ? 0 : min(1, abs(angle(frame) - angle(frame - 1)) * 3);
      line(g, steps(61, (q) => [X + cos(q * TAU) * 98, Y + sin(q * TAU) * 98]), dim(COOL, 0.45), 1.8);
      for (let i = 13; i > 0; i--) if (frame - i * 0.4 > 0) rod(angle(frame - i * 0.4), dim(i % 2 ? WARM : COOL, (0.75 - i * 0.05) * quick), 6);
      rod(angle(frame), GROUND, 18); rod(angle(frame), INK, 10); disc(g, X, Y, 13, GROUND); disc(g, X, Y, 9, WARM);
      let x = 20, from = 0;
      shots.forEach((n, i) => {
        const w = (n / 39) * 338, tone = [WARM, PALE, COOL][i], k = min(1, max(0, (frame - from) / n)), box = (part: number, colour: string) => shape(g, [[x, 222], [x + w * part, 222], [x + w * part, 250], [x, 250]], colour);
        box(1, dim(tone, 0.3)); if (k) box(k, tone);
        x += w + 6; from += n;
      });
    },
  },
  // Parts that close into a ring, a light that swells, wheels in wheels, and one that is not like the rest.
  'good-or-bad': {
    high: 142, says: [0, 1, 2, 3].map((i) => [20 + i * 90, 108] as [number, number]),
    draw(g, t) {
      const Y = 56, apart = 1 - ease(0.5 + 0.9 * sin(t * 0.7));
      for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78; g.save(); g.translate(54 + cos(a) * apart * 13, Y + sin(a) * apart * 13); line(g, steps(15, (q) => [cos(a + (q - 0.5) * 1.5) * 26, sin(a + (q - 0.5) * 1.5) * 26]), i % 2 ? PALE : WARM, 8); g.restore(); }
      const much = 0.5 + 0.5 * sin(t * 1.1);
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, r = 21 + much * (i % 2 ? 17 : 11); line(g, [[144 + cos(a) * 17, Y + sin(a) * 17], [144 + cos(a) * r, Y + sin(a) * r]], WARM, 3); }
      disc(g, 144, Y, 9 + much * 5, WARM);
      [[34, 5, COOL], [25, 4, PALE], [16, 3, WARM]].forEach(([r, n, tone], i) => { for (let k = 0; k < 2; k++) line(g, steps(+n + 1, (q) => { const a = q * TAU + t * (i % 2 ? -0.3 : 0.24) * (i + 1) + (k * PI) / +n; return [234 + cos(a) * +r, Y + sin(a) * +r]; }), k ? dim(tone as string, 0.6) : tone as string, 3); });
      const own = ease(0.5 + 0.9 * sin(t * 0.6 - 1));
      for (let i = 0; i < 9; i++) {
        const x = 300 + (i % 3) * 24, y = Y - 24 + Math.floor(i / 3) * 24, it = i === 4;
        shape(g, steps(41, (q) => { const a = q * TAU + PI / 4, sq = 8.5 / max(abs(cos(a)), abs(sin(a))), r = it ? between(sq, 11.5, own) : sq; return [x + cos(a) * r, y + sin(a) * r]; }), it ? mix(WARM, dim(COOL, 0.75), own) : dim(COOL, 0.75));
      }
    },
  },
  // Three places that have nothing in common, but for one line that goes through them all.
  auteurs: {
    high: 172, says: [[20, 138]],
    draw(g, t) {
      const k = ease((turn(t, 8) - 0.6) / 3.4) * (1 - ease((turn(t, 8) - 7.2) / 0.7));
      for (let i = 0; i < 3; i++) {
        const x = 20 + i * 120, box = [[x, 20], [x + 110, 20], [x + 110, 124], [x, 124]];
        g.save(); g.beginPath(); for (const [a, b] of box) g.lineTo(a, b); g.clip();
        if (i === 0) for (let j = 0; j < 8; j++) line(g, steps(12, (q, n) => [x + q * 110, 62 + j * 9 - ((n * 5 + 2) % 7) * (4.4 - j * 0.5)]), dim(COOL, 0.8 - j * 0.07), 2);
        if (i === 1) { disc(g, x + 84, 46, 12, dim(PALE, 0.8)); for (let j = 0; j < 7; j++) line(g, steps(25, (q) => [x + q * 110, 74 + j * 8 + sin(q * 12 + t * 0.7 + j) * 3]), dim(COOL, 0.75), 2); }
        if (i === 2) for (let j = 0; j < 5; j++) { const h = 38 + ((j * 31) % 40), a = x + 4 + j * 22; shape(g, [[a, 124], [a, 124 - h], [a + 17, 124 - h], [a + 17, 124]], dim(COOL, 0.4)); for (let n = 0; n < h / 14 - 1; n++) line(g, [[a + 5, 124 - h + 9 + n * 14], [a + 12, 124 - h + 9 + n * 14]], dim(PALE, 0.8), 3.4); }
        const own = steps(61, (q) => { const u = q * k * 12.4; return [x + 24 + u * 5.2 - sin(u) * 13, 72 - cos(u) * (25 - u * 0.9)]; });
        if (k > 0.01) { line(g, own, GROUND, 11); line(g, own, WARM, 5.5); }
        g.restore();
        line(g, [...box, box[0]], PALE, 3.6);
      }
    },
  },
  // The seasons go round, and the house stands in the middle of them, as if it could not be anywhere else.
  'taken-for-granted': {
    high: 330,
    draw(g, t) {
      const X = 195, Y = 164, R = 122, go = t * 0.16;
      for (let i = 0; i < 5; i++) line(g, steps(91, (q) => { const a = q * TAU, r = R - 34 + i * 17 + sin(a * 6 + go * 3 + i) * 2.4; return [X + cos(a) * r, Y + sin(a) * r]; }), dim(COOL, i === 2 ? 0.75 : 0.4), i === 2 ? 3 : 1.8);
      for (let i = 0; i < 4; i++) {
        const a = go + (i / 4) * TAU, x = X + cos(a) * R, y = Y + sin(a) * R;
        disc(g, x, y, 35, GROUND);
        if (i === 0) { disc(g, x, y, 14, WARM); for (let k = 0; k < 12; k++) { const b = (k / 12) * TAU + t * 0.1; line(g, [[x + cos(b) * 20, y + sin(b) * 20], [x + cos(b) * 28, y + sin(b) * 28]], WARM, 3.4); } }
        if (i === 1) { const leaf = (side: number) => steps(21, (q) => [x + side * sin(q * PI) * 15, y - 25 + q * 42]); shape(g, [...leaf(1), ...leaf(-1).reverse()], mix(WARM, GROUND, 0.72)); line(g, [[x, y - 18], [x, y + 28]], PALE, 3); for (const k of [0, 1, 2]) for (const side of [-1, 1]) line(g, [[x, y + 8 - k * 9], [x + side * 8, y + 1 - k * 9]], PALE, 2); }
        if (i === 2) for (let k = 0; k < 6; k++) { const b = (k / 6) * TAU + 0.52, at = (r: number, off = 0) => [x + cos(b + off) * r, y + sin(b + off) * r]; line(g, [[x, y], at(27)], INK, 3.2); for (const off of [-0.38, 0.38]) line(g, [at(15), at(23, off)], INK, 2.4); }
        if (i === 3) { for (let k = 0; k < 6; k++) { const b = (k / 6) * TAU + 0.3; disc(g, x + cos(b) * 15, y + sin(b) * 15, 9.5, PALE); } disc(g, x, y, 8, WARM); }
      }
      disc(g, X, Y, 70, GROUND);
      const house = [[X - 34, Y + 42], [X - 34, Y - 8], [X, Y - 42], [X + 34, Y - 8], [X + 34, Y + 42]];
      shape(g, house, dim(WARM, 0.22)); line(g, [...house, house[0]], INK, 5);
      for (const [a, b] of [[-22, -2], [6, -2], [6, 20]]) shape(g, [[X + a, Y + b], [X + a + 16, Y + b], [X + a + 16, Y + b + 14], [X + a, Y + b + 14]], WARM);
      shape(g, [[X - 21, Y + 18], [X - 7, Y + 18], [X - 7, Y + 41], [X - 21, Y + 41]], INK);
    },
  },
};

/** How fast each one goes, as in scene.ts. */
const PACE: Record<string, number> = {
  suspense: 1.5, focus: 1.4, framing: 1.6, 'close-up': 1.4, cut: 1.3, score: 1.2, expressionism: 2, interpretation: 1.8,
  'early-cinema': 1.2, 'studio-years': 1.4, surrealism: 1.4, 'soviet-montage': 1.6, 'italian-neorealism': 1.3, 'french-new-wave': 1.3, 'new-hollywood': 1.3, 'hong-kong': 1.2,
  'good-or-bad': 1.5, auteurs: 1.6, 'taken-for-granted': 1.2,
};

/** One of them, on a sheet 390 wide. The clock stands at 20 with animations off, and there each shows its 14th second. */
export function drawIdea(name: string, g: Pen, t: number) {
  g.lineJoin = g.lineCap = 'round';
  IDEAS[name].draw(g, 14 + (t - 20) * PACE[name]);
  wear(g, 390, IDEAS[name].high, 130);
}
