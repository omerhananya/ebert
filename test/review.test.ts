import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { addedBy, changedIn } from '../scripts/check-review.ts';

const pack = () => JSON.parse(readFileSync(new URL('./fixtures/fixture-film.json', import.meta.url), 'utf8'));
const after = (change: (pack: any) => void) => { const now = pack(); change(now); return addedBy(pack(), now); };

test('review: a pack may be corrected and cut', () => {
  assert.deepEqual(after(() => {}), []);
  assert.deepEqual(after((p) => { p.pillars.story.notes[0].text = 'Said more exactly.'; p.pillars.story.notes[0].spoiler = 'light'; }), []);
  assert.deepEqual(after((p) => { p.anecdotes.pop(); p.during.pop(); p.terms.pop(); delete p.pillars.story.notes[0].quote; p.sources[0].person = 'Spelled Right'; }), []);
});
test('review: nothing may be added to a pack', () => {
  const adds: [string, (p: any) => void][] = [
    ['source', (p) => p.sources.push({ ...p.sources[0], id: 'another' })],
    ['source', (p) => { p.sources[0].url = 'https://example.com/elsewhere'; }],
    ['quote', (p) => { p.pillars.story.notes[0].quote = { text: 'never “said”', source: p.sources[0].id }; }],
    ['notes', (p) => p.pillars.story.notes.push(p.pillars.story.notes[0])],
    ['anecdotes', (p) => p.anecdotes.push(p.anecdotes[0])],
    ['term', (p) => p.terms.push({ ...p.terms[0], term: 'Another' })],
    ['theme', (p) => { p.themes[0].name = 'Something else'; }],
    ['links', (p) => p.themes[0].links.push(p.themes[0].links[0])],
    ['cues', (p) => p.during.push(p.during[0])],
    ['film', (p) => { p.film.year++; }],
    ['acting word', (p) => { p.facts.acting = [...p.facts.acting ?? [], { word: 'wild', sources: [p.sources[0].id] }]; }],
  ];
  for (const [what, change] of adds) assert.match(after(change).join(), new RegExp(what), what);
});
test('review: a second one reads what was changed or added, and not what only moved up', () => {
  const changed = (change: (pack: any) => void) => { const now = pack(); change(now); return changedIn(pack(), now); };
  assert.deepEqual(changed(() => {}), []);
  assert.deepEqual(changed((p) => { p.anecdotes.shift(); p.during.shift(); }), []);
  assert.deepEqual(changed((p) => { p.pillars.sound.notes[0].text = 'Something new.'; p.facts.acting = [{ word: 'wild', sources: ['a', 'b'] }]; p.themes[0].links[0].text = 'Another.'; }).map((w) => w.replace(/^theme .*,/, 'theme,')), ['sound, note 1', `theme, ${pack().themes[0].links[0].pillar}`, 'facts, wild']);
});
