import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkPack, checkQuestions } from '../scripts/check-pack.ts';
import { PILLARS, primerOf, sourcesFor, voices, withTerms, type Pack } from '../src/pack.ts';

const fixture = () => JSON.parse(readFileSync(new URL('./fixtures/fixture-film.json', import.meta.url), 'utf8'));
const broken = (name: string, change: (pack: any) => void, expected: RegExp) =>
  test(`rejects ${name}`, () => {
    const pack = fixture();
    change(pack);
    assert.match(checkPack(pack, 'fixture-film').join('\n'), expected);
  });

test('accepts a complete pack', () => assert.deepEqual(checkPack(fixture(), 'fixture-film'), []));
test('rejects a file not named after its film', () => assert.match(checkPack(fixture(), 'other')[0], /named after/));

broken('a note with no source', (p) => { p.pillars.story.notes[0].sources = []; }, /story\/notes\/0\/sources/); // rule 1
broken('a line by a critic', (p) => { p.lines[1] = { text: 'a short fixture line', person: 'Fixture Speaker Two', source: 'admirer' }; }, /line 2: "Fixture Speaker Two" has to be someone who made the film/);
broken('a line by someone who does not speak in its source', (p) => { p.lines[0].person = 'Someone Else'; }, /line 1: "Someone Else"/);
broken('a line as long as a paragraph', (p) => { p.lines[2].text = 'word '.repeat(15).trim(); }, /line 3: it must be under 15 words/);
broken('two lines from one source', (p) => { p.lines[1] = { ...p.lines[0] }; }, /lines: "camera" has more than one/);
broken('only two lines', (p) => { p.lines.pop(); }, /lines/);
broken('a title with a full stop', (p) => { p.pillars.story.title += '.'; }, /story: a title has no full stop/);
broken('American spelling', (p) => { p.anecdotes[0].text = 'They realized the gray was wrong.'; }, /"realized" is American[\s\S]*"gray" is American/);
test('leaves an initial, a name, and what is quoted as they are', () => {
  const pack = fixture();
  pack.pillars.story.title = 'Motels on the edge of L.A.';
  pack.anecdotes[0].text = 'They seized the Lincoln Center, sized it up, and won a prize.';
  assert.deepEqual(checkPack(pack, 'fixture-film'), []);
});
broken('a cue citing an unknown source', (p) => { p.during[0].sources = ['ghost']; }, /during 1: no source called "ghost"/);
broken('an influence citing an unknown source', (p) => { p.drewOn[0].sources = ['ghost']; }, /drewOn 1/);
broken('a term citing an unknown source', (p) => { p.terms[0].sources = ['ghost']; }, /terms 1/);
broken('a reading citing an unknown source', (p) => { p.reading[0].sources = ['ghost']; }, /reading 1/);
broken('a source with no person', (p) => { delete p.sources[0].person; }, /person/); // rule 2
broken('a source with no role', (p) => { delete p.sources[0].role; }, /role/);
broken('a link that is not https', (p) => { p.sources[0].url = 'http://example.com'; }, /sources\/0\/url/);
broken('a quote of 15 words', (p) => { p.pillars.story.notes[0].quote.text = Array(15).fill('word').join(' '); }, /under 15 words/); // rule 3
broken('two quotes from one source', (p) => { p.pillars.story.notes[1].quote = { text: 'another', source: 'admirer' }; }, /quoted more than once/);
broken('a second quote hidden in the text', (p) => { p.pillars.story.notes[0].text += ' She said “it was dark” there.'; }, /“it was dark” is in the text but is not/);
broken('quoted words in a cue', (p) => { p.during[0].notice = 'The “dark” parts.'; }, /during 1: quoted words belong/);
broken('a question too long for one line', (p) => { p.reactions[0].question = 'Does it have something to say?!'; }, /question/);
broken('a missing spoiler level', (p) => { delete p.reactions[0].views[0].spoiler; }, /spoiler/); // rule 4
broken('full spoilers before the film', (p) => { p.pillars.story.notes[0].spoiler = 'full'; }, /story\/notes\/0\/spoiler/);
broken('full spoilers during the film', (p) => { p.during[0].spoiler = 'full'; }, /during\/0\/spoiler/);
broken('a pillar not on the list', (p) => { p.during[0].pillar = 'mood'; }, /during\/0\/pillar/); // rule 5
broken('a timestamp with no source', (p) => { p.during[0].timestamp = { at: '12:30' }; }, /timestamp/); // rule 6
broken('a timestamp from an uncited source', (p) => { p.during[0].timestamp = { at: '12:30', source: 'admirer' }; }, /timestamp's source/);
broken('second-hand with no outlet named', (p) => { delete p.sources[2].quotedBy; }, /quotedBy/); // rule 7
broken('text from the app', (p) => { p.pillars.story.notes[1].text = 'The app suggests watching the light.'; }, /speak for the guide/); // rule 8
broken('an anonymous source', (p) => { p.sources[0].person = 'Anonymous'; }, /named person/);
broken('too few cues', (p) => { p.during.length = 3; }, /during/);

broken('a missing pillar', (p) => { delete p.pillars.acting; }, /acting/);
broken('a title too long for the banner', (p) => { p.pillars.story.title = 'x'.repeat(41); }, /story\/title/);
broken('a theme of two words', (p) => { p.themes[0].name = 'The truth'; }, /themes\/0\/name/);
broken('a theme only one person raises', (p) => { for (const l of p.themes[0].links) l.sources = ['camera']; }, /only one person raises it/);
broken('a theme in two pillars only', (p) => { p.themes[0].links.pop(); }, /themes\/0\/links/);
broken('a theme linked twice to one pillar', (p) => { p.themes[0].links[1].pillar = 'story'; }, /story is linked twice/);
broken('four themes', (p) => { p.themes.push(p.themes[0], p.themes[1]); }, /themes/);
broken('a reaction only one person answers', (p) => { for (const v of p.reactions[0].views) v.sources = ['admirer']; }, /reaction 1: only one person/);
broken('a sound word only one person uses', (p) => { p.facts.sound[0].sources = ['admirer']; }, /sound "quiet": only one person/);
broken('a long note', (p) => { p.pillars.story.notes[1].text = Array(51).fill('word').join(' '); }, /51 words/);
broken('pillars of single voices', (p) => { for (const x of Object.values<any>(p.pillars)) for (const n of x.notes) if (!n.quote) n.sources = ['camera']; for (const k of ['story', 'acting', 'staging', 'sound']) p.pillars[k].after.sources = ['camera']; for (const k of ['acting', 'staging']) p.pillars[k].notes[0].sources = ['camera']; }, /at least half should/);
broken('cues about two pillars only', (p) => { for (const c of p.during) c.pillar = 'sound'; }, /at least three pillars/);
broken('an acting word only one person uses', (p) => { p.facts.acting = [{ word: 'still', sources: ['admirer'] }]; }, /acting "still": only one person/);
broken('too many notes', (p) => { const n = p.pillars.sound.notes; n.push(n[1], n[1]); }, /sound\/notes/);
broken('an unused source', (p) => { p.sources.push({ ...p.sources[0], id: 'spare' }); }, /"spare" is not used/);

test('voices: one person twice, or people interviewed together, count once', () => {
  const pack = { sources: [{ id: 'a', person: 'Ann Lee and Bo Ray' }, { id: 'b', person: 'Bo Ray' }, { id: 'c', person: 'Cy Fox' }] } as any;
  assert.equal(voices(pack, ['a', 'b']), 1);
  assert.equal(voices(pack, ['a', 'b', 'c']), 2);
});

test('a note whose source is missing has nothing to be shown with', () => {
  const pack = fixture();
  assert.equal(sourcesFor(pack, { sources: ['ghost'] }).length, 0);
  assert.equal(sourcesFor(pack, { sources: ['camera'] })[0].person, 'Fixture Speaker One');
});

test('question bank: empty passes, a question needs a page or link', () => {
  const q = { id: 'a', text: 'What?', pillar: 'sound', phase: 'after', source: { author: 'A', title: 'B', year: 2000, page: '4' } };
  assert.deepEqual(checkQuestions([]), []);
  assert.deepEqual(checkQuestions([q]), []);
  assert.match(checkQuestions([q, q])[0], /used twice/);
  assert.ok(checkQuestions([{ ...q, source: { author: 'A', title: 'B', year: 2000 } } as any]).length);
});

broken('a critic named in the text', (p) => { p.pillars.story.notes[0].sources = ['admirer']; p.pillars.story.notes[0].text = `${p.sources.find((s: any) => s.id === 'admirer').person} finds it moving.`; }, /story, note 1: names .+ in the text; credit critics/);
test('a maker of the film may be named in the text', () => {
  const pack = fixture(), maker = pack.sources.find((s: any) => s.role === 'filmmaker');
  Object.assign(pack.pillars.story.notes[1], { text: `${maker.person} wanted it dark.`, sources: [maker.id, 'admirer'] });
  assert.ok(!checkPack(pack, 'fixture-film').some((p) => p.includes('names')));
});
broken('a note that opens with who said it', (p) => { p.pillars.story.notes[0].text = 'One critic finds it moving.'; }, /story, note 1: open with what was said/);

test('who a line calls a critic or a scholar is credited as one, and in that order', () => {
  const told = (text: string, sources: string[]) => { const pack = fixture(); pack.sources.push({ ...pack.sources.find((s: any) => s.id === 'admirer'), id: 'scholar', person: 'Fixture Scholar', role: 'scholar' }); Object.assign(pack.pillars.story.notes[0], { text, sources }); return checkPack(pack, 'fixture-film').filter((p) => /says "|credit that source first/.test(p)); };
  assert.deepEqual(told('It is moving, says one critic. It is cold, says a scholar.', ['admirer', 'scholar']), []);
  assert.match(told('It is moving, says one critic.', ['scholar'])[0], /says "critic", and none of its sources is one/);
  assert.match(told('It is cold, says a scholar. It is moving, says one critic.', ['admirer', 'scholar'])[0], /names a scholar first/);
});

broken('a term nothing uses', (p) => { p.terms[0].term = 'Dolly zoom'; }, /"Dolly zoom" is not used/);

test('terms: found once in a paragraph, in any capitals, with a hyphen or a space, and in the plural', () => {
  const term = (name: string) => ({ term: name, definition: '', sources: [] }), read = (text: string, ...names: string[]) => withTerms(text, names.map(term)).map((p) => (typeof p === 'string' ? p : [p.said, p.term.term]));
  assert.deepEqual(read('Extreme close ups, then a close-up.', 'Close-up'), ['Extreme ', ['close ups', 'Close-up'], ', then a close-up.']);
  assert.deepEqual(read('two of them with long zoom lenses. Fielder', 'Zoom lens'), ['two of them with long ', ['zoom lenses', 'Zoom lens'], '. Fielder']);
  assert.deepEqual(read('Long take', 'Take', 'Long take'), [['Long take', 'Long take']]);
  assert.deepEqual(read('A mistake was undercut by a panther.', 'Take', 'Cut', 'Pan'), ['A mistake was undercut by a panther.']);
  assert.deepEqual(read('A (pan) and a cut', 'Cut', 'Pan', 'C++'), ['A (', ['pan', 'Pan'], ') and a ', ['cut', 'Cut']]);
});

test('the primer: every pack has something for each pillar that spoils nothing and names its sources', () => {
  for (const file of readdirSync(new URL('../packs/', import.meta.url)).filter((f) => f.endsWith('.json'))) {
    const pack: Pack = JSON.parse(readFileSync(new URL(`../packs/${file}`, import.meta.url), 'utf8')), parts = primerOf(pack);
    assert.deepEqual(parts.map((p) => p.pillar), [...PILLARS], file);
    assert.ok(parts.every(({ note }) => note.spoiler === 'none' && sourcesFor(pack, note).length), file);
  }
});

test('terms: a pack can say which of its own words lead to one, and then only those do', () => {
  const cut = { term: 'Cut', said: ['quick cuts', 'a single cut'], definition: '', sources: [] }, read = (text: string) => withTerms(text, [cut]).map((p) => (typeof p === 'string' ? p : [p.said, p.term.term]));
  assert.deepEqual(read('A well cut suit. Then quick cuts, without a single cut.'), ['A well cut suit. Then ', ['quick cuts', 'Cut'], ', without a single cut.']);
});
broken('words for a term that are nowhere', (p) => { p.terms[0].said = ['words nobody wrote']; }, /words nobody wrote/);
