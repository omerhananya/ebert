import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alike, beginsAt, drawn, hasLetters, isPoor, lettering, pickPoster, placeOf, type Pixels } from '../src/pick.ts';

const paint = (width: number, height: number, tone: (x: number, y: number) => number): Pixels => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.fill(tone(x, y), (y * width + x) * 4, (y * width + x) * 4 + 4);
  return { data, width, height };
};
const busy = (x: number, y: number) => ((x >> 2) + (y >> 2)) % 2 ? 120 : 40;

test('posters: poor when empty, or nearly white where the title begins', () => {
  assert.equal(isPoor(paint(60, 90, busy)), false);
  assert.equal(isPoor(paint(60, 90, () => 20)), true);
  assert.equal(isPoor(paint(60, 90, (x, y) => (y >= 50 && y < 72 ? 250 : busy(x, y)))), true);
});

test('posters: lettering counts only above the fade, and only as a row', async () => {
  const letters = (top: number, many: number) => paint(240, 360, (x, y) => (y >= top && y < top + 24 && x >= 40 && x < 40 + many * 20 && (x - 40) % 20 < 12 ? 240 : 15));
  assert.equal(await hasLetters(letters(60, 6)), true);
  assert.equal(await hasLetters(letters(260, 6)), false);
  assert.equal(await hasLetters(letters(60, 3)), false);
});

/** A made-up picture at both sizes. `x` and `y` go from 0 to 1. */
const both = (tone: (x: number, y: number) => number) => ({ small: paint(60, 90, (x, y) => tone(x / 60, y / 90)), large: paint(240, 360, (x, y) => tone(x / 240, y / 360)) });
const hillsOf = (n: number) => (x: number, y: number) => 100 + 45 * Math.sin(x * 9 + n * 2 + y * 3) * Math.cos(y * (8 + n) - n + x * 4) + 40 * Math.sin(x * (40 + n * 7) + y * 20) * Math.sin(y * (50 + n * 9));
const words = (tone: (x: number, y: number) => number, top = 0.2) => (x: number, y: number) => (y >= top && y < top + 0.07 && x > 0.15 && x < 0.75 && (x * 240 - 36) % 20 < 12 ? 250 : tone(x, y));
const eyesOf = (all: Record<string, ReturnType<typeof both>>) => ({ small: async (p: string) => all[p].small, large: async (p: string) => all[p].large });

test('posters: the same picture is known by its pieces, with a title across it or a little off', async () => {
  const own = both(words(hillsOf(1))).small;
  assert.ok(await alike(own, both(hillsOf(1)).small) >= 0.6);
  assert.ok(await alike(own, both((x, y) => hillsOf(1)(x, y + 2 / 90)).small) >= 0.6);
  assert.ok(await alike(own, both(hillsOf(4)).small) < 0.6);
});

test('posters: the same picture is found when its copy is cropped differently, and all copies are asked for at once', async () => {
  const closer = (x: number, y: number) => hillsOf(1)((x - 0.5) * 1.18 + 0.5, (y - 0.5) * 1.18 + 0.5);
  const all: Record<string, ReturnType<typeof both>> = { '/own': both(words(hillsOf(1), 0.78)), '/other': both(hillsOf(4)), '/closer': both(closer) }, eyes = eyesOf(all);
  let open = 0, most = 0;
  const small = async (p: string) => { most = Math.max(most, ++open); await new Promise((done) => setTimeout(done, 2)); open--; return all[p].small; };
  assert.deepEqual(await pickPoster('/own', ['/other', '/closer'], { ...eyes, small }), { poster: '/closer', twin: true });
  assert.equal(most, 3);
});

test('posters: the same drawing on another background takes the place of one with a title, and another drawing does not', async () => {
  const inside = (x: number, y: number) => Math.abs(x - 0.5) < 0.42 && y > 0.1 && y < 0.74;
  const on = (n: number, back: (x: number, y: number) => number) => (x: number, y: number) => (inside(x, y) ? hillsOf(n)(x, y) : back(x, y));
  const pale = () => 215, dusk = (x: number, y: number) => 50 + hillsOf(6)(x, y) * 0.15; // flat edges would be a frame
  const all = { '/own': both(words(on(1, pale), 0.78)), '/dusk': both(on(1, dusk)), '/other': both(on(4, dusk)) };
  assert.ok(await drawn(all['/own'].small, all['/dusk'].small) > 0.6);
  assert.ok(await drawn(all['/own'].small, all['/other'].small) < 0.37);
  assert.equal((await pickPoster('/own', ['/other', '/dusk'], eyesOf(all))).poster, '/dusk');
  assert.equal((await pickPoster('/own', ['/other'], eyesOf(all))).poster, '/own');
});

test('posters: its own picture without the title comes first, and another only when its own has a fault', async () => {
  const all = { '/own': both(hillsOf(1)), '/titled': both(words(hillsOf(1))), '/clean': both((x, y) => hillsOf(1)(x, y) + 2), '/other': both((x, y) => hillsOf(4)(x, y) * 0.55), '/dark': both(() => 20) };
  const eyes = eyesOf(all);
  assert.deepEqual(await pickPoster('/own', [], eyes), { poster: '/own', twin: true });
  assert.deepEqual(await pickPoster('/own', ['/other'], eyes), { poster: '/own', twin: true });
  assert.deepEqual(await pickPoster('/own', ['/other', '/clean'], eyes), { poster: '/clean', twin: true });
  assert.deepEqual(await pickPoster('/titled', ['/other', '/clean'], eyes), { poster: '/clean', twin: true });
  assert.deepEqual(await pickPoster('/titled', ['/dark', '/other'], eyes), { poster: '/other', twin: false });
  assert.deepEqual(await pickPoster('/titled', ['/dark', '/gone'], eyes), { poster: '/titled', twin: true });
  await assert.rejects(pickPoster('/gone', ['/other'], eyes));
});

test('posters: the best of the others is taken, not the first, and one much like its own may stand in for it', async () => {
  const own = both(words(hillsOf(1))), pale = both((x, y) => 200 + hillsOf(4)(x, y) * 0.15), near = both((x, y) => hillsOf(5)(x, y) + 3);
  const eyes = eyesOf({ '/own': own, '/pale': pale, '/near': near, '/plain': both(hillsOf(1)) });
  assert.deepEqual(await pickPoster('/own', ['/pale', '/near'], eyes), { poster: '/near', twin: false });
  assert.deepEqual(await pickPoster('/own', ['/near', '/pale'], eyes), { poster: '/near', twin: false });
  assert.deepEqual(await pickPoster('/plain', ['/pale'], eyes), { poster: '/plain', twin: true });
  assert.deepEqual(await pickPoster('/plain', ['/pale', '/near'], eyes), { poster: '/near', twin: false });
});

test('posters: words that stay when the title is gone are part of the picture, and a band does not avoid them', async () => {
  const banner = (tone: (x: number, y: number) => number) => words(tone, 0.45), own = both(words(banner(hillsOf(1)), 0.12)), copy = both(banner(hillsOf(1)));
  assert.deepEqual(await pickPoster('/own', ['/copy'], eyesOf({ '/own': own, '/copy': copy })), { poster: '/copy', twin: true });
  assert.ok((await placeOf(copy.small, copy.large, true)).from < 0.45 * 90);
});

test('bands: one starts under the lettering and never leaves the poster', async () => {
  const titled = both(words(hillsOf(1), 0.05)), [block] = await lettering(titled.large, false);
  assert.ok(block[0] >= 3 && block[1] <= 12, String(block));
  const place = await placeOf(titled.small, titled.large, false);
  assert.ok(place.from > block[1] && place.under && !place.empty);
  for (const n of [1, 2, 3, 4]) for (const clean of [true, false]) {
    const { small, large } = both(hillsOf(n)), { from, rows } = await placeOf(small, large, clean);
    assert.ok(from >= 0 && rows >= 34 && from + rows <= 90, `${n}: ${from} and ${rows}`);
  }
});

test('bands: a printed frame is trimmed on both sides alike', async () => {
  const framed = both((x, y) => (x < 0.06 || x > 0.94 || y < 0.04 || y > 0.96 ? 235 : 30 + hillsOf(2)(x, y) * 0.5)), { left, right } = await placeOf(framed.small, framed.large, true);
  assert.ok(left > 0.05 && left < 0.1 && left === right, `${left} and ${right}`);
});

test('bands: a long empty stretch above the picture is mostly left out, and something faint in it is not', async () => {
  const sky = (x: number, y: number) => 150 + 30 * Math.sin(x * 9 + y * 20), thing = (x: number, y: number) => x > 0.25 && x < 0.75 && y > 0.5;
  const plain = both((x, y) => (thing(x, y) ? busy(x * 60, y * 90) : sky(x, y)));
  assert.ok(Math.abs(beginsAt(plain.small, 0) - 45) <= 2, String(beginsAt(plain.small, 0)));
  const { from, rows, empty } = await placeOf(plain.small, plain.large, true);
  assert.ok(from >= 30 && from < 45 && from + rows <= 90, `${from} and ${rows}`);
  assert.equal(empty, from); // a large poster can leave it out too
  const full = both((x, y) => busy(x * 60, y * 90));
  assert.equal(beginsAt(full.small, 0), 0);
});
