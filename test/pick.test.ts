import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasLetters, isPoor, isTwin, pickPoster, type Pixels } from '../src/pick.ts';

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

test('posters: one that works stays, a poor one gives way to the first good one, and a chosen one always wins', async () => {
  const wrong = (...bad: string[]) => async (poster: string) => { if (poster === '/gone') throw new Error('gone'); return bad.includes(poster); };
  assert.equal(await pickPoster('/own', ['/a', '/b'], wrong()), '/own');
  assert.equal(await pickPoster('/own', ['/a', '/gone', '/b'], wrong('/own', '/a')), '/b');
  assert.equal(await pickPoster('/own', ['/a'], wrong('/own', '/a')), '/own');
  assert.equal(await pickPoster('/own', [], wrong('/own')), '/own');
  assert.equal(await pickPoster('/own', ['/a', '/rrMsbSukzMhe9ik5oLGO9gvaaVB.jpg'], wrong()), '/rrMsbSukzMhe9ik5oLGO9gvaaVB.jpg');
  await assert.rejects(pickPoster('/gone', ['/a'], wrong()));
});

test('posters: the same picture without its fault comes first', async () => {
  const scene = (x: number, y: number) => (x * y) % 200;
  assert.equal(isTwin(paint(60, 90, scene), paint(60, 90, (x, y) => (y > 10 && y < 16 && x > 20 && x < 40 ? 250 : scene(x, y)))), true);
  assert.equal(isTwin(paint(60, 90, scene), paint(60, 90, busy)), false);
  const all = Array.from({ length: 12 }, (_, i) => `/${i}`), wrong = async (p: string) => p === '/own';
  assert.equal(await pickPoster('/own', all, wrong, async (p) => p === '/11'), '/11');
  assert.equal(await pickPoster('/own', all, async (p) => p === '/own' || p === '/11', async (p) => p === '/11'), '/0');
});
