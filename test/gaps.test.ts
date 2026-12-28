import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { tellGaps } from '../scripts/check-gaps.ts';
import type { Pack } from '../src/pack.ts';

const read = (file: string) => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8')) as Pack;

test('gaps: what a pack leaves out is named, and stays open until someone says where it was looked for', () => {
  const pack = read('../packs/there-will-be-blood.json');
  assert.deepEqual(tellGaps(pack, {}), { lines: [], open: [] });
  delete pack.pillars.sound.after;
  pack.facts.acting = [];
  assert.deepEqual(tellGaps(pack, {}).open, ['sound, after', 'facts, acting']);
  const why = 'Nobody goes further than the first act.';
  assert.deepEqual(tellGaps(pack, { 'sound, after': { searched: ['one', 'one'], why }, 'facts, acting': { searched: ['one', 'two'] } }).open, ['sound, after', 'facts, acting']);
  const told = tellGaps(pack, { 'sound, after': { searched: ['one', 'two'], why }, 'facts, acting': { searched: ['one', 'two'], why } });
  assert.deepEqual(told.open, []);
  assert.match(told.lines[0], /^- \*\*sound, after:\*\* Nobody .* Searched: one; two\.$/);
});
