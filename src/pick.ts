// Which of a film's posters to use, and which part of it a band on the Films page shows. The rules are in docs/RULES.md. Nothing is chosen or placed by hand.

/** A picture as rows of red, green, blue and alpha, as a canvas gives it. */
export interface Pixels { data: ArrayLike<number>; width: number; height: number }

const bright = (d: ArrayLike<number>, k: number) => 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2];

/** Whether a poster shows almost nothing above the fade, or is nearly white where the title begins. A pale blue sky is not white. `small` is 60 by 90. */
export function isPoor({ data, width }: Pixels, least = 0.055): boolean {
  const at = (x: number, y: number) => bright(data, (y * width + x) * 4) / 255;
  let change = 0, white = 0;
  for (let y = 6; y < 58; y++) for (let x = 3; x < 57; x++) change += Math.abs(at(x, y) - at(x + 1, y)) + Math.abs(at(x, y) - at(x, y + 1));
  for (let y = 50; y < 72; y++) for (let x = 0; x < 60; x++) {
    const k = (y * width + x) * 4;
    if (at(x, y) > 0.72 && Math.max(data[k], data[k + 1], data[k + 2]) - Math.min(data[k], data[k + 1], data[k + 2]) < 50) white++;
  }
  return change / (52 * 54) < least || white / (22 * 60) > 0.7;
}

/** How much of each of 125 colours a picture has, as parts of one. */
function colours({ data }: Pixels): Float32Array {
  const all = new Float32Array(125);
  for (let k = 0; k < 5400 * 4; k += 4) all[((data[k] * 5) >> 8) * 25 + ((data[k + 1] * 5) >> 8) * 5 + ((data[k + 2] * 5) >> 8)] += 1 / 5400;
  return all;
}
/** How much two pictures have the same colours, from 0 to 1. */
export function akin(one: Pixels, other: Pixels): number {
  const a = colours(one), b = colours(other);
  return a.reduce((sum, v, i) => sum + Math.sqrt(v * b[i]), 0);
}
/** How much of what shows above the fade has something in it, from 0 to 1. */
function filled(small: Pixels): number {
  const light = lights(small);
  let full = 0;
  for (let y = 4; y < 64; y += 6) for (let x = 6; x < 54; x += 6) {
    let sum = 0, squares = 0;
    for (let j = y; j < y + 6; j++) for (let i = x; i < x + 6; i++) { const v = light[j * 60 + i]; sum += v; squares += v * v; }
    if (Math.sqrt(Math.max(0, squares / 36 - (sum / 36) ** 2)) > DETAIL) full++;
  }
  return full / 80;
}
/** How strong a picture's colours are on average, to leave a drawing in grey aside when the film's own poster has colours. */
function vivid({ data }: Pixels): number {
  let sum = 0;
  for (let k = 0; k < 5400 * 4; k += 4) sum += Math.max(data[k], data[k + 1], data[k + 2]) - Math.min(data[k], data[k + 1], data[k + 2]);
  return sum / 5400 / 255;
}

const lights = ({ data }: Pixels) => Float32Array.from({ length: 60 * 90 }, (_, i) => bright(data, i * 4) / 255);
/** How far a poster leans to red, green, or blue on average, to tell a black and white copy from one in colour. */
function tint({ data }: Pixels): [number, number] {
  let warm = 0, cold = 0;
  for (let k = 0; k < 60 * 90 * 4; k += 4) { warm += data[k] - data[k + 1]; cold += data[k + 1] - data[k + 2]; }
  return [warm / 5400 / 255, cold / 5400 / 255];
}
const SIZES = [1, 0.96, 1.04, 0.92, 1.08, 0.88, 0.82, 0.76, 0.7];
/** Sizes at which a copy shows less of the picture than the film's own poster. Different pictures match by chance more often there, so they only tell whether it is the same one. */
export const CLOSER = [1.13, 1.18, 1.22];
/**
 * How much of a copy without lettering is found in the film's own poster, from 0 to 1. They are compared piece by piece, so a title across one of them
 * does not count for much, and at several sizes and places, because the copies are often cropped a little differently. Both are 60 by 90.
 */
export async function alike(own: Pixels, clean: Pixels, rest: Rest = none, sizes = SIZES): Promise<number> {
  const a = lights(own), b = lights(clean), one = tint(own), other = tint(clean);
  if (Math.hypot(one[0] - other[0], one[1] - other[1]) >= 0.13) return 0;
  const pieces: { x: number; y: number; mean: number; spread: number }[] = [];
  for (let y = 1; y < 89; y += 8) for (let x = 2; x < 58; x += 8) {
    let sum = 0, squares = 0;
    for (let j = y; j < y + 8; j++) for (let i = x; i < x + 8; i++) { const v = b[j * 60 + i]; sum += v; squares += v * v; }
    pieces.push({ x, y, mean: sum / 64, spread: Math.sqrt(Math.max(0, squares / 64 - (sum / 64) ** 2)) });
  }
  let best = 0;
  for (const size of sizes) {
    const far = size < 0.86 ? 14 : size > 1.1 ? 8 : 4;
    for (let down = -far; down <= far; down++) for (let across = -2; across <= 2; across++) {
      let detailed = 0, found = 0, all = 0, good = 0;
      for (const { x, y, mean, spread } of pieces) {
        let n = 0, sum = 0, squares = 0, both = 0;
        for (let j = y; j < y + 8; j++) {
          const v = Math.round((j - 45) * size + 45 + down);
          if (v < 0 || v > 89) continue;
          for (let i = x; i < x + 8; i++) {
            const u = Math.round((i - 30) * size + 30 + across);
            if (u < 0 || u > 59) continue;
            const p = a[v * 60 + u];
            n++; sum += p; squares += p * p; both += p * b[j * 60 + i];
          }
        }
        if (n < 40) continue;
        const here = sum / n, varies = Math.sqrt(Math.max(0, squares / n - here * here)), apart = Math.abs(here - mean), detail = spread > DETAIL;
        const same = n < 64 ? apart < 0.2 : detail ? (both / n - here * mean) / (varies * spread + 1e-6) > 0.75 && apart < 0.25 : apart < 0.16 && varies < 0.07;
        all++;
        if (same) good++;
        if (detail) { detailed++; if (same) found++; }
      }
      if (all >= 50) best = Math.max(best, Math.min(detailed ? found / detailed : 0, good / all + 0.15));
    }
    await rest();
  }
  return best;
}
const DETAIL = 0.045, SAME = 0.6;
/**
 * How much of what is drawn in a copy is also in the film's own poster, from 0 to 1, whatever is behind it: the same people on another background. Only
 * pieces with something in them count, and only their shapes, not how light they are. 0 when too few of them are the same to tell. Both are 60 by 90.
 */
export async function drawn(own: Pixels, clean: Pixels, rest: Rest = none): Promise<number> {
  const a = lights(own), b = lights(clean), pieces: { x: number; y: number; mean: number; spread: number }[] = [];
  for (let y = 1; y < 89; y += 8) for (let x = 2; x < 58; x += 8) {
    let sum = 0, squares = 0;
    for (let j = y; j < y + 8; j++) for (let i = x; i < x + 8; i++) { const v = b[j * 60 + i]; sum += v; squares += v * v; }
    const mean = sum / 64, spread = Math.sqrt(Math.max(0, squares / 64 - mean * mean));
    if (spread > 0.07) pieces.push({ x, y, mean, spread });
  }
  let best = 0;
  for (const size of [1, 0.92, 1.08, 0.85, 1.15]) {
    for (let down = -10; down <= 10; down++) for (let across = -6; across <= 6; across++) {
      let same = 0, all = 0;
      for (const { x, y, mean, spread } of pieces) {
        let n = 0, sum = 0, squares = 0, both = 0;
        for (let j = y; j < y + 8; j++) {
          const v = Math.round((j - 45) * size + 45 + down);
          if (v < 0 || v > 89) continue;
          for (let i = x; i < x + 8; i++) {
            const u = Math.round((i - 30) * size + 30 + across);
            if (u < 0 || u > 59) continue;
            const p = a[v * 60 + u];
            n++; sum += p; squares += p * p; both += p * b[j * 60 + i];
          }
        }
        if (n < 50) continue;
        const here = sum / n;
        all++;
        if ((both / n - here * mean) / (Math.sqrt(Math.max(0, squares / n - here * here)) * spread + 1e-6) > 0.8) same++;
      }
      if (all >= 12 && (same >= 10 || (same >= 7 && same >= all / 2))) best = Math.max(best, same / all);
    }
    await rest();
  }
  return best;
}
const DRAWN = 0.37;

type Rest = () => Promise<unknown>;
const none: Rest = async () => {};
interface Shape { left: number; right: number; top: number; foot: number; tall: number; tone: number }
/** The three ways a poster is read for lettering: by its light, its red, and its blue. */
const READINGS = [bright, (d: ArrayLike<number>, k: number) => d[k], (d: ArrayLike<number>, k: number) => d[k + 2]];

/**
 * Whether there is lettering above the fade: four or more flat, sharp shapes of one height and tone, side by side on one line.
 * `picture` is 240 by 360. It gives way after each step, so that a phone keeps drawing meanwhile.
 */
export async function hasLetters({ data, width: W, height: H }: Pixels, rest: Rest = none, tallest = 130): Promise<boolean> {
  const tones = new Float32Array(W * H), seen = new Uint8Array(W * H), line = new Int32Array(W * H);
  for (const read of READINGS) {
    for (let k = 0; k < W * H; k++) tones[k] = read(data, k * 4);
    for (let level = 40; level <= 220; level += 20) for (const over of [false, true]) {
      if (inRow(shapes(tones, seen, line, W, H, level, over, tallest), H)) return true;
      await rest();
    }
  }
  return false;
}

/** Every flat, sharp-edged piece that is brighter, or not brighter, than `level` and could be a letter. */
function shapes(tones: Float32Array, seen: Uint8Array, line: Int32Array, W: number, H: number, level: number, over: boolean, tallest: number): Shape[] {
  const found: Shape[] = [];
  seen.fill(0);
  for (let start = 0; start < W * H; start++) {
    if (seen[start] || tones[start] > level !== over) continue;
    let left = W, right = 0, top = H, foot = 0, size = 0, rim = 0, sharp = 0, sum = 0, squares = 0, end = 1;
    line[0] = start; seen[start] = 1;
    while (end) {
      const p = line[--end], x = p % W, y = (p / W) | 0, v = tones[p];
      size++; sum += v; squares += v * v;
      if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > foot) foot = y;
      for (let side = 0; side < 4; side++) {
        const step = side < 2 ? 1 : W, way = side & 1 ? 1 : -1, place = side < 2 ? x : y, last = side < 2 ? W - 1 : H - 1;
        if (place + way < 0 || place + way > last) continue;
        const next = p + way * step;
        if (tones[next] > level === over) { if (!seen[next]) { seen[next] = 1; line[end++] = next; } continue; }
        const out = place + 2 * way < 0 || place + 2 * way > last ? next : next + way * step, within = place - way < 0 || place - way > last ? p : p - way * step;
        rim++; sharp += Math.abs(tones[out] - tones[within]);
      }
    }
    const wide = right - left + 1, tall = foot - top + 1;
    if (tall < 7 || tall > tallest || wide < 2 || wide > tall * 1.7 || size / (wide * tall) < 0.2 || left < 3 || right > W - 4 || top < 4) continue;
    if (sharp / rim < 70 || Math.sqrt(Math.max(0, squares / size - (sum / size) ** 2)) > 34) continue;
    found.push({ left, right, top, foot, tall, tone: sum / size });
  }
  return found.sort((a, b) => a.left - b.left);
}

function inRow(all: Shape[], H: number): boolean {
  for (const first of all) {
    const row = [first];
    for (const next of all) {
      const last = row.at(-1)!, gap = next.left - last.right;
      if (next.left <= last.left + 1 || gap < -2 || gap > last.tall * 1.1) continue;
      if (Math.abs(next.foot - last.foot) > last.tall * 0.16 || Math.abs(next.tall - last.tall) > last.tall * 0.3 || Math.abs(next.tone - last.tone) > 22) continue;
      row.push(next);
    }
    if (row.length >= 4 && row.reduce((sum, s) => sum + (s.top + s.foot) / 2, 0) / row.length < H * 0.6) return true;
  }
  return false;
}


interface Line { from: number; to: number; wide: number; tall: number; tone: number }
/**
 * Where a poster has lettering, as blocks of its 90 rows. `picture` is 240 by 360. A copy that is said to have none is asked for more before a row of
 * shapes counts, so that a shark keeps its teeth.
 */
export async function lettering({ data, width: W, height: H }: Pixels, clean: boolean, rest: Rest = none): Promise<[from: number, to: number][]> {
  const tones = new Float32Array(W * H), seen = new Uint8Array(W * H), line = new Int32Array(W * H), rows = new Float32Array(90), sure: Line[] = [];
  let maybe: Line[] = [];
  for (const read of READINGS) {
    for (let k = 0; k < W * H; k++) tones[k] = read(data, k * 4);
    for (let level = 40; level <= 220; level += 30) for (const over of [false, true]) {
      const all = shapes(tones, seen, line, W, H, level, over, 130);
      for (const first of all) {
        const row = [first];
        let near = true;
        for (const next of all) {
          const last = row.at(-1)!, gap = next.left - last.right;
          if (next.left <= last.left + 1 || gap < -2 || gap > last.tall * 1.1) continue;
          if (Math.abs(next.foot - last.foot) > last.tall * 0.16 || Math.abs(next.tall - last.tall) > last.tall * 0.3 || Math.abs(next.tone - last.tone) > 22) continue;
          if (gap > last.tall * 0.28) near = false;
          row.push(next);
        }
        const made = { from: first.top >> 2, to: first.foot >> 2, wide: (row.at(-1)!.right - first.left) / W, tall: first.tall, tone: first.tone };
        const many = row.length;
        if (clean ? many >= 6 || (many >= 4 && near && made.to < 54) : many >= 4 || (many === 3 && near && first.tall >= 26)) sure.push(made);
        else if (many >= 2) maybe.push(made);
      }
      await rest();
    }
  }
  // Two or three letters count when they stand right above or below a line of lettering, in its size and tone.
  for (let turn = 0; turn < 2; turn++) maybe = maybe.filter((m) => {
    const beside = sure.some((s) => Math.abs(m.tall - s.tall) < s.tall * 0.45 && Math.abs(m.tone - s.tone) < 30 && ((m.from - s.to >= -1 && m.from - s.to <= 6) || (s.from - m.to >= -1 && s.from - m.to <= 6)));
    if (beside) sure.push(m);
    return !beside;
  });
  const fill = (from: number, to: number, wide: number) => { for (let y = from; y <= Math.min(89, to); y++) rows[y] = Math.max(rows[y], wide); };
  for (const s of sure) fill(s.from, s.to, s.wide);
  const big = clean ? undefined : sure.filter((s) => s.tall >= 40).sort((a, b) => b.wide - a.wide)[0];
  if (big) { const all = sameInk(data, W, H, big); if (all) fill(...all, 0.5); }
  const blocks: [number, number][] = [];
  for (let y = 0; y < 90; y++) if (rows[y] > 0.12) { const last = blocks.at(-1); if (last && y - last[1] <= 4) last[1] = y; else blocks.push([y, y]); }
  return blocks;
}
/** Large lettering that runs off the poster or is broken: the rest of it is in the same even ink, right above or below what was found. */
function sameInk(data: ArrayLike<number>, W: number, H: number, { from, to, tone }: Line): [number, number] | null {
  const light = Float32Array.from({ length: W * H }, (_, k) => bright(data, k * 4)), ink = new Float32Array(90), around = [1, -1, 2, -2, W, -W, 2 * W, -2 * W];
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const k = y * W + x;
    if (Math.abs(light[k] - tone) < 18 && around.every((s) => Math.abs(light[k + s] - light[k]) < 12)) ink[y >> 2] += 1 / (4 * W);
  }
  const reach = (y: number, way: number) => { let end = y; for (let gap = 0; y >= 0 && y < 90 && gap <= 7; y += way) if (ink[y] > 0.035) { end = y; gap = 0; } else gap++; return end; };
  const top = reach(from, -1), foot = reach(to, 1);
  let elsewhere = 0;
  for (let y = 0; y < 90; y++) if (y < top || y > foot) elsewhere += ink[y];
  // Where that tone is all over the poster it is no ink.
  return foot - top < 72 && elsewhere / Math.max(1, 90 - (foot - top + 1)) < 0.02 ? [top, foot] : null;
}

/** The part of a poster that a band shows, in 90ths of its height, with what is trimmed off its sides as parts of its width. */
export interface Place {
  from: number; rows: number; left: number; right: number;
  /** Lettering ends right above it, so nothing from above may show. */
  under: boolean;
  /** The row by which the picture has to be gone, because its lettering begins. */
  stop: number | null;
  /** How many rows at the very top hold nothing but background. A large poster can leave them out too. */
  empty: number;
}
const LEAST = 34, MOST = 80;
const ROOM = 10, EMPTY = 10; // rows left free above what a poster is of, and how many have to be there beyond that before any is left out
const ALIKE = 0.23, HUES = 0.55; // how far apart two places in one row of a background can be, in light and in colour
const LONG = 20; // how many empty rows make a large poster move up
const FAINT = 0.7; // how much may stand out in what is left out, beside what is shown
/**
 * The row where what a poster is of begins, when there is only sky, a wall or the like above it, from `from` on. Such a background can have clouds or a grain,
 * but every row of it is much the same from one side to the other, and a head breaks that. Dark places count as much as light ones. `small` is 60 by 90.
 */
export function beginsAt({ data }: Pixels, from: number): number {
  const WIDE = 4, TALL = 2;
  let row = from;
  for (; row + TALL <= 90; row += TALL) {
    const across = Array.from({ length: 60 / WIDE }, (_, i) => {
      let light = 0, warm = 0;
      for (let y = 0; y < TALL; y++) for (let x = 0; x < WIDE; x++) { const k = ((row + y) * 60 + i * WIDE + x) * 4; light += bright(data, k); warm += data[k] - data[k + 2]; }
      return [Math.sqrt(light / WIDE / TALL / 255), warm / WIDE / TALL / 255];
    });
    const [light, warm] = [0, 1].map((c) => across.map((p) => p[c]).sort((p, q) => p - q)[across.length >> 1]);
    if (across.some((p) => Math.abs(p[0] - light) > ALIKE || Math.abs(p[1] - warm) > HUES)) break;
  }
  return row;
}
/** Where a band begins and ends. `small` is 60 by 90 and `large` 240 by 360. `clean` when the poster is said to have no lettering. */
export async function placeOf(small: Pixels, large: Pixels, clean: boolean, rest: Rest = none): Promise<Place> {
  // On a copy without its title, whatever looks like letters above the fade is part of the picture: a banner, or windows.
  const W = 60, H = 90, d = small.data, at = (x: number, y: number) => bright(d, (y * W + x) * 4) / 255;
  const blocks = (await lettering(large, clean, rest)).filter(([from]) => !clean || from >= LOW), inside = (y: number) => blocks.some(([a, b]) => y >= a && y <= b);
  const mean = [0, 1, 2].map((c) => { let sum = 0; for (let k = c; k < W * H * 4; k += 4) sum += d[k]; return sum / (W * H); });
  // How much stands out in each row: sharp detail, a colour unlike the rest, and skin. The middle counts for more than the sides.
  const stands = new Float32Array(H), across = new Float32Array(H), flat = new Uint8Array(H);
  let total = 0;
  for (let y = 0; y < H; y++) {
    let sum = 0, low = 9, high = -9;
    for (let x = 0; x < W; x++) {
      const k = (y * W + x) * 4, r = d[k], g = d[k + 1], b = d[k + 2], most = Math.max(r, g, b), least = Math.min(r, g, b);
      const strong = most ? (most - least) / most : 0, hue = most === least ? 0 : most === r ? ((g - b) / (most - least)) * 60 : 200;
      const skin = r > g && g > b && hue > 4 && hue < 42 && strong > 0.15 && strong < 0.72 && most > 75 ? 1 : 0;
      const v = at(x, y), edge = x < W - 1 && y < H - 1 ? Math.abs(v - at(x + 1, y)) + Math.abs(v - at(x, y + 1)) : 0;
      sum += (edge * 1.5 + ((Math.abs(r - mean[0]) + Math.abs(g - mean[1]) + Math.abs(b - mean[2])) / 765) * 0.6 + skin * 0.16) * (1 - 0.5 * Math.abs(x / 30 - 1));
      if (x < W - 1) across[y] += Math.abs(v - at(x + 1, y));
      if (x > 2 && x < W - 3) { low = Math.min(low, v); high = Math.max(high, v); }
    }
    stands[y] = inside(y) ? 0 : sum;
    flat[y] = high - low < 0.13 && across[y] < 0.9 ? 1 : 0;
    total += stands[y];
  }
  for (let y = 0; y < H; y++) stands[y] /= total || 1;

  // Where it starts: at the top, right under lettering, or where there is only background. Anywhere else costs a lot.
  const busiest = Math.max(...across) || 1;
  let best: { from: number; rows: number; score: number } | null = null;
  for (let from = 0; from <= H - LEAST; from++) {
    if (inside(from)) continue;
    const under = blocks.some(([, b]) => from - b >= 1 && from - b <= 3), start = !from || (flat[from] && flat[from - 1]) ? 0 : under ? 0.03 : 0.1 + (0.45 * across[from]) / busiest;
    for (let rows = LEAST; rows <= 62 && from + rows <= H; rows++) {
      let kept = 0, words = 0;
      for (let y = from; y < from + rows; y++) kept += stands[y] * (y > from + rows - 7 ? 0.6 : 1);
      for (const [a, b] of blocks) if (b >= from && a < from + rows - 1) words += a < from || b >= from + rows - 10 ? 0.6 : 0.3;
      const score = kept - 0.0085 * Math.min(rows, 48) - 0.0112 * Math.max(0, rows - 48) - start - words - 0.0012 * from;
      if (!best || score > best.score) best = { from, rows, score };
    }
  }
  const middle = (list: number[]) => [...list].sort((p, q) => p - q)[list.length >> 1];
  if (best) {
    const foot = blocks.find(([a]) => a >= best!.from + 30)?.[0] ?? H;
    if (clean && best.from > 0 && !blocks.some(([a]) => a < best!.from)) {
      // With no lettering above, only plain background may be left out.
      const seen = [...stands.slice(0, foot)], base = middle(seen) * 0.7, out = seen.map((v) => Math.max(0, v - base)), all = out.reduce((p, q) => p + q, 0) || 1;
      if (out.slice(0, best.from).reduce((p, q) => p + q, 0) / all > 0.05) {
        let kept = 0, y = 0;
        for (; y < best.from; y++) { kept += out[y]; if (kept > all * 0.012) break; }
        y = Math.max(0, y - 3);
        best = { ...best, from: y, rows: Math.min(MOST, best.rows + best.from - y) };
      }
    }
    // Where it ends. A film's own poster has its title somewhere. If it was not found it is taken to stand low, and the band stays above that.
    if (clean || blocks.length) {
      const end = blocks.find(([a]) => a >= best!.from + 30)?.[0] ?? H, seen = [...stands.slice(best.from, end)], base = middle(seen) * 0.7;
      const out = seen.map((_, i) => { const near = seen.slice(Math.max(0, i - 1), i + 2); return Math.max(0, near.reduce((p, q) => p + q, 0) / near.length - base); });
      const all = out.reduce((p, q) => p + q, 0) || 1, quiet = (all / seen.length) * 0.12;
      let kept = 0, n = 0;
      for (; n < seen.length; n++) { kept += out[n]; if (kept >= all * 0.93) break; }
      // Never through something that is still going on.
      while (clean && n < seen.length - 3 && (out[n + 1] > quiet || out[n + 2] > quiet)) n++;
      best.rows = Math.max(best.rows, Math.min(MOST, n + 2, end - best.from));
    }
  } else {
    const last = blocks.at(-1), from = last && last[1] <= 62 ? last[1] + 2 : 0;
    best = { from, rows: from ? H - from : 48, score: 0 };
  }
  let { from, rows } = best;
  // Of a long empty stretch above what it shows, only a little is kept. What stands out there, however faint, is not empty, and a title that was not found may be there.
  const less = Math.min(beginsAt(small, from) - ROOM - from, rows - LEAST), share = (a: number, b: number) => stands.slice(a, b).reduce((p, q) => p + q, 0) / (b - a);
  if (less >= EMPTY && (clean || blocks.length) && share(from, from + less) < FAINT * share(from + less, from + rows)) { from += less; rows -= less; }

  // A printed frame or a strip at the side: even columns that end in one hard edge down most of the band.
  const row = (y: number) => Math.min(359, Math.round(y * 4)), light = (x: number, y: number) => bright(large.data, (y * 240 + x) * 4);
  const strip = (edge: number, way: number) => {
    for (let j = 2; j < 56; j++) {
      let hard = 0, n = 0, sum = 0, squares = 0;
      for (let y = row(from) + 4; y < row(from + rows) - 20; y += 3) {
        const v = light(edge + way * (j - 2), y);
        n++; sum += v; squares += v * v;
        if (Math.abs(light(edge + way * (j + 2), y) - v) > 26) hard++;
      }
      if (Math.sqrt(Math.max(0, squares / n - (sum / n) ** 2)) > 16) return 0;
      if (hard / n > 0.68) return (j + 2) / 240;
    }
    return 0;
  };
  let left = strip(0, 1), right = strip(239, -1);
  const under = blocks.some(([, b]) => b < from && from - b <= 6);
  if (left && right && Math.abs(left - right) < 16 / 240) {
    left = right = Math.max(left, right);
    const frame = Math.ceil(left * 60); // it runs along the top as well
    if (from < frame) { rows -= Math.min(6, frame - from); from = frame; }
  } else { if (left > 26 / 240) left = 0; if (right > 26 / 240) right = 0; }
  const next = blocks.find(([a]) => a >= from + rows - 3);
  const empty = from >= LONG && (clean || blocks.length) && !left && !right && !blocks.some(([a]) => a < from) ? from : 0;
  return { from, rows, left, right, under, stop: next ? next[0] - 1 : null, empty };
}

/** How the rule sees a poster: 60 by 90, and 240 by 360. */
export interface Eyes { small(poster: string): Promise<Pixels>; large(poster: string): Promise<Pixels> }
/** Whether a picture is printed inside a frame: one hard edge down both of its sides. */
function framed(small: Pixels): boolean {
  const light = lights(small);
  const edge = (at: (j: number) => number) => {
    for (let j = 1; j < 9; j++) {
      let hard = 0;
      for (let y = 10; y < 70; y++) if (Math.abs(light[y * 60 + at(j + 1)] - light[y * 60 + at(j - 1)]) > 0.1) hard++;
      if (hard > 41) return true;
    }
    return false;
  };
  return edge((j) => j) && edge((j) => 59 - j);
}

/** Whether a title that stands on the film's own poster is gone from a copy. What still looks like letters there is then part of the picture: windows, or words on a shirt. */
const lost = (own: [number, number][], copy: [number, number][], tall = 5) => own.some(([from, to]) => to - from >= tall && !copy.some(([a, b]) => a <= to && b >= from));
const CLOSE = 1.12; // how near another picture has to be, in colours and pieces together, to stand in for a poster without a fault
const PARTLY = 0.3; // how much of the film's own picture has to be in another one for the words in it to be taken as part of it
const LOW = 58; // the row from which the fade hides a title
const CALM = 0.05; // a copy of the film's own picture may have a little less to see than another one
/**
 * The film's own picture, in a copy without its words when there is one. Otherwise the picture that is most like it: in its colours first, and then in how much
 * there is to see. `twin` says that it is still the film's own picture.
 */
export async function pickPoster(own: string, others: string[], eyes: Eyes, rest: Rest = none): Promise<{ poster: string; twin: boolean }> {
  const stays = { poster: own, twin: true };
  if (!others.length) return stays;
  // All of the small copies are asked for at once, and compared as they are needed.
  const copies = others.map((poster) => eyes.small(poster).catch(() => null));
  const mine = await eyes.small(own), face = await eyes.large(own), bad = isPoor(mine) || await hasLetters(face, rest);
  const seen: { poster: string; small: Pixels; how: number; place: number }[] = [];
  for (const [place, poster] of others.entries()) {
    const small = await copies[place];
    if (small) seen.push({ poster, small, how: await alike(mine, small, rest), place });
  }
  const twins: string[] = [];
  let title: [number, number][] | undefined;
  const same = seen.filter((s) => s.how >= SAME).sort((a, b) => b.how - a.how);
  // Without one, the same picture may be there cropped closer. One that was only put in a frame does not count.
  if (!same.length) {
    for (const s of seen) if (!framed(s.small) || framed(mine)) { const how = await alike(mine, s.small, rest, CLOSER); if (how >= SAME) same.push({ ...s, how }); }
    same.sort((a, b) => b.how - a.how);
  }
  for (const { poster, small } of same) {
    const large = await eyes.large(poster).catch(() => null);
    if (!large) continue;
    // Some that are said to have no lettering still do.
    if ((await hasLetters(large, rest, 70)) || (await lettering(large, true, rest)).length > 0) {
      title ??= await lettering(face, false, rest);
      if (!lost(title, await lettering(large, false, rest))) continue;
    }
    if (!bad || !isPoor(small, CALM)) return { poster, twin: true };
    twins.push(poster);
  }
  // The same people or things on another background, before the film's own poster has to stay with its title.
  if (!bad) {
    const again: { poster: string; how: number }[] = [], muted = vivid(mine);
    // One that somebody has dyed is left out: much more colourful than the film's own.
    const dyed = (small: Pixels) => vivid(small) > Math.max(0.15, muted * 2);
    for (const { poster, small } of seen) if (!isPoor(small) && !framed(small) && !dyed(small)) { const how = await drawn(mine, small, rest); if (how >= DRAWN) again.push({ poster, how }); }
    for (const { poster } of again.sort((a, b) => b.how - a.how)) {
      const large = await eyes.large(poster).catch(() => null);
      if (large && !(await hasLetters(large, rest)) && !(await lettering(large, true, rest)).length) return { poster, twin: false };
    }
  }
  // A film's own poster has its title somewhere, even where none was found, so a picture in its colours without one may stand in for it.
  const coloured = vivid(mine) > 0.12, edged = framed(mine), left: { poster: string; how: number; score: number }[] = [];
  for (const { poster, small, how, place } of seen) {
    const near = akin(mine, small) + how, frame = framed(small);
    if (twins.includes(poster) || isPoor(small) || (!bad && (near < CLOSE || frame)) || (coloured && vivid(small) < 0.04)) continue;
    left.push({ poster, how, score: near - how / 2 + 0.8 * filled(small) - 0.02 * place - (frame ? 0.3 : 0) });
  }
  // The best without any words. After it comes one whose words the fade hides, and then one with a few shapes that may be words.
  let few: string | undefined, low: string | undefined;
  for (const { poster, how } of left.sort((a, b) => b.score - a.score)) {
    const large = await eyes.large(poster).catch(() => null);
    if (!large) continue;
    if (await hasLetters(large, rest)) {
      title ??= await lettering(face, false, rest);
      if (how >= PARTLY && lost(title, await lettering(large, false, rest))) return { poster, twin: false };
      continue;
    }
    if ((await lettering(large, true, rest)).length) { low ??= poster; continue; }
    const words = await lettering(large, false, rest);
    if (!bad) {
      // Its own title is hidden by the fade when it stands low, and then nothing has to stand in for it.
      title ??= await lettering(face, false, rest);
      return !edged && title.some(([from]) => from >= LOW) && lost(title.filter(([from]) => from >= LOW), words, 2) ? stays : { poster, twin: false };
    }
    if (!words.some(([from, to]) => from < 54 && to - from >= 5)) return { poster, twin: false };
    few ??= poster;
  }
  if (!bad) return stays;
  return low ?? few ? { poster: (low ?? few)!, twin: false } : twins.length ? { poster: twins[0], twin: true } : stays;
}
