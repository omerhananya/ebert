// Pictures of the Guide for whole films, for how films are made, and for nine chapters more. scenes.ts has the others, and says how they are shown.
import { GROUND, mix } from './art.ts';
import { across, between, COOL, disc, ease, INK, line, PALE, shape, steps, turn, WARM } from './scene.ts';
import { box, car, ring, sink, type Drawing, type Point } from './scene-parts.ts';

const { sin, cos, min, max, abs, floor, exp, sqrt, PI } = Math, TAU = PI * 2;

export const WHOLE: Record<string, Drawing> = {
  // The front of a house falls on something small, and its one open window comes down just there.
  comedy(g, t, near) {
    if (near) return;
    const now = turn(t, 9), down = min(1, max(0, (now - 1.4) / 1.15)) ** 2.4, up = ease((now - 5.4) / 2), lean = PI / 2 * down * (1 - up), hit = now > 2.55 ? now - 2.55 : 9, shake = hit < 0.7 ? sin(hit * 46) * 5 * exp(-hit * 6) : 0;
    const at = (x: number, u: number, a = lean): Point => { const z = u * sin(a), k = 430 / (430 - z); return [195 + x * k, 62 + (122 - u * cos(a)) * k + shake]; };
    for (let i = 0; i < 9; i++) line(g, across((x) => [x, 40 + i * 17 + 7 * sin(x * 0.02 + i * 0.6 + t * 0.25)]), mix(COOL, GROUND, 0.34 - i * 0.02), 2.2);
    for (let z = 0; z < 6; z++) line(g, [at(-330, z * 34, PI / 2), at(330, z * 34, PI / 2)], mix(PALE, GROUND, 0.5 - z * 0.05), 2.6);
    // What stood behind it: the house without its front.
    shape(g, [at(-104, 0, 0), at(-104, 172, 0), at(104, 172, 0), at(104, 0, 0)], mix(COOL, GROUND, 0.16)); for (const y of [0, 86, 172]) line(g, [at(-104, y, 0), at(104, y, 0)], mix(COOL, GROUND, 0.7), 4); for (const x of [-104, 0, 104]) line(g, [at(x, 0, 0), at(x, 172, 0)], mix(COOL, GROUND, 0.7), 4);
    const small = () => { const [x, y] = at(0, 112, PI / 2), hop = hit < 1.2 ? abs(sin(hit * 5.2)) * 15 * exp(-hit * 2) : 0, wait = lean < 0.02 ? abs(sin(t * 2.6)) * 5 : 0; shape(g, ring(x, y + 1, 14, 4), mix(GROUND, INK, 0.12)); disc(g, x, y - 12 - hop - wait, 15, GROUND); disc(g, x, y - 12 - hop - wait, 11.5, INK); };
    small();
    const wall = [at(-112, 0), at(-112, 176), at(0, 214), at(112, 176), at(112, 0)], hole = [at(-30, 84), at(-30, 140), at(30, 140), at(30, 84)];
    g.beginPath(); wall.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); hole.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = mix(WARM, GROUND, 0.94); g.fill('evenodd');
    g.save(); g.beginPath(); wall.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); hole.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.clip('evenodd'); for (let u = 14; u < 214; u += 14) line(g, [at(-112, u), at(112, u)], mix(WARM, GROUND, 0.66), 2.6); g.restore();
    line(g, [...hole, hole[0]], PALE, 6); line(g, [...wall, wall[0]], mix(PALE, GROUND, 0.9), 5);
    if (hit < 1.6) for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, x = 195 + s * (150 + hit * (30 + (i * 13) % 50)), y = 236 - ((i * 29) % 60) - hit * 12; disc(g, x, y, 6 + hit * 11, PALE, 0.4 * (1 - hit / 1.6)); }
    if (lean > PI / 2 - 0.03) small();
    sink(g, 276, 424);
  },
  // Two who want to come together. Each is held by all that it comes from.
  drama(g, t, near) {
    if (near) return;
    const pull = 0.5 - 0.5 * cos(t * 0.42), k = ease(pull), gap = between(118, 23, k), Y = 146, strain = k ** 3;
    for (let i = 11; i > 0; i--) line(g, ring(195, Y, i * 17 + k * 20, i * 13 + k * 14), mix(i % 2 ? WARM : COOL, GROUND, (0.1 + 0.4 * k) * (1 - i / 12.5)), 2.4);
    for (const s of [-1, 1]) {
      const tone = s < 0 ? WARM : COOL, x = 195 + s * gap, y = Y + s * 7 * sin(t * 0.7);
      for (let i = 0; i < 11; i++) {
        const u = (i - 5) / 5, from: Point = [195 + s * 212, Y + u * 132], sag = (1 - k) * 34, line3 = steps(41, (q) => { const w = q * q * (3 - 2 * q); return [between(from[0], x, q), between(from[1], y, w) + sin(q * PI) * sag * (0.6 + 0.4 * sin(t * 0.6 + i)) + sin(q * PI) * strain * 2.4 * sin(t * 27 + i * 2)]; });
        line(g, line3, GROUND, 8); line(g, line3, mix(tone, i % 3 ? GROUND : PALE, i % 3 ? 0.42 + 0.4 * k : 0.75), i % 3 ? 3 : 4.6 - strain * 1.2);
      }
      disc(g, x, y, 25, GROUND); disc(g, x, y, 20, tone); disc(g, x - 5, y - 6, 5 + 3 * k, INK, 0.35 + 0.5 * k);
    }
    sink(g, 270, 424);
  },
  // A car on a road that has a gap in it. It is fast, and slow only in the air.
  action(g, t, near) {
    if (near) return;
    const each = 7, now = turn(t, each) / each, q = now < 0.3 ? now / 0.3 * 0.36 : now < 0.78 ? 0.36 + (now - 0.3) / 0.48 * 0.28 : 0.64 + (now - 0.78) / 0.22 * 0.36, air = q > 0.36 && q < 0.64 ? (q - 0.36) / 0.28 : -1, slow = air < 0 ? 0 : sin(air * PI) ** 0.5;
    const X = between(-90, 480, q), F = 232, up = air < 0 ? 0 : 4 * air * (1 - air) * 78, tilt = air < 0 ? 0 : between(-0.3, 0.26, air), glow = ease(slow);
    for (let i = 0; i < 8; i++) line(g, ring(195, 150, 30 + i * 27 + glow * 10, 24 + i * 21 + glow * 8), mix(i % 2 ? WARM : COOL, GROUND, (0.12 + 0.34 * glow) * (1 - i / 9)), 2.4);
    for (let i = 0; i < 17; i++) { const v = 26 + i * 12, long = between(150, 26, slow), x = turn(i * 137 - q * 2400, 620) - 160; line(g, [[x, v], [x + long, v]], mix([COOL, PALE, WARM][i % 3], GROUND, 0.42), 3); }
    const side = (from: number, to: number, end: number, s: number) => { const edge = [[from, F], [end, F], [end - s * 11, F + 18], [end + s * 3, F + 33], [end - s * 15, F + 52], [end - s * 4, F + 80], [end - s * 20, F + 200], [from, F + 200]]; shape(g, edge, mix(COOL, GROUND, 0.2)); for (let y = F + 14; y < F + 90; y += 13) line(g, [[from, y], [end - s * 22, y]], mix(COOL, GROUND, 0.46), 2.4); line(g, edge.slice(0, 7), COOL, 5); for (let x = min(from, to) + 12; x < max(from, to) - 16; x += 34) line(g, [[x, F - 7], [x + 17, F - 7]], mix(PALE, GROUND, 0.55), 3); };
    side(-20, 116, 122, 1); side(410, 274, 268, -1);
    const after = air < 0 && q > 0.64 ? 1 : air;
    if (after > 0) for (let i = 0; i < 20; i++) { const a = -0.15 - ((i * 47) % 100) / 100 * 2.2, r = (16 + ((i * 31) % 62)) * after; disc(g, 120 + cos(a) * r, F + sin(a) * r + after * after * 90, 2.4 + (i % 4), mix(i % 2 ? PALE : WARM, GROUND, 1 - 0.55 * after)); }
    g.save(); g.translate(X, F - up); g.rotate(tilt); for (let i = 5; i > 0; i--) line(g, [[-52 - i * 13, -13 - i * 4], [-70 - i * (15 + 14 * (1 - slow)), -13 - i * 4]], mix(WARM, GROUND, 0.8 - i * 0.12), 4); car(g, 0, 0, 0.62, WARM, INK); g.restore();
    sink(g, 276, 424);
  },
  // Footprints in the dark. They can be seen only through the glass, which goes after them.
  mystery(g, t, near) {
    if (near) return;
    const way = (u: number): Point => [between(-30, 420, u), 150 + 62 * sin(u * 7.4 + 0.5) + 14 * sin(u * 17)], u = 0.43 + 0.25 * sin(t * 0.36) + 0.015 * sin(t * 1.3), [cx, cy] = way(u), X = cx, Y = cy - 4, R = 66;
    const print = (i: number, tone: string, k: number) => { const q = i / 25, [x, y] = way(q), [x2, y2] = way(q + 0.01), a = Math.atan2(y2 - y, x2 - x), s = (i % 2 ? 1 : -1) * 11, put = (v: number, w: number): Point => [x - sin(a) * s + cos(a) * v * k - sin(a) * w * k, y + cos(a) * s + sin(a) * v * k + cos(a) * w * k]; shape(g, steps(25, (p) => put(4 + cos(p * TAU) * 10, sin(p * TAU) * 5.4)), tone); shape(g, steps(17, (p) => put(-13 + cos(p * TAU) * 4.6, sin(p * TAU) * 4.4)), tone); };
    for (let i = 0; i < 21; i++) line(g, [[-10, 6 + i * 15], [400, 6 + i * 15]], mix(COOL, GROUND, 0.17), 2);
    for (let i = 0; i < 26; i++) print(i, mix(COOL, GROUND, 0.24), 1);
    disc(g, X, Y, R, mix(WARM, GROUND, 0.17)); g.save(); g.beginPath(); g.arc(X, Y, R - 2, 0, TAU); g.clip();
    const big = 1.45; g.translate(X, Y); g.scale(big, big); g.translate(-X, -Y); for (let i = -8; i < 9; i++) line(g, [[X - 80, Y + i * 13], [X + 80, Y + i * 13]], mix(WARM, GROUND, 0.42), 2); for (let i = 0; i < 26; i++) print(i, i % 2 ? WARM : PALE, 1.08); g.restore();
    line(g, steps(20, (q) => { const a = -2.6 + q * 0.9; return [X + cos(a) * (R - 13), Y + sin(a) * (R - 13)]; }), mix(INK, GROUND, 0.7), 5);
    line(g, [[X + R * 0.72, Y + R * 0.72], [X + R * 1.62, Y + R * 1.62]], GROUND, 23); line(g, [[X + R * 0.76, Y + R * 0.76], [X + R * 1.62, Y + R * 1.62]], COOL, 15); line(g, ring(X, Y, R + 2), GROUND, 17); line(g, ring(X, Y, R + 2), INK, 9);
    sink(g, 276, 424);
  },
  // Towers in the clouds, and a long dragon that flies between them.
  fantasy(g, t, near) {
    if (near) return;
    disc(g, 292, 74, 46, mix(WARM, GROUND, 0.2)); disc(g, 292, 74, 34, WARM); for (let i = 0; i < 40; i++) disc(g, turn(i * 103, 392), turn(i * 59, 210), i % 5 ? 1.4 : 2.6, mix(PALE, GROUND, 0.5 + 0.4 * sin(t * 1.2 + i * 2)));
    const N = 74, on = (k: number): [number, number, number] => { const a = t * 0.5 - k * 0.036, d = sin(a + 0.8); return [195 + cos(a) * 176 + 22 * sin(a * 3), 142 + sin(a * 2) * 52 + 10 * sin(a * 5), d]; };
    const part = (front: boolean) => { for (let k = N; k >= 0; k--) { const [x, y, d] = on(k); if (d > 0 !== front) continue; const r = k < 6 ? 11.5 - abs(k - 3) * 0.7 : 12 * (1 - k / N) ** 0.7 + 1.6, [px, py] = on(k + 1), a = Math.atan2(y - py, x - px); if (k % 4 === 0 && k > 5 && k < N - 6) shape(g, [[x + sin(a) * r * 0.7 - cos(a) * 5, y - cos(a) * r * 0.7 - sin(a) * 5], [x + sin(a) * r * 2, y - cos(a) * r * 2], [x + sin(a) * r * 0.7 + cos(a) * 5, y - cos(a) * r * 0.7 + sin(a) * 5]], WARM); disc(g, x, y, r + 2.4, GROUND); disc(g, x, y, r, k % 4 < 2 ? COOL : mix(COOL, GROUND, 0.74));
      if (!k) { for (const s of [-1, 1]) line(g, [[x - cos(a) * 4 + sin(a) * s * 7, y - sin(a) * 4 - cos(a) * s * 7], [x - cos(a) * 19 + sin(a) * s * 15, y - sin(a) * 19 - cos(a) * s * 15]], WARM, 4.4); shape(g, [[x + cos(a) * 24 + sin(a) * 4, y + sin(a) * 24 - cos(a) * 4], [x + cos(a) * 24 - sin(a) * 4, y + sin(a) * 24 + cos(a) * 4], [x - sin(a) * 11, y + cos(a) * 11], [x + sin(a) * 11, y - cos(a) * 11]], COOL); disc(g, x + cos(a) * 5 + sin(a) * 4, y + sin(a) * 5 - cos(a) * 4, 3, INK); } } };
    part(false);
    const tower = (x: number, top: number, w: number, tone: string, lit: number) => { shape(g, [[x - w, 330], [x - w, top], [x + w, top], [x + w, 330]], GROUND); shape(g, [[x - w, 330], [x - w, top], [x + w, top], [x + w, 330]], mix(tone, GROUND, 0.52)); for (let y = top + 13; y < 330; y += 13) line(g, [[x - w, y], [x + w, y]], mix(GROUND, tone, 0.16), 2); shape(g, [[x - w - 6, top + 2], [x, top - w * 2.5], [x + w + 6, top + 2]], tone); line(g, [[x, top - w * 2.5], [x, top - w * 2.5 - 13]], tone, 3); shape(g, steps(13, (q) => [x + cos(PI + q * PI) * 5, top + 27 + sin(PI + q * PI) * 6]).concat([[x + 5, top + 37], [x - 5, top + 37]]), mix(INK, GROUND, 0.6 + 0.4 * sin(t * 1.7 + lit))); };
    tower(116, 142, 15, PALE, 0); tower(164, 98, 19, WARM, 2); tower(212, 160, 14, PALE, 4); tower(262, 198, 12, WARM, 1);
    for (let i = 0; i < 4; i++) shape(g, [[-10, 440], ...steps(80, (q) => { const x = -10 + q * 410, s = x + t * (7 + i * 4) + i * 57; return [x, 238 + i * 21 - abs(sin(s * 0.021)) * 25 - abs(sin(s * 0.046 + i)) * 9]; }), [400, 440]], mix(i % 2 ? PALE : COOL, GROUND, 0.36 - i * 0.075));
    part(true);
    sink(g, 270, 424);
  },
  // Burnt trees, wire, and a sky that lights up far away.
  war(g, t, near) {
    if (near) return;
    const F = 226, flash = (i: number) => { const s = turn(t * 0.55 + i * 1.37, 3.4); return s < 0.12 ? s / 0.12 : exp(-(s - 0.12) * 2.6); }, X = [70, 210, 330], all = max(...X.map((_, i) => flash(i)));
    for (let i = 0; i < 10; i++) line(g, across((x) => [x, 22 + i * 20 + 5 * sin(x * 0.017 + i + t * 0.3)]), mix(COOL, GROUND, 0.16 + 0.12 * all), 2.4);
    X.forEach((x, i) => { const k = flash(i); for (let r = 6; r > 0; r--) shape(g, steps(37, (q) => { const a = PI + q * PI; return [x + cos(a) * r * 19 * (0.55 + 0.45 * k), F + 6 + sin(a) * r * 17 * (0.55 + 0.45 * k)]; }), mix(r % 2 ? WARM : PALE, GROUND, min(1, k * (1.25 - r * 0.15)))); });
    for (let i = 0; i < 5; i++) { const s = turn(t * 0.09 + i / 5, 1), x = 40 + i * 78 + s * 46; for (let j = 0; j < 5; j++) disc(g, x + sin(s * 6 + j) * 9 + j * 5, F - 8 - s * 170 - j * 10, 8 + s * 21 + j * 2, mix(COOL, GROUND, 0.3 * (1 - s) * sin(s * PI) ** 0.4)); }
    const land = (y: number, seed: number, tone: string, k: number) => { const top = (x: number) => y + 7 * sin(x * 0.045 + seed) + 5 * sin(x * 0.11 + seed * 2) - 10 * exp(-(((x - 120 - seed * 40) / 24) ** 2)) + 13 * exp(-(((x - 236 + seed * 30) / 30) ** 2)); shape(g, [[-10, 440], ...steps(91, (q) => [-10 + q * 410, top(-10 + q * 410)]), [400, 440]], mix(tone, GROUND, k)); line(g, across((x) => [x, top(x)]), mix(tone, GROUND, k + 0.46), 4); return top; };
    const back = land(F, 0, COOL, 0.12);
    const tree = (x: number, h: number, lean: number, tone: string, w: number) => { const y = back(x) + 8, end: Point = [x + lean * h, y - h]; line(g, [[x, y], [x + lean * h * 0.4, y - h * 0.5], end], tone, w); for (const [at, side, long] of [[0.45, 1, 0.3], [0.62, -1, 0.26], [0.8, 1, 0.17]] as const) { const a = x + lean * h * at, b = y - h * at; line(g, [[a, b], [a + side * h * long * 0.8, b - h * long * 0.7]], tone, w * 0.5); } line(g, [[end[0] - 5, end[1] + 7], end, [end[0] + 4, end[1] - 9]], tone, w * 0.5); };
    tree(48, 128, 0.08, mix(PALE, GROUND, 0.9), 9); tree(146, 86, -0.12, mix(PALE, GROUND, 0.62), 7); tree(284, 152, -0.06, mix(PALE, GROUND, 0.95), 10); tree(362, 98, 0.1, mix(PALE, GROUND, 0.7), 7);
    land(F + 32, 1.4, PALE, 0.09);
    for (let i = 0; i < 5; i++) { const x = 6 + i * 95; line(g, [[x, F + 62], [x + 5, F + 14]], mix(WARM, GROUND, 0.75), 6); }
    line(g, steps(321, (q) => { const a = q * 62; return [-12 + q * 414 + cos(a) * 14, F + 34 + sin(a) * 15 + 3 * sin(q * 20 + t)]; }), mix(INK, GROUND, 0.66), 2.6);
    sink(g, 276, 424);
  },
  // Another world. Its sun has rings, and something very small goes by.
  'science-fiction'(g, t, near) {
    if (near) return;
    const X = 238, Y = 122, R = 78, tilt = -0.34;
    for (let i = 0; i < 46; i++) { const x = turn(i * 97 - t * (1.5 + (i % 4)), 400) - 5, y = (i * 53) % 250; disc(g, x, y, i % 5 ? 1.5 : 2.6, mix(PALE, GROUND, 0.45 + 0.35 * sin(t * 1.3 + i))); }
    const band = (from: number, to: number) => { for (let i = 0; i < 6; i++) line(g, steps(49, (q) => { const a = between(from, to, q), u = cos(a) * (112 + i * 11), v = sin(a) * (25 + i * 2.6); return [X + u * cos(tilt) - v * sin(tilt), Y + u * sin(tilt) + v * cos(tilt)]; }), mix([PALE, WARM, PALE, COOL, PALE, WARM][i], GROUND, 0.9 - i * 0.1), i % 2 ? 3 : 6); };
    band(PI, TAU);
    disc(g, X, Y, R + 5, GROUND); g.save(); g.beginPath(); g.arc(X, Y, R, 0, TAU); g.clip(); g.fillStyle = WARM; g.fillRect(X - R, Y - R, R * 2, R * 2);
    for (let i = 0; i < 9; i++) { const v = -R + i * 20; line(g, steps(41, (q) => { const u = (q * 2 - 1) * R * 1.2, w = v + 5 * sin(u * 0.05 + t * 0.5 + i) + (u / R) ** 2 * -7; return [X + u * cos(tilt) - w * sin(tilt), Y + u * sin(tilt) + w * cos(tilt)]; }), mix(i % 3 ? WARM : PALE, GROUND, i % 3 ? 0.74 : 0.8), 4 + (i % 3) * 3); }
    g.globalAlpha = 0.4; disc(g, X + 46, Y + 30, 0, GROUND); g.globalAlpha = 1; g.restore();
    band(0, PI);
    disc(g, 62, 58, 20, mix(COOL, GROUND, 0.85)); disc(g, 70, 53, 18, GROUND);
    const go = turn(t * 24, 520) - 60, sx = go, sy = 214 - go * 0.2 + 5 * sin(t); line(g, steps(20, (q) => [sx - q * 74, sy + q * 15]), mix(INK, GROUND, 0.32), 3); shape(g, [[sx + 15, sy - 3], [sx - 9, sy - 6], [sx - 4, sy + 2], [sx - 10, sy + 9]], INK);
    for (let j = 0; j < 9; j++) { const ground = (x: number) => 238 + j * 15 - 34 * exp(-(((x - 66 - j * 5) / 40) ** 2)) - 17 * exp(-(((x - 300 + j * 9) / 58) ** 2)) + 3 * sin(x * 0.05 + j); shape(g, [[-10, 440], ...steps(91, (q) => [-10 + q * 410, ground(-10 + q * 410)]), [400, 440]], mix(COOL, GROUND, 0.1 + j * 0.012)); line(g, across((x) => [x, ground(x)]), mix(j % 3 ? COOL : PALE, GROUND, 0.85 - j * 0.07), j ? 3 : 5); }
    sink(g, 270, 424);
  },
  // Four who run. The smallest starts far behind, and gains ground. Nobody arrives.
  'sports-films'(g, t, near) {
    if (near) return;
    const at = (a: number, lane: number): Point => [195 + cos(a) * (92 + lane * 24), 148 + sin(a) * (42 + lane * 21)], now = turn(t, 16) / 16;
    shape(g, ring(195, 148, 74, 26), mix(COOL, GROUND, 0.22));
    for (let i = 0; i < 5; i++) line(g, steps(73, (q) => at(q * TAU, i - 0.5)), mix(i % 4 ? PALE : COOL, GROUND, i % 4 ? 0.5 : 0.9), i % 4 ? 2.6 : 6);
    const seen = ease(now / 0.05) * (1 - ease((now - 0.95) / 0.05));
    [[1, 0, INK, 11], [2, 0.16, PALE, 11], [3, -0.12, COOL, 11], [0, 0, WARM, 7.5]].forEach(([lane, ahead, tone, r], i) => {
      const behind = i === 3 ? between(-2.5, -0.35, now ** 1.4) : (ahead as number), a = now * 3.2 * TAU + behind + 0.6;
      for (let k = 9; k > 0; k--) disc(g, ...at(a - k * 0.055, lane as number), (r as number) * (1 - k * 0.08), tone as string, seen * 0.5 * (1 - k / 10));
      const [x, y] = at(a, lane as number); disc(g, x, y - abs(sin(t * 6 + i)) * 4, r as number, tone as string, seen);
    });
    sink(g, 270, 424);
  },
  // A face, quite still. What goes on inside it drifts over it, and then everything sways.
  'french-impressionism'(g, t, near) {
    if (near) return;
    const giddy = ease((sin(t * 0.36) - 0.1) / 0.6), bend = (x: number, y: number): Point => [x + giddy * (sin(y * 0.022 + t * 1.1) * 22 + sin(t * 0.9) * (300 - y) * 0.07), y + giddy * sin(x * 0.018 + t * 0.8) * 13];
    const face: Point[] = [[196, 22], [152, 30], [124, 62], [119, 96], [106, 126], [92, 148], [106, 156], [108, 170], [102, 180], [111, 190], [108, 204], [120, 224], [150, 230], [170, 236], [174, 272], [160, 306]];
    const smooth = steps(140, (q) => { const p = q * (face.length - 1), i = min(face.length - 2, floor(p)), u = p - i, P = (k: number) => face[min(face.length - 1, max(0, k))], c = (k: 0 | 1) => 0.5 * (2 * P(i)[k] + (P(i + 1)[k] - P(i - 1)[k]) * u + (2 * P(i - 1)[k] - 5 * P(i)[k] + 4 * P(i + 1)[k] - P(i + 2)[k]) * u * u + (3 * P(i)[k] - P(i - 1)[k] - 3 * P(i + 1)[k] + P(i + 2)[k]) * u ** 3); return [c(0), c(1)]; });
    for (let i = 7; i > 0; i--) line(g, smooth.map(([x, y]) => bend(x + i * 21, y + i * 2)), mix(PALE, GROUND, 0.5 - i * 0.05), 2.6);
    // Water, a wheel, and another face.
    g.globalAlpha = 0.8; for (let i = 0; i < 6; i++) line(g, across((x) => bend(x, 206 + i * 15 + sin(x * 0.035 + i + t * 0.9) * 6)), mix(COOL, GROUND, 0.75 - i * 0.07), 4);
    const X = 286 - turn(t * 5, 60) * 0.5, turnBy = t * 0.5; line(g, ring(X, 108, 56).map(([x, y]) => bend(x, y)), mix(WARM, GROUND, 0.85), 5); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + turnBy; line(g, [bend(X + cos(a) * 9, 108 + sin(a) * 9), bend(X + cos(a) * 54, 108 + sin(a) * 54)], mix(WARM, GROUND, 0.7), 3); }
    g.globalAlpha = 1; line(g, smooth.map(([x, y]) => bend(x, y)), INK, 7.5); line(g, steps(13, (q) => bend(126 + q * 26, 122 + sin(q * PI) * 6)), INK, 5); line(g, [bend(104, 180), bend(126, 181)], INK, 4);
    sink(g, 270, 424);
  },
  // Someone in the middle, and five lamps. Each shows another part.
  'citizen-kane'(g, t, near) {
    if (near) return;
    const X = 195, foot = 286, each = 2.6, lamps: Point[] = [[24, 60], [82, 14], [195, -4], [308, 14], [366, 60]], tones = [WARM, COOL, PALE, WARM, COOL];
    const body = [...steps(31, (q) => [X + cos(PI * 0.62 + q * PI * 1.76) * 37, 104 + sin(PI * 0.62 + q * PI * 1.76) * 45]), [X + 20, 158], [X + 76, 178], [X + 96, foot], [X - 96, foot], [X - 76, 178], [X - 20, 158]];
    lamps.forEach(([x, y], i) => {
      const on = max(0, 1 - abs(turn(t / each - i + 2.5, 5) - 2.5) / 0.85), k = ease(on), part: Point = [X + [-62, -24, 0, 26, 58][i], [236, 84, 178, 116, 226][i]], a = Math.atan2(part[1] - y, part[0] - x), w = [40, 34, 36, 33, 42][i];
      shape(g, [[x, y], [part[0] - sin(a) * w, part[1] + cos(a) * w], [part[0] + sin(a) * w, part[1] - cos(a) * w]], mix(tones[i], GROUND, 0.04 + 0.17 * k));
      g.save(); g.beginPath(); for (const [px, py] of body) g.lineTo(px, py); g.clip(); g.beginPath(); g.arc(part[0], part[1], w, 0, TAU); g.clip();
      for (let j = -9; j < 10; j++) line(g, [[part[0] + j * 8 - cos(a) * 60, part[1] - 60], [part[0] + j * 8 + cos(a) * 60, part[1] + 60]], mix(tones[i], GROUND, 0.2 + 0.8 * k), 4.5);
      g.restore(); disc(g, x, y, 10 + 5 * k, mix(tones[i], GROUND, 0.45 + 0.55 * k));
    });
    line(g, [...body, body[0]], GROUND, 11); line(g, [...body, body[0]], mix(INK, GROUND, 0.9), 5);
    sink(g, 268, 424);
  },
  // Two who talk at once. Every word begins before the last is over, and the clock runs.
  'his-girl-friday'(g, t, near) {
    if (near) return;
    const X = 195, Y = 142, a = t * 1.7;
    for (let i = 0; i < 12; i++) { const b = (i / 12) * TAU; line(g, [[X + cos(b) * 112, Y + sin(b) * 112], [X + cos(b) * (i % 3 ? 122 : 128), Y + sin(b) * (i % 3 ? 122 : 128)]], mix(PALE, GROUND, 0.55), i % 3 ? 4 : 7); }
    line(g, ring(X, Y, 134), mix(PALE, GROUND, 0.45), 4); line(g, [[X, Y], [X + cos(a) * 98, Y + sin(a) * 98]], mix(PALE, GROUND, 0.6), 5); line(g, [[X, Y], [X + cos(a / 12) * 60, Y + sin(a / 12) * 60]], mix(PALE, GROUND, 0.6), 8);
    const each = 1.25, n = floor(t / each);
    for (let k = n - 4; k <= n; k++) {
      const old = t / each - k, left = turn(k, 2) === 0, tone = left ? WARM : COOL, grow = ease(old / 0.35), gone = ease((old - 3) / 1.4); if (gone >= 1) continue;
      const w = 148 + turn(k * 37, 44), h = 62, x = left ? 20 : 370 - w, y = 214 - old * 47;
      g.globalAlpha = 1 - gone; g.save(); g.translate(left ? 30 : 360, 236 - old * 47 + 36); g.scale(grow, grow); g.translate(left ? -30 : -360, -(236 - old * 47 + 36));
      const b = [[x + 14, y], [x + w - 14, y], [x + w, y + 14], [x + w, y + h - 14], [x + w - 14, y + h], ...(left ? [[x + 40, y + h], [x + 16, y + h + 19], [x + 20, y + h]] : []), ...(left ? [] : [[x + w - 20, y + h], [x + w - 16, y + h + 19], [x + w - 40, y + h]]), [x + 14, y + h], [x, y + h - 14], [x, y + 14], [x + 14, y]];
      shape(g, b, mix(tone, GROUND, 0.22)); line(g, b, tone, 5);
      for (let r = 0; r < 3; r++) { let u = x + 16; for (let j = 0; u < x + w - 24; j++) { const long = 8 + turn((k * 7 + r * 5 + j) * 13, 22), said = ease((old - (r * 0.28 + (u - x) / w * 0.3)) / 0.12); if (said) line(g, [[u, y + 16 + r * 15], [min(x + w - 14, u + long), y + 16 + r * 15]], INK, 4.6); u += long + 10; } }
      g.restore(); g.globalAlpha = 1;
    }
    sink(g, 280, 424);
  },
  // A car on a road. The light goes with it, and now and then shows more than can be seen from there.
  'north-by-northwest'(g, t, near) {
    if (near) return;
    const much = ease((sin(t * 0.5) - 0.15) / 0.55), R = between(58, 176, much), X = 128, Y = 190, go = t * 46;
    const land = (part: number) => {
      const tone = (c: string, k: number) => mix(c, GROUND, k * part);
      line(g, [[-10, 214], [400, 214]], tone(PALE, 1), 6); line(g, [[-10, 244], [400, 244]], tone(PALE, 1), 6); for (let i = -1; i < 9; i++) { const x = i * 56 - turn(go, 56); line(g, [[x, 229], [x + 25, 229]], tone(PALE, 0.7), 4); }
      for (let i = 0; i < 26; i++) { const x = i * 17 - turn(go * 0.6, 17); line(g, [[x, 206], [x + 3, 172 - 6 * sin(i * 2)]], tone(COOL, 0.8), 3.4); line(g, [[x + 3, 184], [x + 10, 174]], tone(COOL, 0.8), 3); }
      for (let i = 0; i < 4; i++) line(g, across((x) => [x, 262 + i * 13 + sin(x * 0.02 + i + go * 0.02) * 2]), tone(COOL, 0.5 - i * 0.1), 2.6);
      // What waits ahead, on the road and above it.
      const sway = sin(t * 1.3) * 4; shape(g, box(268, 146, 60, 50), tone(WARM, 1)); shape(g, [[332, 196], [332, 162], [350, 162], [362, 180], [362, 196]], tone(WARM, 1)); for (const x of [284, 344]) { disc(g, x, 201, 13, GROUND); disc(g, x, 201, 9, tone(WARM, 1)); } const px = 268 + sin(t * 0.6) * 12, py = 74 + sway; line(g, [[px - 34, py], [px + 28, py]], tone(WARM, 1), 11); line(g, [[px - 24, py - 15], [px - 24, py + 14]], tone(WARM, 1), 6); line(g, [[px + 22, py - 14], [px + 32, py + 4]], tone(WARM, 1), 6);
    };
    land(0.2); g.save(); g.beginPath(); g.arc(X, Y - 18, R, 0, TAU); g.clip(); g.fillStyle = mix(PALE, GROUND, 0.09); g.fillRect(0, 0, 390, 424); land(1); g.restore();
    line(g, ring(X, Y - 18, R), mix(PALE, GROUND, 0.5), 3);
    shape(g, [[X + 40, 190], [X + 40, 198], [X + 40 + (R - 40) * 0.9, 214], [X + 40 + (R - 40) * 0.9, 176]], mix(PALE, GROUND, 0.22)); car(g, X - 8, 214, 0.5, INK, PALE);
    sink(g, 270, 424);
  },
  // One street, from morning to night. The sun goes over it, and the houses shiver with the heat.
  'do-the-right-thing'(g, t, near) {
    if (near) return;
    const day = turn(t / 15 + 0.18, 1), heat = max(0, sin(day * PI)) ** 2, sx = -40 + day * 470, sy = 118 - sin(day * PI) * 82, wobble = (x: number, y: number): Point => [x + heat * sin(y * 0.09 + t * 3.4 + x * 0.02) * 4.4, y];
    for (let i = 9; i > 0; i--) disc(g, sx, sy, 24 + i * 11 + heat * 5, mix(WARM, GROUND, 0.24 - i * 0.022)); disc(g, sx, sy, 25, WARM);
    const wavy = (a: number[], b: number[], tone: string, wide: number) => line(g, steps(17, (q) => wobble(between(a[0], b[0], q), between(a[1], b[1], q))), tone, wide);
    [[-6, 66, 96], [92, 88, 74], [168, 54, 90], [260, 80, 70], [332, 62, 70]].forEach(([x, top, w], i) => {
      const tone = [COOL, PALE, COOL, PALE, COOL][i]; shape(g, [wobble(x, 246), ...steps(12, (q) => wobble(x, between(246, top, q))), ...steps(12, (q) => wobble(x + w, between(top, 246, q)))], mix(tone, GROUND, 0.2));
      wavy([x, 246], [x, top], tone, 5); wavy([x + w, 246], [x + w, top], tone, 5); wavy([x - 4, top], [x + w + 4, top], tone, 8);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) { const u = x + w * (0.2 + c * 0.38), v = top + 18 + r * 46; if (v > 214) continue; const lit = sin(i * 3 + r * 2 + c * 5 + floor(t / 2)) > 0.1; shape(g, [wobble(u, v), wobble(u + w * 0.22, v), wobble(u + w * 0.22, v + 27), wobble(u, v + 27)], lit ? mix(WARM, GROUND, 0.85) : mix(tone, GROUND, 0.5)); }
    });
    for (let i = 0; i < 4; i++) line(g, across((x) => wobble(x, 250 + i * 13)), mix(PALE, GROUND, 0.75 - i * 0.16), i ? 2.6 : 6);
    [[17, 0, INK, 0.62], [-13, 130, WARM, 0.56], [-21, 300, PALE, 0.6], [11, 230, INK, 0.5]].forEach(([pace, from, tone, k], i) => { const x = turn((from as number) + t * (pace as number) * 1.4, 530) - 70; const s = (k as number) * 0.62; g.save(); g.translate(x, 270 + i * 3); g.scale((pace as number) > 0 ? 1 : -1, 1); shape(g, [[-100, -16], [-100, -60], [-60, -68], [-38, -104], [36, -104], [64, -68], [102, -60], [102, -16]].map(([u, v]) => [u * s, v * s]), GROUND); car(g, 0, 0, s, tone as string, i === 2 ? INK : PALE); g.restore(); });
    sink(g, 278, 424);
  },
  // Two cups of tea, side by side. The picture leaves them for an empty hall, a train, and washing in the wind, and comes back.
  'tokyo-story'(g, t, near) {
    if (near) return;
    const each = 3.6, n = floor(t / each), now = turn(t, each), k = turn(n, 4), seen = ease(now / 0.35) * (1 - ease((now - each + 0.35) / 0.35)), L = 40, T = 42, W = 310, H = 222, base = T + H;
    for (let i = 1; i < 6; i++) line(g, box(L - i * 13, T - i * 13, W + i * 26, H + i * 26), mix(COOL, GROUND, 0.4 - i * 0.06), 2.6);
    g.save(); g.beginPath(); g.rect(L, T, W, H); g.clip(); g.globalAlpha = seen;
    if (k === 0) { for (const x of [92, 195, 298]) line(g, [[x, T], [x, base - 44]], mix(PALE, GROUND, 0.5), 5); for (let i = 1; i < 5; i++) line(g, [[L, T + i * 36], [L + W, T + i * 36]], mix(PALE, GROUND, 0.26), 2.6); line(g, [[L, base - 44], [L + W, base - 44]], mix(PALE, GROUND, 0.6), 5); [[152, INK], [238, WARM]].forEach(([x, tone], i) => { const X = x as number, c = tone as string; shape(g, [[X - 30, base - 74], [X + 30, base - 74], [X + 27, base - 48], [X + 17, base - 32], [X - 17, base - 32], [X - 27, base - 48]], c); line(g, [[X - 13, base - 27], [X + 13, base - 27]], c, 7); for (const s of [-10, 10]) line(g, steps(19, (q) => [X + s + sin(q * 6 - t * 1.6 + i + s) * 5 * q, base - 84 - q * 46]), mix(PALE, GROUND, 0.7), 3.6); }); line(g, [[L + 34, base - 20], [L + W - 34, base - 20]], PALE, 8); for (const x of [96, 294]) line(g, [[x, base - 16], [x, base]], PALE, 8); }
    if (k === 1) { for (let i = 0; i < 6; i++) { const z = 1 / (1 + i * 0.55), w = 150 * z, h = 128 * z; line(g, box(195 - w, 150 - h, w * 2, h * 2), mix(i % 2 ? PALE : COOL, GROUND, 0.95 - i * 0.1), 7 * z + 1.5); } for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) line(g, [[195 + a * 150, 150 + b * 128], [195 + a * 40, 150 + b * 34]], mix(COOL, GROUND, 0.6), 3); for (const x of [176, 200]) line(g, [[x, 222], [x + 11, 222]], WARM, 8); }
    if (k === 2) { const x0 = 420 - now * 170; for (let i = 0; i < 5; i++) { const x = x0 + i * 104; shape(g, box(x, 138, 96, 54), WARM); for (let j = 0; j < 4; j++) shape(g, box(x + 10 + j * 21, 148, 13, 18), GROUND); } line(g, [[L, 200], [L + W, 200]], PALE, 6); for (let i = 0; i < 6; i++) line(g, [[L + 20 + i * 54, 200], [L + 20 + i * 54, base]], mix(PALE, GROUND, 0.6), 6); for (const x of [96, 292]) { line(g, [[x, 138], [x, 70]], mix(COOL, GROUND, 0.9), 5); line(g, [[x - 17, 82], [x + 17, 82]], mix(COOL, GROUND, 0.9), 5); } line(g, [[L, 74], [L + W, 80]], mix(COOL, GROUND, 0.8), 2.6); }
    if (k === 3) { line(g, steps(21, (q) => [L + q * W, 84 + sin(q * PI) * 10]), PALE, 5); [[70, COOL], [146, INK], [222, WARM], [292, COOL]].forEach(([x, tone], i) => { const wind = (v: number) => sin(t * 1.9 - v * 0.03 + i) * v * 0.16; const w = i % 2 ? 52 : 44, h = i % 2 ? 96 : 74, cloth = [...steps(12, (q) => [(x as number) + wind(q * h) + 6, 92 + q * h]), ...steps(12, (q) => [(x as number) + w + wind((1 - q) * h) + 6, 92 + (1 - q) * h])]; shape(g, cloth, mix(tone as string, GROUND, 0.85)); }); line(g, [[L, base - 14], [L + W, base - 14]], mix(PALE, GROUND, 0.5), 5); }
    g.restore(); line(g, box(L, T, W, H), INK, 6);
    sink(g, 292, 424);
  },
  // Two windows that never meet: in one a tin, in the other a fish. A plane goes from one to the other, and both turn after it.
  'chungking-express'(g, t, near) {
    if (near) return;
    const now = turn(t, 9), px = -70 + (now / 9) * 560, py = 92 - sin((now / 9) * PI) * 26, look = min(1, max(-1, (px - 195) / 120));
    for (let i = 0; i < 9; i++) for (const s of [0, 1]) line(g, [[s ? 390 : 0, 24 + i * 31], [s ? 208 : 182, 24 + i * 31 + sin(t * 0.4 + i) * 2]], mix(s ? COOL : WARM, GROUND, 0.3 - i * 0.015), 3);
    [[96, WARM], [294, COOL]].forEach(([x, tone]) => {
      const X = x as number, c = tone as string; g.fillStyle = mix(c, GROUND, 0.16); g.fillRect(X - 74, 34, 148, 206); line(g, box(X - 74, 34, 148, 206), c, 6); line(g, [[X, 34], [X, 240]], mix(c, GROUND, 0.6), 3);
      if (X < 195) {
        // The label goes round it.
        shape(g, box(X - 34, 138, 68, 96), INK); shape(g, box(X - 34, 156, 68, 60), c); for (let i = -4; i < 5; i++) { const a = i * 0.7 + look * 1.6; if (cos(a) > 0) disc(g, X + sin(a) * 30, 186, 9 * cos(a) + 1, i % 2 ? INK : GROUND); } for (const y of [138, 234]) line(g, [[X - 36, y], [X + 36, y]], INK, 6);
      } else {
        line(g, steps(41, (q) => { const a = -1.05 + q * (TAU - 2.1) - PI / 2 + 1.05 + 1.05; return [X + cos(a) * 52, 178 + sin(a) * 50]; }), INK, 6); line(g, [[X - 30, 134], [X + 30, 134]], INK, 6);
        g.save(); g.translate(X + sin(t * 0.7) * 6, 182 + sin(t * 1.1) * 4); g.scale(look || 0.01, 1); shape(g, [...steps(21, (q) => [cos(q * TAU) * 21, sin(q * TAU) * 12])], WARM); shape(g, [[-17, 0], [-35, -13 + sin(t * 6) * 3], [-35, 13 + sin(t * 6) * 3]], WARM); disc(g, 11, -3, 2.6, GROUND); g.restore();
        for (let i = 0; i < 2; i++) line(g, steps(15, (q) => [X - 42 + q * 84, 156 + i * 0 + sin(q * 9 + t * 2) * 2]), mix(c, GROUND, 0.9), 3);
      }
    });
    line(g, [[195, 20], [195, 290]], mix(PALE, GROUND, 0.7), 4);
    const plane = (d: number, c: string) => { line(g, [[px - 32, py], [px + 30, py - 3]], c, 11 + d); line(g, [[px + 4, py], [px - 15, py + 23]], c, 6 + d); line(g, [[px + 4, py - 2], [px - 9, py - 21]], c, 5 + d); line(g, [[px - 30, py], [px - 39, py - 15]], c, 6 + d); }; plane(8, GROUND); plane(0, PALE);
    sink(g, 262, 424);
  },
  // A cigarette, left lying. Its smoke goes up without a break, while below it a piece of time is missing, and then another.
  breathless(g, t, near) {
    if (near) return;
    const each = 1.7, n = floor(t / each), left = 1 - turn(n, 7) / 7 * 0.72, X = 210, Y = 216;
    const lie = [[-8, 0], [3, 4], [-3, -3], [9, 2], [-6, 5], [5, -2], [0, 3]][turn(n, 7)], tip: Point = [X + 34 - 176 * left + lie[0], Y - 36 - 34 * left + lie[1]], butt: Point = [X + 96 + lie[0], Y - 22 + lie[1]];
    // The smoke begins at the same place whatever lies there.
    for (let i = 0; i < 5; i++) line(g, steps(64, (q) => { const up = q * 320, wide = q ** 1.4; return [between(tip[0], 118, ease(q / 0.24)) + sin(up * 0.021 - t * 1.15 + i * 0.5) * (6 + wide * 74) + (i - 2) * wide * 26, tip[1] - 6 - up * 0.82]; }), mix(i % 2 ? COOL : PALE, GROUND, 0.92 - i * 0.13), 6 - i * 0.7);
    shape(g, ring(X, Y + 16, 132, 36), mix(COOL, GROUND, 0.3)); line(g, ring(X, Y + 16, 132, 36), COOL, 6); line(g, ring(X, Y + 8, 98, 21), mix(COOL, GROUND, 0.75), 4);
    for (let i = 0; i < 6 - floor(left * 6); i++) disc(g, X - 52 + i * 21, Y + 10 + sin(i * 2.3) * 6, 5 + sin(i) * 2, mix(PALE, GROUND, 0.5));
    line(g, [tip, butt], GROUND, 25); line(g, [tip, butt], INK, 17); line(g, [[between(butt[0], tip[0], 0.02), between(butt[1], tip[1], 0.02)], [butt[0] - 34, butt[1] - 34 * (butt[1] - tip[1]) / (butt[0] - tip[0])]], WARM, 17);
    disc(g, tip[0], tip[1], 10, mix(PALE, GROUND, 0.7)); disc(g, tip[0] + 1, tip[1], 7, WARM); for (let i = 3; i > 0; i--) disc(g, tip[0], tip[1], 9 + i * 7, WARM, 0.1);
    sink(g, 270, 424);
  },
  // A house cut open. The light goes through it along straight lines only, to the side or up and down, and stops in each room.
  'moonrise-kingdom'(g, t, near) {
    if (near) return;
    const L = 36, T = 84, W = 106, H = 100, way: Point[] = [[0, 1], [1, 1], [1, 0], [2, 0], [2, 1], [1, 1], [1, 0], [0, 0]], each = 2.4, n = floor(t / each), k = ease((turn(t, each) - 1.35) / 1.05), a = way[turn(n, 8)], b = way[turn(n + 1, 8)], cx = between(a[0], b[0], k), cy = between(a[1], b[1], k);
    shape(g, [[195, 14], [L - 12, T], [L + W * 3 + 12, T]], mix(COOL, GROUND, 0.26)); line(g, [[L - 14, T], [195, 14], [L + W * 3 + 14, T]], COOL, 7); line(g, [[288, 44], [288, 14], [308, 14], [308, 53]], COOL, 5);
    line(g, ring(195, 54, 12), PALE, 4);
    const things = [
      (x: number, y: number, c: (tone: string) => string) => { line(g, [[x + 12, y + 76], [x + 12, y + 42]], c(PALE), 5); line(g, [[x + 12, y + 62], [x + 94, y + 62], [x + 94, y + 78]], c(PALE), 6); shape(g, box(x + 14, y + 48, 76, 13), c(WARM)); shape(g, box(x + 16, y + 42, 22, 10), c(INK)); },
      (x: number, y: number, c: (tone: string) => string) => { shape(g, box(x + 34, y + 14, 38, 40), c(COOL)); line(g, box(x + 34, y + 14, 38, 40), c(PALE), 4); line(g, [[x + 53, y + 14], [x + 53, y + 54]], c(PALE), 3); shape(g, box(x + 37, y + 62, 12, 20), c(WARM)); shape(g, box(x + 57, y + 62, 12, 20), c(WARM)); line(g, [[x + 48, y + 66], [x + 58, y + 66]], c(WARM), 5); for (const u of [43, 63]) line(g, ring(x + u, y + 82, 7, 3), c(INK), 3); },
      (x: number, y: number, c: (tone: string) => string) => { for (let r = 0; r < 3; r++) { line(g, [[x + 14, y + 30 + r * 22], [x + 92, y + 30 + r * 22]], c(PALE), 4); for (let i = 0; i < 8; i++) if ((i + r * 3) % 5) shape(g, box(x + 17 + i * 9, y + 14 + r * 22 + ((i + r) % 3) * 2, 6.5, 14 - ((i + r) % 3) * 2), c([WARM, INK, COOL][(i + r) % 3])); } },
      (x: number, y: number, c: (tone: string) => string) => { line(g, [[x + 53, y], [x + 53, y + 24]], c(PALE), 3); shape(g, [[x + 34, y + 38], [x + 44, y + 22], [x + 62, y + 22], [x + 72, y + 38]], c(WARM)); line(g, [[x + 18, y + 64], [x + 88, y + 64]], c(INK), 6); line(g, [[x + 53, y + 64], [x + 53, y + 80]], c(PALE), 6); for (const u of [36, 70]) shape(g, box(x + u - 6, y + 54, 12, 8), c(COOL)); },
      (x: number, y: number, c: (tone: string) => string) => { shape(g, box(x + 22, y + 46, 62, 34), c(COOL)); line(g, box(x + 22, y + 46, 62, 34), c(INK), 4); line(g, ring(x + 53, y + 42, 26, 6), c(INK), 4); const s = t * 2.4; line(g, [[x + 53, y + 42], [x + 53 + cos(s) * 20, y + 42 + sin(s) * 4.6]], c(WARM), 4); line(g, [[x + 80, y + 26], [x + 66, y + 38]], c(PALE), 4); },
      (x: number, y: number, c: (tone: string) => string) => { shape(g, box(x + 32, y + 10, 42, 70), c(WARM)); line(g, box(x + 32, y + 10, 42, 70), c(PALE), 5); disc(g, x + 66, y + 48, 3.6, c(INK)); shape(g, box(x + 8, y + 58, 16, 22), c(COOL)); for (const d of [-9, 0, 9]) line(g, [[x + 16, y + 58], [x + 16 + d, y + 38 + abs(d) * 0.7]], c(PALE), 3.6); },
    ];
    for (let i = 0; i < 6; i++) {
      const u = i % 3, v = floor(i / 3), x = L + u * W, y = T + v * H, lit = max(0, 1 - max(abs(cx - u), abs(cy - v))), much = 0.36 + 0.64 * ease(lit);
      g.fillStyle = mix(PALE, GROUND, 0.05 + 0.19 * ease(lit)); g.fillRect(x, y, W, H); things[i](x, y + (i === 1 ? 5 : i === 3 ? 0 : 12), (tone) => mix(tone, GROUND, much));
    }
    for (let i = 0; i < 3; i++) line(g, [[L - (i === 2 ? 26 : 0), T + i * H], [L + W * 3 + (i === 2 ? 26 : 0), T + i * H]], mix(COOL, GROUND, 0.9), i === 1 ? 5 : 7); for (let i = 0; i < 4; i++) line(g, [[L + i * W, T], [L + i * W, T + 2 * H]], mix(COOL, GROUND, 0.9), i % 3 ? 5 : 7);
    line(g, box(L + cx * W, T + cy * H, W, H), GROUND, 13); line(g, box(L + cx * W, T + cy * H, W, H), INK, 6.5);
    for (let i = 1; i < 4; i++) line(g, across((x) => [x, T + 2 * H + i * 14 + sin(x * 0.03 + i) * 2]), mix(COOL, GROUND, 0.6 - i * 0.13), 3);
    sink(g, 300, 424);
  },
  // The camera walks over the city on its three legs, taller than the houses.
  'man-with-a-movie-camera'(g, t, near) {
    if (near) return;
    const pace = 1.5, go = t * 34, X = 195, high = (n: number) => 34 + turn(n * 47, 58), roofs = (far: number, wide: number, foot: number, much: number, scale: number) => { const d = go * far; for (let i = floor((d - 40) / wide); i * wide - d < 430; i++) { const x = i * wide - d, h = high(i + far * 90) * scale, tone = mix(turn(i, 3) ? COOL : PALE, GROUND, much); shape(g, box(x + 2, foot - h, wide - 5, h + 190), mix(COOL, GROUND, much * 0.36)); line(g, [[x + 2, foot + 120], [x + 2, foot - h], [x + wide - 3, foot - h], [x + wide - 3, foot + 120]], tone, 4); if (turn(i, 4) === 1) line(g, [[x + wide * 0.7, foot - h], [x + wide * 0.7, foot - h - 22 * scale]], tone, 7 * scale); for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) shape(g, box(x + wide * (0.2 + c * 0.36), foot - h + 12 + r * 20, wide * 0.17, 9), mix(turn(i * 3 + r + c * 2, 4) ? WARM : COOL, GROUND, much * 0.95)); } };
    roofs(0.35, 44, 178, 0.4, 0.9);
    const bob = abs(sin(t * pace * PI)) * 5, hip: Point = [X - 4, 104 - bob];
    [0, 1, 2].forEach((i) => { const p = turn(t * pace / 2 + i / 3, 1), step = p < 0.62 ? between(1, -1, p / 0.62) : between(-1, 1, ease((p - 0.62) / 0.38)), lift = p < 0.62 ? 0 : sin(((p - 0.62) / 0.38) * PI) * 26, foot: Point = [hip[0] + (i - 1) * 34 + step * 40, 270 - lift], knee: Point = [between(hip[0], foot[0], 0.5) + 5, between(hip[1], foot[1], 0.5) - lift * 0.2], tone = [PALE, INK, PALE][i]; line(g, [hip, knee, foot], GROUND, 17); line(g, [hip, knee], tone, 9); line(g, [knee, foot], tone, 6); disc(g, ...knee, 6.5, tone); });
    g.save(); g.translate(hip[0], hip[1]); g.rotate(sin(t * 0.55) * 0.13);
    const body = box(-46, -72, 88, 66); shape(g, body, GROUND); line(g, body, GROUND, 15); shape(g, body, mix(WARM, GROUND, 0.3)); line(g, body, WARM, 6); line(g, [[-24, -2], [22, -2]], INK, 9);
    for (const [x, r] of [[-22, 21], [20, 21]]) { shape(g, ring(x, -92, r), GROUND); line(g, ring(x, -92, r), PALE, 5); for (let i = 0; i < 3; i++) { const a = t * 1.8 + (i / 3) * TAU; line(g, [[x, -92], [x + cos(a) * (r - 4), -92 + sin(a) * (r - 4)]], mix(PALE, GROUND, 0.8), 3.4); } }
    shape(g, [[44, -54], [78, -62], [78, -18], [44, -26]], GROUND); shape(g, [[44, -54], [78, -62], [78, -18], [44, -26]], mix(COOL, GROUND, 0.6)); line(g, [[44, -54], [78, -62], [78, -18], [44, -26]], COOL, 5); line(g, ring(78, -40, 7, 22), INK, 5);
    const a = t * 3.6; line(g, [[-20, -38], [-20 + cos(a) * 19, -38 + sin(a) * 19]], INK, 6); disc(g, -20 + cos(a) * 19, -38 + sin(a) * 19, 6, INK); g.restore();
    roofs(1, 72, 262, 0.95, 0.72);
    sink(g, 270, 424);
  },
  // Beside a road at night. The same cup falls again and again, and never comes down in the same place.
  'the-thin-blue-line'(g, t, near) {
    if (near) return;
    const spin = t * 1.9, glow = max(0, cos(spin)), each = 5.2, n = floor(t / each), now = turn(t, each) / each, at = (i: number) => 128 + turn(i * 83 + 40, 176);
    for (let i = 0; i < 9; i++) { const x = 20 + i * 47, h = 30 + turn(i * 29, 40); shape(g, box(x - 16, 126 - h, 30, h), mix(COOL, GROUND, 0.17)); disc(g, x, 122 - h, 3, WARM, 0.35 + 0.65 * max(0, sin(t * 1.5 + i * 1.9))); }
    shape(g, [[-10, 128], [400, 128], [400, 330], [-10, 330]], mix(COOL, GROUND, 0.11));
    line(g, [[-10, 128], [400, 128]], mix(PALE, GROUND, 0.7), 4); line(g, [[-20, 268], [410, 238]], mix(PALE, GROUND, 0.75), 6); for (let i = 0; i < 6; i++) line(g, [[-6 + i * 74, 174 - i * 1.6], [30 + i * 74, 173 - i * 1.6]], mix(PALE, GROUND, 0.42), 4);
    // The light goes round, and takes in the road as it passes.
    const sweep = -0.1 + sin(spin * 0.5) * 0.5; for (let i = 3; i > 0; i--) shape(g, [[52, 104], [52 + cos(sweep + 0.5 - i * 0.07) * 460, 104 + sin(sweep + 0.62 - i * 0.07) * 330], [52 + cos(sweep + 0.5 + i * 0.07) * 460, 104 + sin(sweep + 0.62 + i * 0.07) * 330]], mix(WARM, GROUND, 0.06 + (3 - i) * 0.05));
    car(g, 58, 152, 0.62, mix(COOL, GROUND, 0.95), INK); for (let i = 4; i > 0; i--) disc(g, 52, 101, 6 + i * 9, WARM, glow * 0.12); shape(g, box(43, 95, 18, 11), mix(WARM, GROUND, 0.55 + 0.45 * glow));
    // Where it came down before.
    const spill = (i: number, much: number, q: number) => { const x = at(i), y = 232 + turn(i * 31, 20); g.globalAlpha = much; shape(g, steps(33, (u) => { const a = u * TAU, r = (30 + 9 * sin(a * 3 + i) + 5 * sin(a * 5 + i * 2)) * q; return [x + 24 + cos(a) * r * 1.35, y + 9 + sin(a) * r * 0.36]; }), PALE); g.globalAlpha = 1; };
    const land = 0.56, down = min(1, now / land), wet = ease((now - land) / 0.2); for (let k = 3; k > 0; k--) spill(n - k, k === 3 ? 0.3 * (1 - now) : 0.5 - k * 0.1, 1); if (wet) spill(n, 0.95, wet);
    const x = between(96, at(n), down), y = between(98, 226 + turn(n * 31, 20), down) - sin(down * PI) * 128, tilt = down < 1 ? down * (5.4 + turn(n, 3) * 0.5) : between(5.4 + turn(n, 3) * 0.5, floor(4.9 / PI) * PI + PI / 2, ease((now - land) / 0.08));
    for (let i = 0; i < 6; i++) { const b = down - 0.05 - i * 0.035; if (down < 1 && b > 0) disc(g, between(96, at(n), b), between(98, 226, b) - sin(b * PI) * 128 + i * 3, 6.5 - i * 0.8, PALE, 0.9 - i * 0.12); }
    g.globalAlpha = now > 0.93 ? (1 - now) / 0.07 : min(1, now / 0.05); g.save(); g.translate(x, y); g.rotate(tilt); const cup = [[-15, -25], [15, -25], [11, 24], [-11, 24]]; line(g, [...cup, cup[0]], GROUND, 13); shape(g, cup, INK); shape(g, [[-13.5, -8], [13.5, -8], [12, 9], [-12, 9]], WARM); line(g, [[-18, -26], [18, -26]], INK, 6); line(g, [[4, -28], [11, -49]], COOL, 5); g.restore(); g.globalAlpha = 1;
    sink(g, 272, 424);
  },
  // A blank page. Lines come, are crossed out, and come again a little differently, until there is a house, and there is light in it.
  preparing(g, t, near) {
    if (near) return;
    const now = turn(t, 13), page = [[74, 26], [322, 18], [330, 282], [68, 288]], gone = 1 - ease((now - 12.3) / 0.6);
    for (let i = 1; i < 6; i++) line(g, [...page, page[0]].map(([x, y]) => [195 + (x - 195) * (1 + i * 0.13), 150 + (y - 150) * (1 + i * 0.1)]), mix(COOL, GROUND, 0.42 - i * 0.06), 2.6);
    shape(g, page, mix(PALE, GROUND, 0.13)); line(g, [...page, page[0]], PALE, 5);
    const stroke = (points: number[][], from: number, tone: string, wide: number, alpha = 1) => { const q = ease((now - from) / 0.7); if (!q) return; const all = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1])), whole = all.reduce((a, b) => a + b) * q; let d = 0; const out = [points[0]]; for (let i = 0; i < all.length && d < whole; i++) { const u = min(1, (whole - d) / all[i]); out.push([between(points[i][0], points[i + 1][0], u), between(points[i][1], points[i + 1][1], u)]); d += all[i]; } g.globalAlpha = alpha * gone; line(g, out, tone, wide); g.globalAlpha = 1; };
    const house = (x: number, y: number, w: number, h: number, r: number) => [[x, y], [x, y - h], [x + w / 2, y - h - r], [x + w, y - h], [x + w, y], [x, y]];
    const first = 1 - 0.72 * ease((now - 2.4) / 0.5), second = 1 - 0.72 * ease((now - 5) / 0.5);
    stroke(house(104, 226, 70, 96, 30), 0.2, COOL, 4, first); stroke([[96, 236], [186, 90]], 1.7, WARM, 5, first); stroke([[96, 92], [184, 234]], 1.95, WARM, 5, first);
    stroke(house(206, 238, 104, 50, 66), 2.7, COOL, 4, second); stroke([[198, 246], [316, 120]], 4.3, WARM, 5, second); stroke([[200, 122], [314, 244]], 4.55, WARM, 5, second);
    stroke(house(142, 248, 116, 84, 54), 5.4, INK, 7); stroke([[206, 248], [206, 196], [238, 196], [238, 248]], 6.4, INK, 6); stroke(box(160, 184, 28, 26), 6.9, WARM, 6); stroke([[92, 248], [300, 248]], 7.3, PALE, 5);
    if (now > 8) { const on = ease((now - 8) / 0.8), up = ease((now - 8.6) / 2); g.globalAlpha = gone * on; shape(g, box(163, 187, 22, 20), WARM); shape(g, [[162, 214], [186, 214], [178, 246], [130, 246]], mix(WARM, GROUND, 0.3)); line(g, [[226, 140], [226, 116], [238, 116], [238, 152]], INK, 6); line(g, steps(25, (q) => [232 + sin(q * 7 - t * 1.4) * 9 * q + q * 16, 108 - q * 62 * up]), PALE, 5); g.globalAlpha = 1; }
    sink(g, 290, 424);
  },
  // Cards in the order of the story. The lamp goes to them by place, and not by number.
  shooting(g, t, near) {
    if (near) return;
    const place = [0, 1, 0, 2, 1, 0, 2, 1], order = [0, 2, 5, 1, 4, 7, 3, 6], each = 1.5, now = turn(t, each * 10.4), step = min(7, floor(now / each)), part = now / each - step, done = now < each * 9.6 ? 1 : 1 - ease((now - each * 9.6) / 0.6), tones = [WARM, COOL, PALE];
    const spot = (i: number): Point => [52 + (i % 4) * 95, 92 + floor(i / 4) * 106], from = spot(order[max(0, step - 1)]), to = spot(order[step]), go = ease(part / 0.55), lamp: Point = [between(from[0], to[0], go), between(from[1], to[1], go)];
    for (let i = 7; i > 0; i--) disc(g, ...lamp, 34 + i * 12, mix(PALE, GROUND, 0.17 - i * 0.02));
    place.forEach((p, i) => {
      const [x, y] = spot(i), at = order.indexOf(i), k = at < step ? 1 : at === step ? ease((part - 0.45) / 0.4) : 0, open = k * done, turned = abs(cos(open * PI)), front = open > 0.5, w = 37 * max(0.06, turned);
      shape(g, box(x - w, y - 40, w * 2, 80), front ? mix(tones[p], GROUND, 0.85) : mix(COOL, GROUND, 0.1)); line(g, box(x - w, y - 40, w * 2, 80), front ? tones[p] : mix(PALE, GROUND, 0.55), 5);
      if (turned < 0.3) return;
      // Its place in the story, as strokes to count.
      for (let j = 0; j <= i; j++) { const c = j % 4, r = floor(j / 4), cx = x + (c - 1.5) * 13 * turned; line(g, [[cx, y - 23 + r * 27], [cx, y - 6 + r * 27]], front ? GROUND : mix(PALE, GROUND, 0.7), 5); }
    });
    const [x, y] = lamp; g.save(); g.translate(x, y - 54); shape(g, [[-9, -12], [9, -12], [18, 10], [-18, 10]], INK); disc(g, 0, 13, 6, WARM); g.restore();
    sink(g, 266, 424);
  },
  // Loose strips. They find their row, some are cut away, and what is left begins to run.
  finishing(g, t, near) {
    if (near) return;
    const now = turn(t + 4, 14), gather = ease((now - 1.6) / 1.8), snip = ease((now - 4.6) / 0.8), join = ease((now - 5.8) / 0.9), run = max(0, now - 7), end = 1 - ease((now - 13.2) / 0.7), start = ease(now / 0.6), out = [2, 5];
    let kept = 0;
    for (let i = 0; i < 8; i++) {
      const cut = out.includes(i), row: Point = [195 + (i - 3.5) * 50, 150], place = cut ? 0 : kept++;
      const loose: Point = [44 + ((i * 113) % 312) + sin(t * 0.5 + i * 2) * 13, 52 + ((i * 71) % 200) + cos(t * 0.42 + i) * 11], tight = 195 + (place - 2.5) * 62;
      const x = between(between(loose[0], row[0], gather), cut ? row[0] : tight, join) - (cut ? 0 : turn(run * 60, 62)), y = between(loose[1], row[1], gather) + (cut ? snip * 200 : 0), a = (1 - gather) * sin(i * 5) * 0.9 + (cut ? snip * 0.7 : 0), tone = cut ? COOL : [WARM, PALE][place % 2];
      const strip = (at: number, k: number) => {
        g.save(); g.globalAlpha = k; g.translate(at, y); g.rotate(a); const w = between(21, 31, cut ? 0 : join);
        shape(g, box(-w, -48, w * 2, 96), mix(tone, GROUND, 0.32)); line(g, box(-w, -48, w * 2, 96), tone, 4.5); for (const v of [-38, 38]) for (let j = -1; j < 2; j++) shape(g, box(j * 14 - 4, v - 4, 8, 8), tone);
        for (let j = 0; j < 2; j++) line(g, [[-w + 7, 14 + j * 9], [w - 7, 14 + j * 9]], mix(tone, GROUND, 0.7), 3); disc(g, 0, 4 - 22 * abs(sin(i * 1.1 + run * 1.6)), 9, INK); g.restore(); g.globalAlpha = 1;
      };
      strip(x, start * end * (cut ? 1 - snip : 1)); if (!cut && run > 0) { strip(x + 372, end); strip(x - 372, end); }
    }
    // The part that is seen.
    if (join > 0) { g.globalAlpha = join * end; line(g, box(152, 90, 86, 120), GROUND, 13); line(g, box(152, 90, 86, 120), INK, 7); g.globalAlpha = 1; }
    if (now > 4 && now < 5.6) for (const i of out) { const x = 195 + (i - 3.5) * 50, open = 0.5 * abs(cos((now - 4) * 5)); for (const s of [-1, 1]) for (const side of [-1, 1]) line(g, [[x + side * 25, 88], [x + side * 25 + s * sin(open) * 26, 88 - cos(open) * 26]], INK, 4); }
    sink(g, 288, 424);
  },
  // Five ribbons, and one film that ties them.
  'whole-films'(g, t, near) {
    if (near) return;
    const tones = [WARM, COOL, PALE, COOL, WARM], X = 195, Y = 150;
    const ribbon = (i: number, from: number, to: number) => { for (let k = 0; k < 9; k++) line(g, across((x) => {
      const start = 10 + i * 68, d = (x - X) / 92, pull = exp(-(d * d));
      return [x, between(start + sin(x * 0.013 + t * 0.5 + i) * 9, Y + sin(t * 0.7 + i * 1.257 + x * 0.045) * 38, pull) + (k - 4) * 4.4 * (1 - 0.5 * pull)];
    }).filter(([x]) => x > from && x < to), mix(tones[i], GROUND, 0.75 - abs(k - 4) * 0.05), 3.4); };
    for (let i = 0; i < 5; i++) ribbon(i, -20, 420);
    line(g, box(130, 70, 130, 160), GROUND, 17); line(g, box(130, 70, 130, 160), INK, 8);
    // On the right three of them go over the frame.
    for (let i = 0; i < 5; i += 2) ribbon(i, 236, 288);
    sink(g, 280, 424);
  },
  // What stands in front of the camera sends its light through one small hole, and arrives upside down.
  showing(g, t, near) {
    if (near) return;
    const X = 208, Y = 142, sway = sin(t * 0.8) * 7, from: [number, number, string][] = [[68 + sway, 40, WARM], [28 + sway * 0.8, 92, PALE], [108 + sway * 0.8, 92, INK], [68, 150, INK], [44, 240, COOL], [92, 240, COOL]], k = 0.74, over = ([x, y]: number[]): Point => [X + (X - x) * k, Y + (Y - y) * k];
    // The room behind the hole.
    shape(g, box(X, 22, 160, 240), mix(COOL, GROUND, 0.13)); for (let i = 0; i < 5; i++) line(g, box(X + 13 + i * 12, 34 + i * 12, 147 - i * 12, 216 - i * 24).slice(0, 5), mix(COOL, GROUND, 0.34 - i * 0.05), 2.4);
    from.forEach(([x, y, tone], i) => { for (let j = -2; j < 3; j++) { const a = [x, y + j * 4.5], b = over(a); line(g, [a, [X, Y], b], mix(tone, GROUND, j ? 0.3 : 0.62), j ? 2 : 3); }
      for (let j = 0; j < 3; j++) { const q = turn(t * 0.32 + i * 0.17 + j / 3, 1), b = over([x, y]); disc(g, between(x, b[0], q), between(y, b[1], q), 3.6, tone, sin(q * PI)); } });
    const oak = (put: (p: number[]) => number[], size: number) => {
      const l = (points: number[][], tone: string, wide: number) => line(g, points.map(put), tone, wide * size), top = (x: number, y: number, r: number, tone: string) => { const [u, v] = put([x + sway * (1 - (y - 40) / 200), y]); disc(g, u, v, r * size, tone); };
      l([[68, 236], [68, 100]], INK, 19); for (let i = 0; i < 3; i++) l([[34 - i * 4, 240 + i * 9], [102 + i * 4, 240 + i * 9]], COOL, 5 - i);
      top(42, 106, 27, WARM); top(95, 106, 27, WARM); top(68, 72, 33, WARM); for (const [x, y] of [[58, 60], [80, 78], [42, 100], [96, 108], [68, 104]]) top(x, y, 4.5, GROUND);
    };
    oak((p) => p, 1); oak(over, k);
    line(g, [[X, 22], [X, Y - 11]], INK, 8); line(g, [[X, Y + 11], [X, 262]], INK, 8); line(g, [[X, 22], [X + 160, 22], [X + 160, 262], [X, 262]], INK, 6);
    sink(g, 272, 424);
  },
  // The same sun over the same sea, three times: as it is, as shapes, and as someone draws it.
  beyond(g, t, near) {
    if (near) return;
    const W = 216, H = 158, T = 66, gap = 20, go = turn(t * 17, 3 * (W + gap)), frame = floor(t * 6);
    const paint = [
      (x: number) => { for (let i = 0; i < 9; i++) shape(g, box(x, T + i * 11, W, 11.5), mix(i > 4 ? WARM : PALE, GROUND, 0.16 + i * 0.05)); disc(g, x + W / 2, T + 92, 27, PALE); shape(g, box(x, T + 96, W, 70), mix(COOL, GROUND, 0.3)); for (let i = 0; i < 16; i++) for (let j = 0; j < 9; j++) { const u = x + turn(i * 29 + j * 13 + sin(t * 0.8 + j) * 6, W), wide = 5 + j * 1.5, lit = abs(u - x - W / 2) < 14 + j * 4; line(g, [[u, T + 101 + j * 7.4], [u + wide, T + 101 + j * 7.4]], lit ? mix(PALE, GROUND, 0.9) : mix(COOL, GROUND, 0.5 + 0.2 * sin(t * 2 + i * 3 + j)), 2.6); } },
      (x: number) => { shape(g, box(x, T, W, H), mix(COOL, GROUND, 0.12)); for (let i = 7; i > 0; i--) { const k = i * 13 + 5 * sin(t * 1.4 - i * 0.7), a = t * 0.5 + i * 0.26; line(g, [0, 1, 2, 3, 4].map((n) => [x + W / 2 + cos(a + n * PI / 2) * k, T + H / 2 + sin(a + n * PI / 2) * k]), [WARM, PALE, COOL][i % 3], 5); } disc(g, x + W / 2, T + H / 2, 10 + 4 * sin(t * 1.4), WARM); for (let i = 0; i < 8; i++) line(g, [[x + i * 31 - 10, T + H], [x + i * 31 + 14 * sin(t + i), T + H - 26 - 10 * sin(t * 1.1 + i)]], mix(COOL, GROUND, 0.9), 6); },
      (x: number) => { const wob = (n: number) => 2.2 * sin(turn(frame, 3) * 7.3 + n * 5.1); shape(g, box(x, T, W, H), mix(PALE, GROUND, 0.86)); const ink = mix(GROUND, PALE, 0.08); line(g, steps(29, (q) => { const a = q * TAU; return [x + W / 2 + cos(a) * (27 + wob(q * 3)), T + 66 + sin(a) * (27 + wob(q * 4 + 1))]; }), ink, 4); for (let i = 0; i < 9; i++) { const a = PI + (i / 8) * PI; line(g, [[x + W / 2 + cos(a) * 37 + wob(i), T + 66 + sin(a) * 37], [x + W / 2 + cos(a) * 52, T + 66 + sin(a) * 52 + wob(i + 2)]], WARM, 4.4); } for (let j = 0; j < 4; j++) line(g, steps(37, (q) => [x + 6 + q * (W - 12), T + 104 + j * 14 - abs(sin(q * 15 + j + frame * 0.35)) * 8 + wob(j)]), j ? mix(COOL, GROUND, 0.8) : ink, 4); },
    ];
    for (let n = -1; n < 5; n++) { const x = n * (W + gap) + 87 - go; if (x > 400 || x < -W - 10) continue; g.save(); g.beginPath(); g.rect(x, T, W, H); g.clip(); paint[turn(n, 3)](x); g.restore(); line(g, box(x, T, W, H), INK, 4); }
    for (const y of [T - 34, T + H + 34]) for (let i = -1; i < 16; i++) { const x = i * 29.5 - turn(go, 29.5); shape(g, box(x, y - 8, 17, 16), mix(PALE, GROUND, 0.62)); }
    sink(g, 282, 424);
  },
  // The camera itself: its reels turn, and the light goes out from it.
  making(g, t, near) {
    if (near) return;
    const open = 0.75 + 0.25 * sin(t * 1.4);
    for (let i = -6; i < 7; i++) line(g, [[262, 178 + i * 2.4], [410, 178 + i * 21]], mix(i % 2 ? WARM : PALE, GROUND, (0.9 - abs(i) * 0.09) * open), 4.5);
    [[112, 82, 54, 1], [206, 92, 42, 1.3]].forEach(([x, y, r, pace], k) => { const tone = k ? PALE : COOL; shape(g, ring(x, y, r), mix(tone, GROUND, 0.16)); line(g, ring(x, y, r), tone, 6); for (let i = 1; i < 4; i++) line(g, ring(x, y, r - i * 6), mix(tone, GROUND, 0.42), 2.4); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + t * 0.9 * pace; line(g, [[x + cos(a) * 9, y + sin(a) * 9], [x + cos(a) * (r - 6), y + sin(a) * (r - 6)]], tone, 5); } disc(g, x, y, 8, WARM); });
    shape(g, box(76, 140, 162, 88), mix(INK, GROUND, 0.14)); line(g, box(76, 140, 162, 88), INK, 7); shape(g, [[238, 164], [266, 150], [266, 208], [238, 194]], WARM); line(g, box(98, 162, 40, 26), PALE, 4); for (let i = 0; i < 3; i++) disc(g, 164 + i * 22, 208, 4.5, i === floor(turn(t, 3)) ? WARM : mix(PALE, GROUND, 0.6));
    for (const [a, b] of [[128, 74], [157, 157], [186, 240]]) line(g, [[a, 232], [b, 330]], PALE, 7);
    sink(g, 262, 424);
  },
  // A drawer of cards. One after another comes up, with its word, its picture, and what it means, and goes back into its place.
  glossary(g, t, near) {
    if (near) return;
    const each = 1.7, count = 7, now = turn(t / each, count);
    const pictures: ((tone: string) => void)[] = [
      (c) => { line(g, box(-27, -17, 54, 34), c, 5); line(g, [[-11, -17], [-11, 17]], c, 3); line(g, [[11, -17], [11, 17]], c, 3); },
      (c) => { const lid = (s: number) => steps(17, (q) => [-28 + q * 56, s * sin(q * PI) * 18]); line(g, lid(-1), c, 5); line(g, lid(1), c, 5); disc(g, 0, 0, 9, c); },
      (c) => { for (const r of [21, 12]) line(g, ring(0, 0, r), c, 4); disc(g, 0, 0, 4.5, c); },
      (c) => { shape(g, steps(33, (q) => [cos(q * TAU) * 8, sin(q * TAU) * 24]), c); for (const y of [-13, 0, 13]) { line(g, [[-30, y], [-12, y]], c, 3.4); line(g, [[12, y], [32, y * 0.1]], c, 3.4); } },
      (c) => { line(g, ring(0, 0, 21), c, 5); shape(g, [[-10, 12], [-10, -3], [0, -13], [10, -3], [10, 12]], c); },
      (c) => { for (let i = -4; i < 5; i++) { const h = 5 + 15 * abs(sin(i * 1.1 + t * 3)); line(g, [[i * 7, -h], [i * 7, h]], c, 3.8); } },
      (c) => { line(g, box(-27, -18, 54, 36), c, 5); for (let i = -2; i < 3; i++) line(g, [[-24, i * 6.6], [2, i * 6.6]], c, 3.4); line(g, [[3, -18], [3, 18]], c, 4); },
    ];
    pictures.forEach((picture, i) => {
      const d = turn(now - i + count / 2, count) - count / 2, up = ease((d + 0.18) / 0.42) * (1 - ease((d - 0.82) / 0.42));
      const tone = [WARM, PALE, COOL][i % 3], y = 112 + i * 11 - up * 82, tab = 40 + i * 41, c = mix(tone, GROUND, 0.62 + 0.38 * up);
      const card = [[30, 330], [30, y], [tab, y], [tab + 5, y - 25], [tab + 45, y - 25], [tab + 50, y], [360, y], [360, 330]];
      shape(g, card, GROUND); shape(g, card, mix(tone, GROUND, 0.12 + 0.08 * up)); line(g, card, c, 5);
      shape(g, [[tab, y], [tab + 5, y - 25], [tab + 45, y - 25], [tab + 50, y]], c);
      if (up < 0.02) return;
      g.save(); g.translate(84, y + 47); picture(c); g.restore();
      // The word, and what it means.
      line(g, [[136, y + 28], [136 + [92, 74, 58, 48, 66, 104, 52][i], y + 28]], mix(INK, GROUND, 0.4 + 0.6 * up), 9);
      [[190, 47], [120 + (i * 37) % 64, 62]].forEach(([long, down]) => { for (let x = 136, k = 0; x < 136 + long; k++) { const w = 13 + ((i * 5 + k * 7 + down) % 17); line(g, [[x, y + down], [min(336, x + w), y + down]], c, 3.8); x += w + 9; } });
    });
    sink(g, 262, 330);
  },
};
