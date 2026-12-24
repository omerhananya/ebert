import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkPack, checkQuestions } from '../scripts/check-pack.ts';
import { sourcesFor } from '../src/pack.ts';

const fixture = () => JSON.parse(readFileSync(new URL('./fixtures/fixture-film.json', import.meta.url), 'utf8'));
const broken = (name: string, change: (pack: any) => void, expected: RegExp) =>
  test(`rejects ${name}`, () => {
    const pack = fixture();
    change(pack);
    assert.match(checkPack(pack, 'fixture-film').join('\n'), expected);
  });

test('accepts a complete pack', () => assert.deepEqual(checkPack(fixture(), 'fixture-film'), []));
test('rejects a file not named after its film', () => assert.match(checkPack(fixture(), 'other')[0], /named after/));

broken('a note with no source', (p) => { p.before[0].sources = []; }, /before\/0\/sources/); // rule 1
broken('a cue citing an unknown source', (p) => { p.during[0].sources = ['ghost']; }, /during 1: no source called "ghost"/);
broken('an influence citing an unknown source', (p) => { p.drewOn[0].sources = ['ghost']; }, /drewOn 1/);
broken('a term citing an unknown source', (p) => { p.terms[0].sources = ['ghost']; }, /terms 1/);
broken('a reading citing an unknown source', (p) => { p.reading[0].sources = ['ghost']; }, /reading 1/);
broken('a source with no person', (p) => { delete p.sources[0].person; }, /person/); // rule 2
broken('a source with no role', (p) => { delete p.sources[0].role; }, /role/);
broken('a link that is not https', (p) => { p.sources[0].url = 'http://example.com'; }, /sources\/0\/url/);
broken('a quote of 15 words', (p) => { p.after[0].notes[0].quote.text = Array(15).fill('word').join(' '); }, /under 15 words/); // rule 3
broken('two quotes from one source', (p) => { p.before[1].quote = { text: 'another', source: 'admirer' }; }, /quoted more than once/);
broken('a quote hidden in the text', (p) => { p.before[0].text = 'She said “it was dark” there.'; }, /belong in "quote"/);
broken('a missing spoiler level', (p) => { delete p.after[0].notes[0].spoiler; }, /spoiler/); // rule 4
broken('full spoilers before the film', (p) => { p.before[0].spoiler = 'full'; }, /before\/0\/spoiler/);
broken('full spoilers during the film', (p) => { p.during[0].spoiler = 'full'; }, /during\/0\/spoiler/);
broken('a lens not on the list', (p) => { p.during[0].lens = 'mood'; }, /during\/0\/lens/); // rule 5
broken('a timestamp with no source', (p) => { p.during[0].timestamp = { at: '12:30' }; }, /timestamp/); // rule 6
broken('a timestamp from an uncited source', (p) => { p.during[0].timestamp = { at: '12:30', source: 'admirer' }; }, /timestamp's source/);
broken('second-hand with no outlet named', (p) => { delete p.sources[2].quotedBy; }, /quotedBy/); // rule 7
broken('text from the app', (p) => { p.before[0].text = 'The app suggests watching the light.'; }, /speak for the guide/); // rule 8
broken('an anonymous source', (p) => { p.sources[0].person = 'Anonymous'; }, /named person/);
broken('too few cues', (p) => { p.during.length = 5; }, /during/);

test('a note whose source is missing has nothing to be shown with', () => {
  const pack = fixture();
  assert.equal(sourcesFor(pack, { sources: ['ghost'] }).length, 0);
  assert.equal(sourcesFor(pack, { sources: ['camera'] })[0].person, 'Fixture Speaker One');
});

test('question bank: empty passes, a question needs a page or link', () => {
  const q = { id: 'a', text: 'What?', lens: 'sound', phase: 'after', source: { author: 'A', title: 'B', year: 2000, page: '4' } };
  assert.deepEqual(checkQuestions([]), []);
  assert.deepEqual(checkQuestions([q]), []);
  assert.match(checkQuestions([q, q])[0], /used twice/);
  assert.ok(checkQuestions([{ ...q, source: { author: 'A', title: 'B', year: 2000 } } as any]).length);
});
