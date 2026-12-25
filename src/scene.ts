// The small world of the Guide: cut paper people, a table, hills, and a house. Each chapter shows one thing that can be changed in it.
import { GROUND, mix } from './art.ts';

type Pen = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };
const between = (a: number, b: number, k: number) => a + (b - a) * k;

/** The Guide belongs to no film, so its colours are its own. */
const [WARM, PALE, COOL] = ['#e1985b', '#d5bc9f', '#3c80b6'];

const spare: HTMLCanvasElement[] = [];
/** A canvas to draw on aside, handed back with `done`. */
function aside(width: number, height: number): { pen: Pen; canvas: HTMLCanvasElement; done: () => void } {
  const canvas = spare.pop() ?? document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width)); canvas.height = Math.max(1, Math.round(height));
  return { pen: canvas.getContext('2d')!, canvas, done: () => { if (spare.length < 4) spare.push(canvas); } };
}

interface Person { colour: string; x?: number; size?: number; look?: number; step?: number; blink?: boolean; turned?: boolean }

/** Someone 40 tall, standing at 0, 0. `look` goes from -1, left, to 1, right. */
function person(g: Pen, { colour, look = 0, step = 0, blink, turned }: Person) {
  const dark = mix(colour, GROUND, 0.38), skin = mix(PALE, '#e9dccb', 0.5), shade = mix(dark, GROUND, 0.42);
  g.lineCap = 'round'; g.lineWidth = 2.6; g.strokeStyle = mix(dark, GROUND, 0.7);
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 1.7, -14); g.lineTo(s * 1.9 + s * step * 3, -0.8); g.stroke(); }
  const coat = () => { g.beginPath(); g.moveTo(-3.2, -31); g.quadraticCurveTo(-6.4, -30, -6.8, -25); g.lineTo(-7.2, -12); g.quadraticCurveTo(0, -10.4, 7.2, -12); g.lineTo(6.8, -25); g.quadraticCurveTo(6.4, -30, 3.2, -31); g.closePath(); };
  coat(); g.fillStyle = colour; g.fill();
  const edge = (look * 1.7 + 1.1) * 0.6;
  g.save(); coat(); g.clip(); g.fillStyle = mix(dark, GROUND, 0.85);
  g.beginPath(); g.moveTo(edge, -32); g.lineTo(edge + 1.4, -22); g.lineTo(edge - 0.4, -10); g.lineTo(12, -10); g.lineTo(12, -32); g.fill(); g.restore();
  g.translate(0, -31);
  g.fillStyle = mix(skin, GROUND, 0.55); g.fillRect(-1.5, -1.6, 3, 3.2);
  const head = () => { g.beginPath(); g.moveTo(-3.7, -6); g.bezierCurveTo(-3.8, -11.6, 3.8, -11.6, 3.7, -6); g.bezierCurveTo(3.7, -2.6, 1.6, 0, 0, 0); g.bezierCurveTo(-1.6, 0, -3.7, -2.6, -3.7, -6); };
  head(); g.fillStyle = turned ? mix(dark, GROUND, 0.6) : skin; g.fill();
  if (turned) return;
  // The line between light and dark runs down the nose.
  const s = look < 0 ? -1 : 1, m = look * 1.5;
  g.save(); head(); g.clip(); g.fillStyle = shade;
  g.beginPath(); g.moveTo(m + s * 0.5, -12); g.lineTo(m + s * 0.35, -6.2); g.lineTo(m - s * 0.15, -3.9); g.lineTo(m + s * 0.75, -3.3); g.lineTo(m + s * 0.45, -2.2); g.lineTo(m + s * 0.7, 1); g.lineTo(s * 9, 1); g.lineTo(s * 9, -12); g.fill();
  const eye = (x: number, fill: string) => { const h = blink ? 0.07 : 0.5; g.fillStyle = fill; g.beginPath(); g.moveTo(x - 1, -5.35); g.quadraticCurveTo(x, -5.35 - h, x + 1, -5.2); g.quadraticCurveTo(x, -5.2 + h * 0.8, x - 1, -5.35); g.fill(); };
  eye(m - s * 1.65, shade); eye(m + s * 1.85, mix(skin, GROUND, 0.8));
  g.fillStyle = shade;
  g.beginPath(); g.moveTo(m - s * 2.7, -6.7); g.lineTo(m - s * 0.5, -6.35); g.lineTo(m - s * 0.5, -5.9); g.fill();
  g.fillRect(Math.min(m - s * 1.2, m + s * 0.5), -1.95, 1.7, 0.34);
  g.beginPath(); g.moveTo(-4, -7.6); g.quadraticCurveTo(-3, -9.6, 1, -9.5); g.lineTo(4, -8.4); g.lineTo(4, -12); g.lineTo(-4, -12); g.fill();
  g.restore();
}

function ridge(g: Pen, high: number, often: number, from: number) {
  g.beginPath(); g.moveTo(-400, 60);
  for (let x = -400; x <= 400; x += 4) g.lineTo(x, -high * (1 + 0.6 * Math.sin(x * often + from) + 0.35 * Math.sin(x * often * 2.3 + from * 2)));
  g.lineTo(400, 60); g.closePath(); g.fill();
}

/** What the camera sees. `x` moves it, `nod` turns it up, `zoom` is the lens. `inside` puts a wall behind the people. With `blur`, only their plane is sharp. */
interface View { x?: number; nod?: number; zoom: number; sun?: number; night?: number; inside?: boolean; blur?: number; a?: Partial<Person> | null; b?: Partial<Person>; front?: number; thing?: (g: Pen) => void }

function show(g: Pen, W: number, H: number, t: number, { x = 0, nod = 0, zoom, sun = 0, night = 0, inside, blur = 0, a, b, front, thing }: View) {
  const unit = (Math.max(W * 0.82, H * 1.25) / 100) * zoom, dim = (colour: string, part: number) => mix(colour, GROUND, Math.min(1, part * (1 - night * 0.55)));
  g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
  g.fillStyle = dim(mix(COOL, WARM, 0.6), 0.5); g.fillRect(0, 0, W, H);
  const plane = (depth: number, draw: (g: Pen) => void) => {
    const on = (p: Pen, w: number, h: number, q: number) => { const s = unit * q; p.save(); p.translate(w / 2 - x * depth * s, h * 0.72 - nod * s); p.scale(s, s); draw(p); p.restore(); };
    const off = Math.abs(1 - depth) * 14 * blur;
    if (off < 0.9) { on(g, W, H, 1); return; }
    // Out of focus: drawn small, and made large again in two goes, which leaves no steps and is light work for a phone.
    const q = 1 / Math.min(12, off), m = Math.max(q, 1 / 3), small = aside(W * q + 2, H * q + 2), middle = aside(W * m + 2, H * m + 2);
    on(small.pen, W * q, H * q, q);
    middle.pen.imageSmoothingEnabled = g.imageSmoothingEnabled = true;
    for (const [alpha, dx, dy] of [[1, 0, 0], [0.5, 0.5, 0.5], [0.34, -0.5, 0.5]]) { middle.pen.globalAlpha = alpha; middle.pen.drawImage(small.canvas, 0, 0, W * q + 2, H * q + 2, (dx * m) / q, (dy * m) / q, (W + 2 / q) * m, (H + 2 / q) * m); }
    middle.pen.globalAlpha = 1;
    g.drawImage(middle.canvas, 0, 0, W * m, H * m, 0, 0, W, H);
    small.done(); middle.done();
  };
  plane(0.1, (p) => {
    p.fillStyle = dim(PALE, 0.95); p.beginPath(); p.arc(24, -34 + sun, 9, 0, TAU); p.fill();
    p.fillStyle = dim(mix(WARM, COOL, 0.5), 0.62);
    for (const [cx, y, w] of [[-60, -40, 46], [6, -52, 60], [-20, -26, 30], [70, -30, 50], [-120, -30, 40]]) { p.beginPath(); p.roundRect(cx + Math.sin(t * 0.1 + y) * 3, y, w, 1.7, 1); p.fill(); }
  });
  if (!inside) {
    plane(0.3, (p) => { p.fillStyle = dim(COOL, 0.72); ridge(p, 11, 0.045, 1); });
    plane(0.55, (p) => {
      p.fillStyle = dim(COOL, 0.46); ridge(p, 4.4, 0.06, 4);
      p.fillStyle = dim(PALE, 0.5); p.fillRect(-46, -17, 15, 17); p.beginPath(); p.moveTo(-48, -17); p.lineTo(-38.5, -25); p.lineTo(-29, -17); p.fill();
      p.fillStyle = dim(WARM, 1.4); p.fillRect(-41.5, -12, 5, 6);
    });
  }
  plane(1, (p) => {
    p.fillStyle = dim(COOL, 0.3); p.fillRect(-400, -1.2, 800, 200);
    if (inside) { p.fillStyle = dim(COOL, 0.62); p.fillRect(-400, -200, 800, 199); p.fillStyle = dim(COOL, 0.5); for (let at = -400; at < 400; at += 16) p.fillRect(at, -200, 1, 199); }
    p.strokeStyle = dim(PALE, 0.34); p.lineWidth = 0.5;
    for (let i = 0; i < 6; i++) { p.beginPath(); p.moveTo(-400, 4 + i * i * 1.4); p.lineTo(400, 4 + i * i * 1.4); p.stroke(); }
    const stand = (who: Person) => { p.save(); p.translate(who.x ?? 0, 0); p.scale(who.size ?? 1, who.size ?? 1); person(p, who); p.restore(); };
    if (b) stand({ colour: mix(PALE, COOL, 0.5), look: -1, blink: (t + 2) % 5.3 < 0.14, ...b });
    if (a !== null) stand({ colour: WARM, blink: t % 4.6 < 0.14, ...a });
    thing?.(p);
  });
  if (front !== undefined) plane(1.7, (p) => { p.translate(front, 14); p.scale(1.35, 1.35); person(p, { colour: mix(COOL, GROUND, 0.75), turned: true }); });
  g.restore();
}

const SAT = { inside: true, sun: 200, a: { x: -13, look: 0.9 }, b: { x: 13, look: -1 } };
function table(g: Pen, half = 21) {
  g.fillStyle = mix(PALE, GROUND, 0.42); g.fillRect(-half + 3, -15, 2.2, 15); g.fillRect(half - 5.2, -15, 2.2, 15);
  g.fillStyle = mix(PALE, GROUND, 0.78); g.fillRect(-half, -17.2, half * 2, 2.8);
}
function clock(g: Pen, t: number) {
  const far = (t * 0.05) % 1, minute = (-0.25 + far * 0.25) * TAU - TAU / 4, hour = TAU / 12 - TAU / 4 - (1 - far) * 0.12;
  g.fillStyle = mix(PALE, GROUND, 0.9); g.beginPath(); g.arc(0, -52, 4.6, 0, TAU); g.fill();
  g.strokeStyle = GROUND; g.lineWidth = 0.7; g.lineCap = 'round';
  for (const [angle, long] of [[minute, 3.5], [hour, 2.3]]) { g.beginPath(); g.moveTo(0, -52); g.lineTo(Math.cos(angle) * long, -52 + Math.sin(angle) * long); g.stroke(); }
}
function bomb(g: Pen, t: number, seen: number) {
  if (seen < 0.02) return;
  g.globalAlpha = seen;
  g.fillStyle = GROUND; g.beginPath(); g.arc(0, -3.6, 3.7, 0, TAU); g.fill(); g.fillRect(-1.1, -8.4, 2.2, 2);
  g.strokeStyle = PALE; g.lineWidth = 0.5; g.beginPath(); g.moveTo(0, -8.4); g.quadraticCurveTo(1, -11.4, 4, -10.6); g.stroke();
  g.fillStyle = WARM; g.beginPath(); g.arc(4, -10.6, 1 + Math.sin(t * 9) * 0.3, 0, TAU); g.fill();
  g.globalAlpha = 1;
}
function soup(g: Pen, t: number) {
  table(g, 40);
  g.fillStyle = PALE; g.beginPath(); g.moveTo(-9, -23.5); g.quadraticCurveTo(-7, -17, 0, -17); g.quadraticCurveTo(7, -17, 9, -23.5); g.fill();
  g.fillStyle = WARM; g.beginPath(); g.ellipse(0, -23.5, 9, 1.7, 0, 0, TAU); g.fill();
  g.strokeStyle = PALE; g.lineWidth = 0.8; g.lineCap = 'round'; g.globalAlpha = 0.55;
  for (const x of [-3, 1.5]) { g.beginPath(); for (let y = 0; y < 12; y++) g.lineTo(x + Math.sin(y * 0.5 + t * 1.3 + x) * 1.3, -26 - y); g.stroke(); }
  g.globalAlpha = 1;
}
function coffin(g: Pen) {
  g.fillStyle = mix(COOL, GROUND, 0.4); g.fillRect(-20, -8, 40, 8);
  g.fillStyle = mix(PALE, GROUND, 0.85); g.beginPath(); g.moveTo(-13, -8); g.lineTo(-17, -17); g.lineTo(17, -17); g.lineTo(14, -8); g.fill();
  g.fillStyle = PALE; g.beginPath(); g.moveTo(-18, -17); g.lineTo(-15, -20.5); g.lineTo(15, -20.5); g.lineTo(18, -17); g.fill();
  g.fillStyle = mix(PALE, GROUND, 0.5); for (const x of [-9, 0, 9]) g.fillRect(x - 2, -13.4, 4, 1);
  g.fillStyle = WARM; for (const [x, y] of [[-2.4, -21.8], [1, -22], [-0.8, -23.8]]) { g.beginPath(); g.arc(x, y, 1.5, 0, TAU); g.fill(); }
}

/** How a scene stands: `much` from 0 to 1, for what is slid or fades in, `pick`, which of its choices is made, and `since`, when that was. */
export interface Stand { much: number; pick: number; since: number }
const FACE = 3.2; // seconds that each shot in Faces is held

const SCENES: Record<string, (g: Pen, W: number, H: number, t: number, stand: Stand) => void> = {
  guide: (g, W, H, t) => show(g, W, H, t, { zoom: 1.02 + 0.06 * Math.sin(t * 0.15), x: Math.sin(t * 0.12) * 7, nod: -2, a: { x: -13, look: 0.8 }, b: { x: 17 } }),
  suspense: (g, W, H, t, { much }) => { const k = ease(much); show(g, W, H, t, { ...SAT, zoom: between(1.55, 1.14, k), nod: between(-21, -1, k), thing: (p) => { table(p); clock(p, t); bomb(p, t, k); } }); },
  // The face never changes. What it is cut together with does.
  faces: (g, W, H, t, { pick, since }) => {
    if ((((t - since) % (2 * FACE)) + 2 * FACE) % (2 * FACE) >= FACE) show(g, W, H, 4, { zoom: 3.5, nod: -28.5, a: { look: 0.15 } });
    else if (pick === 2) show(g, W, H, t, { zoom: 2.5, nod: -22, inside: true, a: { colour: COOL, look: -0.4 } });
    else show(g, W, H, t, { zoom: Math.min(2.3, (W * 2) / Math.max(W * 0.82, H * 1.25)), nod: pick ? -11 : -14, inside: true, sun: 200, a: null, thing: (p) => (pick ? coffin(p) : soup(p, t)) });
  },
  focus: (g, W, H, t, { much }) => show(g, W, H, t, { zoom: 1.32, nod: -9, blur: much * 1.3, front: -21, a: { x: 1, look: 0.8 }, b: { x: 24, size: 0.8 } }),
  framing: (g, W, H, t, { much }) => {
    const k = ease(much);
    show(g, W, H, t, { ...SAT, zoom: between(0.98, 1.6, k), nod: between(1, -15, k), thing: (p) => {
      table(p);
      const y = between(-57, -46, k), x = between(48, 23, k);
      p.fillStyle = mix(COOL, GROUND, 0.2); p.fillRect(-400, y - 400, 800, 400); p.fillRect(-400 - x, -400, 400, 398); p.fillRect(x, -400, 400, 398);
      p.fillStyle = mix(PALE, GROUND, 0.5); p.fillRect(-x, y, x * 2, 0.7);
    } });
  },
  sound: (g, W, H, t, { much, pick }) => {
    // They walk home, and once out of sight they set out again.
    show(g, W, H, t, { zoom: 1.05, nod: -3, night: 0.55, a: { x: 46 - ((t * 1.1 + 30) % 92), look: -0.8, step: Math.sin(t * 3) } });
    if (much < 0.02) return;
    for (let i = 0; i < 4; i++) {
      const y = H * (0.07 + i * 0.05);
      g.strokeStyle = [WARM, PALE][i % 2]; g.globalAlpha = much * (pick === 1 ? 0.95 : 0.8); g.lineWidth = pick === 1 ? 2 : 8;
      g.beginPath();
      for (let x = -6; x <= W + 6; x += 3) g.lineTo(x, y + (pick === 1 ? Math.max(0, Math.sin(x * 0.07 - t * 2.4 + i * 1.7)) ** 6 * -13 : Math.sin(x * 0.013 + t * 0.5 + i * 0.7) * 13));
      g.stroke();
    }
    g.globalAlpha = 1;
  },
  editing: (g, W, H, t, { pick }) => {
    show(g, W, H, t, pick ? { zoom: 2.5, nod: -29, a: { colour: mix(PALE, COOL, 0.5), look: -0.8 } } : { zoom: 2.5, nod: -29, inside: true, a: { look: 0.8 } });
    // Who speaks, and when they stop. The bead is now.
    const y = H * 0.16;
    g.lineCap = 'round'; g.lineWidth = 3;
    for (let x = 0; x < W; x += 6) {
      const at = (x - W / 2) / 46 + t, n = ((at % 11) + 11) % 11, who = n < 4.6 ? 1 : n >= 6 && n < 9.6 ? 2 : 0, h = who ? 4 + Math.abs(Math.sin(at * 5.1) * Math.sin(at * 2.3)) * 17 : 1;
      g.strokeStyle = who === 1 ? WARM : who ? mix(PALE, COOL, 0.5) : PALE; g.globalAlpha = x < W / 2 ? 1 : 0.55;
      g.beginPath(); g.moveTo(x, y - h); g.lineTo(x, y + h); g.stroke();
    }
    g.globalAlpha = 1; g.fillStyle = '#f4f0e8'; g.beginPath(); g.arc(W / 2, y, 6, 0, TAU); g.fill();
  },
};
export const SHOWN = Object.keys(SCENES);
/** One of the Guide's scenes, at any size. */
export const drawScene = (name: string, g: Pen, W: number, H: number, t: number, stand: Stand) => SCENES[name](g, W, H, t, stand);
