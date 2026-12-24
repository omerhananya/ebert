import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { topOf, isPale, contrast, drawPillar, drawTheme, drawWeave, GROUND, hills, lineOf, palette, PLAIN, sceneOf, SHEET, split, twistOf, WEAVE_END, WEAVE_ROWS } from '../src/art.ts';
import { PILLARS } from '../src/pack.ts';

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
    drawPillar(pillar, pen as never, sceneOf({ ...pack, facts }, PLAIN, ['Drama']), t);
  }
});

test('ribbons never bend sharply where they pass a pillar', () => {
  const lines: number[][][] = [];
  const pen = new Proxy({} as Record<string, unknown>, { get: (own, name: string) => own[name] ?? ((...a: number[]) => { if (name === 'beginPath') lines.push([]); if (name === 'lineTo') lines.at(-1)!.push(a); }) });
  for (let t = 0; t < 8; t++) drawWeave(pen as never, 390, WEAVE_END, t, [0, 1, 2].map(() => ({ colour: '#fff', people: 3, beads: [] })), 0);
  for (const line of lines) for (let i = 1; i < line.length; i++) {
    const [x, y] = line[i], [px, py] = line[i - 1];
    if (y > py && WEAVE_ROWS.slice(0, 4).some((row) => Math.abs((y + py) / 2 - row) < 3)) assert.ok(Math.abs((x - px) / (y - py)) < 0.15, `bends at ${y}`);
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

test('top edge: the middle colour of the first rows, whatever a few bright letters do', () => {
  const row = (c: number[]) => Array.from({ length: 10 }, () => c);
  const mixed = [...Array.from({ length: 7 }, () => [200, 30, 30]), [255, 255, 255], [255, 255, 255], [255, 255, 255]];
  assert.equal(topOf([row([200, 30, 30]), mixed, row([200, 30, 30]), row([0, 0, 0])]), '#c81e1e');
});
