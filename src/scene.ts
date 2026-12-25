// The pictures of the Guide, one for each chapter, in lines and simple shapes. None of them looks like a picture on a film's pages.
import { cords, GROUND, mix, wear, type Cord } from './art.ts';

export type Pen = CanvasRenderingContext2D;
type Point = [x: number, y: number];
const { sin, cos, min, max, abs, floor, exp, sqrt, PI } = Math, TAU = PI * 2;
export const ease = (x: number) => { const k = min(1, max(0, x)); return k * k * (3 - 2 * k); };
export const between = (a: number, b: number, k: number) => a + (b - a) * k;
export const steps = <T>(count: number, at: (part: number, i: number) => T) => Array.from({ length: count }, (_, i) => at(i / (count - 1), i));

/** The Guide belongs to no film, so its colours are its own. tokens.json has the same. */
export const [WARM, PALE, COOL] = ['#e1985b', '#d5bc9f', '#3c80b6'];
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
  g.beginPath(); g.arc(x, y, max(0, r), 0, TAU); g.fill();
  g.globalAlpha = 1;
}
export const across = (at: (x: number) => number[]) => steps(139, (_, i) => at(i * 3 - 12));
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

/** A picture sinks into the page towards its lower edge. */
function sink(g: Pen, from: number, to: number) {
  const dark = g.createLinearGradient(0, from, 0, to);
  dark.addColorStop(0, GROUND + '00'); dark.addColorStop(0.75, GROUND + 'b0'); dark.addColorStop(1, GROUND);
  g.fillStyle = dark; g.fillRect(0, from, FRAME.width, FRAME.height - from);
}

/** From one way of showing a thing to the other and back, 0 to 1. It rests at both ends. */
const swing = (t: number) => 0.5 + 0.5 * min(1, max(-1, 1.6 * sin(t * 0.38)));
/** `near` draws only what passes in front of the name. */
type Drawing = (g: Pen, t: number, near: boolean) => void;
const SCENES: Record<string, Drawing> = {
  // The leaves of a lens, one for each chapter, opening and closing.
  guide(g, t, near) {
    const tones = [WARM, COOL, PALE, mix(WARM, GROUND, 0.66), mix(COOL, PALE, 0.5), mix(WARM, PALE, 0.5)];
    const open = 52 + 22 * sin(t * 0.35), round = t * 0.05 + open * 0.012, heavy: Cord[] = [];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) {
      const from = round + (i * TAU) / 6 + j * 0.118;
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
    const much = swing(t), X = 195, Y = 158, blink = 1 - 0.93 * ease(1 - abs((t % 15) - 0.3) / 0.3), light = mix(mix(INK, GROUND, 0.55), WARM, much);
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
  // Telling. Everything that happens, from all sides, drawn into one line. A bead goes along it, from the beginning to the end.
  telling(g, t, near) {
    const knot = 226 + sin(t * 0.3) * 16, high = (x: number) => 176 + sin(x * 0.017 - t * 0.35) * 34, heavy: Cord[] = [];
    for (let i = 0; i < 17; i++) {
      const from = -40 + i * 28, joins = knot - 70 + ((i * 47) % 120), tone = [COOL, WARM, PALE][i % 3];
      const at = (x: number) => between(from + sin(x * 0.02 + i + t * 0.25) * 9, high(x), ease((x + 30) / (joins + 30)));
      const points = across((x) => [x, at(x), 0.3]).filter(([x]) => x <= joins + 4);
      if (i % 8 === 4) heavy.push(cord(points, 5.5, tone)); else if (!near) line(g, points, mix(tone, GROUND, 0.62), 1.8);
      if (!near) { const x = turn(t * (24 + (i % 4) * 5) + i * 83, joins + 50) - 20; disc(g, x, at(x), i % 8 === 4 ? 6 : 3.4, tone); }
    }
    heavy.push(cord(across((x) => [x, high(x), 0.4]).filter(([x]) => x >= knot - 62), 9, WARM));
    cords(g, heavy, near, false);
    if (!near) { const x = knot - 20 + turn(t * 30, 240); disc(g, x, high(x), 13, GROUND); disc(g, x, high(x), 9, INK); }
  },
  // Looking. The land is dark, and only what the beam falls on is there.
  looking(g, t, near) {
    if (near) return;
    const X = 34, Y = 24, aim = 0.72 + 0.3 * sin(t * 0.3), half = 0.2;
    const land = (bright: boolean) => { for (let i = 0; i < 19; i++) line(g, across((x) => [x, 70 + i * 17 + sin(x * 0.016 + i * 0.55) * 17 + sin(x * 0.037 - i * 0.8 + t * 0.12) * 7]), bright ? [WARM, PALE, WARM][i % 3] : mix(COOL, GROUND, 0.42), bright ? 4.4 : 1.7); };
    land(false);
    const edge = (a: number) => [X + cos(a) * 620, Y + sin(a) * 620];
    g.save(); g.beginPath(); for (const [x, y] of [[X, Y], edge(aim - half), edge(aim + half)]) g.lineTo(x, y); g.clip();
    g.fillStyle = GROUND; g.fillRect(0, 0, FRAME.width, FRAME.height); land(true); g.restore();
    for (const a of [aim - half, aim + half]) line(g, [[X, Y], edge(a)], mix(INK, GROUND, 0.75), 3);
    disc(g, X, Y, 21, GROUND); disc(g, X, Y, 16, INK); disc(g, X + cos(aim) * 5, Y + sin(aim) * 5, 7, GROUND);
    sink(g, 270, 424);
  },
  // Joining. Two pictures meet at an edge. For a moment their lines carry on into each other.
  joining(g, t, near) {
    const meet = 195 + sin(t * 0.24) * 46, apart = 1 - ease(1.6 * sin(t * 0.5) + 0.2), heavy: Cord[] = [];
    for (let i = 0; i < 15; i++) {
      const y = (x: number, side: number) => 40 + i * 21 + sin(x * 0.015 + i * 0.32) * 20 + side * apart * 31 + (x - meet) * side * apart * 0.16;
      for (const side of [-1, 1]) {
        const tone = side < 0 ? WARM : COOL, points = across((x) => [x, y(x, side), 0.35]).filter(([x]) => (x - meet) * side > 5);
        if (i % 5 === 2) heavy.push(cord(points, 7.5, side < 0 ? WARM : PALE, i === 12)); else if (!near) line(g, points, mix(tone, GROUND, 0.7), 2.2);
      }
    }
    cords(g, heavy, near, false);
    if (!near) { line(g, [[meet, -10], [meet, 306]], GROUND, 13); line(g, [[meet, -10], [meet, 300]], INK, 4.5); }
  },
  // Movements. Nine ridges, one behind the other. Each rises, has its time, and sinks.
  movements(g, t, near) {
    const heavy: Cord[] = [];
    for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) {
      const up = 0.35 + 0.65 * ease(0.5 + 0.75 * sin(t * 0.3 - i * 0.7)), middle = 20 + i * 44, base = 128 + i * 19 + j * 6, tone = [WARM, COOL, PALE][i % 3];
      const points = across((x) => [x, base - up * (96 - j * 13) * exp(-(((x - middle) / (44 + j * 5)) ** 2)) + sin(x * 0.02 + i + t * 0.2) * 3, 0.4]);
      if (!j) heavy.push(cord(points, 6.5, tone)); else if (!near) line(g, points, mix(tone, GROUND, 0.56 - j * 0.07), 1.7);
    }
    cords(g, heavy, near, false);
  },
  // Meaning. A little of it shows above the water, and most of it lies below.
  meaning(g, t, near) {
    const rise = sin(t * 0.4) * 8, water = (x: number, i = 0) => 116 + i * 17 + sin(x * 0.02 + t * 0.5 + i * 0.8) * (4 + i * 0.4);
    if (!near) {
      const top = [[128, 122], [158, 66], [186, 82], [212, 30], [246, 88], [272, 122]], under = [[104, 122], [70, 178], [96, 244], [150, 286], [204, 330], [262, 272], [318, 214], [296, 150], [280, 122]];
      const move = (points: number[][]) => points.map(([x, y]) => [x, y + rise]), clip = (points: number[][]) => { g.beginPath(); for (const [x, y] of points) g.lineTo(x, y); g.closePath(); g.clip(); };
      for (let i = 1; i < 15; i++) line(g, across((x) => [x, water(x, i)]), mix(COOL, GROUND, 0.5 - i * 0.022), 1.8);
      g.save(); clip(move(under)); g.fillStyle = mix(COOL, GROUND, 0.2); g.fillRect(0, 0, 390, 424);
      for (let i = -12; i < 30; i++) line(g, [[i * 17, 424], [i * 17 + 190, 90]], mix(COOL, GROUND, 0.9), 3.4);
      g.restore(); line(g, move(under), COOL, 5.5);
      g.save(); clip(move(top)); g.fillStyle = GROUND; g.fillRect(0, 0, 390, 424);
      for (let i = 0; i < 26; i++) line(g, [[100 + i * 11, 0], [40 + i * 11, 140]], WARM, 5);
      g.restore(); line(g, move(top), INK, 5.5);
    }
    cords(g, [cord(across((x) => [x, water(x), 0.4]), 7.5, PALE)], near, false);
  },
  // Nothing stands straight.
  expressionism(g, t, near) {
    const s = sin(t * 0.25), lean = s * 17, walls = [[-30, 60, 18, 250], [58, -20, 44, 238], [128, 40, 150, 226], [262, 26, 236, 226], [338, -26, 352, 238], [420, 40, 384, 250]];
    if (!near) {
      const X = 206 + s * 10, Y = 220;
      for (let i = 0; i < 15; i++) { const a = PI * (0.03 + 0.94 * (i / 14)); line(g, [[X + cos(a) * 26, Y], [X + cos(a) * 520, Y + sin(a) * 330]], mix(i % 2 ? WARM : PALE, GROUND, i % 2 ? 0.72 : 0.4), i % 2 ? 4.5 : 2); }
      for (const [a, b, bright] of [[0, 1, 0.34], [1, 2, 0.15], [3, 4, 0.15], [4, 5, 0.34]]) { const [p, q] = [walls[a], walls[b]]; shape(g, [[p[0] + lean, p[1]], [q[0] + lean, q[1]], [q[2], q[3]], [p[2], p[3]]], mix(COOL, GROUND, bright)); }
      for (const [p, q] of [[walls[1], walls[2]], [walls[3], walls[4]]]) for (let i = 1; i < 9; i++) { const k = i / 9; line(g, [[between(p[0], q[0], k) + lean, between(p[1], q[1], k)], [between(p[2], q[2], k), between(p[3], q[3], k)]], mix(COOL, GROUND, 0.55), 1.7); }
      for (const pane of [[[74, 62], [106, 80], [98, 138], [70, 122]], [[290, 70], [326, 44], [330, 116], [296, 132]], [[-6, 98], [26, 80], [24, 150], [2, 158]]]) {
        const m = pane.map(([x, y]) => [x + lean * (1 - y / 250), y]), half = (a: number, b: number) => [(m[a][0] + m[b][0]) / 2, (m[a][1] + m[b][1]) / 2];
        shape(g, m, mix(WARM, GROUND, 0.84 + 0.16 * sin(t * 0.9)));
        line(g, [half(0, 1), half(2, 3)], GROUND, 4); line(g, [half(0, 3), half(1, 2)], GROUND, 4);
      }
      // A doorway, and a shadow that comes out of it.
      const long = 1 + 0.5 * sin(t * 0.4);
      shape(g, [[168, 218], [180 + lean * 0.5, 108], [236 + lean * 0.5, 92], [244, 218]], mix(PALE, GROUND, 0.92));
      shape(g, [[196, 218], [201, 150], [208, 142], [215, 150], [220, 218]], GROUND);
      shape(g, [[196, 218], [220, 218], [150 - 60 * long, 330 + 70 * long], [96 - 70 * long, 330 + 60 * long]], GROUND);
    }
    cords(g, walls.map((w, i) => cord([[w[0] + lean, w[1], 0.4], [between(w[0] + lean, w[2], 0.5) + (i % 2 ? 5 : -5), between(w[1], w[3], 0.5), 0.4], [w[2], w[3], 0.4]], i % 5 ? 5.5 : 7, i % 2 ? PALE : WARM)), near, false);
  },
  // Light through a gate, and a small picture that never quite holds still.
  'early-cinema'(g, t, near) {
    if (near) return;
    const X = 350, Y = 60, shake = floor(t * 5.6), gone = turn(t * 0.12, 1), size = 0.25 + gone * 2.4, x = between(80, 128, gone), y = between(136, 168, gone);
    const box = [[26, 88], [196, 74], [196, 214], [26, 232]].map(([a, b]) => [a + sin(shake * 7.1) * 0.8, b + cos(shake * 3.7) * 1.2]);
    for (let i = 0; i <= 26; i++) line(g, [[X, Y], [196, between(74, 214, i / 26)]], mix(i < 13 ? PALE : WARM, GROUND, 0.3 + 0.25 * abs(sin(i * 1.7 + t * 0.8))), 1.6);
    shape(g, box, mix(PALE, GROUND, 0.92));
    g.save(); g.beginPath(); for (const [a, b] of box) g.lineTo(a, b); g.clip();
    // A train comes in.
    line(g, [[20, 226], [x - 20, y]], GROUND, 2.5); line(g, [[150, 226], [x + 6, y + 10 * size]], GROUND, 3);
    for (let i = 5; i >= 0; i--) { const w = size * (1 - i * 0.13), at = x - i * 7; shape(g, [[at - 13 * w, y - 34 * w], [at + 13 * w, y - 34 * w], [at + 13 * w, y + 14 * w], [at - 13 * w, y + 14 * w]], i ? mix(COOL, GROUND, 0.8 - i * 0.1) : GROUND); }
    disc(g, x, y - 18 * size, 5.5 * size, WARM);
    g.restore();
    for (let j = 0; j < 3; j++) for (let i = 0; i < 12; i++) line(g, steps(4, (_, n) => { const a = t * 1.3 + (i / 12) * TAU + n * 0.1, r = 12 + j * 9; return [X + cos(a) * r, Y + sin(a) * r]; }), j === 2 ? WARM : mix(PALE, GROUND, 0.6), j === 2 ? 5 : 2);
  },
  // Searchlights over steps.
  'studio-years'(g, t, near) {
    if (near) return;
    for (const [x, tone, late, wide] of [[70, COOL, 0, 26], [320, PALE, 2, 22], [195, WARM, 4, 30]] as const) {
      const aim = -PI / 2 + sin(t * 0.28 + late) * 0.55;
      for (let i = -7; i <= 7; i++) { const a = aim + i * wide * 0.00062; line(g, [[x + i * 1.6, 262], [x + cos(a) * 420, 262 + sin(a) * 420]], mix(tone, GROUND, 0.62 - abs(i) * 0.05), i ? 1.7 : 4); }
    }
    for (let i = 0; i < 6; i++) {
      const w = 60 + i * 34, y = 172 + i * 17;
      shape(g, [[195 - w, y], [195 + w, y], [195 + w, y + 20], [195 - w, y + 20]], GROUND);
      line(g, [[195 - w, y + 17], [195 - w, y], [195 + w, y], [195 + w, y + 17]], mix(i % 2 ? WARM : PALE, GROUND, 0.9 - i * 0.06), i ? 2.4 : 6);
    }
    for (let i = 0; i < 9; i++) line(g, [[159 + i * 9, 172], [159 + i * 9, 257]], mix(COOL, GROUND, 0.55), 1.7);
    sink(g, 262, 424);
  },
  // A cloud as thin as a blade goes across the moon.
  surrealism(g, t, near) {
    if (near) return;
    const x = between(-240, 560, turn(t * 0.055 + 0.42, 1)), cloud = [[x - 230, 140], [x - 40, 131], [x + 190, 141], [x - 20, 149]];
    for (let i = 1; i < 15; i++) line(g, steps(73, (q) => { const a = q * TAU, r = 74 + i * 17 + sin(a * 5 + t * 0.5 + i * 0.5) * i * 0.5; return [206 + cos(a) * r, 138 + sin(a) * r]; }), mix(COOL, GROUND, 0.7 - i * 0.042), 1.8);
    disc(g, 206, 138, 66, PALE);
    for (const [a, r, size] of [[0.5, 30, 9], [2.4, 38, 6], [4, 20, 12], [5.4, 44, 5]]) disc(g, 206 + cos(a) * r, 138 + sin(a) * r, size, mix(PALE, GROUND, 0.84));
    shape(g, cloud, GROUND); line(g, [...cloud, cloud[0]], WARM, 3.5);
  },
  // A wedge is driven into a circle, and something new comes of it.
  'soviet-montage'(g, t, near) {
    if (near) return;
    const q = turn(t + 4, 7) / 7, back = 1 - ease((q - 0.82) / 0.18), hit = ease((q - 0.12) / 0.1) * back, bits = ease((q - 0.2) / 0.3) * back;
    for (let i = -6; i < 22; i++) line(g, [[i * 30 - 94, 424], [i * 30 + 95, -10]], mix(COOL, GROUND, 0.4), 1.8);
    for (const side of [-1, 1]) { g.save(); g.translate(250 + side * hit * 17, 138 + side * hit * 24); g.rotate(-0.42); shape(g, steps(41, (k) => [cos(k * PI) * 84, side * sin(k * PI) * 84]), PALE); g.restore(); }
    g.save(); g.translate(between(-70, 176, hit), 172 + (1 - hit) * 40); g.rotate(-0.42); shape(g, [[-240, -52], [84, 0], [-240, 52]], GROUND); shape(g, [[-240, -45], [74, 0], [-240, 45]], WARM); g.restore();
    for (let i = 0; i < 7; i++) { const a = i * 0.42 - 1.2, far = 104 + bits * (20 + ((i * 37) % 40)), w = 13 * bits; g.save(); g.translate(250 + cos(a) * far, 138 + sin(a) * far); g.rotate(a + bits * 2); shape(g, [[-w, -4], [w, -4], [w, 4], [-w, 4]], i % 2 ? COOL : WARM); g.restore(); }
    sink(g, 225, 424);
  },
  // Wheels along a real street.
  'italian-neorealism'(g, t, near) {
    if (near) return;
    const roll = t * 26, past = roll * 0.45;
    for (let i = -1; i < 9; i++) {
      const x = i * 62 - turn(past, 62), top = 250 - 156 - ((turn(i + floor(past / 62), 5) * 37) % 60);
      shape(g, [[x, 250], [x, top], [x + 58, top], [x + 58, 250]], mix(COOL, GROUND, 0.22));
      for (let row = 0; row < 5; row++) for (const at of [15, 42]) { const y = top + 16 + row * 30; if (y < 214) line(g, [[x + at, y], [x + at, y + 15]], mix(COOL, GROUND, 0.68), 7); }
    }
    for (let j = 0; j < 6; j++) line(g, across((x) => [x, 250 + j * 9 + sin(x * 0.03 + roll * 0.03 + j) * 1.5]), mix(WARM, GROUND, 0.7 - j * 0.09), 2);
    for (const x of [118, 276]) {
      line(g, steps(61, (q) => [x + cos(q * TAU) * 52, 196 + sin(q * TAU) * 52]), PALE, 6);
      for (let i = 0; i < 18; i++) { const a = roll / 52 + (i / 18) * TAU; line(g, [[x, 196], [x + cos(a + 0.12) * 52, 196 + sin(a + 0.12) * 52]], mix(PALE, GROUND, 0.72), 1.6); }
      disc(g, x, 196, 6, PALE);
    }
    for (const part of [[[196, 196], [118, 196], [158, 128], [246, 126], [196, 196], [158, 128], [152, 112]], [[276, 196], [240, 108], [262, 98], [274, 108]], [[136, 110], [168, 112]]]) line(g, part, WARM, 6.5);
  },
  // The sea, with pieces of time left out.
  'french-new-wave'(g, t, near) {
    const part = floor(t / 2.6), now = t * 0.8 + part * 5.3, heavy: Cord[] = [];
    if (!near) disc(g, 60 + turn(part * 97, 270), 46, 19, WARM);
    for (let i = 0; i < 17; i++) {
      const high = 3 + i * 1.15, points = across((x) => [x, 92 + i * 15 + i * i * 0.28 + sin(x * (0.034 - i * 0.0012) + now * (1 + i * 0.03) + i * 1.7) * high + sin(x * 0.011 - now * 0.6 + i) * high * 0.8, 0.4]);
      if (i % 5 === 3) heavy.push(cord(points, 5 + i * 0.14, i === 8 ? PALE : WARM, i === 13)); else if (!near) line(g, points, mix(i % 2 ? COOL : PALE, GROUND, 0.42 + i * 0.018), 1.8);
    }
    cords(g, heavy, near, false);
  },
  // A road at the end of the day.
  'new-hollywood'(g, t, near) {
    if (near) return;
    const H = 150, drive = t * 1.1;
    for (let i = 0; i < 12; i++) { const y = H - 104 + i * 9.4, w = sqrt(max(0, 96 ** 2 - (H - y) ** 2)), high = min(8.6 - i * 0.5, H - y); shape(g, [[195 - w, y], [195 + w, y], [195 + w, y + high], [195 - w, y + high]], mix(WARM, GROUND, 1 - i * 0.035)); }
    for (let i = 1; i < 8; i++) for (const side of [-1, 1]) line(g, across((x) => [x, H - 6 - i * 13 + sin(x * 0.013 + i + t * 0.1) * 5]).filter(([x]) => (x - 195) * side > 104 - i * 3), mix(COOL, GROUND, 0.7 - i * 0.07), 1.8);
    shape(g, [[190, H], [200, H], [470, 430], [-80, 430]], mix(COOL, GROUND, 0.2));
    line(g, [[189, H], [-80, 430]], PALE, 4.5); line(g, [[201, H], [470, 430]], PALE, 4.5); line(g, [[-10, H], [400, H]], WARM, 5);
    for (let i = 0; i < 9; i++) { const z = 1 / (1 - turn(i + drive, 9) / 9.2), a = H + (z - 1) * 16, b = H + (z * 1.22 - 1) * 16; if (a < 430) shape(g, [[195 - z * 0.7, a], [195 + z * 0.7, a], [195 + z * 0.85, b], [195 - z * 0.85, b]], WARM); }
    for (let i = 0; i < 6; i++) { const z = 1 / (1 - turn(i * 1.5 + drive, 9) / 9.2), x = 12 + z * 26, y = H + (z - 1) * 16; for (const side of [-1, 1]) line(g, [[195 + side * x, y], [195 + side * x, y - z * 15]], mix(COOL, GROUND, 0.85), min(9, 0.8 + z * 0.8)); }
    sink(g, 250, 424);
  },
  // Signs at night, smeared.
  'hong-kong'(g, t, near) {
    if (near) return;
    const tones = [WARM, COOL, PALE], held = floor(t * 6) / 6;
    for (let i = 0; i < 8; i++) {
      const x = 16 + i * 50, high = 60 + ((i * 71) % 110), y = 18 + ((i * 43) % 50), lit = 0.75 + 0.25 * sin(t * (0.6 + i * 0.1) + i * 2);
      line(g, [[x, y], [x + 30, y], [x + 30, y + high], [x, y + high], [x, y]], mix(tones[i % 3], GROUND, lit), 4.5);
      for (let k = 0; k < high / 24 - 1; k++) line(g, [[x + 9, y + 15 + k * 22], [x + 21, y + 15 + k * 22]], mix(tones[(i + 1) % 3], GROUND, lit * 0.9), 4);
    }
    for (let j = 0; j < 30; j++) {
      const y = 150 + ((j * 53) % 118), long = 70 + ((j * 91) % 170), x = turn(held * (60 + ((j * 37) % 90)) + j * 71, 390 + long) - long, tone = tones[j % 3];
      for (let k = 0; k < 6; k++) line(g, [[x + (long * k) / 6, y], [x + long, y]], mix(tone, GROUND, 0.15 + k * 0.15), 1.5 + (j % 4) * 1.6);
    }
  },
  // Two heaps on a balance, one large thing and many small ones. It never quite comes to rest.
  'good-or-bad'(g, t, near) {
    const tip = 0.2 * sin(t * 0.45) + 0.05 * sin(t * 1.3), X = 195, Y = 62, arm = 120, end = (side: number): Point => [X + side * cos(tip) * arm, Y + side * sin(tip) * arm];
    if (!near) {
      for (let i = 0; i < 21; i++) line(g, [[X, Y], [X + (i - 10) * 34, 330]], mix(COOL, GROUND, 0.42 - abs(i - 10) * 0.022), 1.7);
      line(g, [[X, Y], [X, 300]], GROUND, 14); line(g, [[X, Y], [X, 300]], PALE, 6);
      for (const side of [-1, 1]) {
        const [x, y] = end(side), sway = sin(t * 0.8 + side) * 4, low = y + 118, pan = steps(31, (q) => [x + sway - cos(q * PI) * 58, low + sin(q * PI) * 24]);
        shape(g, pan, mix(side < 0 ? WARM : COOL, GROUND, 0.3));
        for (const at of [-58, 0, 58]) line(g, [[x, y], [x + sway + at, low]], mix(PALE, GROUND, 0.7), 2);
        if (side < 0) disc(g, x + sway, low - 32, 31, WARM);
        else for (const [a, b, r] of [[-34, 9, 9], [-14, 10, 10], [8, 9, 9], [29, 10, 10], [-24, 27, 9], [-3, 28, 9], [18, 27, 9], [-13, 44, 8], [8, 45, 8]]) disc(g, x + sway + a, low - b, r, a % 2 ? COOL : PALE);
        line(g, [...pan, pan[0]], side < 0 ? WARM : COOL, 5);
      }
    }
    cords(g, [cord([end(-1), [X, Y], end(1)].map(([x, y]) => [x, y, 0.4]), 9, INK)], near, false);
    if (near) return;
    disc(g, X, Y, 14, GROUND); disc(g, X, Y, 9, WARM);
    sink(g, 262, 424);
  },
  // One line, written by one hand, and it goes on and on.
  auteurs(g, t, near) {
    const pen = t * 1.5, first = pen - 24;
    const at = (u: number, back: number): Point => [300 + (u - pen) * 13 + sin(u + 0.5) * (34 + 8 * sin(u * 0.13)), 160 + cos(u) * (62 + 22 * sin(u * 0.45 + 1)) + sin(u * 0.16) * 18 + back];
    if (!near) for (let i = 7; i > 0; i--) line(g, steps(181, (q) => at(between(first - 4, pen, q), (i % 2 ? 1 : -1) * i * 11)), mix([COOL, WARM, PALE][i % 3], GROUND, 0.5 - i * 0.045), 1.7);
    cords(g, [cord(steps(241, (q) => { const u = between(first - 4, pen, q); return [...at(u, 0), 0.45 + 0.45 * sin(u)]; }), 8, WARM)], near, false);
    if (near) return;
    const [x, y] = at(pen, 0);
    line(g, [[x, y], [x + 46, y - 92]], GROUND, 17); line(g, [[x, y], [x + 46, y - 92]], INK, 8); disc(g, x, y, 8, WARM);
  },
  // Lines, and nothing else. Then some of them shift, and there was a house in them all along.
  'taken-for-granted'(g, t, near) {
    if (near) return;
    const seen = ease(0.5 + 0.85 * cos(t * 0.33)), house = [[92, 330], [92, 146], [195, 58], [298, 146], [298, 330]];
    const field = (off: number, tone: (i: number) => string) => { for (let i = -2; i < 27; i++) line(g, across((x) => [x, i * 15 + off + sin(x * 0.014 + t * 0.2 + i * 0.12) * 11]), tone(i), 3.6); };
    const plain = (i: number) => mix(i % 3 ? COOL : PALE, GROUND, i % 3 ? 0.62 : 0.72);
    field(0, plain);
    g.save(); g.beginPath(); for (const [x, y] of house) g.lineTo(x, y); g.closePath(); g.clip();
    g.fillStyle = GROUND; g.fillRect(0, 0, 390, 424);
    field(seen * 7.5, (i) => mix(WARM, plain(i), seen));
    g.restore();
    sink(g, 262, 424);
  },
  // One thing turns, and throws a different shadow on each side.
  interpretation(g, t, near) {
    if (near) return;
    const Y = 150, R = 36, H = 40, round = 0.66 + 0.42 * sin(t * 0.3);
    for (const side of [-1, 1]) {
      const tone = side < 0 ? COOL : WARM;
      g.save(); g.translate(195 + side * 122, Y); g.transform(1, side * -0.2, 0, 1, 0, 0);
      shape(g, [[-58, -118], [58, -118], [58, 250], [-58, 250]], mix(tone, GROUND, 0.16));
      for (let i = 0; i < 23; i++) line(g, [[-58, -118 + i * 16.9], [58, -118 + i * 16.9]], mix(tone, GROUND, 0.42), 1.5);
      if (side < 0) shape(g, steps(61, (q) => [cos(q * TAU) * 41, sin(q * TAU) * 45]), tone); else shape(g, [[-31, -48], [31, -48], [31, 48], [-31, 48]], tone);
      g.restore();
    }
    // A cylinder: from its end a circle, from its side a square.
    const ring = (z: number) => steps(41, (q) => [195 + z * cos(round) + cos(q * TAU) * R * sin(round) * 0.62, Y + sin(q * TAU) * R - z * 0.16]), back = ring(-H), front = ring(H);
    shape(g, [...back.slice(10, 31), ...front.slice(30), ...front.slice(0, 11)], GROUND); shape(g, back, GROUND);
    for (let i = 0; i < 40; i += 2) line(g, [back[i], front[i]], mix(PALE, GROUND, 0.75), 1.7);
    line(g, back, PALE, 4); shape(g, front, mix(PALE, GROUND, 0.3)); line(g, front, INK, 5.5);
    sink(g, 230, 424);
  },
};
export const SHOWN = Object.keys(SCENES);

/** How fast each one goes, so that a change can be seen within a few seconds. Those with little in them need more. */
const PACE: Record<string, number> = {
  guide: 1.3, telling: 1.4, looking: 1.8, joining: 1.8, movements: 2.4, meaning: 2.2,
  suspense: 1.5, focus: 1.9, framing: 1.8, 'close-up': 2.2, cut: 1.3, score: 1.6, expressionism: 2.6, interpretation: 3,
  'early-cinema': 1.6, 'studio-years': 2, surrealism: 2, 'soviet-montage': 1.6, 'italian-neorealism': 1.4, 'french-new-wave': 1.3, 'new-hollywood': 1.8, 'hong-kong': 1.5,
  'good-or-bad': 2, auteurs: 1.3, 'taken-for-granted': 2,
};
/** When each stands with animations off. The pace turns on this moment, so it never changes what is seen then. */
const STILL = 20;

/** One of the pictures, on a sheet 390 wide. */
export function drawScene(name: string, g: Pen, t: number, near = false) {
  g.lineJoin = g.lineCap = 'round';
  SCENES[name](g, STILL + (t - STILL) * PACE[name], near);
  wear(g, FRAME.width, FRAME.height, 130);
}
