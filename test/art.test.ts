import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { paintOf, apart, bandOf, foldsOf, groundOf, legible, fadeOf, isPale, contrast, lengthsOf, ON_DEEP, ON_LIGHT, drawDebate, drawKnots, drawMarks, drawNotes, drawFoot, drawWords, drawPillar, drawPrimer, drawReading, drawTheme, drawWeave, GROUND, hills, lineOf, palette, PLAIN, PRINT, sceneOf, SHEET, split, twistOf, WEAVE_END, WEAVE_ROWS } from '../src/art.ts';
import { ACTING_WORDS, PILLARS, SOUND_WORDS, type Pack } from '../src/pack.ts';
import { pastels } from '../src/art.ts';

const pack = JSON.parse(readFileSync(new URL('./fixtures/fixture-film.json', import.meta.url), 'utf8'));
const fill = (colour: number[], count: number) => Array.from({ length: count }, () => colour);

test('colours: always three, always readable on the background', () => {
  const posters = [
    [...fill([200, 30, 30], 400), ...fill([20, 40, 160], 300), ...fill([230, 200, 40], 200)], // three strong colours
    [...fill([90, 10, 10], 500), ...fill([5, 5, 5], 500)], // one dark colour
    fill([0, 0, 0], 900), fill([255, 255, 255], 900), fill([120, 120, 120], 900), // none
  ];
  for (const poster of posters) {
    const colours = palette(poster as [number, number, number][]);
    assert.equal(colours.length, 3);
    for (const c of colours) assert.ok(contrast(c, GROUND) >= 4.5, `${c} is too dark`);
  }
});

test('colours: a dark, faded poster keeps its hue instead of turning grey', () => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(palette([...fill([30, 40, 62], 900), ...fill([5, 5, 5], 500)] as [number, number, number][])[0].slice(i, i + 2), 16));
  assert.ok(b > r * 1.3 && b > g, `${r}, ${g}, ${b}`);
});

test('paint: a colour counts by how much of the poster it covers, and black and grey not at all', () => {
  const of = (...parts: [rgb: number[], many: number][]) => paintOf(parts.flatMap(([rgb, many]) => Array.from({ length: many }, () => rgb))), all = (paint: number[]) => paint.reduce((a, b) => a + b, 0);
  const red = [200, 30, 30], blue = [30, 60, 200], black = [8, 8, 10], grey = [120, 120, 120];
  assert.equal(all(of([black, 50], [grey, 50])), 0);
  assert.ok(all(of([red, 5], [black, 95])) * 10 < all(of([red, 100])));
  const [r, b] = [of([red, 100]), of([blue, 100])];
  assert.ok(r.every((part, i) => !part || !b[i]), 'red and blue are not told apart');
  assert.ok(of([[250, 250, 250], 100])[8] > 0);
});

test('hills: follow the light parts of the poster', () => {
  const rows = Array.from({ length: 20 }, () => Array.from({ length: 40 }, (_, x) => (x < 20 ? [240, 240, 240] : [10, 10, 10]) as [number, number, number]));
  const layers = hills(rows);
  assert.equal(layers.length, 5);
  assert.ok(layers[0][0] > layers[0][19]);
  assert.ok(layers.flat().every((v) => v >= 0 && v <= 1));
});

test('genres: averaged in any order, and unknown ones change nothing', () => {
  assert.deepEqual(lineOf(['Drama', 'Comedy']), lineOf(['Comedy', 'Drama']));
  assert.notDeepEqual(lineOf(['Comedy']), lineOf(['Crime']));
  assert.deepEqual(lineOf(['No such genre', 'Crime']), lineOf(['Crime']));
  assert.deepEqual(lineOf([]), lineOf(['No such genre']));
});

test('a film with no published facts makes no claim about cuts or music', () => {
  const scene = sceneOf({ ...pack, facts: {} }, PLAIN, []);
  assert.equal(scene.shot, null);
  assert.equal(scene.music, null);
  assert.equal(scene.sound.size, 0);
});

test('music never fills more than the whole film', () => {
  const scene = sceneOf({ ...pack, facts: { musicMinutes: { value: 9999 } } }, PLAIN, []);
  assert.equal(scene.music, 1);
});

test('sound and acting: every word people use has a picture of its own', () => {
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => new Proxy({}, { get: (_, name) => (name === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => ({ addColorStop() {} })), set: () => true }) }) } });
  const drawn = (kind: 'sound' | 'acting', word?: string) => {
    let all = '';
    const pen = new Proxy({} as Record<string, unknown>, { get: (own, name: string) => own[name] ?? ((...args: number[]) => { if (name === 'lineTo') { assert.ok(args.every(Number.isFinite), `${word}`); all += args.map((n) => n.toFixed(1)).join(); } return { addColorStop() {} }; }) });
    drawPillar(kind, pen as never, sceneOf({ ...pack, facts: word ? { [kind]: [{ word, sources: [] }] } : {} } as Pack, PLAIN, ['Drama']), 13.4, false);
    return all;
  };
  for (const [kind, words] of [['sound', SOUND_WORDS], ['acting', ACTING_WORDS]] as const) {
    const each = [undefined, ...Object.keys(words)].map((word) => drawn(kind, word));
    assert.equal(new Set(each).size, each.length, kind);
  }
});

test('the darkest colour is set apart and the others keep their order', () => {
  assert.deepEqual(split(['#ffffff', '#222222', '#aaaaaa']), { dim: '#222222', rest: ['#ffffff', '#aaaaaa'] });
});

test('every picture draws with and without facts, at any moment, using real numbers only', () => {
  const pen = new Proxy({} as Record<string, unknown>, {
    get: (own, name: string) => own[name] ?? ((...args: unknown[]) => {
      for (const a of args) if (typeof a === 'number') assert.ok(Number.isFinite(a), `${name} got ${a}`);
      return { addColorStop() {} };
    }),
  });
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => new Proxy(pen, { get: (own, name: string) => (name === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : own[name]) }) }) } });
  for (const facts of [pack.facts, {}]) for (const pillar of PILLARS) for (const t of [0, 0.5, 13, 4000]) {
    for (const near of [false, true]) drawPillar(pillar, pen as never, sceneOf({ ...pack, facts }, PLAIN, ['Drama']), t, near);
  }
  for (const facts of [pack.facts, {}]) for (const pillars of [PILLARS, PILLARS.slice(2, 3), PILLARS.slice(0, 2)]) for (const at of [-0.3, 0, 0.5, 2.7, 4, 4.4]) for (const t of [0, 13, 4000]) drawPrimer(pen as never, 393, t, sceneOf({ ...pack, facts }, PLAIN, ['Drama']), [...pillars], at);
  const scene = sceneOf(pack, PLAIN, ['Drama']), piece = (minutes: number) => ({ minutes, colour: '#ff8040' });
  for (const t of [0, 13, 4000]) for (const near of [false, true]) {
    for (const voices of [0, 1, 2, 7]) for (const shore of [undefined, 383]) drawDebate(pen as never, scene, voices, t, near, shore);
    for (const pieces of [[], [piece(1)], [piece(5), piece(40), piece(300)]]) { drawReading(pen as never, pieces, t, near); }
    for (const notes of [[], [[]], [[3]], [[1, 7, 4], [90], [2, 2]]]) { drawNotes(pen as never, scene, notes, t, near); drawWords(pen as never, 390, 80, t, notes[0] ?? [], [[4, '#ff8040']], 9); }
    for (const beads of [[], [0], [0.5, 1, 0]]) drawMarks(pen as never, 390, 900, t, '#ff8040', beads.map((full, i) => ({ y: 60 + i * 200, full, colour: '#80ff40' })));
    for (const rows of [[], [200], [200, 290, 380, 510]]) drawKnots(pen as never, 390, 900, t, ['#ff8040', '#80ff40', '#4080ff'], rows);
    for (const beads of [0, 1, 2, 3]) for (const colours of [['#ff8040', '#4080ff'], ['#ff8040', '#80ff40', '#4080ff']]) for (const from of [null, [0, 132, 264]]) drawFoot(pen as never, 390, 1000, t, colours.map((colour) => ({ colour, width: 6.6 })), Array.from({ length: beads }, (_, i) => ({ x: 150, y: 780 + i * 72, full: 0.5 })), from);
  }
});

test('ribbons never bend sharply where they pass a pillar', () => {
  const lines: number[][][] = [];
  const pen = new Proxy({} as Record<string, unknown>, { get: (own, name: string) => own[name] ?? ((...a: number[]) => { if (name === 'beginPath') lines.push([]); if (name === 'lineTo') lines.at(-1)!.push(a); return { addColorStop() {} }; }) });
  for (let t = 0; t < 8; t++) drawWeave(pen as never, 390, WEAVE_END, t, [0, 1, 2].map(() => ({ colour: '#fff', people: 3, beads: [] })), 0);
  for (const line of lines) for (let i = 1; i < line.length; i++) {
    const [x, y] = line[i], [px, py] = line[i - 1];
    if (y > py && WEAVE_ROWS.slice(0, 4).some((row) => Math.abs((y + py) / 2 - row) < 3)) assert.ok(Math.abs((x - px) / (y - py)) < 0.15, `bends at ${y}`);
  }
});

test('reading: one leaf for every minute', () => {
  let shapes = 0;
  const pen = new Proxy({} as any, { get: (own, key) => own[key] ?? (() => { if (key === 'fill') shapes++; return { addColorStop() {} }; }) });
  drawReading(pen, [4, 11, 27].map((minutes) => ({ minutes, colour: '#ff8040' })), 3);
  assert.equal(shapes, 4 + 11 + 27);
});

test('notes: a slab is as long as its word', () => {
  const long: number[] = [];
  const pen = new Proxy({} as any, { get: (own, key) => own[key] ?? ((...a: number[]) => { if (key === 'roundRect') long.push(a[2]); return { addColorStop() {} }; }) });
  assert.deepEqual(lengthsOf(' One  two,\nthree '), [3, 4, 5]);
  drawWords(pen, 390, 40, 0, lengthsOf('I remember'), [[4, '#ff8040']], 10);
  assert.ok(long.length > 6 && long.every((l, i) => Math.abs(l - (i % 2 ? 8 : 1) * 6.2) < 0.001));
});

test('every picture the app draws can be seen in the design system', () => {
  const parts = new URL('../design/project/components/', import.meta.url);
  const shown = readdirSync(parts).map((part) => new URL(`${part}/preview.html`, parts)).filter((file) => existsSync(file)).map((file) => readFileSync(file, 'utf8')).join('');
  const drawn = [...readFileSync(new URL('../src/art.ts', import.meta.url), 'utf8').matchAll(/^export function (draw\w+)/gm)].map(([, name]) => name);
  assert.ok(drawn.length > 8);
  assert.deepEqual(drawn.filter((name) => !shown.includes(name)), []);
});

test('the script behind the previews of the design system runs, with every drawing in it', () => {
  execFileSync(process.execPath, [new URL('../scripts/tokens.ts', import.meta.url).pathname], { stdio: 'ignore' });
  // Stands in for a page: whatever is asked of it answers with itself.
  const page: any = new Proxy(function () {}, { get: (_, name) => (name === Symbol.toPrimitive ? () => 0 : name === Symbol.iterator ? function* () {} : page), apply: () => page, set: () => true });
  const window: any = {};
  runInNewContext(readFileSync(new URL('../design/project/components/bundle.js', import.meta.url), 'utf8'), { window, document: page, matchMedia: page, devicePixelRatio: 1 });
  for (const name of ['drawScene', 'drawIdea', 'drawFace', 'drawPerson', 'play']) assert.equal(typeof window.Ebert[name], 'function', name);
});

test('the colours in the code are those of the design system', () => {
  const tokens = JSON.parse(readFileSync(new URL('../design/project/tokens.json', import.meta.url), 'utf8')).color.tokens as { name: string; value: string }[];
  const value = (name: string) => tokens.find((t) => t.name === name)?.value;
  assert.equal(PRINT, value('bar-colour'));
  assert.deepEqual([GROUND, ON_LIGHT, ON_DEEP], ['ground', 'on-light', 'on-deep'].map(value));
  assert.deepEqual(PLAIN.colours, ['accent', 'second', 'dim'].map(value));
});

test('without a pack every ribbon ends at a bead of its own', () => {
  for (const many of [2, 3]) for (const ribbons of [2, 3]) for (const from of [null, [0, 132, 264]]) for (const t of [0, 3, 9]) {
    const ends: number[][] = [], beads: number[][] = []; let last: number[] = [];
    const pen = new Proxy({} as any, { get: (own, key) => own[key] ?? ((...a: number[]) => { if (key === 'lineTo') last = a; if (key === 'stroke' && own.strokeStyle !== GROUND) ends.push(last); if (key === 'arc') beads.push(a); return { addColorStop() {} }; }) });
    drawFoot(pen, 390, 1000, t, ['#ff8040', '#80ff40', '#4080ff'].slice(-ribbons).map((colour) => ({ colour, width: 6.6 })), Array.from({ length: many }, (_, i) => ({ x: 150, y: 780 + i * 72, full: 0 })), from);
    for (const [x, y] of beads) assert.ok(ends.some((end) => Math.hypot(end[0] - x, end[1] - y) < 1), `no ribbon ends at ${x}, ${y}`);
  }
});

test('themes: the same weave every time, and another for the next theme', () => {
  assert.deepEqual(twistOf('Heat', 'Work', 0), twistOf('Heat', 'Work', 0));
  assert.notDeepEqual(twistOf('Heat', 'Work', 0), { ...twistOf('Alien', 'Work', 0), kind: twistOf('Heat', 'Work', 0).kind });
  for (const film of ['Heat', 'Alien', 'No Country for Old Men', '七人の侍'])
    assert.equal(new Set([0, 1, 2].map((i) => twistOf(film, 'Work', i).kind)).size, 3, film);
});
test('themes: every weave stays on its sheet and moves gently', () => {
  let ends: number[] = [];
  const pen = new Proxy({} as Record<string, unknown>, { get: (own, name: string) => own[name] ?? ((...a: number[]) => { if (name === 'lineTo') ends.push(a[0]); }) });
  const scene = sceneOf(pack, PLAIN, ['Comedy', 'Crime']);
  for (let i = 0; i < 40; i++) for (const people of [2, 5, 12]) for (const t of [0, 7]) {
    const twist = twistOf('Heat', `Theme ${i}`, i), at = (time: number) => { ends = []; drawTheme(pen as never, scene, '#ff8040', '#201008', people, twist, time); return [...ends].sort((a, b) => a - b); };
    const now = at(t), soon = at(t + 1 / 30);
    assert.ok(now[0] > -8 && now.at(-1)! < SHEET.width + 8, `kind ${twist.kind} leaves the sheet: ${now[0]} to ${now.at(-1)}`);
    assert.ok(now.every((x, k) => Math.abs(x - soon[k]) < 3), `kind ${twist.kind} jumps`);
  }
});

test('a poster is pale by its lower part, not by a white title at the top or the credits at the foot', () => {
  const poster = (light: (row: number) => boolean) => Array.from({ length: 20 }, (_, y) => Array.from({ length: 4 }, () => (light(y) ? [240, 240, 240] : [20, 20, 20])));
  assert.equal(isPale(poster((y) => y >= 8 && y < 17)), true);
  assert.equal(isPale(poster((y) => y < 8 || y >= 17)), false);
});

test('fade: a pale poster only sinks through a colour it has there', () => {
  const poster = (top: number[], low: number[]) => Array.from({ length: 30 }, (_, y) => Array.from({ length: 20 }, () => (y < 12 ? top : low)));
  const hue = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return { r, g, b }; };
  const white = hue(fadeOf(poster([220, 30, 50], [250, 250, 250]), ['#ed2f4d'])!);
  assert.ok(Math.max(white.r, white.g, white.b) - Math.min(white.r, white.g, white.b) < 8, 'white paper is dyed by a red title');
  const sky = hue(fadeOf(poster([220, 30, 50], [170, 210, 235]), ['#ed2f4d'])!);
  assert.ok(sky.b > sky.r * 1.3, 'a blue sky keeps its blue');
  assert.equal(fadeOf(poster([20, 20, 20], [235, 205, 170]), ['#df793d']), '#df793d'); // warm paper, warm film
  assert.equal(fadeOf(poster([250, 250, 250], [20, 20, 20]), ['#ed2f4d']), null);
});

test('pictures: a heavy line is in front of the name for its whole length, or not at all', () => {
  const pieces = (pillar: 'story' | 'acting' | 'sound') => {
    const found: string[] = []; let line = '';
    const pen = new Proxy({} as any, { get: (own, key) => own[key] ?? (key === 'moveTo' ? (...at: number[]) => { line = at.join(); } : key === 'lineTo' ? (...at: number[]) => { line += `/${at}`; } : key === 'stroke' ? () => { if (own.strokeStyle !== GROUND) found.push(line); } : () => {}) });
    drawPillar(pillar, pen, sceneOf(null, PLAIN, ['Drama']), 5, true);
    return found;
  };
  // Every piece joins the one before it, except where the next line begins: one in story, four rings, four waves.
  for (const [pillar, lines] of [['story', 1], ['acting', 4], ['sound', 3]] as const) {
    const all = pieces(pillar), starts = all.filter((piece, i) => !i || piece.split('/')[0] !== all[i - 1].split('/')[1]);
    assert.equal(starts.length, lines, pillar);
  }
});

test('a colour is made light enough for small words, and left alone when it is already', () => {
  for (const c of ['#7a1f1f', '#2a3f8f', '#000000', GROUND]) assert.ok(contrast(legible(c), GROUND) >= 4.5, c);
  assert.equal(legible('#e1985b'), '#e1985b');
});

test('colours: a film never has the same one twice, however few its poster has', () => {
  const few: [number, number, number][][] = [
    [...fill([250, 220, 60], 900), ...fill([225, 70, 45], 200), ...fill([5, 5, 5], 300)], // yellow all over, like Little Miss Sunshine
    [...fill([170, 165, 160], 300), ...fill([20, 20, 20], 900)], // black and white
    [...fill([40, 130, 190], 500), ...fill([8, 8, 12], 900)], // one colour in the dark
  ] as [number, number, number][][];
  for (const poster of few) {
    const three = palette(poster);
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) assert.ok(apart(three[a], three[b]) >= 0.12, three.join(' ')); // three greys that can all be read have no more room than this
    for (const c of three) assert.ok(contrast(c, GROUND) >= 4.5, c);
  }
});

test('colours: ribbons are soft but full of colour, and a red stays red', () => {
  const parts = (colour: string) => [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
  for (const neon of ['#ff0000', '#00ff00', '#0000ff', '#ff00ff', '#00ffff', '#ffff00', '#7c3b22', '#208ea0']) {
    const [soft] = pastels([neon]), [least, , most] = parts(soft).sort((a, b) => a - b);
    assert.ok(most - least >= 60 && least >= 30, `${neon} became ${soft}`); // neither dull nor neon
    assert.ok(contrast(soft, GROUND) >= 4.6, soft);
  }
  for (const colour of ['#ed2f30', '#f03036', '#e62e4e', '#b01020']) {
    const [r, g, b] = parts(pastels([colour])[0]);
    assert.ok(r > 1.9 * g && r > 1.9 * b, `${colour} became ${pastels([colour])[0]}`); // not pink
  }
  const [r, g, b] = parts(pastels(['#fefcf6'])[0]);
  assert.ok(r - b < 25 && r >= g && g >= b, 'white is paper, not pink');
  const near = pastels(['#e08a50', '#e08c52', '#df8b51']);
  for (const [a, c] of [[0, 1], [0, 2], [1, 2]]) assert.ok(apart(near[a], near[c]) >= 0.07, near.join(' '));
});

test('a theme: words are easy to read on its ground, whatever its colour, and the ground is still of that colour', () => {
  for (const colour of ['#ffffff', '#e6dcc8', '#e9b32f', '#ef3036', '#3c80b6', '#bd6848', '#7a7a7a', '#1c2f6b', '#9ef0ff']) {
    assert.ok(contrast(groundOf(colour), '#e9dccb') >= 11.9, colour);
    assert.ok(contrast(groundOf(colour), GROUND) > 1.02, colour); // not simply the page's black
  }
});

test('the bands on a film’s page differ as their ribbons do, and a name on them can be read', () => {
  for (const ribbons of [['#bf6849', '#ebdfc9', '#b4aa99'], ['#2d88b8', '#f5f8f7', '#bbbcbc'], ['#de6241', '#f1f6f4', '#b8bbba'], ['#ef3036', '#edb82f', '#ac7f10'], ['#eb7b2f', '#f4be88', '#fefcf9']]) {
    const bands = ribbons.map(bandOf);
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) assert.ok(apart(bands[a], bands[b]) > 0.05, bands.join(' '));
    for (const band of bands) assert.ok(contrast(band, '#e9dccb') >= 4.5, band);
  }
});

test('a theme: pale lines are darker where they pass the name, and strong ones are not', () => {
  const scene = sceneOf({ ...pack, facts: {} }, PLAIN, []);
  const nearest = (colour: string, from: number, to: number) => {
    const all: number[] = [], pen: any = { save() {}, restore() {}, beginPath() {}, moveTo(_: number, y: number) { this.y = y; }, lineTo() {}, stroke() { if (this.y >= from && this.y <= to) all.push(contrast(this.strokeStyle, '#e9dccb')); }, drawImage() {}, fillRect() {}, createImageData: () => ({ data: [] }), putImageData() {} };
    drawTheme(pen, scene, colour, groundOf(colour), 5, twistOf('Heat', 'Theme', 1), 2);
    return Math.min(...all);
  };
  for (const pale of ['#ffffff', '#e6dcc8', '#e9b32f']) { assert.ok(nearest(pale, 312, 395) > 2.3, pale); assert.ok(nearest(pale, 0, 200) < 2, pale); }
  assert.ok(Math.abs(nearest('#3c80b6', 312, 395) - nearest('#3c80b6', 0, 200)) < 0.2);
});

test('the curtain has no grey fold while any film on the page has a colour', () => {
  const grey = ['#e6e6e4', '#b4afab', '#6c6661'], tint = (c: string) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return (Math.max(...v) - Math.min(...v)) / Math.max(...v); };
  assert.ok(foldsOf([['#d8262c', '#e6e6e4', '#b4afab'], grey, ['#3581bf', '#d89158', '#e6e6e4'], grey]).every((c) => tint(c) > 0.2));
  assert.ok(foldsOf([grey]).every((c) => tint(c) < 0.2));
  assert.equal(foldsOf([]).length, 17);
});
