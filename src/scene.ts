// The pictures of the Guide, one for each chapter, in lines and simple shapes. None of them looks like a picture on a film's pages.
import { cords, GROUND, mix, wear, type Cord } from './art.ts';

type Pen = CanvasRenderingContext2D;
type Point = [x: number, y: number];
const { sin, cos, min, max, abs, floor, exp, sqrt, PI } = Math, TAU = PI * 2;
const ease = (x: number) => { const k = min(1, max(0, x)); return k * k * (3 - 2 * k); };
const between = (a: number, b: number, k: number) => a + (b - a) * k;
const steps = <T>(count: number, at: (part: number, i: number) => T) => Array.from({ length: count }, (_, i) => at(i / (count - 1), i));

/** The Guide belongs to no film, so its colours are its own. tokens.json has the same. */
export const [WARM, PALE, COOL] = ['#e1985b', '#d5bc9f', '#3c80b6'];
const INK = '#e9dccb';
/** The waves under what the book says: what it is, and what it does to you. */
export const WAVES = [mix(COOL, GROUND, 0.72), WARM];
/** What the pictures are drawn on. They are as wide as the page, whatever that is. */
export const FRAME = { width: 390, height: 424 };

function line(g: Pen, points: number[][], colour: string, width: number) {
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.strokeStyle = colour; g.lineWidth = width; g.stroke();
}
function disc(g: Pen, x: number, y: number, r: number, colour: string, alpha = 1) {
  g.globalAlpha = alpha; g.fillStyle = colour;
  g.beginPath(); g.arc(x, y, max(0, r), 0, TAU); g.fill();
  g.globalAlpha = 1;
}
const across = (at: (x: number) => number[]) => steps(139, (_, i) => at(i * 3 - 12));
const cord = (points: number[][], width: number, colour: string, front = false): Cord => ({ points, width, front, colour: () => colour });

/** Who is speaking in Cut at a moment, 1 or 2 or no one, and how loudly. It comes round every eleven seconds. */
const ROUND = 11;
const SPOKEN = [4.6, 9.6]; // when each of the two has said it all
const round = (at: number) => ((at % ROUND) + ROUND) % ROUND;
function talk(at: number): [who: number, loud: number] {
  const n = round(at), who = n < SPOKEN[0] ? 1 : n >= 6 && n < SPOKEN[1] ? 2 : 0;
  return [who, who ? 6 + abs(sin(at * 5.1) * sin(at * 2.3)) * 30 : 1.5];
}
/** How long after the words the cuts come. In one round they come before the words are over, in the next after a pause. */
const wait = (at: number) => (abs(floor(at / ROUND)) % 2 ? 1.2 : -1.9);
/** Which of the two is on screen. */
export const onScreen = (at: number) => { const n = round(at) - wait(at); return n >= SPOKEN[0] && n < SPOKEN[1] ? 1 : 0; };

/** From one way of showing a thing to the other and back, 0 to 1. It rests at both ends. */
const swing = (t: number) => 0.5 + 0.5 * min(1, max(-1, 1.6 * sin(t * 0.38)));
/** `near` draws only what passes in front of the name. */
type Drawing = (g: Pen, t: number, near: boolean) => void;
const SCENES: Record<string, Drawing> = {
  // The leaves of a lens, one for each chapter, opening and closing.
  guide(g, t, near) {
    const tones = [WARM, COOL, PALE, mix(WARM, GROUND, 0.66), mix(COOL, PALE, 0.5), mix(WARM, PALE, 0.5)];
    const open = 52 + 22 * sin(t * 0.35), turn = t * 0.05 + open * 0.012, heavy: Cord[] = [];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) {
      const from = turn + (i * TAU) / 6 + j * 0.118;
      const points = steps(61, (q) => { const r = open + j * 1.5 + q * 390, a = from + 1.5 * sqrt(q); return [195 + cos(a) * r, 168 + sin(a) * r, 0.5 + 0.5 * cos(q * 5 + i)]; });
      if (!j) heavy.push(cord(points, 8, tones[i], i % 3 === 0)); else if (!near) line(g, points, mix(tones[i], GROUND, 0.62 - j * 0.055), 1.7);
    }
    cords(g, heavy, near, false);
  },
  // Something heavy hangs over the name. Unseen, it drops. Seen, its threads part one by one.
  suspense(g, t, near) {
    // Every 18 seconds: a while of nothing, the drop, and then the weight in full view.
    const now = t % 18, much = ease((now - 6) / 1.5) * (1 - ease((now - 16.5) / 1.5)), at = max(0, now - 1.5), down = at < 0.28 ? (at / 0.28) ** 2 : 1 - 0.16 * abs(sin((at - 0.28) * 7)) * exp((0.28 - at) * 2.4), drop = at < 3.2 ? down * (1 - ease((at - 2) / 1.2)) * (1 - much) : 0;
    const y = between(-120 + drop * 366, 196, much), x = 262 + sin(t * 1.1) * (13 * much + 3);
    if (!near) for (let i = 0; i < 19; i++) {
      const left = 8 + i * 21.5, long = 70 + ((i * 67) % 150) + drop * sin(t * 40 + i) * 5, sway = sin(t * 0.7 + i * 0.8) * 3, colour = i % 3 ? COOL : WARM;
      line(g, [[left, -10], [left + sway / 2, long / 2], [left + sway, long]], mix(colour, GROUND, 0.6), 1.6);
      disc(g, left + sway, long, i % 4 ? 3.2 : 5.5, mix(colour, GROUND, 0.85));
    }
    if (!near && (much > 0.02 || drop > 0.02)) {
      const far = min(1, max(0, (now - 7.5) / 9)), colour = mix(INK, GROUND, 0.85);
      for (let i = 0; i < 6; i++) {
        const part = i < 5 && much > 0.5 ? ease((far - 0.1 - i * 0.13) * 9) * (1 - ease((far - 0.9) * 10)) : 0;
        const top = x * 0.12 + 228 + (i - 2.5) * 13, side = i % 2 ? 1 : -1, taut = far > 0.7 && i === 5 ? 1.2 : 0;
        const on = (q: number): Point => [between(top, x, q) + sin(q * PI) * (i - 2.5) * 7 + sin(t * 9 + i) * taut, between(-12, y - 34, q)];
        if (part < 0.01) { line(g, steps(41, on), colour, 2.6); continue; }
        // The two ends of a thread that has parted curl away from each other.
        const gap = part * 0.34;
        line(g, steps(24, (k) => { const q = k * (0.52 - gap), [px, py] = on(q); return [px + side * part * 14 * (q / 0.5) ** 6, py]; }), colour, 2.6);
        line(g, steps(24, (k) => { const q = between(0.52 + gap, 1, k), [px, py] = on(q); return [px + side * part * 16 * ((1 - q) / 0.5) ** 5, py]; }), colour, 2.6);
      }
      disc(g, x, y, 40, GROUND); disc(g, x, y, 36, WARM);
    }
    const sway = sin(t * 0.6) * 3;
    cords(g, [cord(steps(40, (q, i) => [378 + sway * q * q, i * 9.6 - 12, 0.4]), 5, WARM, true)], true, false);
    disc(g, 378 + sway, 372, 11, GROUND); disc(g, 378 + sway, 372, 7.5, WARM);
  },
  // The eye never changes. What it sees does.
  'close-up'(g, t, near) {
    const much = swing(t), X = 195, Y = 158, blink = 1 - 0.93 * ease(1 - abs((t % 7.3) - 0.13) / 0.13), light = mix(mix(INK, GROUND, 0.55), WARM, much);
    const lid = (up: 1 | -1, lift: number) => steps(81, (_, i) => {
      const x = i * 5 - 200, q = max(0, 1 - (x / (182 + lift * 1.5)) ** 2);
      return [X + x, Y + up * (q ** 0.82 * (up < 0 ? 98 * blink : 66) + lift * (0.72 + 0.28 * q)) + x * 0.045, 0.55 * cos(x * 0.012 + lift * 0.05)];
    });
    if (!near) {
      g.save(); g.beginPath();
      for (const [x, y] of [...lid(-1, 0), ...lid(1, 0).reverse()]) g.lineTo(x, y);
      g.clip();
      for (let i = 0; i < 132; i++) {
        const a = (i / 132) * TAU, from = 35 + ((i * 53) % 9), to = 66 + ((i * 37) % 17);
        line(g, [[X + cos(a) * from, Y + sin(a) * from], [X + cos(a) * to, Y + sin(a) * to]], mix(i % 5 === 0 ? WARM : i % 2 ? PALE : COOL, GROUND, i % 5 === 0 ? 0.95 : 0.7), 2);
      }
      line(g, steps(81, (q) => [X + cos(q * TAU) * 85, Y + sin(q * TAU) * 85]), mix(PALE, GROUND, 0.8), 4);
      g.translate(X, Y); g.fillStyle = INK;
      // A bowl of soup, and a coffin. One is gone before the other comes.
      g.globalAlpha = ease(1 - much * 2.2);
      g.beginPath(); g.moveTo(-19, 0); g.quadraticCurveTo(-15, 17, 0, 17); g.quadraticCurveTo(15, 17, 19, 0); g.fill();
      for (const x of [-6, 5]) line(g, steps(16, (_, i) => [x + sin(i * 0.5 + t * 1.6 + x) * 2.4, -5 - i]), INK, 2);
      g.globalAlpha = ease(much * 2.2 - 1.2);
      g.beginPath(); for (const [x, y] of [[-7, -23], [7, -23], [13, -11], [7, 23], [-7, 23], [-13, -11]]) g.lineTo(x, y); g.fill();
      g.restore();
    }
    const heavy = [cord(lid(-1, 0), 9, light), cord(lid(1, 0), 6, light)];
    for (let i = 1; i < 14; i++) {
      const under = lid(1, i * 15 + sin(t * 0.4 - i * 0.4) * 1.5);
      if (i === 7 || i === 12) heavy.push(cord(under, 6.5, light, i === 7)); else if (!near) line(g, under, mix(light, GROUND, 0.5 - i * 0.015), 1.7);
      if (i < 7 && !near) line(g, lid(-1, i * 15 + 6), mix(light, GROUND, 0.55 - i * 0.06), i === 2 ? 4 : 1.7);
    }
    cords(g, heavy, near, false);
  },
  // Strings of lights. Out of focus they open into discs, all but the one in front of the name.
  focus(g, t, near) {
    const much = swing(t);
    ([[34, 26, 3, 1.5], [92, 34, 4, 1], [338, 46, 6.5, 0], [158, 64, 9, 1], [228, 92, 13, 1.7]]).forEach(([top, gap, size, far], k) => {
      const sharp = far === 0;
      if (sharp !== near) return;
      const off = far * much, r = size + off * (13 + k * 3.5), y = (x: number) => top + sin((x / 390) * PI) * (13 + k * 6) + sin(x * 0.011 + t * 0.35 + k * 2) * (5 + k), string = across((x) => [x, y(x), 0.4]);
      if (sharp) cords(g, [cord(string, 4.6, mix(INK, GROUND, 0.6), true)], true, false);
      else { g.globalAlpha = 1 - 0.8 * min(1, off); line(g, string, mix(COOL, GROUND, 0.6), 1.4 + k * 0.5); g.globalAlpha = 1; }
      const move = (t * (3 + k * 2)) % (gap * 3);
      for (let i = -4; i * gap - move < 430; i++) {
        const x = i * gap - move + gap * 3, colour = [WARM, WARM, PALE][((i % 3) + 3) % 3], alpha = min(1, max(0.3, (size / r) ** 0.62)) * (0.86 + 0.14 * sin(t * 1.3 + i * 2 + k));
        if (sharp) disc(g, x, y(x) + size, r + 4, GROUND);
        disc(g, x, y(x) + size, r, colour, sharp ? 1 : alpha);
        if (off > 0.3) { g.globalAlpha = alpha * 0.8; line(g, steps(41, (q) => [x + cos(q * TAU) * (r - 0.8), y(x) + size + sin(q * TAU) * (r - 0.8)]), colour, 1.6); g.globalAlpha = 1; }
      }
    });
  },
  // An empty room. Closer, there is less of it.
  framing(g, t, near) {
    const much = swing(t), eye = between(2.5, 0.55, much), X = between(2.7, 1.42, much), Z = between(5, 3.7, much), horizon = between(66, 212, much) + sin(t * 0.4) * 2, sway = sin(t * 0.22) * 0.12, H = 3, N = 0.42;
    const at = (x: number, y: number, z: number): Point => [195 + (232 * (x - sway)) / z, horizon - (232 * (y - eye)) / z];
    const edge = (a: number[], b: number[]) => steps(25, (q) => [...at(between(a[0], b[0], q), between(a[1], b[1], q), 1 / between(1 / a[2], 1 / b[2], q)), 0.45]);
    if (!near) {
      for (let i = 1; i < 10; i++) {
        const x = between(-X, X, i / 10);
        line(g, edge([x, 0, N], [x, 0, Z]), mix(WARM, GROUND, 0.55), 1.7);
        if (i % 2) line(g, edge([x, H, N], [x, H, Z]), mix(PALE, GROUND, 0.35 + 0.4 * much), 1.7);
      }
      for (let i = 1; i < 9; i++) {
        const z = between(N, Z, (i / 9) ** 1.6);
        line(g, edge([-X, H, z], [X, H, z]), mix(PALE, GROUND, 0.3 + 0.5 * much), 1.7 + much * 2.2);
        for (const x of [-X, X]) line(g, edge([x, 0, z], [x, H, z]), mix(COOL, GROUND, 0.36), 1.6);
      }
      const fill = (corners: Point[], colour: string) => { g.fillStyle = colour; g.beginPath(); for (const [x, y] of corners) g.lineTo(x, y); g.fill(); };
      fill([at(-0.42, 0, Z), at(-0.42, 2.05, Z), at(0.42, 2.05, Z), at(0.42, 0, Z)], mix(COOL, GROUND, 0.85));
      fill([at(-0.42, 0, Z), at(0.42, 0, Z), at(0.95, 0, Z * 0.55), at(-0.95, 0, Z * 0.55)], mix(WARM, GROUND, 0.3));
    }
    const wall = [...edge([-X, 0, Z], [-X, H, Z]), ...edge([-X, H, Z], [X, H, Z]), ...edge([X, H, Z], [X, 0, Z]), ...edge([X, 0, Z], [-X, 0, Z])];
    cords(g, [cord(wall, 5.5, INK), cord(edge([-X, H, N], [-X, H, Z]), 6.5, PALE), cord(edge([X, H, N], [X, H, Z]), 6.5, PALE), cord(edge([-X, 0, N], [-X, 0, Z]), 6.5, WARM), cord(edge([X, 0, N], [X, 0, Z]), 6.5, WARM, true)], near, false);
  },
  // Many small notes, or a few heavy ones, on the same lines.
  score(g, t, near) {
    const much = swing(t), light = ease(1 - much * 1.7), heavy = ease(much * 1.7 - 0.7), gap = 19, tune = [2, 4, 6, 4, 3, 5, 7, 5];
    const staff = (low: 0 | 1, i: number, x: number) => (low ? 332 : 104) + i * gap + sin(x * 0.0105 + t * 0.28 + low * 2.2) * 25 + (x - 195) * (low ? -0.05 : 0.07) + heavy * sin(x * 0.05 + t * 11) * 1.1;
    for (const low of [0, 1] as const) for (let i = 0; i < 5; i++) {
      if (low && i === 1) cords(g, [cord(across((x) => [x, staff(low, i, x), 0.3]), 5, WARM, true)], near, false);
      else if (!near) line(g, across((x) => [x, staff(low, i, x)]), mix(i % 2 ? COOL : WARM, GROUND, 0.7), 2.2);
    }
    if (near) return;
    const note = (x: number, y: number, r: number, stem: number, there: number) => {
      if (there < 0.02) return;
      g.save(); g.translate(x, y);
      line(g, [[r * 0.9, -r * 0.2], [r * 0.9, -stem * there]], WARM, r * 0.32);
      g.rotate(-0.35); g.scale(there, there); g.fillStyle = WARM;
      g.beginPath(); g.ellipse(0, 0, r * 1.16, r * 0.84, 0, 0, TAU); g.fill();
      g.restore();
    };
    // `n` stays with its note as the row moves on.
    const row = (step: number, speed: number, count: number, draw: (x: number, n: number) => void) => { const gone = t * speed; for (let k = -1; k < count; k++) draw(k * step - (gone % step) + 20, k + floor(gone / step)); };
    row(52, 34, 10, (x, n) => note(x, staff(0, 0, x) + ((8 - tune[((n % 8) + 8) % 8]) * gap) / 2 - 14, 10.5, 46, light));
    row(176, 20, 4, (x) => {
      note(x, staff(0, 4, x) + 14, 25, 118, heavy);
      g.globalAlpha = heavy;
      line(g, steps(30, (q) => { const at = x + 30 + q * 116; return [at, staff(0, 4, at) + 36 + sin(q * PI) * 20]; }), WARM, 5);
      g.globalAlpha = 1;
    });
  },
  // Two who talk. The line across what is said shows where the film cuts to the other one.
  cut(g, t, near) {
    if (near) return;
    const other = onScreen(t), [who, loud] = talk(t), x = other ? 252 : 138, r = 92 + (who === other + 1 ? loud * 0.34 : 0), way = other ? -1 : 1, tone = other ? PALE : WARM;
    g.lineCap = 'butt';
    for (let i = -34; i < 64; i++) line(g, [[i * 13, -10], [i * 13 + way * 200, 290]], mix(COOL, GROUND, 0.5), 2);
    disc(g, x, 146, r + 9, GROUND);
    g.save(); g.beginPath(); g.arc(x, 146, r, 0, TAU); g.clip();
    for (let i = -34; i < 64; i++) line(g, [[i * 13 + 5, 290], [i * 13 + 5 + way * 200, -10]], tone, 8.5);
    g.restore();
    const dark = g.createLinearGradient(0, 225, 0, 300);
    dark.addColorStop(0, GROUND + '00'); dark.addColorStop(1, GROUND);
    g.fillStyle = dark; g.fillRect(0, 225, 390, 300);
    g.lineCap = 'round';
    const pace = 46;
    for (let at = 2; at < 390; at += 6.5) {
      const [says, high] = talk((at - 195) / pace + t);
      line(g, [[at, 262 - high * 0.8], [at, 262 + high * 0.8]], mix(says === 1 ? WARM : says ? PALE : INK, GROUND, at < 195 ? 0.8 : 0.42), 3.4);
    }
    for (const said of SPOKEN) for (let turn = -1; turn < 2; turn++) {
      const at = 195 + (said + wait(t + turn * ROUND) + turn * ROUND - round(t)) * pace;
      if (at > -9 && at < 399) { line(g, [[at, 226], [at, 298]], GROUND, 11); line(g, [[at, 226], [at, 298]], INK, 4.5); }
    }
    disc(g, 195, 262, 12, GROUND); disc(g, 195, 262, 8.5, INK);
  },
};
export const SHOWN = Object.keys(SCENES);

/** One of the pictures, on a sheet 390 wide. */
export function drawScene(name: string, g: Pen, t: number, near = false) {
  g.lineJoin = g.lineCap = 'round';
  SCENES[name](g, t, near);
  wear(g, FRAME.width, FRAME.height, 130);
}
