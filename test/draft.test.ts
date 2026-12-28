import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Draft, emptyPack, itemsOf, Review, uncarried, type Texts } from '../scripts/draft.ts';
import { openingsIn } from '../scripts/openings.ts';
import type { Pack } from '../src/pack.ts';

const filler = 'Nothing of note stands here, only words to fill the page. '.repeat(20);
const pages: Record<string, string> = {
  maker: `Interview with Ada Stone, who shot the film. “We kept the lamp low,” Stone says. “In one scene the lamp goes out. It is quiet all through.” ${filler}`,
  admirer: `A review by Ben Hale. The light is warm and close to the faces. The end feels cold. A quiet score plays under it. ${filler}`,
  bot: `By Carl Webb. This article was generated with the help of AI. The light is warm and close. ${filler}`,
};
const texts: Texts = { read: (id) => pages[id] ?? null, opened: () => new Map(Object.keys(pages).map((id) => [id, [`https://example.com/${id}`]])) };
const film = { title: 'A Film', year: 2001, director: 'Someone', runtime: 90, letterboxd: 'https://letterboxd.com/film/a-film/', tmdbId: 1 };
const start = () => {
  const draft = new Draft(emptyPack({ ...film }), {}, texts);
  assert.deepEqual(draft.cite({ id: 'maker', person: 'Ada Stone', role: 'filmmaker', job: 'Cinematographer', outlet: 'A Paper', year: 2001, url: '', access: 'first-hand' }, { source: 'maker', passage: 'Interview with Ada Stone' }), []);
  assert.deepEqual(draft.cite({ id: 'admirer', person: 'Ben Hale', role: 'critic', outlet: 'A Paper', year: 2001, url: '', access: 'first-hand' }, { source: 'admirer', passage: 'A review by Ben Hale' }), []);
  return draft;
};
const refused = (result: { label: string } | { problems: string[] } | string[]) => (Array.isArray(result) ? result : 'problems' in result ? result.problems : []).join('\n');
const text = 'Ada Stone kept the lamp low. The light is warm.', proof = [{ says: 'Ada Stone kept the lamp low', source: 'maker', passage: 'We kept the lamp low' }, { says: 'The light is warm', source: 'admirer', passage: 'The light is warm and close to the faces' }];
const note = { text, spoiler: 'none', sources: ['maker', 'admirer'] };

test('draft: a source counts only if the page was opened, names the person, and was written by one', () => {
  const draft = start(), critic = { role: 'critic', outlet: 'A Paper', year: 2001, url: '', access: 'first-hand' } as const;
  assert.match(refused(draft.cite({ ...critic, id: 'never', person: 'Dee Moss' }, { source: 'never', passage: 'Dee Moss' })), /was not opened/);
  assert.match(refused(draft.cite({ ...critic, id: 'bot', person: 'Carl Webb' }, { source: 'bot', passage: 'By Carl Webb' })), /machine/);
  const other = new Draft(emptyPack({ ...film }), {}, texts);
  assert.match(refused(other.cite({ ...critic, id: 'admirer', person: 'Dee Moss' }, { source: 'admirer', passage: 'A review by Ben Hale' })), /does not name Moss/);
  assert.equal(draft.pack.sources[0].url, 'https://example.com/maker', 'the link is the one that was opened, not one that was told');
});
test('draft: a part goes in only with passages that are there, letter for letter', () => {
  const draft = start();
  assert.deepEqual(draft.add('note', note, proof, 'camera'), { label: 'camera, note 1' });
  assert.match(refused(draft.add('note', { ...note, text: 'Another.' }, [{ source: 'maker', passage: 'We kept the lamp very low' }], 'camera')), /letter for letter/);
  assert.match(refused(draft.add('note', { ...note, spoiler: 'full' }, proof, 'camera')), /spoiler/);
  assert.match(refused(draft.add('line', { text: 'We kept the light low', person: 'Ada Stone', source: 'maker' }, [{ source: 'maker', passage: 'We kept the lamp low' }])), /is not in the text of "maker"/);
  assert.match(refused(draft.add('line', { text: 'The end feels cold.', person: 'Ben Hale', source: 'admirer' }, [{ source: 'admirer', passage: 'The end feels cold' }])), /someone who made the film/);
  assert.equal(itemsOf(draft.pack).length, 1, 'what was refused left nothing behind');
  assert.deepEqual(Object.keys(draft.evidence), ['camera, note 1']);
});
test('draft: every word that means something needs a passage, also a small one that joins two remarks', () => {
  assert.deepEqual(uncarried(text, proof), []);
  assert.match(uncarried('Ada Stone kept the lamp low, so the light is warm.', proof.map((p) => ({ ...p, says: p.says.replace('The light', 'the light') }))).join(), /shown to say: so/);
  assert.match(uncarried(`${text} It moves everyone.`, proof).join(), /moves, everyone/);
  assert.match(uncarried(text, [{ ...proof[0], says: 'Stone lowered the lamp' }]).join(), /not in the line/);
});
test('draft: a cut takes its passages along and moves nobody else’s', () => {
  const draft = start(), second = { text: 'The end feels cold.', spoiler: 'light', sources: ['admirer'] };
  draft.add('note', note, proof, 'camera');
  draft.add('note', second, [{ source: 'admirer', passage: 'The end feels cold' }], 'camera');
  draft.cut(['camera, note 1']);
  assert.deepEqual(draft.evidence, { 'camera, note 1': { admirer: ['The end feels cold'] } });
});

const reviewed = () => { const draft = start(); draft.add('note', note, proof, 'camera'); draft.add('note', { text: 'In one scene the lamp goes out.', spoiler: 'none', sources: ['maker'] }, [{ source: 'maker', passage: 'In one scene the lamp goes out' }], 'camera'); return new Review(draft, ['camera, note 1', 'camera, note 2']); };
test('review: a line is kept only if each credited person is shown to say their part', () => {
  const review = reviewed();
  assert.match(refused(review.judge('camera, note 1', { verdict: 'keep', claims: [proof[0]] })), /light, warm/);
  assert.match(refused(review.judge('camera, note 1', { verdict: 'keep', claims: [proof[0], { ...proof[1], source: 'maker', passage: 'We kept the lamp low' }] })), /no passage from admirer/);
  assert.deepEqual(review.judge('camera, note 1', { verdict: 'keep', claims: proof }), []);
  assert.deepEqual(review.finish(), { open: ['camera, note 2'] }, 'nothing ends while a part has no verdict');
  assert.match(refused(review.judge('camera, note 2', { verdict: 'cut', claims: [] })), /which reason/);
  assert.match(refused(review.judge('sound, note 1', { verdict: 'cut', claims: [], reason: 'inferred', why: 'No.' })), /not one of the parts/);
});
test('review: the code corrects and cuts, and a question goes on naming its part', () => {
  const review = reviewed();
  review.raise('camera, note 2', 'Which scene?', 'The interview');
  assert.deepEqual(review.judge('camera, note 2', { verdict: 'correct', text: 'In one scene, the lamp goes out.', claims: [{ says: 'In one scene, the lamp goes out', source: 'maker', passage: 'In one scene the lamp goes out' }], reason: 'nobody said it', why: 'A comma.' }), []);
  assert.deepEqual(review.judge('camera, note 1', { verdict: 'cut', claims: [], reason: 'two remarks made into one', why: 'They speak of other things.' }), []);
  assert.ok('fell' in review.finish());
  assert.deepEqual(review.draft.pack.pillars.camera.notes.map((n) => n.text), ['In one scene, the lamp goes out.']);
  assert.equal(review.questions[0].where, 'camera, note 1');
  assert.deepEqual(review.draft.pack.sources.map((s) => s.id), ['maker'], 'a source nothing rests on goes too');
});
test('review: better passages are held to the same rules as those they take the place of', () => {
  const draft = start(), quiet = [{ source: 'maker', passage: 'It is quiet all through' }, { source: 'admirer', passage: 'A quiet score plays under it' }];
  assert.equal(refused(draft.add('sound', { word: 'quiet', sources: ['maker', 'admirer'] }, quiet)), '');
  const review = new Review(draft), claims = quiet.map((q) => ({ says: 'quiet', ...q }));
  assert.match(refused(review.judge('facts, quiet', { verdict: 'keep', claims: [claims[0], { ...claims[1], passage: 'The end feels cold' }] })), /none of its words/);
  assert.deepEqual(review.judge('facts, quiet', { verdict: 'keep', claims }), []);
});
test('repair: it may write only where something was cut, is asked about, or is missing', () => {
  const whole = JSON.parse(JSON.stringify(start().pack)) as Pack;
  for (const p of Object.values(whole.pillars)) { p.notes = [note, note, note] as never; p.after = note as never; }
  whole.themes = [{ name: 'Light', words: [], links: [] }, { name: 'Dark', words: [], links: [] }]; whole.reactions = [{ question: 'Is it?', views: [] }];
  whole.lines = Array(5).fill({}); whole.reading = Array(3).fill({}); whole.facts = { frame: { ratio: 2, url: '' }, sound: [{}] as never, acting: [{}] as never };
  assert.deepEqual(openingsIn(whole, [], []).map((o) => o.kind), ['term']);
  whole.pillars.sound.notes.pop();
  assert.deepEqual(openingsIn(whole, ['theme Light, sound', 'anecdote 2'], ['story, after']).map((o) => [o.kind, o.where]), [['after', 'story'], ['note', 'sound'], ['link', 'Light'], ['anecdote', undefined], ['term', undefined]]);
});
