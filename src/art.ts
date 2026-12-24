// The pictures. Each is drawn from facts about the film, by the rules in docs/RULES.md, and never from an opinion of it.
import type { Pack, Pillar } from './pack.ts';

export const GROUND = '#0d090a';
type RGB = number[];

const hex = (c: RGB) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function light(c: RGB): number {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [low, high] = [light(rgb(a)), light(rgb(b))].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}
/** `part` of one colour over another. */
export const mix = (over: string, under: string, part: number) => hex(rgb(over).map((v, i) => v * part + rgb(under)[i] * (1 - part)));

function toHsv([r, g, b]: RGB): RGB {
  const high = Math.max(r, g, b), span = high - Math.min(r, g, b);
  const h = !span ? 0 : high === r ? ((g - b) / span + 6) % 6 : high === g ? (b - r) / span + 2 : (r - g) / span + 4;
  return [h / 6, high ? span / high : 0, high / 255];
}
function fromHsv(h: number, s: number, v: number): RGB {
  return [5, 3, 1].map((n) => { const k = (n + h * 6) % 6; return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))); });
}

/** What a poster gives the pictures. */
export interface Look {
  poster: string | null;
  /** Its three strongest colours, strongest first, each readable on the ground. */
  colours: string[];
  /** Five layers of hills: how much of each column is brighter than five rising levels. */
  hills: number[][];
  /** Whether the lower part, which sinks into the page, is light. Missing on looks saved before this was read. */
  pale?: boolean;
  /** The colour along its top edge, which the strip behind the clock takes. Missing on looks saved before this was read. */
  top?: string;
}

/** Whether the lower part of a poster is light: its rows from two fifths down to just above the foot, on average. */
export function isPale(rows: number[][][]): boolean {
  const part = rows.slice(Math.round(rows.length * 0.4), Math.round(rows.length * 0.85)).flat();
  return part.reduce((sum, [r, g, b]) => sum + 0.2126 * r + 0.7152 * g + 0.0722 * b, 0) / part.length > PALE;
}
const PALE = 128; // of 255

/** The middle one of the colours along a poster's top edge, from dark to light. */
export const topOf = (rows: number[][][]): string => hex([...rows.slice(0, 3).flat()].sort((a, b) => light(a) - light(b))[Math.floor(rows[0].length * 1.5)]);

/** The three strongest colours in a list of pixels, far enough apart to tell from each other. */
export function palette(pixels: RGB[]): string[] {
  const bins = new Map<number, { weight: number; pixels: [number, RGB][] }>();
  for (const p of pixels) {
    const [h, s, v] = toHsv(p);
    if (s <= 0.4 || v <= 0.35) continue;
    const bin = Math.floor(h * 18 + 0.5) % 18;
    const found = bins.get(bin) ?? { weight: 0, pixels: [] };
    found.weight += (s * v) ** 3;
    found.pixels.push([s * v, p]);
    bins.set(bin, found);
  }
  const mean = (list: RGB[]) => [0, 1, 2].map((i) => list.reduce((sum, p) => sum + p[i], 0) / list.length);
  const kept: [number, string][] = [];
  for (const [bin, { pixels: near }] of [...bins].sort((a, b) => b[1].weight - a[1].weight)) {
    if (near.length < 25 || kept.some(([k]) => Math.min(Math.abs(bin - k), 18 - Math.abs(bin - k)) < 2)) continue;
    near.sort((a, b) => b[0] - a[0]);
    let [h, s, v] = toHsv(mean(near.slice(0, Math.max(8, Math.floor(near.length / 12))).map(([, p]) => p)));
    s = Math.min(s, 0.8); v = Math.min(v, 0.93);
    while (contrast(hex(fromHsv(h, s, v)), GROUND) < 4.6) { if (v < 1) v = Math.min(1, v + 0.04); else s = Math.max(0, s - 0.05); }
    kept.push([bin, hex(fromHsv(h, s, v))]);
    if (kept.length === 3) break;
  }
  const colours = kept.map(([, c]) => c);
  if (colours.length < 3) {
    let pale = mean([...pixels].sort((a, b) => light(b) - light(a)).slice(0, Math.max(1, Math.floor(pixels.length / 10))));
    while (contrast(hex(pale), GROUND) < 7) pale = pale.map((v) => v + (255 - v) * 0.1);
    for (let part = 1; colours.length < 3; part -= 0.15) {
      let shade = part;
      while (contrast(mix(hex(pale), GROUND, shade), GROUND) < 4.6) shade += 0.02;
      colours.push(mix(hex(pale), GROUND, shade));
    }
  }
  return colours;
}

/** `rows` is a small copy of the poster, 60 rows of 40 pixels. */
export function hills(rows: RGB[][]): number[][] {
  const columns = rows[0].map((_, x) => rows.map((row) => light(row[x])));
  const all = columns.flat().sort((a, b) => a - b);
  return [0.35, 0.5, 0.64, 0.77, 0.89].map((q) => {
    const level = all[Math.floor(all.length * q)];
    return Array.from({ length: columns.length / 2 }, (_, i) => Math.round(1000 * [...columns[i * 2], ...columns[i * 2 + 1]].filter((v) => v > level).length / (rows.length * 2)) / 1000);
  });
}

/** Used until a film's poster is known. */
export const PLAIN: Look = {
  poster: null,
  colours: ['#df793d', '#edda3f', '#e62e4e'],
  hills: [0.62, 0.5, 0.38, 0.27, 0.16].map((h, k) => Array.from({ length: 20 }, (_, i) => h + 0.08 * Math.sin(i * 0.5 + k * 1.7))),
};

/** The darkest of the three colours, then the others in order. */
export function split(colours: string[]): { dim: string; rest: string[] } {
  const dim = [...colours].sort((a, b) => light(rgb(a)) - light(rgb(b)))[0];
  const at = colours.indexOf(dim);
  return { dim, rest: colours.filter((_, i) => i !== at) };
}

const FLOW = [0, 1, 0], SHARP = [1, 0, 0], BOUNCE = [0, 0, 1];
const LINES: Record<string, number[]> = {
  Drama: FLOW, Romance: FLOW, History: FLOW, Western: FLOW, Documentary: FLOW, Music: FLOW, Fantasy: FLOW, 'TV Movie': FLOW,
  Crime: SHARP, Thriller: SHARP, Action: SHARP, Horror: SHARP, War: SHARP, Mystery: SHARP, 'Science Fiction': SHARP,
  Comedy: BOUNCE, Family: BOUNCE, Animation: BOUNCE, Adventure: BOUNCE,
};
/** How sharp, flowing and bouncy a film's lines are: the average of its genres. */
export function lineOf(genres: string[]): number[] {
  const known = genres.map((g) => LINES[g]).filter(Boolean);
  return known.length ? [0, 1, 2].map((i) => known.reduce((sum, l) => sum + l[i], 0) / known.length) : FLOW;
}

export interface Scene {
  colours: string[];
  dim: string;
  rest: string[];
  hills: number[][];
  line: number[];
  runtime: number;
  frame: number;
  shot: number | null;
  /** The share of the film that has music, if someone has counted it. */
  music: number | null;
  sound: Set<string>;
}

export function sceneOf(pack: Pack | null, look: Look, genres: string[]): Scene {
  const facts = pack?.facts ?? {}, runtime = pack?.film.runtime ?? 120;
  return {
    colours: look.colours, ...split(look.colours), hills: look.hills, line: lineOf(genres), runtime,
    frame: facts.frame?.ratio ?? 1.85, shot: facts.shotSeconds?.value ?? null,
    music: facts.musicMinutes ? Math.min(1, facts.musicMinutes.value / runtime) : null,
    sound: new Set(facts.sound?.map((s) => s.word)),
  };
}

type Pen = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const { sin, cos, max, min, floor, abs } = Math;
/** A sine wave with pointed tips. */
const zig = (a: number) => Math.asin(0.9 * sin(a)) / 1.1198;
/** The same numbers every time for the same seed, so a film's pictures never change between visits. */
function dice(seed: number) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

let speckle: HTMLCanvasElement | undefined;
function grain(g: Pen, W: number, H: number, t: number) {
  if (!speckle) {
    speckle = document.createElement('canvas');
    speckle.width = speckle.height = 160;
    const pen = speckle.getContext('2d')!, image = pen.createImageData(160, 160), roll = dice(91);
    for (let i = 0; i < image.data.length; i += 4) { image.data.fill(floor(roll() * 256), i, i + 3); image.data[i + 3] = 26; }
    pen.putImageData(image, 0, 0);
  }
  const f = floor(t * 8), ox = (f * 67) % 160, oy = (f * 101) % 160;
  g.save();
  g.globalCompositeOperation = 'source-atop';
  for (let x = -ox; x < W; x += 160) for (let y = -oy; y < H; y += 160) g.drawImage(speckle, x, y);
  g.fillStyle = '#000';
  g.globalAlpha = 0.05 + 0.05 * sin(t * 0.9);
  g.fillRect(0, 0, W, H);
  g.restore();
}

/** Continues a path along one layer of hills: steps for flowing films, peaks for sharp ones, waves for bouncy ones. */
function ridge(g: Pen, s: Scene, row: number[], x0: number, width: number, y: (v: number) => number) {
  row.forEach((v, i) => {
    const x = x0 + i * width, before = y(i ? row[i - 1] : v);
    if (s.line[0] > 0.5) g.lineTo(x, y(v));
    else if (s.line[2] > 0.9) g.bezierCurveTo(x - width / 2, before, x - width / 2, y(v), x, y(v));
    else { g.lineTo(x, y(v)); g.lineTo(x + width, y(v)); }
  });
}

function shot(g: Pen, s: Scene, n: number, x: number, y: number, w: number, h: number, u: number) {
  const roll = dice(4177 + s.runtime * 13 + (n + 50) * 7907);
  roll(); roll();
  const [a, b] = s.rest;
  const layers = [[s.dim, b, a], [b, s.dim, a], [s.dim, a, b]][((n % 3) + 3) % 3];
  const zoom = 1.25 + roll() * 1.5 + u * 0.28, way = roll() > 0.5 ? 1 : -1, pan = (roll() - 0.5) * 0.5 + way * (u - 0.5) * 0.22;
  const sunX = 0.2 + roll() * 0.6 + way * u * 0.16, sunY = 0.24 + roll() * 0.28, sun = h * (0.13 + roll() * 0.17);
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = s.dim; g.globalAlpha = 0.2; g.fillRect(x, y, w, h);
  g.globalAlpha = 1; g.fillStyle = a; g.beginPath(); g.arc(x + w * sunX, y + h * sunY, sun, 0, TAU); g.fill();
  [1, 2, 3].forEach((k, q) => {
    const row = s.hills[k], wide = w * zoom, left = x + w / 2 - wide / 2 + pan * w * (0.5 + q * 0.6);
    const base = y + h * (1.02 + 0.04 * q), tall = h * (1.02 - q * 0.16) * (0.75 + zoom * 0.12);
    g.beginPath(); g.moveTo(left - w, base); g.lineTo(left - w, base - row[0] * tall);
    ridge(g, s, row, left, wide / row.length, (v) => base - v * tall);
    g.lineTo(left + wide + w, base - row[row.length - 1] * tall); g.lineTo(left + wide + w, base); g.closePath();
    g.globalAlpha = 1; g.fillStyle = GROUND; g.fill();
    g.globalAlpha = [0.5, 0.85, 1][q]; g.fillStyle = layers[q]; g.fill();
  });
  g.restore();
}

/** Every pillar's picture is drawn on a sheet of this size and then scaled. */
export const SHEET = { width: 240, height: 380 };

const DRAWINGS: Record<Pillar, (g: Pen, s: Scene, t: number, near: boolean) => void> = {
  story(g, s, t, near) {
    const [sharp, flow, bounce] = s.line, folds = s.runtime / 20, last = 420, points: number[][] = [];
    for (let i = 0; i <= last; i++) {
      const u = i / last, a = u * folds * Math.PI + 0.4, reach = 62 + 30 * sin(u * 5 + s.runtime);
      points.push([120 + (flow + bounce) * sin(a) * reach + sharp * zig(a) * reach + sin(t * 0.5 + u * 6) * 5, 34 + u * 312 + bounce * cos(a) * 34]);
    }
    const line = (from: number, to: number, colour: string) => {
      g.beginPath();
      for (let i = from; i <= to; i++) g.lineTo(points[i][0], points[i][1]);
      g.strokeStyle = colour; g.lineWidth = 9; g.stroke();
    };
    if (!near) { g.globalAlpha = 0.45; line(0, last, s.dim); g.globalAlpha = 1; }
    const k = floor((t * 26) % (last + 90));
    line(max(0, min(last, k - 90)), min(last, k), s.colours[0]);
  },
  acting(g, s, t, near) {
    const [sharp, flow, bounce] = s.line;
    for (let k = 0; k < 13; k++) {
      if (near && k % 4) continue;
      const r = (9 + k * 7.6) * (1 + 0.05 * sin(t * 0.9 - k * 0.32));
      g.beginPath();
      for (let i = 0; i <= 240; i++) {
        const a = (i / 240) * TAU, turn = t * 0.35 + k * 0.12;
        const q = r * (1 + flow * (0.14 * sin(a * 2 + turn) + 0.08 * sin(a * 3 - turn * 1.3)) + sharp * 0.3 * zig(a * 7 + sin(turn) * 0.6) + bounce * 0.24 * (sin(a * 2.5 + turn * 0.5) ** 2 - 0.4));
        g.lineTo(120 + cos(a) * q * 0.95, 190 + sin(a) * q * 1.2);
      }
      g.closePath();
      g.strokeStyle = s.colours[k % 4 ? 1 : 0]; g.lineWidth = k % 4 ? 1.4 : 3; g.stroke();
    }
  },
  staging(g, s, t, near) {
    if (near) return; // its hills are solid, and would hide the name
    const path = (t * 0.018 + 0.3) % 1;
    g.fillStyle = s.colours[0]; g.beginPath(); g.arc(20 + path * 200, 210 - sin(path * Math.PI) * 24, 21, 0, TAU); g.fill();
    s.hills.forEach((row, k) => {
      const left = sin(t * 0.25) * (2 + k * 2.4) - 12, down = (22 + k * 6) * 0.2;
      g.beginPath(); g.moveTo(-20, 380);
      ridge(g, s, row, left, 264 / row.length, (v) => 366 - v * 330 + down);
      g.lineTo(270, 380); g.closePath();
      g.globalAlpha = 1; g.fillStyle = GROUND; g.fill();
      g.globalAlpha = [0.3, 0.55, 1, 1, 1][k]; g.fillStyle = [s.dim, s.dim, s.dim, s.rest[1], s.rest[0]][k]; g.fill();
    });
    g.globalAlpha = 1;
  },
  camera(g, s, t, near) {
    if (near) return;
    const { width: W, height: H } = SHEET, w = W * 0.94, h = w / s.frame, step = h + 12;
    const every = s.shot ?? 16, at = t / every, n = floor(at), f = at - n;
    // A cut is a two-second slide at the end of each shot. With no published count, the strip glides instead.
    const v = max(0, ((f - 1 + 2 / every) * every) / 2), moved = s.shot ? v ** 3 * (v * (v * 6 - 15) + 10) : f;
    const top = H / 2 - h / 2 - moved * step;
    for (let k = -3; k <= 4; k++) {
      const y = top + k * step;
      if (y > H || y + h < 0) continue;
      shot(g, s, n + k, (W - w) / 2, y, w, h, 0.5 + 0.5 * sin(t * 0.16 + (n + k) * 1.7));
      g.fillStyle = GROUND; g.globalAlpha = 0.62 * (1 - max(0, 1 - abs(y + h / 2 - H / 2) / step));
      g.fillRect((W - w) / 2 - 1, y - 1, w + 2, h + 2); g.globalAlpha = 1;
    }
  },
  sound(g, s, t, near) {
    const [sharp, flow, bounce] = s.line, count = 30, told = s.sound.size > 0;
    const level = s.sound.has('build') ? 0.45 + 0.55 * (0.5 - 0.5 * cos((t * TAU) / 16)) : 0.85 + 0.15 * sin(t * 0.5);
    for (let i = 0; i < count; i++) {
      if (near && i % 6) continue;
      const on = s.music === null || (i * 7) % count < count * s.music, a = i * 0.45 + t * 0.9;
      g.beginPath();
      for (let x = 0; x <= 240; x += 2) {
        const p = x / 240;
        let d = 0;
        if (on && told) {
          d = s.sound.has('clash') ? sin(p * (9 + (i % 5) * 1.7) + t * (0.5 + (i % 3) * 0.13) + i * 1.3) * 7 : sin(p * 9 + a * 0.6) * 6;
          if (s.sound.has('quiet')) d *= 0.45;
          if (s.sound.has('buzz')) d += sin(p * 110 + i * 2.1 + t * 3) * 2.2 * (0.6 + 0.4 * sin(p * 7 - t * 0.4 + i * 0.3));
        } else if (on) d = flow * sin(p * 13 + a) * 8 + sharp * zig(p * 22 + a) * 7 - bounce * sin(p * 11 + a * 0.6) ** 2 * 9;
        g.lineTo(x, 30 + i * 11 + d * sin(p * Math.PI) * level);
      }
      g.globalAlpha = on ? 1 : 0.4; g.strokeStyle = on ? s.colours[0] : s.dim; g.lineWidth = on ? 2 : 1; g.stroke();
    }
    g.globalAlpha = 1;
  },
};

/** `near` draws only the lines that pass in front of the pillar's name. */
export function drawPillar(pillar: Pillar, g: Pen, s: Scene, t: number, near = false) {
  g.lineJoin = s.line[0] > 0.5 ? 'miter' : 'round';
  g.lineCap = s.line[0] > 0.5 ? 'butt' : 'round';
  DRAWINGS[pillar](g, s, t, near);
  if (!near) grain(g, SHEET.width, SHEET.height, t);
}

export type Bead = 'none' | 'open' | 'waiting';
export interface Ribbon { colour: string; people: number; beads: Bead[] }
/** Where the five pillars sit, from the top of the weave, and where it ends. */
export const WEAVE_ROWS = [150, 264, 378, 492, 606];
export const WEAVE_END = 706;
// Places from the right edge at the top and at each pillar.
const LANES: Record<number, number[][]> = {
  2: [[82, 82, 34, 82, 34, 82], [34, 34, 82, 34, 82, 34]],
  3: [[94, 94, 30, 62, 94, 30], [62, 62, 94, 30, 62, 94], [30, 30, 62, 94, 30, 62]],
};

/** The height of a theme's band under the weave. */
export const BAND = 132;
/** The places the ribbons leave the weave by, from the right edge. */
const EXITS = [94, 62, 30];
/** `filled` runs from 0 to 1 as the beads that waited for the film open. Ribbons without beads hang loose, side by side. */
export function drawWeave(g: Pen, W: number, H: number, t: number, ribbons: Ribbon[], filled: number) {
  const ys = [0, ...WEAVE_ROWS, WEAVE_END], loose = ribbons.every((r) => !r.beads.length), exits = EXITS.slice(-ribbons.length);
  const lanes = ribbons.map((_, k) => [...(loose ? Array(6).fill(exits[k]) : LANES[ribbons.length][k]), exits[k]].map((right) => W - right));
  // Both the lane and the sway are level where two stretches meet, so a ribbon never bends sharply there.
  const at = (k: number, i: number, y: number) => {
    const u = (y - ys[i]) / (ys[i + 1] - ys[i]);
    return lanes[k][i] + (lanes[k][i + 1] - lanes[k][i]) * u * u * (3 - 2 * u) + sin(Math.PI * u) ** 2 * sin(t * 0.8 + i * 1.3 + k * 2.1) * 6;
  };
  // They come in from the left, under the title, and turn down into the first pillar.
  const enter = (k: number, width: number, colour: string) => {
    const x = lanes[k][1], right = W - x, y0 = 12 + (right - 30) * 0.42;
    g.beginPath();
    for (let n = 0; n <= 60; n++) {
      const u = n / 60, v = 1 - u, bend = 3 * v * v * u + 3 * v * u * u, sway = sin(Math.PI * u) ** 2 * 6;
      g.lineTo(-20 * v ** 3 + x * (bend + u ** 3) + sin(t * 0.7 + k) * sway * u, y0 * (v ** 3 + bend) + ys[1] * u ** 3 + sin(t * 0.8 + u * 7 + k * 2.1) * sway * v);
    }
    g.strokeStyle = colour; g.lineWidth = width; g.stroke();
  };
  const strand = (k: number, i: number, from: number, to: number, width: number, colour: string) => {
    g.beginPath();
    for (let y = from; y < to + 4; y += 4) g.lineTo(at(k, i, min(y, to)), min(y, to));
    g.strokeStyle = colour; g.lineWidth = width; g.stroke();
  };
  g.lineCap = 'butt'; g.lineJoin = 'round';
  for (let i = 0; i < ys.length - 1; i++) for (let q = 0; q < ribbons.length; q++) {
    const k = (q + i) % ribbons.length, { colour, people } = ribbons[k], width = 2.2 * max(2, min(5, people));
    if (!i) { enter(k, width + 6, GROUND); enter(k, width, colour); continue; }
    strand(k, i, ys[i], ys[i + 1], width + 6, GROUND);
    strand(k, i, max(ys[0], ys[i] - 1), min(H, ys[i + 1] + 1), width, colour);
  }
  // Below the weave each ribbon runs on through the bands, and ends at its own theme.
  if (H > WEAVE_END) ribbons.forEach(({ colour, people }, k) => {
    const end = WEAVE_END + BAND * (k + 0.5), x = lanes[k][6];
    g.beginPath();
    for (let y = WEAVE_END - 1; y <= end; y += 3) { const u = max(0, (y - WEAVE_END) / (end - WEAVE_END)); g.lineTo(x + sin(Math.PI * u) ** 2 * sin(t * 0.8 + y * 0.012 + k * 2.1) * 5, y); }
    g.lineTo(x, end);
    g.strokeStyle = colour; g.lineWidth = 2.2 * max(2, min(5, people)); g.stroke();
    g.beginPath(); g.arc(x, end, 13 + sin(t * 1.2 + k) * 1.2, 0, TAU); g.fillStyle = colour; g.fill();
  });
  ribbons.forEach(({ colour, beads }, k) => beads.forEach((bead, i) => {
    if (bead === 'none') return;
    const x = lanes[k][i + 1], y = ys[i + 1], dot = (r: number, c: string) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = c; g.fill(); };
    dot(14, GROUND);
    if (bead === 'open') return dot(11 + sin(t * 1.2 + i + k) * 0.9, colour);
    const part = max(0, min(1, filled * 2 - (i + k) / 6));
    if (part) dot(11 * part, colour);
    g.beginPath(); g.arc(x, y, 10, 0, TAU); g.strokeStyle = colour; g.lineWidth = 3; g.stroke();
  }));
}

/** How one theme's threads run. */
export interface Twist { kind: 0 | 1 | 2 | 3; turns: number; hand: 1 | -1; waist: number; lean: number; phase: number }

/** The same film and theme always give the same weave, and themes next to each other in a film never share a kind. */
export function twistOf(film: string, theme: string, index: number): Twist {
  const seed = (text: string) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.codePointAt(0)!, 16777619) >>> 0; return h; };
  let state = seed(`${film}/${theme}`);
  const next = () => { state = (state + 0x6d2b79f5) >>> 0; let x = state; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 2 ** 32; };
  return {
    kind: ((seed(film) + index) % 4) as Twist['kind'],
    turns: 0.8 + next() * 0.45, hand: next() < 0.5 ? 1 : -1, waist: 0.3 + next() * 0.45, lean: (next() - 0.5) * 44, phase: next() * TAU,
  };
}

/** One thread for each person who raises the theme. The film's genres shape the turn, as in the story. `near` draws only the side facing us, to pass in front of the name. */
export function drawTheme(g: Pen, s: Scene, colour: string, ground: string, people: number, twist: Twist, t: number, near = false) {
  const { width: W, height: H } = SHEET, count = max(3, min(9, people)), steps = 72;
  const [sharp, flow, bounce] = s.line, parts: { depth: number; line: number[]; thick: number }[] = [];
  const { kind, turns, hand, waist, lean, phase } = twist;
  const wave = (a: number) => (flow + bounce) * sin(a) + sharp * zig(a);
  const point = (n: number, u: number) => {
    const own = (n / count) * TAU, away = min(1, Math.abs(u - waist) / 0.45), open = away * away * (3 - 2 * away);
    let x, depth;
    if (kind === 0) { // a rope that twists together towards its foot
      const a = own + phase + hand * (u * 7.5 * turns + t * 0.22);
      x = (14 + 96 * (1 - u * u * (3 - 2 * u))) * wave(a); depth = cos(a);
    } else if (kind === 1) { // a plait, each thread crossing over and then under
      const a = own + phase + hand * (u * 8.5 * turns + t * 0.18);
      x = (62 + 38 * open) * wave(a); depth = sin(2 * a);
    } else if (kind === 2) { // warp threads side by side, swaying through each other
      const a = (n % 2) * Math.PI + phase + hand * (u * 9 * turns + t * 0.2) + n * 0.35;
      x = ((n + 0.5) / count - 0.5) * 130 + 34 * wave(a); depth = cos(a);
    } else { // two sheaves that part and close around a waist
      const a = own + phase + hand * (u * 6 * turns + t * 0.2);
      x = (22 + 88 * open) * wave(a); depth = cos(a);
    }
    return [W / 2 + x + lean * (u - 0.5) + sin(t * 0.4 + u * 4) * 5, u * H, depth];
  };
  for (let n = 0; n < count; n++) for (let i = 0; i < steps; i++) {
    const [x, y, depth] = point(n, i / steps), [x2, y2] = point(n, (i + 1) / steps);
    parts.push({ depth, line: [x, y, x2, y2], thick: 6 + depth * 2.4 });
  }
  g.lineCap = 'round';
  for (const { depth, line: [x, y, x2, y2], thick } of parts.sort((a, b) => a.depth - b.depth)) {
    if (near && depth < 0.45) continue; // only the nearest, so the name can still be read
    g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2);
    g.strokeStyle = mix(colour, ground, 0.42 + 0.29 * (depth + 1)); g.lineWidth = thick; g.stroke();
  }
}
