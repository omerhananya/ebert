import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { tellPack, type Told } from '../scripts/tell-pack.ts';

const pack = () => JSON.parse(readFileSync(new URL('../packs/no-country-for-old-men.json', import.meta.url), 'utf8'));
const told: Told = { came: 'repaired', gaps: {}, author: { near: [{ name: 'Oil', why: 'Only </details> two pillars.' }], cost: 5 } };

test('pull request: what is missing and what to decide come first, and the rest is folded', () => {
  const whole = tellPack(pack(), told);
  assert.match(whole, /## What is missing\n\nNothing\.\n\n## For you to decide\n\nNothing\.\n\n<details>/);
  assert.equal(whole.match(/<\/details>/g)!.length, whole.match(/<details>/g)!.length);
  const less = pack(); delete less.pillars.sound.after;
  const text = tellPack(less, { ...told, gaps: { 'sound, after': { searched: ['one', 'two'], why: 'Nobody says.' } }, repair: { settled: [{ id: 'q1', outcome: 'open', why: 'x'.repeat(90_000) }], decide: [{ where: 'source a', point: 'Is it a scholar?' }], changed: [], questions: [{ id: 'q1', where: 'line 1', ask: 'Who said it?', look: '' }], cost: 1 } });
  assert.match(text, /missing\n\n- \*\*sound, after:\*\* Nobody says\.\n\n## For you to decide\n\n- \*\*source a:\*\* Is it a scholar\?\n- \*\*line 1\*\*, still open: Who said it\?\n/);
  assert.match(text, /Searched: one; two\./);
  assert.match(text, /about \$6\.00/);
  assert.ok(text.length < 60_000);
});
test('pull request: it says when nobody reviewed the pack, or nobody repaired it', () => {
  assert.match(tellPack(pack(), { ...told, came: 'unreviewed', reason: 'it took too long.' }), /^\*\*Nobody has reviewed this pack\.\*\* .* Reason: it took too long\./);
  assert.match(tellPack(pack(), { ...told, came: 'reviewed' }), /not repaired/);
});
