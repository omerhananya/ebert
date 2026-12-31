// The pictures. Each is drawn from facts about the film, by the rules in docs/RULES.md, and never from an opinion of it.
import type { Pack, Pillar } from './pack.ts';
import type { Place } from './pick.ts';

// These three are also in the design system's tokens, and a test keeps them the same.
export const GROUND = '#0d090a';
/** The colour of words on the ground. */
const LETTERS = '#e9dccb';
/** Words on a light wave, and on a deeper one. */
export const ON_LIGHT = '#1d0f08';
export const ON_DEEP = '#fff3e6';
type RGB = number[];

const hex = (c: RGB) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const known = new Map<string, RGB>();
/** Kept, because the drawings ask for the same few colours many times in every frame. */
const rgb = (h: string): RGB => {
  let c = known.get(h);
  if (!c) { if (known.size > 2000) known.clear(); known.set(h, c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))); }
  return c;
};
function light(c: RGB): number {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [low, high] = [light(rgb(a)), light(rgb(b))].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}
/** The same colour, with as much white in it as small words need to be read on the ground. */
export function legible(colour: string): string {
  let part = 1;
  while (contrast(mix(colour, '#ffffff', part), GROUND) < 4.5 && part > 0) part -= 0.05;
  return part === 1 ? colour : mix(colour, '#ffffff', Math.max(0, part));
}
/** The ground of a theme: a shade of its colour, and as deep as it must be for text on it to be read easily. A pale colour gives a deeper one. */
export function groundOf(colour: string): string {
  let part = 0.27;
  while (contrast(mix(colour, GROUND, part), LETTERS) < 12 && part > 0.08) part -= 0.01;
  return mix(colour, GROUND, part);
}
/** The band of a theme on its film's page: always the same part of its ribbon's colour, so that bands differ as their ribbons do. It has one large word on it, so it can be lighter than a ground for reading. */
export const bandOf = (colour: string) => mix(colour, GROUND, 0.34);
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

export const READ = 8;
/** What a poster gives the pictures. */
export interface Look {
  /** Raised when posters are read differently, and every one is read again. */
  read?: number;
  poster: string | null;
  /** Its three strongest colours, strongest first, each readable on the ground. */
  colours: string[];
  /** Five layers of hills: how much of each column is brighter than five rising levels. */
  hills: number[][];
  /** The colour its lower part sinks through, when that part is light. */
  fade?: string | null;
  /** How much of each colour is on it, as `paintOf` says. One read by an older version has none. */
  paint?: number[];
  /** The part of it that a band on the Films page shows. */
  place?: Place;
}

/** The part of a poster that sinks into the page: its rows from two fifths down to just above the foot. */
const sinking = (rows: RGB[][]) => rows.slice(Math.round(rows.length * 0.4), Math.round(rows.length * 0.85)).flat();
const bright = ([r, g, b]: RGB) => 0.2126 * r + 0.7152 * g + 0.0722 * b; // of 255
/** Whether that part is light, on average. */
export function isPale(rows: RGB[][]): boolean {
  const part = sinking(rows);
  return part.reduce((sum, p) => sum + bright(p), 0) / part.length > PALE;
}
const PALE = 128, DARK = 60;

/** The colour a pale poster sinks through: always one that is already there. Straight to black, a light poster would turn grey.
    It is the film's own colour when the paper has that hue, and otherwise a deeper shade of the paper. None for a poster that is dark there. */
export function fadeOf(rows: RGB[][], colours: string[]): string | null {
  if (!isPale(rows)) return null;
  const bins = new Map<string, RGB[]>();
  for (const p of sinking(rows)) { const key = p.map((v) => Math.floor(v / 24)).join(), bin = bins.get(key); if (bin) bin.push(p); else bins.set(key, [p]); }
  const most = [...bins.values()].reduce((a, b) => (b.length > a.length ? b : a)), paper = [0, 1, 2].map((i) => most.reduce((sum, p) => sum + p[i], 0) / most.length);
  if (bright(paper) < DARK) return null;
  const [h, s] = toHsv(paper), own = toHsv(rgb(colours[0]))[0], apart = Math.min(Math.abs(h - own), 1 - Math.abs(h - own)) * 360;
  if (s >= 0.12 && apart <= 30) return colours[0];
  return hex(fromHsv(h, Math.min(0.6, s * 2.2), 0.74));
}

/** The three strongest colours in a list of pixels, far enough apart to tell from each other. */
export function palette(pixels: RGB[]): string[] {
  const strong = strongest(pixels, 0.4, 0.35);
  // A dark or faded poster has no strong colour, but its faint ones still say more than greys.
  return filled(pixels, strong.length ? strong : strongest(pixels, 0.25, 0.15));
}
/** Lightness and the two axes of colour as the eye sees them, and back. */
const toSeen = (colour: string) => seenAs(rgb(colour));
function seenAs(colour: RGB): RGB {
  const [r, g, b] = colour.map((v) => (v / 255 > 0.04045 ? ((v / 255 + 0.055) / 1.055) ** 2.4 : v / 255 / 12.92));
  const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0514 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
  return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s];
}
/**
 * How much colour a poster shows, by eighths of the colour wheel and then as white: how much of it each covers, and how strong it is there. Black and grey count for nothing.
 * Its three strongest colours do not say this, because they can come from a few red letters on black.
 */
export function paintOf(pixels: RGB[]): number[] {
  const paint = Array<number>(9).fill(0);
  for (const pixel of pixels) {
    const [light, a, b] = seenAs(pixel), strong = Math.hypot(a, b);
    if (strong > 0.05) {
      // A colour between two eighths counts for both, by how near it is to each.
      const at = (Math.atan2(b, a) / Math.PI * 4 + 8) % 8, low = Math.floor(at) % 8, part = at - Math.floor(at);
      paint[low] += strong * 5 * (1 - part);
      paint[(low + 1) % 8] += strong * 5 * part;
    } else if (light > 0.8) paint[8] += 0.4;
  }
  return paint.map((sum) => Math.round(sum / pixels.length * 1000) / 1000);
}
function fromSeen([light, a, b]: RGB): string {
  const l = (light + 0.3963 * a + 0.2158 * b) ** 3, m = (light - 0.1056 * a - 0.0639 * b) ** 3, s = (light - 0.0895 * a - 1.2915 * b) ** 3;
  return hex([4.0767 * l - 3.3077 * m + 0.231 * s, -1.2684 * l + 2.6098 * m - 0.3413 * s, -0.0042 * l - 0.7034 * m + 1.7076 * s].map((v) => 255 * Math.min(1, Math.max(0, v > 0.0031308 ? 1.055 * v ** (1 / 2.4) - 0.055 : 12.92 * v))));
}
/** How much colour a pastel has, below which it is only a tint and stays one, how light it is and how much lighter it may be, and how much deeper a red is. */
const SOFT = { most: 0.145, least: 0.085, grey: 0.045, base: 0.735, room: 0.1, red: 0.14 };
/**
 * A film's colours as pastels: each keeps its hue, and none is neon or dull, but they stay full of colour and clearly apart. Yellow is the lightest of them. Red stays deep, because a light red is a pink. A grey takes a little
 * of the warmth of paper. Two that would then look alike are drawn apart in lightness.
 */
export function pastels(colours: string[]): string[] {
  const done: string[] = [];
  for (const colour of colours) {
    let [light, a, b] = toSeen(colour);
    const strong = Math.hypot(a, b);
    if (strong < SOFT.grey) [light, a, b] = strong < 0.018 ? [Math.min(0.95, light), 0.003, 0.018] : [Math.min(0.95, light), a, b];
    else {
      const hue = Math.atan2(b, a), yellow = Math.max(0, Math.cos(hue - 1.75)) ** 2, red = Math.max(0, Math.cos(hue - 0.46)) ** 16;
      const low = SOFT.base + 0.1 * yellow - SOFT.red * red, part = Math.min(SOFT.most + 0.055 * red, Math.max(SOFT.least, strong)) / strong;
      [light, a, b] = [Math.min(low + SOFT.room * (1 - red), Math.max(low, light)), a * part, b * part];
    }
    let made = fromSeen([light, a, b]);
    // Some hues, cyan above all, are neon even with this much colour.
    while (Math.min(...rgb(made)) < 34) { [a, b] = [a * 0.95, b * 0.95]; made = fromSeen([light, a, b]); }
    while (contrast(made, GROUND) < 4.6) made = fromSeen([light += 0.01, a, b]);
    for (let step = 1; step < 24 && done.some((c) => apart(c, made) < SAME); step++) {
      const by = light + (step % 2 ? 1 : -1) * Math.ceil(step / 2) * 0.02, next = fromSeen([by, a, b]);
      if (by < 0.95 && contrast(next, GROUND) >= 4.6) made = next;
    }
    done.push(made);
  }
  return done;
}
const mean = (list: RGB[]) => [0, 1, 2].map((i) => list.reduce((sum, p) => sum + p[i], 0) / list.length);
/** How far apart two colours look, about 0.02 when they can only just be told apart and 1 from black to white. */
export function apart(a: string, b: string): number {
  const p = toSeen(a), q = toSeen(b);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}
const SAME = 0.075, APART = 0.13, CLEAR = 0.3; // nearer than the first, two ribbons look like one colour twice. One that is added has to be further off, and a tone further still if it can, since the bands of two themes are darker than their ribbons
function strongest(pixels: RGB[], sat: number, val: number, least = 25): string[] {
  const bins = new Map<number, { weight: number; pixels: [number, RGB][] }>();
  for (const p of pixels) {
    const [h, s, v] = toHsv(p);
    if (s <= sat || v <= val) continue;
    const bin = Math.floor(h * 18 + 0.5) % 18;
    const found = bins.get(bin) ?? { weight: 0, pixels: [] };
    found.weight += (s * v) ** 3;
    found.pixels.push([s * v, p]);
    bins.set(bin, found);
  }
  const kept: [number, string][] = [];
  for (const [bin, { pixels: near }] of [...bins].sort((a, b) => b[1].weight - a[1].weight)) {
    if (near.length < least || kept.some(([k]) => Math.min(Math.abs(bin - k), 18 - Math.abs(bin - k)) < 2)) continue;
    near.sort((a, b) => b[0] - a[0]);
    let [h, s, v] = toHsv(mean(near.slice(0, Math.max(8, Math.floor(near.length / 12))).map(([, p]) => p)));
    s = Math.min(s, 0.8); v = Math.min(v, 0.93);
    while (contrast(hex(fromHsv(h, s, v)), GROUND) < 4.6) { if (v < 1) v = Math.min(1, v + 0.04); else s = Math.max(0, s - 0.05); }
    if (kept.some(([, c]) => apart(c, hex(fromHsv(h, s, v))) < SAME)) continue;
    kept.push([bin, hex(fromHsv(h, s, v))]);
    if (kept.length === 3) break;
  }
  return kept.map(([, c]) => c);
}
/** Fewer than three are filled up: with the poster's palest tone, then with a weaker colour of it, and then with the nearest tone that is clearly another. */
function filled(pixels: RGB[], colours: string[]): string[] {
  if (colours.length >= 3) return colours;
  const far = (c: string) => Math.min(1, ...colours.map((other) => apart(c, other))), add = (c: string) => { if (colours.length < 3 && far(c) >= APART) colours.push(c); };
  // How light each one is, worked out once: there are tens of thousands, and everything on the page waits for this.
  const lit = pixels.map((p): [number, RGB] => [light(p), p]).sort((a, b) => b[0] - a[0]);
  let pale = mean(lit.slice(0, Math.max(1, Math.floor(lit.length / 10))).map(([, p]) => p));
  while (contrast(hex(pale), GROUND) < 7) pale = pale.map((v) => v + (255 - v) * 0.1);
  add(hex(pale));
  // A weaker colour counts only when there is enough of it to be seen, and not as the noise in a grey.
  if (colours.length < 3) strongest(pixels, 0.2, 0.2, pixels.length / 60).forEach(add);
  // Tones of the palest one: a step darker, a step lighter, and so on, for as long as they can be read.
  const tones = Array.from({ length: 24 }, (_, i) => (i % 2 ? mix('#ffffff', hex(pale), (i + 1) * 0.04) : mix(hex(pale), GROUND, 1 - i * 0.025))).filter((c) => contrast(c, GROUND) >= 4.6);
  // When two are missing they are chosen together, because the darker one can leave no room for the other.
  let best = 0, chosen: string[] = [];
  const weigh = (some: string[], room: number) => { if (Math.min(CLEAR, room) > best) { best = Math.min(CLEAR, room); chosen = some; } };
  if (colours.length === 2) for (const c of tones) weigh([c], far(c));
  if (colours.length === 1) for (const [i, a] of tones.entries()) for (const b of tones.slice(i + 1)) weigh([a, b], Math.min(far(a), far(b), apart(a, b)));
  colours.push(...chosen);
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

/** The app's own colours, for what belongs to no film. */
export const PLAIN: Look = {
  poster: null,
  colours: ['#f18a4f', '#eada5d', '#e14558'],
  hills: [0.62, 0.5, 0.38, 0.27, 0.16].map((h, k) => Array.from({ length: 20 }, (_, i) => h + 0.08 * Math.sin(i * 0.5 + k * 1.7))),
};

/** A film whose poster has not been read yet, or that has none, is grey. Any colour would be some other film's. */
export const UNKNOWN: Look = { ...PLAIN, colours: ['#b4afab', '#8f8984', '#6c6661'] };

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
  /** How at least two people describe the acting. */
  acting: Set<string>;
}

export function sceneOf(pack: Pack | null, look: Look, genres: string[]): Scene {
  const facts = pack?.facts ?? {}, runtime = pack?.film.runtime ?? 120;
  return {
    colours: look.colours, ...split(look.colours), hills: look.hills, line: lineOf(genres), runtime,
    frame: facts.frame?.ratio ?? 1.85, shot: facts.shotSeconds?.value ?? null,
    music: facts.musicMinutes ? Math.min(1, facts.musicMinutes.value / runtime) : null,
    sound: new Set(facts.sound?.map((s) => s.word)), acting: new Set(facts.acting?.map((s) => s.word)),
  };
}

type Pen = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const { sin, cos, max, min, floor, abs } = Math;
/** A sine wave with pointed tips. */
const zig = (a: number) => Math.asin(0.9 * sin(a)) / 1.1198;
/** A number for a text, always the same one. */
export const seed = (text: string) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.codePointAt(0)!, 16777619) >>> 0; return h; };
/** The same numbers every time for the same seed, so a film's pictures never change between visits. */
function dice(seed: number) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

const tiles = new Map<string, HTMLCanvasElement>();
/** The specks of old print, 256 pixels square, in the colour of what shows through. */
function specksOf(ground: string) {
  let specks = tiles.get(ground);
  if (!specks) {
    specks = document.createElement('canvas');
    specks.width = specks.height = 256;
    const pen = specks.getContext('2d')!, image = pen.createImageData(256, 256), roll = dice(7), [red, green, blue] = rgb(ground);
    for (let i = 0; i < image.data.length; i += 4) { image.data[i] = red; image.data[i + 1] = green; image.data[i + 2] = blue; image.data[i + 3] = roll() < 0.36 ? roll() * 120 : 0; }
    pen.putImageData(image, 0, 0);
    for (let k = 0; k < 90; k++) { pen.fillStyle = `rgba(${red}, ${green}, ${blue}, ${0.2 + roll() * 0.4})`; pen.fillRect(roll() * 256, roll() * 256, 1 + roll() * 9, 1); }
    tiles.set(ground, specks);
  }
  return specks;
}
/** Where the fade of a large poster stands above its end, in pixels: through which heights a pale one sinks, the dark over that, and a dark poster's own. */
const SINKS = {
  film: { pale: [0, 78, 143, 230], over: [0, 70], dark: [0, 130] },
  tonight: { pale: [50, 110, 170, 275], over: [58, 170], dark: [60, 260] },
};
export type SinkOn = keyof typeof SINKS;
/** On a small page the fade is shorter. */
const shrinks = (on: SinkOn, end: number) => (on === 'film' ? 1 : Math.min(1, (end * 0.7) / SINKS[on].pale[3]));
/** How far above the end of the fade the poster is already gone. */
export const sunk = (on: SinkOn, fade: string | null, end: number) => (fade ? SINKS[on].over[0] : SINKS[on].dark[0]) * shrinks(on, end);
/** Over how many pixels a fade comes in at its upper end. Below them it holds the poster too. */
export const SOFTENS = 80;
/** Where the fade begins. */
export const sinksAt = (on: SinkOn, fade: string | null, end: number) => end - (fade ? SINKS[on].pale[3] : SINKS[on].dark[1]) * shrinks(on, end);
/**
 * The lower part of a large poster, sinking into the page, which it has reached at `end`. Above the fade nothing is drawn. The picture is drawn along with
 * its fade, because a phone can drop a colour blend between two parts of a page while they move, and a pale poster then shows a hard edge.
 * False when the picture could not be drawn yet.
 */
export function drawSink(g: Pen, W: number, H: number, image: CanvasImageSource & { width: number; height: number }, on: SinkOn, end: number, fade: string | null): boolean {
  const { pale, over, dark } = SINKS[on], small = shrinks(on, end), top = sinksAt(on, fade, end);
  const [w, h] = 'naturalWidth' in image ? [image.naturalWidth, image.naturalHeight] as number[] : [image.width, image.height], k = Math.max(W / w, H / h);
  const sink = (from: number, stops: [number, string][]) => {
    const down = g.createLinearGradient(0, end, 0, end - from * small);
    for (const [at, colour] of stops) down.addColorStop(at / from, colour);
    g.fillStyle = down; g.fillRect(0, top, W, H - top);
  };
  g.save();
  g.beginPath(); g.rect(0, top, W, H - top); g.clip();
  g.drawImage(image, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k);
  const { a, d, e, f } = g.getTransform();
  const drawn = g.getImageData(Math.round((W / 2) * a + e), Math.round(Math.min(H - 2, Math.max(1, end - 4)) * d + f), 1, 1).data[3] > 0;
  if (fade) {
    // Through a colour that is already in it; see fadeOf. Straight to black, a pale poster would turn a dirty grey.
    if (drawn) { g.globalCompositeOperation = 'multiply'; sink(pale[3], [[pale[0], GROUND], [pale[1], mix(fade, GROUND, 0.45)], [pale[2], fade], [pale[3], '#ffffff']]); g.globalCompositeOperation = 'source-over'; }
    sink(over[1], [[over[0], GROUND], [over[1], GROUND + '00']]);
  } else sink(dark[1], [[dark[0], GROUND], [dark[1], GROUND + '00']]);
  g.fillStyle = GROUND; g.fillRect(0, end, W, H);
  // It begins softly over the same picture, so that no line is seen where it lies over the fade of another page.
  const clears = g.createLinearGradient(0, top, 0, top + SOFTENS);
  clears.addColorStop(0, '#000'); clears.addColorStop(1, '#0000');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = clears; g.fillRect(0, top, W, SOFTENS);
  g.restore();
  return drawn;
}

/** The curtain over the Films page, 390 by 318 at its own size. Each fold takes a colour of its own, and `lift` from 0 to 1 draws it up. */
export function drawCurtain(g: Pen, W: number, H: number, t: number, folds: string[], lift: number) {
  const k = W / 390, wide = folds.map((_, i) => 1 + 0.42 * sin(i * 2.4) + 0.2 * sin(i * 5.1)), sum = wide.reduce((a, b) => a + b, 0);
  // It sways more the lower it hangs. Neighbours share an edge, so the cloth never tears.
  const edge = (x: number, y: number, i: number) => x + (y / 220) ** 1.6 * (sin(t * 0.55 + i * 0.5) * 7 + sin(t * 0.31 + i * 1.1) * 4);
  g.save(); g.scale(k, k);
  let x = -12;
  folds.forEach((colour, i) => {
    const w = (wide[i] / sum) * 414, hem = 196 + sin(i * 1.3 + t * 0.5) * 9 + sin(i * 0.55 - t * 0.33) * 13 - lift * 88;
    g.beginPath(); g.moveTo(edge(x, 0, i), -2);
    for (let y = 8; y <= hem; y += 8) g.lineTo(edge(x, y, i), y);
    const a = edge(x, hem, i), b = edge(x + w, hem, i + 1);
    g.lineTo(a, hem); g.quadraticCurveTo((a + b) / 2, hem + 15, b, hem);
    for (let y = hem; y >= 0; y -= 8) g.lineTo(edge(x + w, y, i + 1), y);
    g.lineTo(edge(x + w, 0, i + 1), -2); g.closePath();
    g.fillStyle = colour; g.fill(); g.lineWidth = 2.5; g.strokeStyle = GROUND; g.stroke();
    x += w;
  });
  g.restore();
  wear(g, W, H, 128);
}
export const FOLDS = 17;
/**
 * The colours of the folds: those of the films on the page, in turn, each darkened by its own amount. Where a film has only greys, or is not
 * known yet, the fold takes a colour of the others. All of them are grey only while there is no colour at all.
 */
export const foldsOf = (films: string[][]) => {
  const own = films.map((colours) => colours.filter((c) => toHsv(rgb(c))[1] >= 0.2)), all = own.flat();
  return Array.from({ length: FOLDS }, (_, i) => {
    const colours = own[i % own.length], turn = Math.floor(i / Math.max(1, own.length));
    const colour = colours?.length ? colours[turn % colours.length] : all.length ? all[i % all.length] : UNKNOWN.colours[i % 3];
    return mix(colour, GROUND, [0.72, 0.5, 0.63, 0.4][i % 4]);
  });
};

/** How far down a band its seam reaches, and where in it the picture begins, in pixels at a width of 390. */
export const SEAM = 54;
export const BEGINS = SEAM / 2;
/** Where one film's band goes over into the next: the dark that the last one ended in, let go along a slow curve. `down` is how far down the page it lies, so that no two are alike. */
export function drawSeam(g: Pen, W: number, H: number, t: number, down: number) {
  const k = W / 390, step = 3;
  for (let x = 0; x < W; x += step) {
    const u = x / k, wave = 8 * sin(u / 82 + down * 0.011 + sin(t * 0.13 + u * 0.004) * 0.4) + 3 * sin(u / 190 - down * 0.02 + t * 0.06);
    // How soft it is changes along the way: almost closed in one place, open in the next.
    const soft = 3 + 9 * (0.5 + 0.5 * sin(u * 0.021 + down * 0.017 + t * 0.11)) ** 1.6 + 4 * (0.5 + 0.5 * sin(u * 0.009 - down * 0.031 - t * 0.07));
    const at = (BEGINS + wave) * k, fade = g.createLinearGradient(0, at - soft * k, 0, at + soft * k);
    for (const [stop, part] of [[0, 'ff'], [0.25, 'd8'], [0.5, '80'], [0.75, '28'], [1, '00']] as [number, string][]) fade.addColorStop(stop, GROUND + part);
    g.fillStyle = fade; g.fillRect(x, 0, step, H);
  }
}

/** Darkens what goes on above a poster's first row, so that it is no more than a glow behind the seam. */
export function drawSoften(g: Pen, W: number) {
  const k = W / 390, dark = g.createLinearGradient(0, 8 * k, 0, (BEGINS + 1) * k);
  dark.addColorStop(0, GROUND); dark.addColorStop(1, GROUND + '00');
  g.fillStyle = dark; g.fillRect(0, 0, W, (BEGINS + 1) * k);
}

/** The wear on everything drawn, as on old print. It lies still, so nothing flickers. `tile` is how large its pattern is, and `ground` what shows through. */
export function wear(g: Pen, W: number, H: number, tile = 80, ground = GROUND) {
  const specks = specksOf(ground);
  g.save();
  g.globalCompositeOperation = 'source-atop';
  for (let x = 0; x < W; x += tile) for (let y = 0; y < H; y += tile) g.drawImage(specks, x, y, tile, tile);
  g.restore();
}

/** The picture over the primer, at its own size. */
export const PRIMER = { width: 393, height: 210 };
/**
 * Three ribbons that bend from one pillar's own form into the next. `at` is where the reader is among `pillars`, in parts of a page, so the
 * ribbons follow the finger. `W` is how wide it is at that height.
 */
export function drawPrimer(g: Pen, W: number, t: number, s: Scene, pillars: Pillar[], at: number) {
  const H = PRIMER.height, N = 260, mid = 108, across = (u: number) => -20 + u * (W + 40), flat = min(194, W * 0.5), tall = min(150, flat / s.frame), wide = tall * s.frame;
  const soft = (v: number) => { const p = max(0, min(1, v)); return p * p * p * (p * (p * 6 - 15) + 10); };
  const quiet = s.sound.has('quiet') || s.sound.has('unscored') || (s.music !== null && s.music < 0.25);
  // Round a frame from the middle of its foot, so that a line can close into it.
  const round = (u: number, x: number) => {
    let d = u * 2 * (wide + tall);
    const l = x - wide / 2, r = x + wide / 2, top = mid - tall / 2, foot = mid + tall / 2;
    if (d < wide / 2) return [x - d, foot]; d -= wide / 2;
    if (d < tall) return [l, foot - d]; d -= tall;
    if (d < wide) return [l + d, top]; d -= wide;
    if (d < tall) return [r, top + d];
    return [r - (d - tall), foot];
  };
  const FORMS: Record<Pillar, (k: number, u: number) => number[]> = {
    story: (k, u) => [across(u), mid + sin(u * TAU * 1.6 + (k * TAU) / 3 + t * 0.35) * 52],
    acting: (k, u) => { const a = Math.PI / 2 + u * TAU, r = [28, 56, 84][k] * (1 + 0.05 * sin(a * 2 + t * 0.6 + k) + 0.03 * sin(t * 0.9 - k)); return [W / 2 + cos(a) * r * 1.12, mid + sin(a) * r]; },
    // The land in its own poster, one ridge before the other.
    staging: (k, u) => { const row = s.hills[k * 2], i = max(0, min(row.length - 1, u * (row.length - 1) + sin(t * 0.25) * 0.4 * (k + 1))), a = floor(i), low = min(...row), high = max(...row), v = row[a] + (row[min(row.length - 1, a + 1)] - row[a]) * soft(i - a); return [across(u), [92, 144, 196][k] - ((v - low) / max(0.12, high - low)) * 42]; },
    camera: (k, u) => round(u, W / 2 + (k === 2 ? 0 : (k ? 1 : -1) * (wide + 16)) + sin(t * 0.3) * 5),
    sound: (k, u) => { const c = [0.24, 0.7, 0.45][k] + sin(t * 0.22 + k * 2) * 0.09, near = Math.exp(-(((u - c) / (quiet ? 0.1 : 0.28)) ** 2)); return [across(u), mid + (k - 1) * 48 + sin(u * 150 - t * 3) * 17 * near]; },
  };
  const colours = [s.dim, s.rest[1], s.rest[0]], here = max(0, min(pillars.length - 1, at)), i = min(max(0, pillars.length - 2), floor(here)), from = FORMS[pillars[i]], to = FORMS[pillars[i + 1] ?? pillars[i]];
  const lines = colours.map((_, k) => {
    const e = soft((here - i) * 1.24 - k * 0.12);
    return Array.from({ length: N + 1 }, (_, n) => { const [x, y] = from(k, n / N), [x2, y2] = to(k, n / N); return [x + (x2 - x) * e, y + (y2 - y) * e]; });
  });
  const cut = (draw: () => void) => { g.globalCompositeOperation = 'destination-out'; draw(); g.globalCompositeOperation = 'source-over'; };
  const dot = (x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = colours[2]; g.fill(); };
  g.lineJoin = 'round'; g.lineCap = 'butt';
  lines.forEach((points, k) => { cut(() => stroke(g, points, 15, GROUND)); stroke(g, points, 8, colours[k]); });
  // One bead goes along the first line with the reader.
  const [x, y] = lines[2][Math.round(N * (0.14 + (here / max(1, pillars.length - 1)) * 0.72))];
  cut(() => dot(x, y, 18)); dot(x, y, 12);
  wear(g, W, H, 128);
}

/** The same wear for the ribbons and beads that the stylesheet draws, as a mask for `--wear`. It is never put on text. */
export function wearMask() {
  const mask = document.createElement('canvas');
  mask.width = mask.height = 256;
  const g = mask.getContext('2d')!;
  g.fillRect(0, 0, 256, 256);
  g.globalCompositeOperation = 'destination-out';
  g.drawImage(specksOf(GROUND), 0, 0);
  return `url(${mask.toDataURL()})`;
}

/** The grain of paper, for `--grain`: a little darker and lighter from place to place, and too fine to see as dots. It lies still, under the text. */
export function grain() {
  const sheet = document.createElement('canvas'), roll = dice(1957);
  sheet.width = sheet.height = 256;
  const g = sheet.getContext('2d')!, image = g.createImageData(256, 256);
  for (let i = 0; i < image.data.length; i += 4) {
    const v = roll() - 0.5, tone = v < 0 ? [74, 58, 38] : [255, 252, 244];
    image.data.set([...tone, Math.abs(v) * 2 * (v < 0 ? 26 : 34)], i);
  }
  g.putImageData(image, 0, 0);
  return `url(${sheet.toDataURL()})`;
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
/** Pictures run on below the sheet, down through the page's name. */
export const LONG = 500;
/** Where the feet of the name's letters stand on the sheet. */
export const FEET = 308;

/** A heavy line. Each point is x, y and how near it is, from -1 to 1. `front` lines pass in front of the page's name, the others behind it. */
export interface Cord { points: number[][]; width: number; front: boolean; colour: (i: number) => string }

/** One pass along a line, piece by piece: it swells and brightens as it turns towards us, and thins and darkens as it turns away. */
function run(g: Pen, { points, width, front, colour }: Cord, half: -1 | 0 | 1, gap: 'none' | 'cut' | 'ground') {
  const [low, high] = front ? [0.5, 1] : [0.26, 0.66];
  g.lineCap = gap === 'cut' ? 'butt' : 'round';
  if (gap === 'cut') g.globalCompositeOperation = 'destination-out';
  for (let i = 1; i < points.length; i++) {
    const [x, y, depth] = points[i - 1], [x2, y2] = points[i];
    if (half && depth > 0 !== half > 0) continue;
    // Where a line changes halves the gap beside it fades away, or it would cut into itself.
    g.globalAlpha = gap !== 'none' && half ? min(1, max(0, depth - 0.15) * 3) : 1;
    g.beginPath();
    if (gap === 'cut' && i > 1) { g.moveTo(points[i - 2][0], points[i - 2][1]); g.lineTo(x, y); } // over the piece before, or a bend would leave fine ticks between them
    else g.moveTo(x, y);
    g.lineTo(x2, y2);
    g.strokeStyle = gap === 'none' ? mix(colour(i), GROUND, low + (high - low) * min(1, max(0, 0.5 + depth * 0.62))) : GROUND;
    g.lineWidth = width * (1 + 0.24 * depth) + (gap === 'none' ? 0 : 4); g.stroke();
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}

/** `near` draws the lines in front of the name, whole. Otherwise every line is drawn, and where they `wind` each passes over the others and then under. */
export function cords(g: Pen, lines: Cord[], near: boolean, wind: boolean) {
  if (near) { for (const line of lines) if (line.front) { run(g, line, 0, 'ground'); run(g, line, 0, 'none'); } return; }
  if (wind) {
    for (const line of lines) run(g, line, -1, 'none');
    for (const line of lines) { run(g, line, 1, 'cut'); run(g, line, 1, 'none'); }
    return;
  }
  for (const line of lines) if (!line.front) run(g, line, 0, 'none');
  for (const line of lines) if (line.front) { run(g, line, 0, 'cut'); run(g, line, 0, 'none'); }
}

/** Darkens a solid picture where the name stands, so that it can be read. */
function dusk(g: Pen) {
  const dark = g.createLinearGradient(0, 197, 0, 271);
  dark.addColorStop(0, '#0d090a00'); dark.addColorStop(1, '#0d090acc');
  g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = dark; g.fillRect(0, 197, SHEET.width, 303); g.restore();
}

/** What is left after the whole number. */
const past = (n: number) => n - floor(n);
/** Where the beats of a groove fall, and how hard. */
const OFFBEAT = [1, 0, 0.6, 0, 0.35, 1, 0, 0.75];
/** How far out a ring lies at an angle, for each way people describe the acting. `far` is 0 for the innermost ring and 1 for the last. */
const RINGS: Record<string, (a: number, t: number, far: number) => number> = {
  still: (a, t) => 1 + 0.02 * sin(a * 2 + t * 0.35),
  // A straight face.
  deadpan: (a) => 0.94 * (abs(cos(a)) ** 5 + abs(sin(a)) ** 5) ** -0.2,
  large: (a, t, far) => 1 + (0.12 + 0.3 * far) * sin(a * 3 + t * 0.42 + far * 1.6) + 0.1 * sin(a * 2 - t * 0.35),
  loose: (a, t, far) => 1 + 0.13 * sin(a * 2 + t * 0.6 + far * 1.6) + 0.1 * sin(a * 3 - t * 0.35 + far * 2) + 0.05 * sin(a * 5 + t * 0.7 + far * 1.4),
  wild: (a, t, far) => 1 + 0.26 * zig(a * 8 + t * 0.21) * (0.45 + 0.55 * max(0, sin(t * 0.8 - far * 3))),
};

const DRAWINGS: Record<Pillar, (g: Pen, s: Scene, t: number, near: boolean) => void> = {
  story(g, s, t, near) {
    const [sharp, flow, bounce] = s.line, folds = s.runtime / 10, last = 640, lit = ((t * 34) % (last + 170)) - 170;
    // Two lines, each the other's mirror: one behind the name, and one in front with a lit stretch running down it.
    cords(g, [false, true].map((front) => {
      const points: number[][] = [], side = front ? 1 : -1;
      for (let i = 0; i <= last; i++) {
        const u = i / last, a = u * folds * Math.PI + 0.4 + t * 0.06, reach = side * (101 + 9 * sin(u * 5 + s.runtime)), depth = side * cos(a);
        points.push([120 + (flow + bounce) * sin(a) * reach + sharp * zig(a) * reach + sin(t * 0.5 + u * 6) * 4, u * (LONG + 60) - 30 + (flow * 7 + bounce * 26) * depth, depth]);
      }
      const bright = (i: number) => min(1, max(0, (i - lit) / 35)) * min(1, max(0, (lit + 170 - i) / 35));
      return { points, width: 6.8, front, colour: (i) => (front && bright(i) ? mix(s.colours[0], s.dim, bright(i)) : s.dim) };
    }), near, true);
  },
  acting(g, s, t, near) {
    const [sharp, flow, bounce] = s.line, heavy: Cord[] = [], ways = [...s.acting].map((word) => RINGS[word]), calm = s.acting.has('still') || s.acting.has('deadpan');
    for (let k = 0; k < (s.acting.has('large') ? 45 : 29); k++) { // wide swings leave room at the edges
      const bold = k % 4 === 0;
      if (near && !bold) continue;
      const r = (9 + k * 7.6) * (calm ? 1 + 0.012 * sin(t * 0.7 - k * 0.3) : 1 + 0.05 * sin(t * 0.9 - k * 0.32)), points: number[][] = [];
      for (let i = 0; i <= 240; i++) {
        const a = (i / 240) * TAU, turn = t * 0.35 + k * 0.12;
        const q = r * (ways.length ? ways.reduce((sum, way) => sum + way(a, t, min(1, k / 29)), 0) / ways.length
          : 1 + flow * (0.14 * sin(a * 2 + turn) + 0.08 * sin(a * 3 - turn * 1.3)) + sharp * 0.3 * zig(a * 7 + sin(turn) * 0.6) + bounce * 0.24 * (sin(a * 2.5 + turn * 0.5) ** 2 - 0.4));
        points.push([120 + cos(a) * q * 0.95, 190 + sin(a) * q * 1.2, (k % 8 ? -1 : 1) * cos(a + 0.25 * sin(t * 0.2 + k))]); // each is bright on the other side from the last
      }
      if (bold) { heavy.push({ points, width: k ? 4.2 : 3, front: k % 8 === 0, colour: () => s.colours[0] }); continue; } // every other one in front
      g.beginPath();
      for (const [x, y] of points) g.lineTo(x, y);
      g.closePath();
      g.strokeStyle = mix(s.colours[1], GROUND, 0.62); g.lineWidth = 1.2; g.stroke();
    }
    cords(g, heavy, near, false); // rings never cross
  },
  staging(g, s, t, near) {
    // One layer of the set, from its ridge down past the name.
    const layer = (k: number, top: number, tall: number, colour: string, shift = 0) => {
      const left = sin((t + shift) * 0.25) * (2 + k * 2.4) - 12;
      g.beginPath(); g.moveTo(-20, 400);
      ridge(g, s, s.hills[k], left, 264 / s.hills[k].length, (v) => top - v * tall);
      g.lineTo(270, 400); g.closePath(); g.fillStyle = colour; g.fill();
    };
    // The nearest layers stand in front of the letters' feet, so the name is inside the set.
    if (near) { layer(2, FEET + 22, 46, s.dim, 4); layer(4, FEET + 34, 74, s.rest[0], 9); return; }
    const path = (t * 0.018 + 0.3) % 1;
    g.fillStyle = s.colours[0]; g.beginPath(); g.arc(20 + path * 200, 117 - sin(path * Math.PI) * 43, 21, 0, TAU); g.fill();
    [mix(s.dim, GROUND, 0.42), mix(s.dim, GROUND, 0.68), s.dim, s.rest[1], mix(s.rest[0], GROUND, 0.9)].forEach((colour, k) => layer(k, [289, 295, 308, 320, 329][k], [283, 277, 289, 308, 345][k], colour));
    dusk(g);
  },
  camera(g, s, t, near) {
    const { width: W } = SHEET, w = W * 0.94, h = w / s.frame, step = h + 10, left = (W - w) / 2;
    const every = s.shot ?? 16, at = t / every, n = floor(at), f = at - n;
    // A cut is a two-second slide at the end of each shot. With no published count, the strip glides instead.
    const v = max(0, ((f - 1 + 2 / every) * every) / 2), moved = s.shot ? v ** 3 * (v * (v * 6 - 15) + 10) : f;
    // One frame stands behind the name, and the brightest is the one above it.
    for (let k = -Math.ceil(FEET / step) - 1; k <= 2; k++) {
      const y = FEET + 34 - h + (k - moved) * step, u = 0.5 + 0.5 * sin(t * 0.16 + (n + k) * 1.7);
      if (y > 400 || y + h < 0) continue;
      // The nearest thing in the shot moves on with its frame. It is behind the name, and in front of the letters' feet alone: a strip that glides would cover them.
      const nearest = () => {
        const row = s.hills[3], roll = dice(5000 + (n + k + 50) * 311), tall = min(75, h * 0.8);
        roll();
        const x = left - 36 - roll() * 36 + u * 16, wide = (w * 1.5) / row.length;
        g.save(); g.beginPath(); g.rect(left, y, w, h); g.clip();
        g.beginPath(); g.moveTo(x, y + h);
        ridge(g, s, row, x, wide, (part) => max(y + h - 5 - part * tall, near ? FEET - 1 - part * 10 : 0));
        g.lineTo(x + wide * row.length, y + h); g.closePath(); g.fillStyle = [s.rest[0], s.rest[1], s.dim][(((n + k) % 3) + 3) % 3]; g.fill();
        g.restore();
      };
      if (near) { nearest(); continue; }
      shot(g, s, n + k, left, y, w, h, u); nearest();
      g.fillStyle = GROUND; g.globalAlpha = 0.1 + 0.62 * min(1, abs(k + 1 - moved)); g.fillRect(left - 1, y - 1, w + 2, h + 2); g.globalAlpha = 1;
    }
  },
  sound(g, s, t, near) {
    const [sharp, flow, bounce] = s.line, count = 44, told = s.sound.size > 0, has = (word: string) => s.sound.has(word), heavy: Cord[] = [];
    const still = has('unscored') || (s.music !== null && s.music < 0.25), own = ['pulse', 'pluck', 'groove', 'clash', 'unscored'].some(has);
    const level = has('build') ? 0.45 + 0.55 * (0.5 - 0.5 * cos((t * TAU) / 16)) : 0.85 + 0.15 * sin(t * 0.5), swing = !told ? 45 : still ? 5 : own ? 9 : has('quiet') ? 20 : 34;
    for (let i = -4; i < count; i++) { // from above the top of the screen
      const bold = i % 7 === 5;
      if (near && !bold) continue;
      const talks = has('voices') && (i * 5) % 7 < 4, music = !has('unscored') && (s.music === null || (i * 7) % 30 < 30 * s.music), on = music || talks;
      const a = i * 0.45 + t * 0.9, rung = past(t * 0.23 + past(i * 0.618)) * 4.3, points: number[][] = [];
      for (let x = -4; x <= 244; x += bold || told ? 1.5 : 2) {
        const p = x / 240;
        let d = 0;
        if (told && music) {
          if (has('clash')) d += sin(p * (9 + (i % 5) * 1.7) + t * (0.5 + (i % 3) * 0.13) + i * 1.3) * 7;
          else if (!own) d += sin(p * 9 + a * 0.6) * 6;
          if (has('pulse')) d += sin(p * 26) * 13 * sin(Math.PI * past(t * 0.36 - abs(p - 0.5) * 0.9 - i * 0.012)) ** 6; // one beat, from the middle outwards
          if (has('pluck')) d += sin(Math.PI * p * (2 + (((i % 3) + 3) % 3))) * Math.exp(-rung * 0.55) * 19 * cos(t * 6 + i); // a string that rings, and falls quiet
          if (has('groove')) { const q = p * 7 - t * 0.42 + floor(i / 2) * 0.5; d -= OFFBEAT[((floor(q) % 8) + 8) % 8] * sin(past(q) * Math.PI) ** 1.4 * 15; }
          if (has('quiet')) d *= 0.45;
          if (has('buzz')) d += sin(p * 110 + i * 2.1 + t * 3) * 2.2 * (0.6 + 0.4 * sin(p * 7 - t * 0.4 + i * 0.3));
        } else if (!told && on) d = flow * sin(p * 13 + a) * 8 + sharp * zig(p * 22 + a) * 7 - bounce * sin(p * 11 + a * 0.6) ** 2 * 9;
        if (talks) d += max(0, sin(p * 7 + i * 2.4 + t * 0.8 * (i % 2 ? 1 : -1))) ** 1.3 * sin(p * 74 + i * 3 + t * 3.2) * 7.5; // somebody says something, and somebody else
        // The bold ones move in the same way, only further, and cross the name.
        const turn = p * 15 + t * 0.45 + i;
        points.push([x, 30 + i * 11 + d * sin(p * Math.PI) * level * (bold ? (own && !still ? 2.6 : told ? 1 : 0.5) : 1) + (bold ? sin(turn) * swing : 0), cos(turn)]);
      }
      if (bold) { heavy.push({ points, width: 4.2, front: i % 14 === 5, colour: () => s.colours[0] }); continue; }
      g.beginPath();
      for (const [x, y] of points) g.lineTo(x, y);
      g.strokeStyle = on ? mix(talks && music ? s.colours[1] : s.colours[0], GROUND, 0.55) : mix(s.dim, GROUND, 0.4); g.lineWidth = on ? 1.4 : 1; g.stroke();
    }
    cords(g, heavy, near, true);
  },
};

/** `near` draws only what passes in front of the pillar's name. */
export function drawPillar(pillar: Pillar, g: Pen, s: Scene, t: number, near = false) {
  g.lineJoin = s.line[0] > 0.5 ? 'miter' : 'round';
  g.lineCap = s.line[0] > 0.5 ? 'butt' : 'round';
  DRAWINGS[pillar](g, s, t, near);
  wear(g, SHEET.width, LONG);
}

/** The colours of the people who disagree, in turn. Pale and dark follow each other, so that two next to one another are never alike. */
export const voiceTones = ({ dim, rest }: Scene) => [rest[0], mix(dim, GROUND, 0.72), mix(rest[1], GROUND, 0.42), mix(dim, GROUND, 0.3)];

/** The wave a question stands on: a deep shade of the first voice's colour, as deep as the band of a theme, with an edge in that colour. */
const askTones = (s: Scene) => { const [first] = voiceTones(s); return { edge: first, deep: mix(first, GROUND, 0.34) }; };
/**
 * One wave for each voice in the debate, in the colour it has below. They come in over each other from both sides, and the first voice is in front of the name.
 * With a `shore`, how far down the picture goes, the wave in front of the name is the one the question stands on. It ends there in a wave too, and nothing is
 * drawn below that, so the voices go away under it.
 */
export function drawDebate(g: Pen, s: Scene, voices: number, t: number, near = false, shore?: number) {
  const { width: W } = SHEET, tones = voiceTones(s), many = max(2, voices), low = shore === undefined ? 400 : min(400, shore - 24);
  for (let i = near ? 0 : many - 1; i >= 0; i--) {
    const way = i % 2 ? -1 : 1, top = i ? FEET - 18 - (i / (many - 1)) * 220 : FEET + 8, tall = i ? 15 + 5 * sin(i * 2.3) : 7;
    const crest = (x: number, lift: number) => top - lift + sin(x / 34 + way * t * 0.32 + i * 1.9) * tall + sin(x / 15 - way * t * 0.23 + i) * 2.4;
    const fill = (lift: number, colour: string) => { g.beginPath(); g.moveTo(-5, low); for (let x = -5; x <= W + 5; x += 4) g.lineTo(x, crest(x, lift)); g.lineTo(W + 5, low); g.closePath(); g.fillStyle = colour; g.fill(); };
    if (!i && shore !== undefined) {
      const { edge, deep } = askTones(s), foot = (x: number) => shore - 19 + sin(x / 36 - t * 0.3 + 2.2) * 4.5 + sin(x / 15 + t * 0.22) * 1.6;
      const band = (over: number, colour: string) => { g.beginPath(); for (let x = -5; x <= W + 5; x += 4) g.lineTo(x, crest(x, over)); for (let x = W + 5; x >= -5; x -= 4) g.lineTo(x, foot(x) + over); g.closePath(); g.fillStyle = colour; g.fill(); };
      band(12, mix(edge, GROUND, 0.45)); band(6, GROUND); band(0, deep);
      wear(g, W, LONG);
      g.save(); g.globalCompositeOperation = 'destination-over'; band(12, GROUND); g.restore(); // nothing shines through where it is worn
      return;
    }
    fill(12, mix(tones[i % 4], GROUND, 0.45)); fill(6, GROUND); fill(0, tones[i % 4]);
    if (!near && i === 1) dusk(g);
  }
  wear(g, W, LONG);
}
/** The same wave where a later question comes up the page. The first voice comes in over its foot. */
export const drawAsk = (g: Pen, W: number, H: number, t: number, s: Scene, index: number, lift: number) => { const { edge, deep } = askTones(s); drawVoice(g, W, H, t, deep, index, lift, edge); };
/** One voice on the page, a wave that comes in over the one before. `lift` is how far above its own place the picture starts. */
export function drawVoice(g: Pen, W: number, H: number, t: number, tone: string, index: number, lift: number, edge = tone) {
  const fill = (up: number, colour: string) => { g.beginPath(); g.moveTo(-5, H); for (let x = -5; x <= W + 5; x += 5) g.lineTo(x, lift - 6 - up + sin(x / 58 + t * 0.55 + index * 1.9) * 11 + sin(x / 23 - t * 0.4 + index) * 3); g.lineTo(W + 5, H); g.closePath(); g.fillStyle = colour; g.fill(); };
  if (tone !== GROUND) { fill(20, mix(edge, GROUND, 0.45)); fill(10, GROUND); }
  fill(0, tone);
  wear(g, W, H, 128);
}

export interface Piece { minutes: number; colour: string }

/** A leaf of the open book, from its spine outwards. `a` runs from -1, lying flat on the left, to 1 on the right. */
function leaf(a: number): number[][] {
  const points: number[][] = [], steps = 22, long = 372 / steps;
  let x = SHEET.width / 2 + a * 5, y = FEET + 46;
  for (let i = 0; i <= steps; i++) { points.push([x, y]); const lean = a * 1.42 * (0.3 + (0.95 * i) / steps); x += sin(lean) * long; y -= cos(lean) * long; }
  return points;
}
/** The first page of the tour: the ribbons of the app with nothing yet on them. `room` is how far down they may go. */
export function drawTitles(g: Pen, t: number, colours: string[], room: number) {
  g.lineCap = 'butt'; g.lineJoin = 'round';
  ([[0.3, 40, 26, 0.1, 0], [0.5, 30, 15, -0.1, 2], [0.88, 26, 20, -0.13, 1]] as const).forEach(([down, deep, wide, lean, lag], i) => {
    const points: number[][] = [];
    for (let x = -10; x <= 400; x += 5) points.push([x, room * down + sin(x * 0.014 + t * 0.6 + lag) * deep + x * lean]);
    stroke(g, points, wide + 8, GROUND); stroke(g, points, wide, colours[i]);
  });
  wear(g, 390, room, 128);
}

/** The evening before a film is known: a moon that tilts a little. */
export function drawMoon(g: Pen, t: number, colour: string, room: number) {
  const R = min(105, room * 0.3), points: number[][] = [], lean = -0.5 + sin(t * 0.5) * 0.09;
  for (let i = 0; i <= 60; i++) { const a = Math.PI / 2 + (i / 60) * Math.PI; points.push([cos(a) * R, sin(a) * R]); }
  for (let i = 60; i >= 0; i--) { const a = Math.PI / 2 + (i / 60) * Math.PI; points.push([cos(a) * R * 0.45, sin(a) * R]); }
  g.save(); g.translate(195 + R * 0.35, room * 0.5); g.rotate(lean);
  g.beginPath(); for (const [x, y] of points) g.lineTo(x, y); g.closePath(); g.fillStyle = colour; g.fill();
  g.restore();
  wear(g, 390, room, 128);
}

/** Settings: three ribbons right across, each with a bead that rests somewhere along it and now and then moves on. It is as wide as the pictures of the Guide. */
export function drawSliders(g: Pen, t: number, colours: string[]) {
  const soft = (v: number) => { const p = max(0, min(1, v)); return p * p * (3 - 2 * p); };
  g.lineCap = 'butt'; g.lineJoin = 'round';
  ([[84, 0.28, 0.7], [160, 0.72, 0.3], [236, 0.44, 0.8]] as const).forEach(([y, rest, next], i) => {
    const u = (t + i * 4.3) % 13, there = soft((u - 2) / 2.4) - soft((u - 8.5) / 2.4), x = 390 * (rest + (next - rest) * there), colour = colours[i % colours.length];
    const at = (q: number) => y + sin(q * 0.012 + t * 0.5 + i * 2) * 7, points: number[][] = [];
    for (let q = -10; q <= 400; q += 5) points.push([q, at(q)]);
    stroke(g, points, 14, colour);
    for (const [size, tone] of [[34, GROUND], [26, colour]] as const) { g.beginPath(); g.arc(x, at(x), size, 0, TAU); g.fillStyle = tone; g.fill(); }
  });
  wear(g, 390, 424, 128);
}

/**
 * An open book: one leaf for every minute there is to read, and one block of leaves for each piece, in the order of the page and the colour of its
 * kind. The leaves sway a little. In front of the name's feet lies the near edge of the same blocks.
 */
export function drawReading(g: Pen, pieces: Piece[], t: number, near = false) {
  const { width: W } = SHEET, all = pieces.reduce((sum, { minutes }) => sum + minutes, 0), shape = (points: number[][], colour: string) => { g.beginPath(); for (const [x, y] of points) g.lineTo(x, y); g.closePath(); g.fillStyle = colour; g.fill(); };
  if (!all) return;
  if (near) {
    // Seen from its near edge, the book rises to both sides of its spine.
    const edge = (down: number) => Array.from({ length: 63 }, (_, i) => { const x = i * 4 - 4, u = min(1, abs(x - W / 2) / 74); return [x, FEET + 12 + down - 15 * sin(u * 1.9) * u + sin(t * 0.5 + x / 50) * 1.2]; });
    let down = 0;
    shape([...edge(-4), [W + 5, 420], [-5, 420]], GROUND);
    for (const { minutes, colour } of pieces) { shape([...edge(down), [W + 5, 420], [-5, 420]], colour); down += max(5, (46 * minutes) / all); shape([...edge(down - 1.6), [W + 5, 420], [-5, 420]], GROUND); }
    wear(g, W, LONG);
    return;
  }
  const sway = (a: number) => a + 0.022 * sin(t * 0.45 + a * 3) * (1 - a * a), space = min(0.03, 0.2 / pieces.length), each = (2 - space * (pieces.length - 1)) / all;
  let a = -1;
  for (const { minutes, colour } of pieces) {
    for (let m = 0; m < minutes; m++) { shape([...leaf(sway(a)), ...leaf(sway(a + each)).reverse()], mix(colour, GROUND, m % 2 ? 0.8 : 1)); a += each; }
    a += space;
  }
  dusk(g);
  wear(g, W, LONG);
}

/**
 * One line for each film, oldest from the left, in the colour of its poster. They come in from all over, pass the name together and leave as one.
 * The line of the film the page is about, `own`, is in front of the name, and all others are behind it. It crosses the
 * foot of the first letter, at `gap`, so that every letter can be read. `come` is how far they have run in.
 */
export function drawLineage(g: Pen, colours: string[], own: number, gap: number, come: number, t: number, near = false) {
  const n = colours.length, thin = n < 6 ? 5 : 4, last = 6 + come * (LONG - 100);
  const ease = (v: number) => { const k = max(0, min(1, v)); return k * k * (3 - 2 * k); };
  const line = (i: number) => {
    const wide = i === own ? 10 : thin, from = ((i + 0.5) / n) * 320 - 40, mid = i === own ? gap : 58 + ((i * 0.618) % 1) * 128, points: number[][] = [];
    for (let y = -6; y <= last; y += 4) {
      const a = ease(y / 203), b = ease((y - (i === own ? 298 : 255)) / (i === own ? 54 : 83)), x = from + (mid - from) * a, sway = i === own ? 10 * (1 - ease((y - 150) / 92)) : 10 * (1 - b) + 1.2;
      points.push([x + (215 + (i - (n - 1) / 2) * 1.2 - x) * b + sin(y * 0.034 + t * 0.4 + i * 1.7) * sway, y]);
    }
    if (points.length < 2) return;
    g.lineCap = g.lineJoin = 'round';
    if (!near) stroke(g, points, wide + 4.4, GROUND); // over the letters an edge would take too much of them
    stroke(g, points, wide, i === own ? colours[i] : mix(colours[i], GROUND, 0.62)); // the others stand back
  };
  if (!near) for (let i = 0; i < n; i++) if (i !== own) line(i);
  if (n) line(own);
  wear(g, SHEET.width, LONG);
}

/** How long each word is. The pictures of his notes are made of these, never of the words. */
export const lengthsOf = (text: string) => text.split(/\s+/).filter(Boolean).slice(0, 300).map((word) => word.length);
/** A written line: one slab for each word, as long as the word. It runs off both sides and sways as one. With no words it is a ruled line. */
function slabs(g: Pen, W: number, y: number, tall: number, lengths: number[], row: number, t: number, colour: string) {
  g.fillStyle = colour;
  if (!lengths.length) { g.fillRect(-5, y + tall * 0.8, W + 10, tall * 0.13); return; }
  let i = row * 3;
  for (let x = -tall * (4 + ((row * 4.7) % 6)) + sin(t * 0.22 + row * 1.9) * tall; x < W + 5;) {
    const long = lengths[i++ % lengths.length] * tall * 0.62;
    g.beginPath(); g.roundRect(x, y, long, tall, tall * 0.2); g.fill();
    x += long + tall * 0.72;
  }
}
/** His notes on a film as written lines, one note after the other, each in its own colour and over again until the picture is full. One line is in front of the name's feet. */
export function drawNotes(g: Pen, s: Scene, notes: number[][], t: number, near = false) {
  const { width: W } = SHEET, many = max(1, notes.length), line = (row: number, y: number, deep: number) => slabs(g, W, y, 9.2, notes[row % many] ?? [], row, t, mix(s.colours[(notes.length ? row % many : row) % 3], GROUND, deep));
  if (near) line(0, notes.length ? FEET - 7 : FEET - 2, 1);
  else for (let row = 0; row < 15; row++) line(row, 4 + row * 19, [1, 0.62, 0.36][(row + (row % many)) % 3] * (row > 10 ? 0.6 : 1));
  wear(g, W, LONG);
}
/** Single written lines on a page, each at its height and in its colour. */
export function drawWords(g: Pen, W: number, H: number, t: number, lengths: number[], lines: [y: number, colour: string][], tall: number) {
  lines.forEach(([y, colour], row) => slabs(g, W, y, tall, lengths, row, t, colour));
  wear(g, W, H, 128);
}

/** The part of one long written line that is over a kept line. It is whole at both ends, and the next part goes on from it. All parts sway together. */
export function drawRun(g: Pen, W: number, H: number, t: number, lengths: number[], colour: string) {
  const sway = sin(t * 0.35) * 5, end = W - 15 + sway;
  g.fillStyle = colour;
  for (let x = 8 + sway, i = 0; lengths.length && x < end;) {
    const long = min(lengths[i++ % lengths.length] * 5.6, end - x);
    if (long > 4) { g.beginPath(); g.roundRect(x, 3, long, 9, 2); g.fill(); }
    x += long + 6.5;
  }
  wear(g, W, H, 128);
}
/** A ribbon across the page with a bead for each thing to choose from. `full` says how full each bead is: from the middle, or for a score from the `side`, so that half of it can be read. */
export function drawStops(g: Pen, W: number, H: number, t: number, colour: string, full: number[], side = false) {
  const y = (x: number) => 26 + sin(x / 70 + t * 0.4) * 4, points: number[][] = [];
  for (let x = -10; x < W + 10; x += 5) points.push([x, y(x)]);
  g.lineCap = 'butt'; g.lineJoin = 'round';
  stroke(g, points, 8, colour);
  full.forEach((part, i) => {
    const x = ((i + 0.5) * W) / full.length;
    for (const [size, tone] of [[17, GROUND], [12, colour], [side ? 8.5 : 8.5 * (1 - part), GROUND]] as const) if (size > 0.2) { g.beginPath(); g.arc(x, y(x), size, 0, TAU); g.fillStyle = tone; g.fill(); }
    if (side && part > 0.01) { g.save(); g.beginPath(); g.rect(x - 12, y(x) - 13, 24 * part, 26); g.clip(); g.beginPath(); g.arc(x, y(x), 12, 0, TAU); g.fillStyle = colour; g.fill(); g.restore(); }
  });
  wear(g, W, H, 128);
}

export type Bead = 'none' | 'open' | 'waiting';
export interface Ribbon { colour: string; people: number; beads: Bead[] }
/** Where the five pillars sit, from the top of the weave, and where it ends. On a film's page they move down to make room for the credits. */
export const WEAVE_ROWS = [92, 174, 256, 338, 420];
export const WEAVE_END = 478;
// Places from the right edge at the top and at each pillar.
const LANES: Record<number, number[][]> = {
  2: [[82, 82, 34, 82, 34, 82], [34, 34, 82, 34, 82, 34]],
  3: [[94, 94, 30, 62, 94, 30], [62, 62, 94, 30, 62, 94], [30, 30, 62, 94, 30, 62]],
};

/** How wide a ribbon is, by how many people raise its theme. */
export const widthOf = (people: number) => 2.2 * max(2, min(5, people));
/** The height of a theme's band under the weave. */
export const BAND = 64;
/** The places the ribbons leave the weave by, from the right edge. */
const EXITS = [94, 62, 30];
function stroke(g: Pen, points: number[][], width: number, colour: string | CanvasGradient) {
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.strokeStyle = colour; g.lineWidth = width; g.stroke();
}
/** Ribbons come in from the left, under the title, and turn down to the first pillar. */
function entry(k: number, x: number, W: number, t: number): number[][] {
  const right = W - x, y0 = 12 + (right - 30) * 0.42;
  return Array.from({ length: 61 }, (_, n) => {
    const u = n / 60, v = 1 - u, bend = 3 * v * v * u + 3 * v * u * u, sway = sin(Math.PI * u) ** 2 * 6;
    return [-20 * v ** 3 + x * (bend + u ** 3) + sin(t * 0.7 + k) * sway * u, y0 * (v ** 3 + bend) + WEAVE_ROWS[0] * u ** 3 + sin(t * 0.8 + u * 7 + k * 2.1) * sway * v];
  });
}

/** A word at the foot of a film's page: where it ends, how far down it is, and how full its bead is, from 0 to 1. */
export interface End { x: number; y: number; full: number }
const TURN = 38; // px, how wide a ribbon turns
/**
 * The ribbons that turn at the foot of a film's page, and each end at a word: Tonight, Watchlist, or Watched. `from` is where each one starts,
 * which is the bead of its theme. Without a pack they come in under the title. The first ribbon always has the first word and the last ribbon
 * the last one, so no word changes its colour. With two ribbons the first divides. One that has no word ends at its theme, or sinks away.
 */
export function drawFoot(g: Pen, W: number, H: number, t: number, ribbons: { colour: string; width: number }[], ends: End[], from: number[] | null) {
  if (!ends.length) return;
  const last = ribbons.length - 1, soft = (v: number) => { const p = max(0, min(1, v)); return p * p * (3 - 2 * p); };
  const lane = (k: number) => W - EXITS[EXITS.length - ribbons.length + k], of = ends.map((_, i) => (!i ? 0 : i === ends.length - 1 ? last : min(1, last - 1)));
  g.lineCap = 'butt'; g.lineJoin = 'round';
  const down = (k: number, to: number) => {
    const start = from ? from[k] : WEAVE_ROWS[0], points = from ? [] : entry(k, lane(k), W, t);
    for (let y = start; y < to; y += 4) points.push([lane(k) + sin(t * 0.8 + y * 0.013 + k * 2.1) * 6 * soft((y - start) / 90) * soft((to - y) / 90), y]);
    return points;
  };
  if (!from) ribbons.forEach(({ colour, width }, k) => {
    if (of.includes(k)) return;
    const points = down(k, WEAVE_END), fade = g.createLinearGradient(0, WEAVE_END - 60, 0, WEAVE_END);
    fade.addColorStop(0, colour); fade.addColorStop(1, `${colour}00`);
    g.beginPath(); for (const [x, y] of points) g.lineTo(x, y);
    g.strokeStyle = fade; g.lineWidth = width; g.stroke();
  });
  ends.forEach(({ x: word, y, full }, i) => {
    const k = of[i], { colour, width } = ribbons[k], x = lane(k) - TURN, end = min(word + 24, x - 6), points = down(k, y - TURN);
    for (let n = 0; n <= 12; n++) { const a = (n / 12) * (Math.PI / 2); points.push([x + cos(a) * TURN, y - TURN + sin(a) * TURN]); }
    for (let at = x; at > end; at -= 4) points.push([at, y + sin(Math.PI * ((x - at) / (x - end))) ** 2 * sin(t * 0.8 + at * 0.02 + k) * 3]);
    points.push([end, y]);
    stroke(g, points, width, colour);
    for (const [size, tone] of [[15, GROUND], [11, colour], [8 * (1 - full), GROUND]] as const) if (size > 0.2) { g.beginPath(); g.arc(end, y, size, 0, TAU); g.fillStyle = tone; g.fill(); }
  });
  wear(g, W, H, 128);
}

/** Three ribbons that come in under the name and weave past a bead at each of `ys`, one for each name beside them. After the last they fade out. */
export function drawKnots(g: Pen, W: number, H: number, t: number, colours: string[], ys: number[]) {
  if (!ys.length) return;
  const many = colours.length, width = [9, 7, 9], [first, end] = [ys[0], ys.at(-1)!], off = 70;
  // At each bead the ribbons have changed places by one. The one farthest in carries the bead.
  const lane = (k: number, row: number) => W - 30 - 32 * ((k + row) % many);
  const across = (k: number, row: number, u: number) => lane(k, row) + (lane(k, row + 1) - lane(k, row)) * u * u * (3 - 2 * u) + sin(Math.PI * u) ** 2 * sin(t * 0.8 + row * 1.3 + k * 2.1) * 6;
  const down = (k: number, row: number) => { const [from, to] = [ys[row], ys[row + 1]], n = Math.ceil((to - from) / 4); return Array.from({ length: n + 1 }, (_, i) => [across(k, row, i / n), from + (to - from) * (i / n)]); };
  const lay = (k: number, line: number[][]) => { stroke(g, line, width[k] + 6, GROUND); stroke(g, line, width[k], colours[k]); };
  g.lineCap = 'butt'; g.lineJoin = 'round';
  for (let k = many - 1; k >= 0; k--) lay(k, [...entry(many - 1 - k, lane(k, 0), W, t).filter(([, y]) => y < first), [lane(k, 0), first + 1]]);
  for (let row = 0; row < ys.length - 1; row++) for (let q = 0; q < many; q++) lay((q + row) % many, down((q + row) % many, row));
  for (let k = 0; k < many; k++) lay(k, [[lane(k, ys.length - 1), end - 1], [lane(k, ys.length - 1), end + off]]);
  const fade = g.createLinearGradient(0, end + 10, 0, end + off);
  fade.addColorStop(0, '#0000'); fade.addColorStop(1, '#000');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = fade; g.fillRect(0, end + 10, W, off + 10); g.globalCompositeOperation = 'source-over';
  ys.forEach((y, row) => {
    const k = colours.findIndex((_, n) => (n + row) % many === many - 1);
    for (const [r, colour] of [[15, GROUND], [11.5 + sin(t * 1.2 + row) * 0.8, colours[k]]] as const) { g.beginPath(); g.arc(lane(k, row), y, r, 0, TAU); g.fillStyle = colour; g.fill(); }
  });
  wear(g, W, H, 128);
}

/** What there is to read: a ribbon down the right side, with a bead beside each piece. A bead fills from below, half for later and whole once read. Without one `colour`, each stretch has that of the bead it leads to. */
export function drawMarks(g: Pen, W: number, H: number, t: number, colour: string | null, beads: { y: number; full: number; colour: string }[]) {
  if (!beads.length) return;
  const x = (y: number) => W - 40 + sin(y / 88 + t * 0.35) * 5, run = (from: number, to: number) => { const points: number[][] = []; for (let y = from; y < to; y += 5) points.push([x(y), y]); return [...points, [x(to), to]]; };
  const parts = colour ? [{ points: run(-10, beads.at(-1)!.y), colour }] : beads.map((bead, i) => ({ points: run(i ? beads[i - 1].y : -10, bead.y), colour: bead.colour }));
  g.lineCap = 'butt'; g.lineJoin = 'round';
  for (const one of parts) { stroke(g, one.points, 17, GROUND); stroke(g, one.points, 9, one.colour); }
  for (const { y, full, colour: own } of beads) {
    const dot = (size: number, tone: string) => { g.beginPath(); g.arc(x(y), y, size, 0, TAU); g.fillStyle = tone; g.fill(); };
    dot(18, GROUND); dot(13, own); dot(9.6, GROUND);
    if (full > 0.02) { g.save(); g.beginPath(); g.rect(x(y) - 14, y + 13 - 26 * full, 28, 30); g.clip(); dot(13, own); g.restore(); }
  }
  wear(g, W, H, 128);
}

/** One evening in the Notebook: a ribbon down behind its poster, from `start` to `end`. Below a bead it goes on in the colour of the evening before. `from` is how far down the whole ribbon it is. */
export function drawStem(g: Pen, H: number, t: number, colour: string, before: string, beads: { x: number; y: number; colour: string; open: boolean }[], start = 0, end = H, from = 0) {
  const x = (y: number) => 49 + sin((from + y) / 88 + t * 0.35) * 3, turn = beads[0]?.y ?? end;
  const run = (a: number, b: number, tone: string) => { if (b <= a) return; const points: number[][] = []; for (let y = a; y < b; y += 5) points.push([x(y), y]); stroke(g, [...points, [x(b), b]], 9, tone); };
  g.lineCap = 'butt'; g.lineJoin = 'round';
  run(start, turn, colour); run(turn, end, before);
  for (const { y, colour: own, open } of beads) for (const [size, tone] of open ? [[18, GROUND], [13, own], [9.6, GROUND]] as const : [[14, GROUND], [9, own]] as const) { g.beginPath(); g.arc(x(y), y, size, 0, TAU); g.fillStyle = tone; g.fill(); }
  wear(g, 98, H, 128);
}

/** The end of a theme's ribbon: down the left, behind the words `Also in` whose middle is at `words`, round at the edge of the page, and back over a bead for each film. It is darker where the words are. */
export function drawHung(g: Pen, W: number, H: number, t: number, colour: string, ground: string, words: number, ends: { x: number; y: number }[]) {
  if (!ends.length) return;
  const beads = [...ends].sort((a, b) => b.x - a.x), [first] = beads, x = 34, edge = W - 10, points: number[][] = [[x, 0]];
  const bend = (b: number[], c: number[], d: number[]) => { const a = points.at(-1)!; for (let i = 1; i <= 24; i++) { const u = i / 24, v = 1 - u; points.push([0, 1].map((k) => v * v * v * a[k] + 3 * v * v * u * b[k] + 3 * v * u * u * c[k] + u * u * u * d[k])); } };
  const sway = sin(t * 0.5) * 3;
  points.push([x, words - 41]);
  bend([x, words + 15], [W * 0.23, words + 15], [W * 0.43, words + 9 + sway / 2]);
  bend([W * 0.66, words + 3 + sway / 2], [edge, words - 27], [edge, words + 35]);
  bend([edge, first.y - 6], [first.x + 0.7 * (edge - first.x), first.y], [first.x, first.y]);
  beads.slice(1).forEach((b, i) => { const a = beads[i], half = (a.x - b.x) / 2, own = sin(t * 0.5 + i * 2) * 3; bend([a.x - half, a.y + own], [b.x + half, b.y + own], [b.x, b.y]); });
  const dot = (size: number) => { for (const b of beads) { g.beginPath(); g.arc(b.x, b.y, size, 0, TAU); g.fillStyle = colour; g.fill(); } };
  const tone = g.createLinearGradient(0, words - 51, 0, words + 71), deep = mix(colour, ground, 0.4);
  for (const [at, shade] of [[0, colour], [0.3, deep], [0.74, deep], [1, colour]] as const) tone.addColorStop(at, shade);
  g.lineCap = 'butt'; g.lineJoin = 'round';
  stroke(g, points, 10, tone);
  g.globalCompositeOperation = 'destination-out'; dot(17); g.globalCompositeOperation = 'source-over';
  dot(12);
  wear(g, W, H, 128);
}

/** `filled` runs from 0 to 1 as the beads that waited for the film open. `rows` is where the pillars sit, and `last` where the weave ends. */
export function drawWeave(g: Pen, W: number, H: number, t: number, ribbons: Ribbon[], filled: number, rows = WEAVE_ROWS, last = WEAVE_END) {
  const ys = [0, ...rows, last], exits = EXITS.slice(-ribbons.length);
  const lanes = ribbons.map((_, k) => [...LANES[ribbons.length][k], exits[k]].map((right) => W - right));
  // Both the lane and the sway are level where two stretches meet, so a ribbon never bends sharply there.
  const at = (k: number, i: number, y: number) => {
    const u = (y - ys[i]) / (ys[i + 1] - ys[i]);
    return lanes[k][i] + (lanes[k][i + 1] - lanes[k][i]) * u * u * (3 - 2 * u) + sin(Math.PI * u) ** 2 * sin(t * 0.8 + i * 1.3 + k * 2.1) * 6;
  };
  const enter = (k: number, width: number, colour: string) => stroke(g, entry(k, lanes[k][1], W, t), width, colour);
  const strand = (k: number, i: number, from: number, to: number, width: number, colour: string) => {
    g.beginPath();
    for (let y = from; y < to + 4; y += 4) g.lineTo(at(k, i, min(y, to)), min(y, to));
    g.strokeStyle = colour; g.lineWidth = width; g.stroke();
  };
  g.lineCap = 'butt'; g.lineJoin = 'round';
  for (let i = 0; i < ys.length - 1; i++) for (let q = 0; q < ribbons.length; q++) {
    const k = (q + i) % ribbons.length, { colour, people } = ribbons[k], width = widthOf(people);
    if (!i) { enter(k, width + 6, GROUND); enter(k, width, colour); continue; }
    strand(k, i, ys[i], ys[i + 1], width + 6, GROUND);
    strand(k, i, max(ys[0], ys[i] - 1), min(H, ys[i + 1] + 1), width, colour);
  }
  // Below the weave each ribbon runs on through the bands, and ends at its own theme.
  if (H > last) ribbons.forEach(({ colour, people }, k) => {
    const end = last + BAND * (k + 0.5), x = lanes[k][6];
    g.beginPath();
    for (let y = last - 1; y <= end; y += 3) { const u = max(0, (y - last) / (end - last)); g.lineTo(x + sin(Math.PI * u) ** 2 * sin(t * 0.8 + y * 0.012 + k * 2.1) * 5, y); }
    g.lineTo(x, end);
    g.strokeStyle = colour; g.lineWidth = widthOf(people); g.stroke();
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
  wear(g, W, H, 128);
}

/** How one theme's threads run. */
export interface Twist { kind: 0 | 1 | 2 | 3; turns: number; hand: 1 | -1; waist: number; lean: number; phase: number }

/** The same film and theme always give the same weave, and themes next to each other in a film never share a kind. */
export function twistOf(film: string, theme: string, index: number): Twist {
  let state = seed(`${film}/${theme}`);
  const next = () => { state = (state + 0x6d2b79f5) >>> 0; let x = state; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 2 ** 32; };
  return {
    kind: ((seed(film) + index) % 4) as Twist['kind'],
    turns: 0.8 + next() * 0.45, hand: next() < 0.5 ? 1 : -1, waist: 0.3 + next() * 0.45, lean: (next() - 0.5) * 44, phase: next() * TAU,
  };
}

/** One thread for each person who raises the theme. The film's genres shape the turn, as in the story. `near` draws only the side facing us, to pass in front of the name. */
/** Where the lines of a theme come to the page's name: how far down they begin to change, and where they have. */
const NAMED = [235, 312];
export function drawTheme(g: Pen, s: Scene, colour: string, ground: string, people: number, twist: Twist, t: number, near = false) {
  const { width: W, height: H } = SHEET, count = max(3, min(9, people)), steps = 96, last = LONG / H;
  const [sharp, flow, bounce] = s.line, parts: { depth: number; line: number[]; thick: number }[] = [];
  const { kind, turns, hand, waist, lean, phase } = twist;
  const wave = (a: number) => (flow + bounce) * sin(a) + sharp * zig(a);
  const point = (n: number, u: number) => {
    const own = (n / count) * TAU, away = min(1, Math.abs(u - waist) / 0.45), open = away * away * (3 - 2 * away);
    let x, depth;
    if (kind === 0) { // a rope that twists together towards its foot
      const a = own + phase + hand * (u * 7.5 * turns + t * 0.22);
      const foot = min(1, u); x = (14 + 96 * (1 - foot * foot * (3 - 2 * foot))) * wave(a); depth = cos(a);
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
    return [W / 2 + x + lean * (min(1, u) - 0.5) + sin(t * 0.4 + u * 4) * 5, u * H, depth];
  };
  for (let n = 0; n < count; n++) for (let i = 0; i < steps; i++) {
    const [x, y, depth] = point(n, (i / steps) * last), [x2, y2] = point(n, ((i + 1) / steps) * last);
    parts.push({ depth, line: [x, y, x2, y2], thick: 6 + depth * 2.4 });
  }
  // Where the lines pass the name, pale ones are darker, so that its letters stand out from them.
  let calm = 1;
  while (contrast(mix(colour, ground, calm), LETTERS) < 2.6 && calm > 0.3) calm -= 0.02;
  const by = (y: number) => { const u = max(0, min(1, (y - NAMED[0]) / (NAMED[1] - NAMED[0]))); return 1 - (1 - calm) * u * u * (3 - 2 * u); };
  g.lineCap = 'round';
  for (const { depth, line: [x, y, x2, y2], thick } of parts.sort((a, b) => a.depth - b.depth)) {
    if (near && depth < 0.45) continue; // only the nearest, so the name can still be read
    g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2);
    g.strokeStyle = mix(colour, ground, (0.42 + 0.29 * (depth + 1)) * by(y)); g.lineWidth = thick; g.stroke();
  }
  wear(g, W, LONG, 128, ground);
}

/** Who a page is about by what they do: the five pillars, and two kinds of work that belong to none. The same words as `Work` in people.ts. */
type Craft = Pillar | 'editing' | 'directing';
/** The sheet a person's picture is drawn on, 390 wide. `FOOT` is where it has faded out, just above the name. */
export const PERSON = { width: 390, foot: 345 };
/** Where the photo lies on it: x, y, width and height, and how far down the photo the part that is shown begins. */
const PHOTO: Record<Craft, number[]> = {
  acting: [107, 68, 176, 216, 0.06], camera: [6, 59, 249, 280, 0], sound: [65, 34, 260, 290, 0], story: [92, 56, 206, 330, 0],
  staging: [90, 22, 210, 270, 0], editing: [102, 54, 256, 250, 0], directing: [107, 92, 176, 300, 0],
};
const part = (k: number) => max(0, min(1, k));
const soft = (k: number) => { const v = part(k); return v * v * v * (v * (v * 6 - 15) + 10); };
/** A colour stop at every step, so that a soft edge has no corner in it. */
function shade(fill: CanvasGradient, at: (k: number) => number) {
  for (let i = 0; i <= 14; i++) fill.addColorStop(i / 14, `rgba(0, 0, 0, ${part(at(i / 14)).toFixed(3)})`);
  return fill;
}

/** A line without corners: it bends through the middle of each piece. */
function flow(g: Pen, points: number[][], width: number, colour: string) {
  g.beginPath(); g.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length - 1; i++) g.quadraticCurveTo(points[i][0], points[i][1], (points[i][0] + points[i + 1][0]) / 2, (points[i][1] + points[i + 1][1]) / 2);
  g.lineTo(points.at(-1)![0], points.at(-1)![1]);
  g.strokeStyle = colour; g.lineWidth = width; g.stroke();
}
function oval(g: Pen, rx: number, ry: number, i: number, t: number, colour: string, width: number) {
  const points = [];
  for (let a = 0; a <= TAU + 0.05; a += 0.06) {
    const k = 1 + (sin(a * 2 + t * 0.22 + i * 0.35) * 0.035 + sin(a * 3 - t * 0.17 + i * 0.5) * 0.03) * min(1, i / 3 + 0.25);
    points.push([195 + cos(a) * rx * k, 176 + sin(a) * ry * k]);
  }
  flow(g, points, width, colour);
}
function view(g: Pen, x: number, y: number, w: number, h: number, c: string, i: number, t: number) {
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = mix(c, GROUND, 0.3); g.fillRect(x, y, w, h);
  g.fillStyle = c; g.beginPath(); g.arc(x + w * (0.2 + (i * 0.31) % 0.6) + sin(t * 0.2 + i) * 4, y + h * 0.42, h * 0.2, 0, TAU); g.fill();
  g.fillStyle = mix(c, GROUND, 0.68); g.beginPath(); g.moveTo(x, y + h);
  for (let k = 0; k <= w; k += 4) g.lineTo(x + k, y + h * 0.72 - sin((k / w) * 5 + i * 1.9 + t * 0.1) * h * 0.16);
  g.lineTo(x + w, y + h); g.fill();
  g.restore();
}
function terrace(g: Pen, y: number, high: number, i: number, t: number, colour: string) {
  const wide = 30, slip = t * (1.2 + i * 0.25);
  g.fillStyle = colour; g.beginPath(); g.moveTo(-1, 560);
  for (let x = -wide + ((slip + i * 17) % wide); x < 390 + wide; x += wide) {
    const n = Math.round((x - slip) / wide), up = sin(n * 0.9 + i * 1.7) * high + sin(n * 0.37 + i) * high * 0.8;
    g.lineTo(x, y - up); g.lineTo(x + wide, y - up);
  }
  g.lineTo(391, 560); g.closePath(); g.fill();
}
const LEAN = 0.32; // how far a cut leans
function cutFilm(g: Pen, y: number, h: number, i: number, t: number, colour: string) {
  let x = -((i * 71) % 130) - 20 + sin(t * 0.22 + i) * 12;
  for (let k = i; x < 410; k++) {
    const long = 74 + ((k * 61) % 150), lean = h * LEAN;
    g.fillStyle = k % 3 === 1 ? mix(colour, GROUND, 0.42) : colour;
    g.beginPath(); g.moveTo(x + lean, y); g.lineTo(x + long + lean, y); g.lineTo(x + long, y + h); g.lineTo(x, y + h); g.fill();
    x += long + 5;
  }
}
const STRIPS = [30, 14, 44, 20, 36, 12, 52, 24];
/** The rows of cut film from the top of the screen down. Rows 2 to 8 are those the photo lies across. */
function eachStrip(from: number, draw: (y: number, h: number, i: number) => void) {
  let up = 0;
  for (let i = -1; up > from; i--) { const h = STRIPS[(i + 80) % 8]; up -= h + 5; draw(up, h, i + 80); }
  for (let y = 0, i = 0; y < 400; i++) { const h = STRIPS[i % 8]; draw(y, h, i); y += h + 5; }
}
const across = (draw: (y: number, h: number, i: number) => void) => eachStrip(0, (y, h, i) => { if (i > 1 && i < 9) draw(y, h, i); });
const wave = (x: number, t: number, k: number) => sin(x / 47 + t * 0.5) * 12 + sin(x / 21 - t * 0.35) * 5 * k;
function coil(g: Pen, i: number, y: number, t: number, colour: string, front: boolean) {
  const points = [], from = front ? 0 : Math.PI;
  for (let a = from; a <= from + Math.PI + 0.01; a += 0.06) points.push([195 + cos(a) * (150 + sin(t * 0.3 + i * 0.7) * 9), y + sin(a) * 20 + cos(a) * 9]);
  flow(g, points, front ? 11 : 8, front ? colour : mix(colour, GROUND, 0.55));
}
const COILS = [44, 68, 262, 286, 310, 334, 358, 382];

export interface Portrait {
  work: Craft;
  /** One for each of their films, in order. */
  colours: string[];
  /** They also wrote it, and the arches are in words. */
  wrote?: boolean;
  /** Their photo, or null when there is none. */
  face: CanvasImageSource | null;
  /** How much of the photo the picture has taken back, from 0 to 1. */
  gone: number;
  /** How far above the sheet the screen goes on, behind the clock. */
  up: number;
}
/** Spare canvases, kept so that none is made on every frame. */
const spare = new Map<string, HTMLCanvasElement>();
function sheet(name: string, width: number, height: number): Pen {
  let c = spare.get(name);
  if (!c) { c = document.createElement('canvas'); spare.set(name, c); }
  const g = c.getContext('2d')!;
  // Emptied, not made again: that would cost a phone a new canvas on every frame.
  if (c.width !== width || c.height !== height) { c.width = width; c.height = height; } else { g.resetTransform(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.clearRect(0, 0, width, height); }
  return g;
}

/** Where the photo still is. It leaves the way the picture round it runs. */
function remains(work: Craft, gone: number, t: number, wide = false): HTMLCanvasElement {
  const g = sheet('mask', 780, 900), p = gone;
  g.scale(2, 2);
  if (work === 'acting') {
    const edge = 1.7 * (1 - part((p - 0.28) / 0.68));
    g.translate(195, 176); g.scale(88, 108);
    g.fillStyle = shade(g.createRadialGradient(0, 0, 0, 0, 0, 1.1), (r) => soft((edge - r * 1.1) / 0.7)); g.fillRect(-1.2, -1.2, 2.4, 2.4);
  } else if (work === 'directing') {
    const edge = 124 * (1 - part((p - 0.22) / 0.74)), at = (r: number) => soft((edge - r) / 34);
    g.fillStyle = shade(g.createRadialGradient(195, 178, 0, 195, 178, 92), (k) => at(k * 92)); g.fillRect(100, 80, 190, 98);
    g.fillStyle = shade(g.createLinearGradient(103, 0, 287, 0), (k) => at(abs(k * 184 - 92))); g.fillRect(100, 178, 190, 260);
  } else if (work === 'camera') {
    for (let y = 1; y < 6; y++) for (let x = 0; x < 2; x++) {
      g.globalAlpha = 1 - soft((p - (5 - y + (y % 2 ? x : 1 - x) * 0.5) * 0.11) / 0.5);
      g.fillRect(x ? 130.5 : 0, y * 57 - (y > 1 ? 0.5 : 4), x ? 130 : 130.5, y > 1 ? 57 : 60.5);
    }
  } else if (work === 'sound' || work === 'story') {
    const edge = 580 - p * 350, off = work === 'sound'
      ? (x: number) => sin(x / 47 + t * 0.5) * 26 + sin(x / 21 - t * 0.35) * 8
      : (x: number) => 24 * Math.sqrt(max(0, 1 - ((x - 195) / 160) ** 2)) + ((x - 195) / 150) * 9;
    g.fillStyle = shade(g.createLinearGradient(0, edge - 180, 0, edge), (k) => 1 - soft(k));
    if (p < 1 || wide) for (let x = 0; x < 390; x += 2) { g.save(); g.translate(0, off(x)); g.fillRect(x, -60, 2, 560); g.restore(); }
  } else if (work === 'staging') { g.globalAlpha = 1 - soft((p - 0.5) / 0.5); g.fillRect(0, 0, 390, 450); }
  else across((y, h, i) => {
    const edge = 124 * (1 - soft((p - (8 - i) * 0.065) / 0.6));
    g.save(); g.transform(1, 0, -LEAN, 1, 287, 0);
    g.fillStyle = shade(g.createLinearGradient(-96, 0, 96, 0), (k) => soft((edge - abs(k * 192 - 96)) / 28)); g.fillRect(-96, y, 192, h + 5);
    g.restore();
  });
  return g.canvas;
}

const prints = new WeakMap<object, Map<string, HTMLCanvasElement>>();
/** The photo in soft grey, made once for each size, and with blends only. */
function print(face: CanvasImageSource, [, , w, h, from]: number[]): HTMLCanvasElement {
  const own = prints.get(face) ?? new Map<string, HTMLCanvasElement>(), size = `${w} ${h}`;
  prints.set(face, own);
  let made = own.get(size);
  if (made) return made;
  made = document.createElement('canvas');
  made.width = w * 2.2; made.height = h * 2.2;
  const g = made.getContext('2d')!, image = face as HTMLImageElement, iw = image.naturalWidth || image.width, ih = image.naturalHeight || image.height;
  const k = max(made.width / iw, made.height / ih);
  g.imageSmoothingQuality = 'high';
  g.drawImage(face, (made.width - iw * k) / 2, (made.height - ih * k) * from, iw * k, ih * k);
  for (const [blend, tone] of [['saturation', '#808080'], ['color-dodge', '#5e5e5e'], ['color-burn', '#e8e8e8'], ['multiply', PRINT]] as const) {
    g.globalCompositeOperation = blend; g.fillStyle = tone; g.fillRect(0, 0, made.width, made.height);
  }
  own.set(size, made);
  return made;
}
/** What a photo is printed on: the grey of the bar, the same for everyone. Also in the design system's tokens. */
export const PRINT = '#b4afab';

/** Cuts the photo to its picture's own shape. */
function outline(g: Pen, work: Craft, t: number) {
  const [x, y, w, h] = PHOTO[work];
  g.beginPath();
  if (work === 'acting') g.ellipse(195, 176, 88, 108, 0, 0, TAU);
  else if (work === 'directing') { g.moveTo(107, 392); g.arc(195, 180, 88, Math.PI, TAU); g.lineTo(283, 392); }
  else if (work === 'camera') g.rect(x, y, w, h);
  else if (work === 'story') { g.ellipse(195, y + 16, w / 2, 16, 0, Math.PI, TAU); g.ellipse(195, y + h - 16, w / 2, 16, 0, 0, Math.PI); g.closePath(); }
  else if (work === 'sound') {
    for (let k = x; k <= x + w; k += 4) g.lineTo(k, y + 22 + wave(k, t, 1));
    for (let k = x + w; k >= x; k -= 4) g.lineTo(k, y + 262 + wave(k, t, 1));
  } else if (work === 'staging') [42, 20, 8, 0, 8, 20, 42].forEach((q, i) => g.rect(x + i * 30, y + q, 30.5, h - q));
  else leaning(g, 88, 54, 302);
}
const leaning = (g: Pen, half: number, y0: number, y1: number) => {
  g.moveTo(287 - half - LEAN * y0, y0); g.lineTo(287 + half - LEAN * y0, y0); g.lineTo(287 + half - LEAN * y1, y1); g.lineTo(287 - half - LEAN * y1, y1); g.closePath();
};

/**
 * The picture of someone who makes films, in three layers that lie on each other: what is behind their photo, the photo, and what is in
 * front. It is the picture of the pillar they work in, with the colour of one of their films in each part, and it is whole behind the photo.
 */
export function drawPerson(g: Pen, layer: 'behind' | 'photo' | 'front', { work, colours, wrote, face, gone, up }: Portrait, t: number) {
  const own = (i: number) => colours[((i % colours.length) + colours.length) % colours.length], W = 390, H = PERSON.foot + 80;
  g.save();
  g.translate(0, up);
  if (layer === 'photo') {
    if (face && gone < 1) {
      const [x, y, w, h] = PHOTO[work];
      if (work === 'editing') { g.beginPath(); leaning(g, 94, 53, 303); g.fillStyle = GROUND; g.fill(); }
      g.save(); outline(g, work, t); g.clip(); g.drawImage(print(face, PHOTO[work]), x, y, w, h); g.restore();
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(remains(work, gone, t), 0, 0, 390, 450);
    }
    g.restore();
    return;
  }
  const front = layer === 'front';
  if (work === 'acting' && !front) {
    for (let i = 11; i >= -3; i--) {
      const rx = 100 + i * 27, ry = 122 + i * 27;
      oval(g, rx, ry, i < 0 ? 0 : i, t, own(i), 9);
      if (i !== -1) oval(g, rx + 13, ry + 13, (i < 0 ? 0 : i) + 0.5, t, mix(own(i), GROUND, 0.5), 1.6);
    }
  } else if (work === 'camera' && !front) {
    for (let y = -Math.ceil(up / 57) - 1; y < 6; y++) for (let x = 0; x < 3; x++) {
      // The frames beside the photo come first, so that each film has one there.
      const i = y < 1 ? x - y * 3 : x === 2 ? y + 2 : 8 + (y - 1) * 2 + x;
      view(g, 6 + x * 127, 2 + y * 57, 122, 52, own(i < 8 ? i : i * 3 + 1), i, t);
    }
  } else if (work === 'sound') {
    for (let i = -Math.ceil((up + 40) / 42); i < 8; i++) {
      if (front !== i > 5) continue;
      const points = [];
      for (let x = -5; x <= 395; x += 4) points.push([x, 36 + i * 41.7 + wave(x, t, 0.6 + i * 0.12)]);
      flow(g, points, i % 2 ? 6 : 10, own(i));
    }
  } else if (work === 'story') {
    // The turns that wind where the photo is come only as it goes.
    const inner = (pen: Pen) => { for (let i = 0; i < 7; i++) coil(pen, i + 2, 92 + i * 24.3, t, own(i + 2), front); };
    if (gone >= 1) inner(g);
    else if (gone > 0) {
      const pen = sheet('coils', 780, 900);
      pen.scale(2, 2); inner(pen);
      pen.globalCompositeOperation = 'destination-out'; pen.drawImage(remains(work, gone, t, true), 0, 0, 390, 450);
      g.drawImage(pen.canvas, 0, 0, 390, 450);
    }
    COILS.forEach((y, i) => coil(g, i, y, t, own(i), front));
  } else if (work === 'staging') {
    const tone = (c: string, i: number) => (i % 2 ? c : mix(c, GROUND, 0.72));
    if (!front) for (let i = 0; i < 2; i++) terrace(g, 150 + i * 34, 13, i, t, tone(own(i), i));
    else {
      // The rest of the set is raised in front of them, each part from behind the one before it.
      for (let j = 5; j >= 0; j--) { const k = soft((gone - j * 0.1) / 0.5); if (k) terrace(g, 216 - j * 34 + (1 - k) * 62, 9, j + 7, t, tone(own(j * 3 + 1), j)); }
      for (let i = 2; i < 8; i++) terrace(g, 246 + (i - 2) * 20, 9, i, t, tone(own(i), i));
    }
  } else if (work === 'editing' && !front) eachStrip(-up, (y, h, i) => cutFilm(g, y, h, i, t, own(i)));
  else if (work === 'directing' && !front) {
    for (let i = -7; i < 12; i++) {
      const r = i < 0 ? 95 + i * 13 : 101 + i * 13.5, points = [[195 - r, 440]];
      for (let a = Math.PI; a <= TAU + 0.01; a += 0.04) { const k = r + (i < 0 ? 0 : sin(a * 3 + t * 0.35 + i * 0.8) * sin(a - Math.PI) * -2); points.push([195 + cos(a) * k, 178 + sin(a) * k]); }
      points.push([195 + r, 440]);
      if (wrote) { g.setLineDash([38, 7, 20, 7, 62, 7, 30, 7, 14, 7, 47, 7]); g.lineDashOffset = -t * 3 * (i % 2 ? 1 : -1); }
      g.lineCap = 'butt'; flow(g, points, 8, own(i));
      g.setLineDash([]);
    }
  }
  g.translate(0, -up);
  wear(g, W, H + up, 128);
  g.restore();
}

/**
 * A phone that lies on its side and turns until it stands, `way` round, and then the ribbons in it run down as on a page. `since` counts the seconds from
 * when it began. Without it the phone stands still.
 */
export function drawTurn(g: Pen, W: number, H: number, t: number, colours: readonly string[], way: number, since: number | null) {
  const x = W * 0.25, y = H / 2, high = min(H * 0.6, 250), wide = high * 0.49, now = since === null ? 2.6 : since % 5.6;
  const up = soft((now - 0.7) / 1.5) - soft((now - 4.2) / 1.3); // it lies back as softly as it stood up
  // The ribbons come in from the side and gather behind it, to run on inside.
  [1, 2, 0].forEach((c, k) => {
    const points = [];
    for (let u = -20; u <= x; u += 6) { const apart = 1 - soft(u / x); points.push([u, y + (k - 1) * (18 + 62 * apart) + sin(u * 0.016 + t * 0.4 + k * 1.9) * 40 * apart]); }
    flow(g, points, 25 - k * 3, GROUND); flow(g, points, 15 - k * 3, colours[c]);
  });
  g.save();
  g.translate(x, y);
  g.rotate((up - 1) * (Math.PI / 2) * way);
  const outline = (by: number) => { g.beginPath(); g.roundRect(-wide / 2 - by, -high / 2 - by, wide + by * 2, high + by * 2, 24 + by); };
  g.fillStyle = GROUND; outline(13); g.fill();
  g.save();
  outline(0); g.clip();
  for (let k = 0; k < 3; k++) {
    const points = [], foot = high * 0.27, at = (k - 1) * wide * 0.26;
    for (let v = -high / 2 - 10; v <= foot; v += 5) points.push([at + sin(v * 0.034 + k * 2.1 + t * 0.7) * wide * 0.17 * soft((foot - v) / 60), v]);
    g.strokeStyle = GROUND; flow(g, points, 15, GROUND); flow(g, points, 8, colours[k]);
    g.fillStyle = colours[k]; g.beginPath(); g.arc(at, foot, 8.5, 0, TAU); g.fill();
  }
  g.restore();
  outline(0); g.strokeStyle = PRINT; g.lineWidth = 7; g.stroke();
  g.restore();
  wear(g, W, H);
}

/** Someone's photo as wide as `W`, in the grey that all of them have, without the first `above` of its rows, at a width of 390. */
export function drawFace(g: Pen, W: number, face: CanvasImageSource, above: number) {
  g.scale(W / 390, W / 390);
  g.drawImage(print(face, [0, 0, 390, 585, 0]), 0, -above, 390, 585);
}
