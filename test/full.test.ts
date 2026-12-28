import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { thinIn } from '../scripts/check-full.ts';
import type { Pack } from '../src/pack.ts';

const packs = readdirSync('packs').filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(`packs/${f}`, 'utf8')) as Pack);
test('full: the approved packs meet the measure, with at most one thing short', () => {
  for (const pack of packs) assert.ok(thinIn(pack).length <= 1, `${pack.film.title}: ${thinIn(pack).join('; ')}`);
});
test('full: a pack with true lines, but too few, is told what it lacks', () => {
  const pack = structuredClone(packs.find((p) => thinIn(p).length === 0)!);
  pack.themes.pop(); pack.anecdotes.pop(); pack.pillars.camera.notes[0].text = 'The camera stays low.';
  const thin = thinIn(pack).join('\n');
  assert.match(thin, /themes: 2, and 3/); assert.match(thin, /anecdotes: 3, and 4/); assert.match(thin, /camera, note 1 has only 4 words/);
});
