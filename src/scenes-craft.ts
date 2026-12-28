// Pictures of the Guide for the chapters about the craft: acting, places, clothes, lenses, sound. scenes.ts has the others, and says how they are shown.
import { cords, GROUND, mix } from './art.ts';
import { across, between, COOL, disc, ease, INK, line, PALE, shape, steps, turn, WARM } from './scene.ts';
import { boat, cord, ring, tree, sink, type Drawing, type Point } from './scene-parts.ts';

const { sin, cos, min, max, abs, floor, exp, sqrt, PI } = Math, TAU = PI * 2;

/** From one way of showing a thing to the other and back, 0 to 1. It rests at both ends. */
const swing = (t: number) => 0.5 + 0.5 * min(1, max(-1, 1.6 * sin(t * 0.38)));

export const CRAFT: Record<string, Drawing> = {
  // A ball on its way to a light. Whatever stands in between gets higher and higher.
  'goals-and-obstacles'(g, t, near) {
    if (near) return;
    const F = 236, gap = 150, go = turn(t * 62, gap * 4), X = 118, highs = [38, 66, 96, 128], x = (n: number) => X + n * gap - go, glow = 0.86 + 0.14 * sin(t * 2);
    for (let i = 9; i > 0; i--) disc(g, 322, 74, 24 + i * (11 + 4 * (go / gap / 4)), mix(WARM, GROUND, (0.26 - i * 0.026) * glow)); disc(g, 322, 74, 23, WARM); disc(g, 322, 74, 12, INK);
    for (let j = 0; j < 4; j++) line(g, across((u) => [u, 168 + j * 16 + sin((u + go * (0.2 + j * 0.1)) * 0.02 + j * 1.7) * 9]), mix(COOL, GROUND, 0.5 - j * 0.07), 2.6);
    line(g, [[-10, F], [400, F]], mix(PALE, GROUND, 0.8), 6);
    for (let n = -1; n < 6; n++) { const h = highs[turn(n - 1, 4)], u = x(n + 0.5); if (u < -40 || u > 430) continue; shape(g, [[u - 15, F], [u - 15, F - h], [u + 15, F - h], [u + 15, F]], mix(COOL, GROUND, 0.35)); line(g, [[u - 15, F], [u - 15, F - h], [u + 15, F - h], [u + 15, F]], COOL, 6); for (let k = 1; k * 21 < h; k++) line(g, [[u - 13, F - k * 21], [u + 13, F - k * 21]], mix(COOL, GROUND, 0.7), 3); }
    const part = turn(go, gap) / gap, high = highs[turn(floor(go / gap) - 1, 4)] + 30, jump = (q: number) => sin(min(1, max(0, q)) * PI) ** 0.8 * high, y = F - 22 - jump(part);
    for (let i = 5; i > 0; i--) { const q = part - i * 0.05; if (q > 0) disc(g, X - i * 9, F - 22 - jump(q), 17 - i * 2, PALE, 0.26 - i * 0.04); }
    disc(g, X, y, 19, INK); line(g, steps(9, (q) => { const a = go * 0.05 + q * 2.2; return [X + cos(a) * 12, y + sin(a) * 12]; }), GROUND, 4);
    sink(g, 262, 424);
  },
  // A farm, and under it the same places in another country.
  parallels(g, t, near) {
    if (near) return;
    const H = 140, turnBy = t * 0.7;
    for (let i = 0; i < 5; i++) { line(g, across((x) => [x, H - 34 - i * 25 - sin(x * 0.014 + i + t * 0.1) * 9]), mix(PALE, GROUND, 0.27 - i * 0.04), 2.4); line(g, across((x) => [x, H + 34 + i * 25 + sin(x * 0.014 + i + t * 0.1) * 9]), mix(COOL, GROUND, 0.5 - i * 0.07), 2.4); }
    // A barn, and a castle.
    const barn = [[34, H], [34, H - 56], [50, H - 82], [76, H - 94], [102, H - 82], [118, H - 56], [118, H]]; shape(g, barn, mix(WARM, GROUND, 0.42)); line(g, barn, WARM, 6); line(g, [[60, H], [60, H - 38], [92, H - 38], [92, H], [60, H - 38]], WARM, 4); line(g, [[92, H - 38], [60, H]], WARM, 4);
    const castle = [[34, H], [34, H + 90], [28, H + 90], [42, H + 114], [56, H + 90], [50, H + 90], [50, H + 58], [68, H + 58], [68, H + 98], [62, H + 98], [76, H + 126], [90, H + 98], [84, H + 98], [84, H + 58], [102, H + 58], [102, H + 90], [96, H + 90], [110, H + 114], [124, H + 90], [118, H + 90], [118, H]]; shape(g, castle, mix(COOL, GROUND, 0.42)); line(g, castle, COOL, 5); for (const [x, y, w, h] of [[42, 88, 17, 26], [76, 97, 17, 31], [110, 88, 17, 26]]) shape(g, [[x - w, H + y], [x, H + y + h], [x + w, H + y]], WARM); line(g, [[62, H + 6], [62, H + 26], [76, H + 36], [90, H + 26], [90, H + 6]], PALE, 4); for (const x of [42, 76, 110]) disc(g, x, H + 78, 3.6, WARM, 0.75 + 0.25 * sin(t * 2 + x));
    // A windmill, and a flower as large.
    line(g, [[184, H], [195, H - 92], [206, H]], PALE, 5); line(g, [[189, H - 40], [201, H - 40]], PALE, 4); for (let i = 0; i < 8; i++) { const a = turnBy + (i / 8) * TAU; line(g, [[195 + cos(a) * 8, H - 94 + sin(a) * 8], [195 + cos(a) * 34, H - 94 + sin(a) * 34]], PALE, 7); } disc(g, 195, H - 94, 5, WARM);
    line(g, steps(13, (q) => [195 + sin(q * 3) * 7, H + q * 86]), COOL, 6); for (let i = 0; i < 8; i++) { const a = -turnBy + (i / 8) * TAU; disc(g, 195 + cos(a) * 22, H + 94 + sin(a) * 22, 11, WARM); } disc(g, 195, H + 94, 11, INK);
    // A tree with leaves, and one with stars.
    const sway = sin(t * 0.8) * 3; tree(g, 312, H, 1.02, WARM, PALE); for (const [x, y] of [[300, 78], [322, 66], [314, 90]]) disc(g, x + sway, y - 8, 4, GROUND);
    line(g, [[312, H], [312, H + 62]], COOL, 8); for (let i = 0; i < 5; i++) { const a = PI * (0.12 + i * 0.19), x = 312 + cos(a) * 44 + sway, y = H + 46 + sin(a) * 50; line(g, [[312, H + 44], [x, y]], COOL, 5); const s = 7 + 2 * sin(t * 2.4 + i * 1.3); for (let k = 0; k < 3; k++) { const b = (k / 3) * PI + t * 0.3; line(g, [[x - cos(b) * s, y - sin(b) * s], [x + cos(b) * s, y + sin(b) * s]], PALE, 3.4); } }
    line(g, [[-10, H], [400, H]], GROUND, 13); line(g, [[-10, H], [400, H]], INK, 6);
    sink(g, 268, 424);
  },
  // One picture. The grains it is made of find their places in a grid, and lose them again.
  'film-or-digital'(g, t, near) {
    if (near) return;
    const cell = 11.6, cols = 34, rows = 25, still = floor(t * 7), edge = 195 + 330 * sin(t * 0.42);
    const seen = (x: number, y: number): [string, number] => { const sun = Math.hypot(x - 262, y - 92), hill = 196 - 46 * sin(x * 0.016 + 0.5) - 12 * sin(x * 0.045), low = 236 - 20 * sin(x * 0.012 + 2.4); return y > low ? [PALE, 0.55 + 0.3 * sin(x * 0.09 + y * 0.2)] : y > hill ? [COOL, 0.95 - (y - hill) / 170] : sun < 46 ? [WARM, 1] : [WARM, max(0.1, 0.62 - sun / 330)]; };
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x0 = i * cell + 3, y0 = j * cell + 2, k = ease((edge - x0) / 90 + 0.5), n = turn(sin(i * 127.1 + j * 311.7 + still * 0.37) * 43758.5, 1), m = turn(sin(i * 269.5 + j * 183.3 + still * 0.61) * 24634.6, 1), x = x0 + (n - 0.5) * 13 * (1 - k), y = y0 + (m - 0.5) * 13 * (1 - k), [tone, much] = seen(x0, y0);
      const size = between(2.2 + 3.6 * much * (0.55 + n * 0.75), 4.9, k), c = mix(tone, GROUND, min(1, much * between(0.7 + m * 0.5, 1, k)));
      if (k > 0.5) shape(g, [[x - size, y - size], [x + size, y - size], [x + size, y + size], [x - size, y + size]], c); else disc(g, x, y, size, c);
    }
    sink(g, 236, 424);
  },
  // Windows at night, and binoculars that go from one to the next.
  'through-a-look'(g, t, near) {
    if (near) return;
    const stops: Point[] = [[104, 82], [282, 82], [282, 190], [104, 190]], now = turn(t / 3.2, 4), n = floor(now), q = ease((now - n - 0.5) / 0.42), from = stops[n], to = stops[(n + 1) % 4], X = between(from[0], to[0], q) + sin(t * 1.3) * 3, Y = between(from[1], to[1], q) + cos(t * 1.1) * 3, R = 57;
    const wall = (much: number) => {
      g.fillStyle = mix(COOL, GROUND, 0.12 * much + 0.03); g.fillRect(-10, -10, 410, 440);
      for (let i = 0; i < 21; i++) line(g, [[-10, i * 20 + 4], [400, i * 20 + 4]], mix(COOL, GROUND, 0.3 * much), 2);
      stops.forEach(([x, y], i) => {
        g.save(); g.beginPath(); g.rect(x - 32, y - 38, 64, 76); g.clip(); g.fillStyle = mix(i === 2 ? COOL : WARM, GROUND, (i === 2 ? 0.45 : 0.8) * much); g.fillRect(x - 32, y - 38, 64, 76); const c = mix(INK, GROUND, 0.35 + 0.65 * much), d = mix(GROUND, WARM, 0.08);
        if (i === 0) { line(g, [[x, y - 40], [x + sin(t * 1.6) * 9, y - 6]], d, 4); shape(g, [[x + sin(t * 1.6) * 9 - 15, y + 8], [x + sin(t * 1.6) * 9 - 7, y - 8], [x + sin(t * 1.6) * 9 + 7, y - 8], [x + sin(t * 1.6) * 9 + 15, y + 8]], d); }
        if (i === 1) { shape(g, [[x - 20, y + 38], [x - 14, y + 14], [x + 10, y + 14], [x + 16, y + 38]], d); line(g, steps(9, (u) => [x - 2 + sin(u * 4 + t) * 7 * u, y + 14 - u * 32]), d, 5); for (const [a, b] of [[-10, -12], [9, -20], [3, -4]]) disc(g, x + a + sin(t) * 3, y + b, 7, d); }
        if (i === 2) { shape(g, [[x - 26, y + 38], [x - 26, y + 6], [x + 4, y + 6], [x + 4, y + 38]], mix(GROUND, COOL, 0.1)); line(g, [[x - 18, y + 6], [x - 18, y - 2], [x - 4, y - 2], [x - 4, y + 6]], mix(GROUND, COOL, 0.1), 5); const w = turn(t * 0.45, 1); disc(g, x + 18, y - 20, 7 + 3 * w, c, 0.75); }
        if (i === 3) { for (let k = 0; k < 5; k++) line(g, [[x - 32, y - 34 + k * 15], [x + 32, y - 34 + k * 15]], d, 9 - 4 * abs(sin(t * 0.4))); }
        g.restore(); line(g, [[x - 32, y - 38], [x + 32, y - 38], [x + 32, y + 38], [x - 32, y + 38], [x - 32, y - 38]], mix(PALE, GROUND, 0.25 + 0.7 * much), 5); line(g, [[x - 40, y + 44], [x + 40, y + 44]], mix(PALE, GROUND, 0.25 + 0.7 * much), 6);
      });
    };
    wall(0.42);
    const rim = [...steps(41, (q) => { const a = PI * 0.255 + q * PI * 1.49; return [X - 40 + cos(a) * R, Y + sin(a) * R]; }), ...steps(41, (q) => { const a = -PI * 0.745 + q * PI * 1.49; return [X + 40 + cos(a) * R, Y + sin(a) * R]; })];
    g.save(); g.beginPath(); for (const [x, y] of rim) g.lineTo(x, y); g.clip(); wall(1); g.restore();
    line(g, [...rim, rim[0]], GROUND, 17); line(g, [...rim, rim[0]], INK, 7);
    sink(g, 258, 424);
  },
  // A curtain opens on an old picture, with its scratches and its unsteady light.
  'watching-old-films'(g, t, near) {
    if (near) return;
    const open = ease((sin(t * 0.36) + 0.72) / 0.9), n = floor(t * 9), jump = (sin(n * 12.9) > 0.8 ? 3 : 0) + sin(n * 4.1) * 0.8, bright = 0.86 + 0.1 * sin(n * 7.7), tone = (much: number) => mix(PALE, GROUND, much * bright);
    g.save(); g.beginPath(); g.rect(62, 34, 266, 196); g.clip(); g.fillStyle = tone(0.5); g.fillRect(62, 34, 266, 196); g.translate(0, jump);
    disc(g, 250, 86, 24, tone(1)); for (let i = 0; i < 6; i++) line(g, across((x) => [x, 172 + i * 13 + sin(x * 0.05 + t * 1.2 + i * 1.4) * 4]), tone(i % 2 ? 0.2 : 0.75), 5);
    boat(g, 150 + sin(t * 0.3) * 26, 178, 0.92, tone(0.08), sin(t * 0.9) * 0.06);
    g.translate(0, -jump); for (let i = 0; i < 3; i++) { const x = 62 + turn(sin((floor(n / 5) + i) * 78.2) * 4375, 266); line(g, [[x, 30], [x + sin(n) * 2, 236]], tone(i ? 1 : 0.12), 1.6); } for (let i = 0; i < 4; i++) disc(g, 62 + turn(sin((n + i) * 91.7) * 8713, 266), 34 + turn(sin((n + i) * 37.3) * 5417, 196), 1.6 + i * 0.6, tone(i % 2 ? 0.08 : 1));
    const vignette = g.createLinearGradient(62, 0, 328, 0); vignette.addColorStop(0, GROUND); vignette.addColorStop(0.2, GROUND + '00'); vignette.addColorStop(0.8, GROUND + '00'); vignette.addColorStop(1, GROUND); g.fillStyle = vignette; g.fillRect(62, 34, 266, 196); g.restore();
    for (const s of [-1, 1]) for (let i = 0; i < 11; i++) {
      const wide = between(212, 66, open), u = i / 10, x = s < 0 ? wide * u - 8 : 398 - wide * u;
      line(g, steps(25, (q) => [x + sin(q * 5 + t * 0.9 + i * 0.7) * 3.4 + s * q * q * 5 * open, 14 + q * 252]), mix(WARM, GROUND, 0.42 + 0.5 * abs(sin(i * 1.35))), wide / 10 + 2.4);
    }
    for (let i = 0; i < 9; i++) line(g, steps(13, (q) => [i * 48 - 20 + q * 48, 16 + sin(q * PI) * 25 + sin(t * 0.7 + i) * 1.6]), mix(WARM, GROUND, 0.9), 11); for (let i = 0; i < 9; i++) line(g, steps(13, (q) => [i * 48 - 20 + q * 48, 26 + sin(q * PI) * 27 + sin(t * 0.7 + i) * 1.6]), PALE, 4);
    sink(g, 252, 424);
  },
  // A nib, and the line that comes out of it.
  'writing-about-a-film'(g, t, near) {
    if (near) return;
    const long = 9, now = turn(t, long * 1.35) / long, q = min(1, now), gone = 1 - ease((now - 1.22) / 0.12), at = (u: number): Point => { const row = min(2, floor(u * 3)), v = u * 3 - row, a = v * 44; return [36 + v * 306 + cos(a) * 9, 92 + row * 62 + sin(a) * (12 + 9 * sin(v * 23 + row * 2)) - sin(v * 9 + row) * 5]; };
    for (let i = 0; i < 3; i++) line(g, [[20, 118 + i * 62], [370, 118 + i * 62]], mix(COOL, GROUND, 0.5), 2.4);
    for (let row = 0; row < 3; row++) { const end = min(1, max(0, q * 3 - row)); if (end > 0.004) { g.globalAlpha = max(0, gone); line(g, steps(floor(end * 200) + 2, (v) => at((row + v * end * 0.9999) / 3)), [PALE, WARM, PALE][row], 5.5); g.globalAlpha = 1; } }
    const [x, y] = at(q * 0.9999), lift = now > 1 ? ease((now - 1) / 0.12) * 16 : 0, a = 0.62 + sin(t * 9) * 0.02, put = (points: number[][]) => points.map(([u, v]) => [x + u * cos(a) - v * sin(a) + lift, y + u * sin(a) + v * cos(a) - lift]);
    shape(g, put([[-17, -64], [-15, -32], [0, 0], [15, -32], [17, -64]]), GROUND); shape(g, put([[-14, -64], [-12, -33], [0, -2], [12, -33], [14, -64]]), INK); line(g, put([[0, -6], [0, -36]]), GROUND, 2.6); disc(g, put([[0, -40]])[0][0], put([[0, -40]])[0][1], 4, GROUND);
    shape(g, put([[-18, -64], [18, -64], [21, -300], [-21, -300]]), GROUND); shape(g, put([[-15, -67], [15, -67], [18, -300], [-18, -300]]), COOL); line(g, put([[-15, -76], [15, -76]]), WARM, 7); line(g, put([[-7, -90], [-9, -300]]), mix(INK, COOL, 0.5), 4);
    sink(g, 268, 424);
  },
  // A book is opened, and what it tells of stands up from its pages.
  adaptation(g, t, near) {
    if (near) return;
    const up = ease((sin(t * 0.45) + 0.62) / 0.95), X = 195, F = 218, wind = sin(t * 1.4) * 0.03;
    for (let i = 6; i > 0; i--) disc(g, X, F - 70 * up, 40 + i * 19 * up, mix(WARM, GROUND, (0.17 - i * 0.022) * up));
    const stand = (x: number, y: number, draw: (put: (u: number, v: number) => Point) => void, late: number) => { const k = ease((up - late) / (1 - late)); if (k > 0.02) draw((u, v) => [x + u + wind * v, y - v * k]); };
    stand(X, F - 34, (p) => { disc(g, p(0, 128)[0] + 70, p(0, 128)[1], 17, INK); for (let i = 0; i < 3; i++) line(g, steps(31, (q) => p(-150 + q * 300, 46 + i * 15 + sin(q * 9 + i * 2 + t * 0.2) * 9)), mix(COOL, GROUND, 0.75 - i * 0.16), 5); }, 0);
    stand(X - 6, F - 16, (p) => { const w = [p(-34, 0), p(-34, 66), p(0, 104), p(34, 66), p(34, 0)]; shape(g, w, mix(WARM, GROUND, 0.35)); line(g, [...w, w[0]], WARM, 6); shape(g, [p(-11, 24), p(11, 24), p(11, 50), p(-11, 50)], INK); }, 0.12);
    for (const [x, h, late] of [[-92, 82, 0.2], [76, 94, 0.28], [116, 66, 0.36]]) stand(X + x, F - 6, (p) => { line(g, [p(0, 0), p(0, h)], PALE, 6); for (let i = 0; i < 3; i++) line(g, [p(-24 + i * 6, h * (0.34 + i * 0.24)), p(0, h * (0.62 + i * 0.24)), p(24 - i * 6, h * (0.34 + i * 0.24))], COOL, 7); }, late);
    // The book itself, seen from in front.
    for (const s of [-1, 1]) { for (let i = 4; i >= 0; i--) { const page = steps(17, (q) => [X + s * q * (166 + i * 2), F + 24 + i * 4 - sin(q * PI) * 15 - q * 7]); if (!i) { shape(g, [...page, ...[...page].reverse().map(([x, y]) => [X + (x - X) * 0.86, y - 24])], mix(PALE, GROUND, 0.9)); for (let j = 0; j < 3; j++) line(g, steps(13, (q) => [X + s * (22 + q * (118 - j * 8)), F + 15 - j * 7 - sin((0.13 + q * 0.7) * PI) * 15 - q * 5]), mix(GROUND, PALE, 0.45), 2.6); } line(g, page, i ? mix(PALE, GROUND, 0.75 - i * 0.1) : INK, 4); } line(g, steps(17, (q) => [X + s * q * 176, F + 46 - sin(q * PI) * 13 - q * 6]), WARM, 8); }
    line(g, [[X, F - 2], [X, F + 46]], GROUND, 4);
    sink(g, 268, 424);
  },
  // A tape goes round, and what is on it gets a little clearer.
  'the-conversation'(g, t, near) {
    if (near) return;
    const reels = [[104, 92, WARM], [286, 92, PALE]] as const, spin = t * 1.1, clear = ease((sin(t * 0.4) + 0.55) / 1.1), n = floor(t * 12);
    reels.forEach(([x, y, tone], k) => { const full = 62 - k * 9 + sin(t * 0.1) * 3; shape(g, ring(x, y, 74), mix(tone, GROUND, 0.12)); for (let r = 26; r < full; r += 5.5) line(g, ring(x, y, r), mix(tone, GROUND, 0.42), 2.6); for (let i = 0; i < 3; i++) { const a = spin + (i / 3) * TAU, hole = steps(25, (q) => { const b = a - 0.42 + q * 0.84; return [x + cos(b) * 64, y + sin(b) * 64]; }); shape(g, [...hole, [x + cos(a) * 27, y + sin(a) * 27]], GROUND); line(g, [...hole, [x + cos(a) * 27, y + sin(a) * 27], hole[0]], tone, 4); } line(g, ring(x, y, 74), tone, 6); disc(g, x, y, 14, GROUND); line(g, ring(x, y, 13), INK, 5); for (let i = 0; i < 3; i++) { const a = spin + (i / 3) * TAU; line(g, [[x + cos(a) * 4, y + sin(a) * 4], [x + cos(a) * 12, y + sin(a) * 12]], INK, 4); } });
    line(g, [[40, 130], [92, 196], [160, 206], [230, 206], [298, 196], [350, 130]], mix(COOL, GROUND, 0.9), 5); for (const x of [92, 298]) { disc(g, x, 190, 10, GROUND); disc(g, x, 190, 7, INK); }
    shape(g, [[166, 176], [224, 176], [224, 212], [166, 212]], GROUND); shape(g, [[170, 180], [220, 180], [220, 208], [170, 208]], INK); disc(g, 195, 194, 5, WARM);
    line(g, across((x) => { const talk = sin(x * 0.17 + t * 4) * 15 * abs(sin(x * 0.026 + t * 0.7)), noise = (turn(sin(x * 91.7 + n * 7.3) * 43758, 1) - 0.5) * 44; return [x, 246 + talk + noise * (1 - clear)]; }), mix(WARM, INK, 1 - clear), 4);
    sink(g, 262, 424);
  },
  // Two eyes that hold a look, slide away, come back, and blink once.
  acting(g, t, near) {
    const now = turn(t, 14), away = ease((now - 7) / 0.7) - ease((now - 9.6) / 0.7), blink = 1 - 0.94 * max(0, 1 - abs(now - 11.6) / 0.32), up = away * 9 + sin(t * 0.5) * 1.5;
    [98, 292].forEach((X, k) => {
      const side = k ? 1 : -1, Y = 176, lid = (dir: number, lift = 0) => steps(41, (q) => { const x = (q - 0.5) * 148, h = max(0, 1 - (x / (74 + lift * 0.9)) ** 2) ** 0.8; return [X + x, Y + dir * (h * (dir < 0 ? 40 * blink : 25) + lift), 0.5]; });
      if (!near) {
        for (let i = 1; i < 8; i++) line(g, lid(1, i * 13 + sin(t * 0.5 + i * 0.5) * 1.6), mix(i % 2 ? COOL : PALE, GROUND, 0.52 - i * 0.05), 2.4);
        g.save(); g.beginPath(); for (const [x, y] of [...lid(-1), ...lid(1).reverse()]) g.lineTo(x, y); g.clip();
        const x = X + away * 30 + sin(t * 0.7) * 0.8;
        for (let i = 0; i < 56; i++) { const a = (i / 56) * TAU; line(g, [[x + cos(a) * 14, Y - 6 + sin(a) * 14], [x + cos(a) * 31, Y - 6 + sin(a) * 31]], mix(i % 3 ? COOL : WARM, GROUND, 0.9), 2.2); }
        disc(g, x, Y - 6, 12.5, INK); g.restore();
      }
      const brow = steps(31, (q) => { const x = (q - 0.5) * 158; return [X + x, Y - 74 - up + (x / 79) ** 2 * 20 - x * side * 0.05 - away * side * x * 0.1, 0.5]; });
      cords(g, [cord(lid(-1), 8, INK), cord(lid(1), 5, PALE), cord(brow, 15, WARM, !k)], near, false);
    });
  },
  // A door bangs in an empty room, and the whole wall trembles with it.
  setting(g, t, near) {
    if (near) return;
    const now = turn(t, 6), wide = ease(now / 2.4) * (1 - ease((now - 3.4) / 0.35)), since = turn(now - 3.75, 6), D = 246, H = 268, top = 74;
    const shaken = (x: number, y: number) => { const far = abs(x - D) / 210, late = since - far * 0.7; return late < 0 ? 0 : 11 * exp(-late * 1.5) * sin(late * 17) * (1 - 0.5 * far) * sin(((y - 10) / (H - 10)) * PI); };
    for (let i = 0; i < 27; i++) { const x = i * 15.4 - 4; if (x > D - 41 && x < D + 41) continue; line(g, steps(20, (q) => { const y = q * H; return [x + shaken(x, y), y]; }), mix(i % 3 ? COOL : PALE, GROUND, i % 3 ? 0.62 : 0.72), i % 3 ? 3 : 5); }
    for (let i = 0; i < 6; i++) line(g, across((x) => [x, H + 4 + i * i * 3.6 + i * 7 + shaken(x, 130) * 0.3]), mix(WARM, GROUND, 0.75 - i * 0.12), i ? 2.4 : 6);
    // Behind the door it is dark, and the door itself gets narrower as it opens.
    shape(g, [[D - 37, H], [D - 37, top], [D + 37, top], [D + 37, H]], mix(WARM, GROUND, 0.12 + 0.55 * wide));
    const w = between(74, 20, wide), lean = 24 * wide, leaf = [[D - 37, H], [D - 37, top], [D - 37 + w, top - lean], [D - 37 + w, H + lean]];
    shape(g, leaf, mix(COOL, GROUND, 0.42)); line(g, [...leaf, leaf[0]], PALE, 4);
    disc(g, D - 37 + w * 0.84, 176, 4, WARM); line(g, [[D - 39, H], [D - 39, top - 2], [D + 39, top - 2], [D + 39, H]], INK, 6);
    // A lamp that swings a little after every bang.
    const a = 0.4 * exp(-since * 0.45) * sin(since * 2.6), at = (r: number, o = 0): Point => [96 + sin(a) * r + cos(a) * o, cos(a) * r - sin(a) * o];
    line(g, [at(0), at(84)], INK, 3); shape(g, [at(82, -9), at(82, 9), at(112, 30), at(112, -30)], WARM); disc(g, ...at(117), 9, INK);
    sink(g, 300, 424);
  },
  // Someone without a face, and one hat after another.
  costume(g, t, near) {
    if (near) return;
    const each = 3.4, n = floor(t / each), now = turn(t, each), X = 195, brim = 128, tones = [WARM, COOL, PALE, WARM, COOL];
    for (let i = 0; i < 11; i++) line(g, steps(41, (q) => { const x = (q - 0.5) * (150 + i * 34); return [X + x, 268 + i * 15 - 50 * max(0, 1 - (x / (78 + i * 17)) ** 2) ** 0.6 + sin(t * 0.5 + i) * 0.8]; }), mix(tones[turn(n, 5)], GROUND, 0.75 - i * 0.055), 4.5);
    line(g, [[X - 17, 210], [X - 15, 232]], PALE, 5); line(g, [[X + 17, 210], [X + 15, 232]], PALE, 5);
    const head = steps(61, (q) => [X + cos(q * TAU) * 45, 160 + sin(q * TAU) * 57]);
    shape(g, head, mix(PALE, GROUND, 0.16)); for (let i = 1; i < 5; i++) line(g, steps(31, (q) => [X + cos(q * PI) * 45 * sqrt(1 - (i * 0.2) ** 2), 160 + i * 11 + sin(q * PI) * 6]), mix(PALE, GROUND, 0.34), 2);
    line(g, head, PALE, 5);
    const arc = (w: number, h: number, y: number) => steps(31, (q) => [X - w + q * w * 2, y - sin(q * PI) * h]);
    const hat = (k: number, y: number, tone: string, seen: number) => {
      g.globalAlpha = seen; g.translate(0, y - brim); const dark = mix(tone, GROUND, 0.4);
      const body = [[...arc(47, 58, brim - 4)], [[X - 40, brim - 4], [X - 44, brim - 88], [X + 44, brim - 88], [X + 40, brim - 4]], [[X - 50, brim - 2], [X - 60, brim - 60], [X - 27, brim - 30], [X, brim - 78], [X + 27, brim - 30], [X + 60, brim - 60], [X + 50, brim - 2]], [...arc(48, 42, brim - 6)], [[X - 42, brim - 4], [X - 34, brim - 54], [X - 8, brim - 45], [X + 6, brim - 58], [X + 36, brim - 50], [X + 42, brim - 4]]][k];
      shape(g, body, dark); line(g, [...body, body[0]], tone, 5);
      if (k === 0) line(g, steps(31, (q) => [X - 68 + q * 136, brim - 2 + sin(q * PI) * 8]), tone, 9);
      if (k === 1) { line(g, [[X - 66, brim - 2], [X + 66, brim - 2]], tone, 9); line(g, [[X - 41, brim - 20], [X + 41, brim - 20]], WARM, 9); }
      if (k === 2) for (const x of [-60, 0, 60]) disc(g, X + x, brim - (x ? 64 : 84), 6, tone);
      if (k === 3) line(g, steps(21, (q) => [X + 30 + q * 52, brim - 6 + sin(q * PI * 0.5) * 9]), tone, 10);
      if (k === 4) { line(g, steps(31, (q) => [X - 88 + q * 176, brim + 5 - sin(q * PI) * 13]), tone, 8); line(g, [[X - 40, brim - 16], [X + 40, brim - 16]], INK, 6); }
      g.translate(0, brim - y); g.globalAlpha = 1;
    };
    // One lands, and is gone again before the next.
    const down = ease(now / 0.8), off = ease((now - 2.75) / 0.6), k = turn(n, 5), y = brim - 130 * (1 - down) - 3 * sin(min(1, max(0, now - 0.8) * 3) * PI) - 150 * off;
    hat(k, y, tones[k], min(1, down * 1.6) * (1 - off));
    sink(g, 270, 424);
  },
  // Many strokes, all alike. The dotted line is where we look: at the one that moves, and at the one that is different.
  composition(g, t, near) {
    if (near) return;
    const each = 3, order = [[2, 1], [7, 3], [4, 0], [8, 2], [1, 3], [6, 0]], n = floor(t / each), now = turn(t, each), spot = (k: number): Point => { const [c, r] = order[turn(k, order.length)]; return [18 + c * 40 + (r % 2) * 20, 44 + r * 68]; };
    for (let r = 0; r < 5; r++) for (let c = 0; c < 10; c++) {
      const x = 18 + c * 40 + (r % 2) * 20, y = 44 + r * 68, [oc, or] = order[turn(n, order.length)], mine = c === oc && r === or, much = mine ? ease(now / 0.5) * (1 - ease((now - 2.6) / 0.4)) : 0, still = turn(n, 2) ? 0 : much, pale = turn(n, 2) ? much : 0;
      const lean = still * 0.5 * sin(now * 5), h = 23; const p = (s: number): Point => [x + sin(lean) * h * s, y + cos(lean) * h * s];
      line(g, [p(-1), p(1)], mix(mix(WARM, COOL, max(pale, still)), GROUND, 0.5 + 0.5 * much - r * 0.04), 9 + 3 * much);
    }
    const from = spot(n - 1), to = spot(n), go = ease((now - 0.35) / 0.55), count = 13;
    for (let i = 0; i < count; i++) { const q = i / (count - 1), at = q * go, x = between(from[0], to[0], at), y = between(from[1], to[1], at) - sin(at * PI) * 26; g.globalAlpha = (0.25 + 0.75 * q) * (1 - 0.7 * ease((now - 1.4) / 0.8) * (q < 1 ? 1 : 0)); disc(g, x, y, q === 1 ? 6 : 2.8, INK); g.globalAlpha = 1; }
    const eye: Point = [between(from[0], to[0], go), between(from[1], to[1], go) - sin(go * PI) * 26];
    line(g, steps(41, (q) => [eye[0] + cos(q * TAU) * (30 - 4 * go), eye[1] + sin(q * TAU) * (36 - 4 * go)]), INK, 3);
    sink(g, 290, 424);
  },
  // Two balls on a road of posts. It stretches out between them, and folds up again.
  lenses(g, t, near) {
    if (near) return;
    const long = ease(0.5 + 0.85 * sin(t * 0.45)), off = between(0.5, 24, long), F = 150 * (0.35 + off), at = (x: number, y: number, z: number): Point => [195 + (F * x) / (z + off), 128 + (F * y) / (z + off) * 0.9];
    const size = (z: number) => F / (z + off), near0 = 0.35, far = 9;
    for (let i = 0; i < 5; i++) line(g, across((x) => [x, 128 - 12 - i * 21 + sin(x * 0.01 + t * 0.2 + i) * 4]), mix(COOL, GROUND, 0.5 - i * 0.07), 2.6);
    line(g, [at(-0.95, 1, near0 - 0.3), at(-0.95, 1, 40)], mix(PALE, GROUND, 0.55), 3); line(g, [at(0.95, 1, near0 - 0.3), at(0.95, 1, 40)], mix(PALE, GROUND, 0.55), 3);
    for (let i = 14; i >= 0; i--) { const z = i * 0.75; for (const s of [-1, 1]) line(g, [at(s * 0.95, 1, z), at(s * 0.95, -0.35, z)], mix(s < 0 ? COOL : PALE, GROUND, max(0.22, 0.85 - i * 0.045)), max(1.6, size(z) * 0.045)); }
    const ball = (x: number, z: number, tone: string) => { const r = size(z) * 0.42, [px, foot] = at(x, 1, z), y = foot - r; disc(g, px, y, r + 4, GROUND); disc(g, px, y, r, tone); for (let i = -2; i < 3; i++) line(g, steps(17, (q) => { const a = (q - 0.5) * PI, u = sin(i * 0.52 + sin(t * 0.4) * 0.3); return [px + u * cos(a) * r, y + sin(a) * r]; }), GROUND, r * 0.07); };
    ball(0.28, far, WARM); ball(-0.4, near0, INK);
    sink(g, 262, 424);
  },
  // Three boats in a frame. As it grows wide they drift apart, and there is room for a fourth.
  'screen-shape'(g, t, near) {
    if (near) return;
    const wide = ease(0.5 + 0.85 * sin(t * 0.42)), W = between(208, 372, wide), H = between(208 / 1.1, 372 / 2.39, wide), X = 195, Y = 154, w = W / 2, h = H / 2;
    for (let i = 1; i < 9; i++) line(g, [[X - w - i * 13, Y - h - i * 13], [X + w + i * 13, Y - h - i * 13], [X + w + i * 13, Y + h + i * 13], [X - w - i * 13, Y + h + i * 13], [X - w - i * 13, Y - h - i * 13]], mix(COOL, GROUND, 0.44 - i * 0.045), 2.4);
    g.save(); g.beginPath(); g.rect(X - w, Y - h, W, H); g.clip();
    g.fillStyle = mix(COOL, GROUND, 0.2); g.fillRect(X - w, Y - h, W, H);
    for (let i = 0; i < 5; i++) line(g, across((x) => [x, Y + h - 34 + i * 10 + sin(x * 0.02 + i) * 2]), mix(PALE, GROUND, 0.5 - i * 0.07), 2.4);
    [[-0.52, -0.8, 1, WARM], [0, -0.26, 1.12, INK], [0.52, 0.2, 0.94, PALE]].forEach(([a, b, k, tone], i) => {
      const x = X + between(a as number, b as number, wide) * w, s = (k as number) * between(0.92, 0.98, wide), foot = Y + h - 26 + i * 6;
      boat(g, x, foot, s, tone as string, sin(t * 0.8 + i * 2) * 0.06);
    });
    g.restore(); line(g, [[X - w, Y - h], [X + w, Y - h], [X + w, Y + h], [X - w, Y + h], [X - w, Y - h]], INK, 7);
    sink(g, 300, 424);
  },
  // A ball leaves a dot for every picture taken of it. Many dots, and it floats. Few, and it shoots down.
  speed(g, t, near) {
    if (near) return;
    const each = 9, now = turn(t, each), slow = 0.72, floor0 = 268, path = (q: number): Point => { const x = -14 + q * 420, b = q * 2.5 + 0.5, k = b % 1; return [x, floor0 - 16 - 205 * 4 * k * (1 - k) * (1 - 0.13 * floor(b))]; };
    // The way there is the same. Only the time it takes is not: slow over the first hop, and then fast.
    const when = (q: number) => (q < 0.6 ? (q / 0.6) * slow : slow + ((q - 0.6) / 0.4) * (1 - slow) * 0.36), at = (now / each) * 1.12, where = (k: number) => (k < slow ? (k / slow) * 0.6 : 0.6 + ((k - slow) / ((1 - slow) * 0.36)) * 0.4);
    for (let i = 0; i < 6; i++) line(g, across((x) => [x, floor0 + i * 11 + sin(x * 0.015 + i) * 2]), mix(COOL, GROUND, 0.7 - i * 0.11), i ? 2.4 : 5);
    const gap = 0.0125;
    for (let k = 0; k <= 1.2; k += gap) { const q = where(k); if (q > 1.05) break; const [x, y] = path(q), done = when(q) <= at; disc(g, x, y, done ? 5.4 : 3, mix(done ? PALE : COOL, GROUND, done ? 0.35 + 0.55 * max(0, 1 - (at - k) * 3) : 0.34)); }
    const q = where(min(at, 0.99)), [x, y] = path(q); if (at < 0.88) { disc(g, x, y, 21, GROUND); disc(g, x, y, 16.5, WARM); }
    sink(g, 290, 424);
  },
  // A row of shapes. A dotted one shows what we think comes next, and it is not always right.
  expectation(g, t, near) {
    if (near) return;
    const each = 2.6, n = floor(t / each), now = turn(t, each), Y = 160, gap = 108, move = ease((now - 1.7) / 0.8);
    // Round and square take turns, but for every fifth.
    const guess = (k: number) => turn(k, 2), real = (k: number) => (turn(k, 5) === 3 ? 2 : guess(k));
    const rim = (kind: number, x: number, r: number): number[][] => (kind === 0 ? ring(x, Y, r) : kind === 1 ? [[x - r, Y - r], [x + r, Y - r], [x + r, Y + r], [x - r, Y + r], [x - r, Y - r]] : [[x, Y - r * 1.25], [x + r * 1.2, Y + r * 0.85], [x - r * 1.2, Y + r * 0.85], [x, Y - r * 1.25]]);
    const dotted = (kind: number, x: number, seen: number, off = 0) => { const all = rim(kind, x, 38), long = all.slice(1).map(([a, b], i) => Math.hypot(a - all[i][0], b - all[i][1])), whole = long.reduce((a, b) => a + b); for (let i = 0; i < 26; i++) { let d = (i / 26) * whole, k = 0; while (d > long[k]) d -= long[k++]; const q = d / long[k], x0 = between(all[k][0], all[k + 1][0], q), y0 = between(all[k][1], all[k + 1][1], q); disc(g, x0 + (x0 - x) * off, y0 + (y0 - Y) * off, 3, INK, seen * (1 - off)); } };
    for (let i = 0; i < 7; i++) line(g, across((x) => [x, Y + 62 + i * 17 + sin(x * 0.013 + i * 0.6 + t * 0.4) * (4 + i)]), mix(COOL, GROUND, 0.6 - i * 0.06), i ? 2.4 : 5);
    for (let i = -4; i <= 0; i++) {
      const k = n + i, x = 268 + i * gap - move * gap, kind = real(k), land = i ? 1 : ease((now - 0.7) / 0.35), tone = kind === 2 ? WARM : kind ? PALE : COOL;
      if (!land) continue;
      g.translate(0, -(1 - land) * 190); const all = rim(kind, x, 38 * (i ? 1 : 1 + 0.12 * sin(land * PI))); shape(g, all, mix(tone, GROUND, 0.45)); line(g, all, tone, 6); g.translate(0, (1 - land) * 190);
    }
    const wrong = real(n) !== guess(n), over = ease((now - 0.85) / 0.4); dotted(guess(n), 268, wrong ? 1 : 1 - over, wrong ? over : 0); dotted(guess(n + 1), 268 + gap - move * gap, ease((now - 1.2) / 0.5) * (now > 1.2 ? 1 : 0));
    sink(g, 290, 424);
  },
  // All the noises of a street at once. Most of them sink, and one line is left between two who talk.
  listening(g, t, near) {
    const much = swing(t), Y = 158;
    for (let i = 0; i < 15; i++) {
      const mine = i === 7; if (mine !== near && near) continue; if (near) continue;
      const loud = mine ? between(0.75, 1.25, much) : 1 - 0.86 * much, y = between(24 + i * 19.5, mine ? Y : Y + (i - 7) * 24, much), tone = mine ? WARM : [COOL, PALE, COOL][i % 3];
      const put = across((x) => [x, y + loud * (sin(x * (0.03 + ((i * 7) % 5) * 0.012) + t * (1.4 + (i % 4) * 0.5) + i * 2) * 13 + sin(x * (0.09 + (i % 3) * 0.03) - t * 2.2 + i) * 8) * (mine ? 0.5 + 0.9 * sin(min(1, max(0, (x - 46) / 298)) * PI) : 1)]);
      if (mine) { line(g, put.filter(([x]) => much < 0.1 || (x > 46 && x < 344)), GROUND, 13); line(g, put.filter(([x]) => x > between(-20, 50, much) && x < between(410, 340, much)), mix(tone, GROUND, 0.7 + 0.3 * much), between(4, 7.5, much)); } else line(g, put, mix(tone, GROUND, between(0.85, 0.2, much)), between(4, 2, much));
    }
    if (!near) for (const x of [40, 350]) { disc(g, x, Y, 21, GROUND, much); disc(g, x, Y, 15 + (much > 0.5 ? abs(sin(t * 3 + x)) * 2 : 0), INK, much); sink(g, 280, 424); }
  },
  // Sound above and pictures below. For a while they keep the same time, and then they do not.
  'sound-rhythm'(g, t, near) {
    if (near) return;
    const apart = 0.5 - 0.5 * min(1, max(-1, 1.8 * sin(t * 0.32))), gap = 78, move = turn(t * 34, gap), top = 92, low = 214;
    for (let k = -2; k < 7; k++) {
      const a = k * gap - move + gap, b = a + apart * gap * 0.5;
      const beat = exp(-(((a - 195) / 26) ** 2)), seen = exp(-(((b - 195) / 26) ** 2));
      line(g, steps(27, (q) => { const u = (q - 0.5) * 2; return [a + u * gap * 0.5, top - exp(-((u * 4) ** 2)) * 50 * cos(u * 22) * (1 + 0.35 * beat)]; }), mix(WARM, GROUND, 0.62 + 0.38 * beat), 5.5);
      line(g, [[b - 27, low - 30], [b + 27, low - 30], [b + 27, low + 30], [b - 27, low + 30], [b - 27, low - 30]], mix(COOL, GROUND, 0.7 + 0.3 * seen), 5);
      disc(g, b, low + 15 - seen * 27, 10, mix(PALE, GROUND, 0.5 + 0.5 * seen));
      line(g, steps(9, (q) => [between(a, b, q), between(top + 26, low - 40, q)]).filter((_, i) => i % 2 === 0), mix(INK, GROUND, 0.16 + 0.6 * max(beat, seen) * (1 - apart)), 2.4);
    }
    // What holds the two together hangs between them when they part.
    const hop = exp(-(((move - gap / 2) / 15) ** 2)); disc(g, 195, 152 - hop * 13 * (1 - apart), 12, GROUND); disc(g, 195, 152 - hop * 13 * (1 - apart), 8, INK);
    for (let i = 0; i < 4; i++) line(g, across((x) => [x, 272 + i * 14 + sin(x * 0.02 + i + t * 0.4) * 4]), mix(COOL, GROUND, 0.42 - i * 0.08), 2.4);
    sink(g, 290, 424);
  },
  // The curve of a sleeping face stays, and becomes the edge of a planet.
  'shots-that-match'(g, t, near) {
    const much = swing(t), X = 150, Y = 238, R = 152, curve = (r: number, from: number, to: number) => steps(61, (q) => { const a = between(from, to, q); return [X + cos(a) * r, Y + sin(a) * r * 0.94, 0.5]; });
    if (!near) {
      const night = ease(much * 2 - 1), day = ease(1 - much * 2);
      g.globalAlpha = night; for (let i = 0; i < 46; i++) { const x = turn(sin(i * 12.9898) * 43758.5, 390), y = turn(sin(i * 78.233) * 12543.1, 300); if (Math.hypot(x - X, (y - Y) / 0.94) > R + 14) disc(g, x, y, 1.4 + (i % 4) * 0.7, i % 5 ? PALE : INK, night * (0.5 + 0.5 * abs(sin(t * 0.9 + i)))); }
      g.globalAlpha = night; g.save(); g.beginPath(); for (const [x, y] of curve(R, 0, TAU)) g.lineTo(x, y); g.clip(); for (let i = 0; i < 12; i++) line(g, across((x) => [x, 96 + i * 22 + sin(x * 0.02 + i * 1.7 + t * 0.3) * 11]), mix(i % 3 ? COOL : PALE, GROUND, 0.75), 4.5); g.restore();
      g.globalAlpha = day;
      for (let i = 1; i < 11; i++) line(g, curve(R + 3 + i * 9.5, PI * 1.04, PI * 1.9 + sin(t * 0.5 + i) * 0.015), mix(COOL, GROUND, 0.74 - i * 0.05), 4);
      line(g, steps(21, (q) => [118 + q * 48, 190 + sin(q * PI) * 11]), PALE, 6); for (let i = 0; i < 6; i++) line(g, [[122 + i * 8.4, 196 + sin((i / 5) * PI) * 6], [119 + i * 8.8, 206 + sin((i / 5) * PI) * 7]], PALE, 2.6);
      line(g, steps(21, (q) => [208 + q * 40, 186 + sin(q * PI) * 10]), PALE, 6); for (let i = 0; i < 5; i++) line(g, [[212 + i * 8, 192 + sin((i / 4) * PI) * 6], [213 + i * 8.6, 202 + sin((i / 4) * PI) * 6]], PALE, 2.6);
      line(g, [[196, 178], [203, 226], [189, 231]], mix(PALE, GROUND, 0.7), 4); line(g, steps(15, (q) => [170 + q * 42, 262 + sin(q * PI) * 6]), WARM, 7); g.globalAlpha = 1;
      sink(g, 270, 424);
    }
    if (!near) line(g, curve(R, PI * 0.93, PI * 2.12), WARM, 10);
  },
  // Four sheets, one behind the other. For a moment they are one place.
  'special-effects'(g, t, near) {
    if (near) return;
    // As if they were painted on glass: each is seen through the ones in front of it.
    const apart = 1 - swing(t), sheet = (k: number, draw: () => void) => {
      const size = 1 - 0.46 * apart;
      g.save(); g.translate(195 + (k - 1.5) * 70 * apart, 158 + (k - 1.5) * -44 * apart); g.scale(size, size); g.translate(-195, -148);
      g.save(); g.beginPath(); g.rect(45, 28, 300, 240); g.clip(); draw(); g.restore();
      line(g, [[45, 28], [345, 28], [345, 268], [45, 268], [45, 28]], mix([INK, WARM, COOL, PALE][k], GROUND, k ? 0.8 * apart : 1), 6); g.restore();
    };
    for (let i = 0; i < 8; i++) line(g, across((x) => [x, 30 + i * 36 + sin(x * 0.01 + i + t * 0.3) * 6]), mix(COOL, GROUND, 0.17), 2.4);
    sheet(3, () => { disc(g, 268, 84, 30, PALE); for (let i = 0; i < 9; i++) disc(g, 66 + ((i * 67) % 268), 44 + ((i * 41) % 80), 2.4, PALE); });
    sheet(2, () => { const ridge = [[40, 210], [92, 128], [124, 164], [176, 96], [232, 168], [276, 132], [350, 214]]; for (let i = 0; i < 7; i++) line(g, ridge.map(([x, y]) => [x, y + i * 13]), mix(COOL, GROUND, 0.95 - i * 0.1), i ? 3 : 6); });
    sheet(1, () => { shape(g, [[250, 238], [254, 130], [292, 130], [296, 238]], mix(WARM, GROUND, 0.5)); line(g, [[250, 238], [254, 130], [246, 130], [273, 100], [300, 130], [292, 130], [296, 238]], WARM, 5); shape(g, [[266, 150], [280, 150], [280, 170], [266, 170]], INK); });
    sheet(0, () => { for (let i = 0; i < 4; i++) line(g, steps(20, (q) => [45 + q * 300, 236 + i * 11 + sin(q * 9 + i) * 3]), mix(PALE, GROUND, 0.8 - i * 0.14), i ? 3 : 6); tree(g, 126, 238, 0.86, INK); });
    sink(g, 288, 424);
  },
  // Three shapes that have nothing in common but the hand that drew them.
  style(g, t, near) {
    if (near) return;
    const drawn = turn(t * 0.11 + 0.35, 1.25), shapes: [((q: number) => Point), string][] = [[(q) => [72 + cos(q * TAU - 1.6) * 38, 158 + sin(q * TAU - 1.6) * 106], COOL], [(q) => [196 + cos(q * TAU + 3) * 62, 228 + sin(q * TAU + 3) * 40], PALE], [(q) => { const a = q * TAU - 0.8, r = 56 / max(abs(cos(a)), abs(sin(a))); return [304 + cos(a) * r, 104 + sin(a) * r]; }, WARM]];
    for (let i = 0; i < 9; i++) line(g, across((x) => [x, 22 + i * 35 + sin(x * 0.012 + i * 0.9) * 8]), mix(COOL, GROUND, 0.14), 2.4);
    shapes.forEach(([at, tone], k) => {
      // The same small loop, eight times on each, whatever the shape.
      const loops = 8, put = (q: number): Point => { const [x, y] = at(q), a = q * loops * TAU, [cx, cy] = at(q + 0.002), d = Math.atan2(cy - y, cx - x); return [x + cos(a + d) * 13, y + sin(a + d) * 13]; };
      const till = min(1, max(0, drawn - k * 0.09)), all = steps(361, (q) => put(q)); line(g, all, mix(tone, GROUND, 0.24), 3); const done = all.slice(0, max(2, floor(till * 361))); line(g, done, tone, 6.5);
      if (till < 1 && till > 0) { const [x, y] = done.at(-1)!; disc(g, x, y, 11, GROUND); disc(g, x, y, 7.5, INK); }
    });
    sink(g, 280, 424);
  },
};
