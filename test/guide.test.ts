import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkGuide } from '../scripts/check-pack.ts';
import { chapterOf, CHAPTERS, passages, TERMS, type Guide } from '../src/lessons.ts';
import { emptyLibrary, type Film } from '../src/library.ts';
import type { Pack } from '../src/pack.ts';
import { COOL, drawScene, onScreen, PALE, SHOWN, WARM } from '../src/scene.ts';
import { above, plan, up } from '../src/way.ts';

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const guide = (): Guide => read('../content/guide.json');

test('guide: what is in the app passes, and a text without its book or not checked yet does not', () => {
  assert.deepEqual(checkGuide(guide()), []);
  const no = (change: (g: Guide) => void) => { const g = guide(); change(g); return checkGuide(g).length > 0; };
  assert.ok(no((g) => { g.chapters[0].does = { text: 'Something', source: 'no-such-book', at: 'page 1' }; }));
  assert.ok(no((g) => { g.chapters[0].does = { text: 'Something', source: g.sources[0].id, at: 'to be checked' }; }));
  assert.ok(no((g) => { g.chapters[0].does = { text: 'Something', source: g.sources[0].id } as never; }));
  assert.ok(no((g) => { g.chapters[0].terms.push('No such term'); }));
  assert.ok(no((g) => { g.terms.push(g.terms[0]); }));
});

test('guide: every chapter has a scene, and every scene draws at any moment, using real numbers only', () => {
  for (const { id } of CHAPTERS) assert.ok(SHOWN.includes(id), id);
  const pen = new Proxy({} as Record<string, unknown>, { get: (own, name: string) => own[name] ?? ((...args: unknown[]) => { for (const a of args) if (typeof a === 'number') assert.ok(Number.isFinite(a), `${name} got ${a}`); }) });
  Object.assign(pen, { createLinearGradient: () => ({ addColorStop() {} }), createImageData: () => ({ data: [] }) });
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen }) } });
  for (const name of SHOWN) for (const t of [0, 3.3, 8.2, 17.4, 20, 4000]) for (const near of [false, true]) drawScene(name, pen as never, t, near);
});

const pack = read('./fixtures/fixture-film.json') as Pack;
const film = (id: string, title = id): Film => ({ id, title, year: 2000, filmLink: null, tmdbId: null, shortLink: null, seen: false, markedWatched: null, rating: null }) as Film;
const saying = (...notes: [text: string, spoiler: 'none' | 'light' | 'full'][]): Pack => ({ ...pack, pillars: { ...pack.pillars, sound: { ...pack.pillars.sound, notes: notes.map(([text, spoiler]) => ({ text, spoiler, sources: [pack.sources[0].id] })) } } });

test('guide: a film is shown once, by the passage with most of the words, and at most two films are', () => {
  const library = { ...emptyLibrary(), films: ['a', 'b', 'c', 'd'].map((id) => film(id)) }, words = ['zither', 'gong'];
  const packs = new Map([['a', saying(['One zither.', 'none'], ['A gong and a zither.', 'none'])], ['b', saying(['No such thing.', 'none'])], ['c', saying(['A gong.', 'none'])], ['d', saying(['Two gongs.', 'none'])]]);
  assert.deepEqual(passages({ words }, library, packs).map((p) => [p.film.id, p.note.text]), [['a', 'A gong and a zither.'], ['c', 'A gong.']]);
});

test('guide: nothing with a spoiler is shown before the film has been watched', () => {
  const packs = new Map([['a', saying(['The gong at the end.', 'full'], ['A gong.', 'light'])]]), words = ['gong'];
  assert.equal(passages({ words }, { ...emptyLibrary(), films: [film('a')] }, packs).length, 0);
  assert.equal(passages({ words }, { ...emptyLibrary(), films: [{ ...film('a'), seen: true }] }, packs).length, 1);
});

test('guide: back from a chapter goes to the Guide, however many were read', () => {
  const path = ['', 'guide', 'guide/suspense', 'guide/close-up', 'guide/terms'].reduce<string[]>((p, to) => plan(p, to).path, []);
  assert.deepEqual(path, ['guide', 'guide/terms']);
  assert.equal(up(path), 'guide');
  assert.deepEqual(above('guide'), []);
});

test('guide: a chapter opened from a term on a film\'s page leads back to that page, and so does the next one', () => {
  const start = ['films', 'film/a%20b', 'film/a%20b/camera'], first = plan(start, 'guide/close-up/a%20b/camera');
  assert.ok(first.add);
  assert.equal(up(first.path), 'film/a%20b/camera');
  const next = plan(first.path, 'guide/focus/a%20b/camera');
  assert.equal(next.back, 0);
  assert.equal(up(next.path), 'film/a%20b/camera');
  assert.deepEqual(plan(next.path, 'guide').path, ['guide']);
});

test('guide: a term leads to the chapter that lists it, and every term of the Guide is told once', () => {
  assert.equal(chapterOf('close-up')?.id, 'close-up');
  assert.equal(chapterOf('Long take')?.id, 'cut');
  assert.equal(chapterOf('Wipe'), undefined);
  assert.equal(new Set(TERMS.map((t) => t.term)).size, TERMS.length);
});

test('guide: no chapter has the name of a pillar', () => {
  for (const { name } of CHAPTERS) assert.ok(!['Story', 'Acting', 'Staging', 'Camera', 'Sound'].includes(name), name);
});

test('guide: in Cut, the film goes to the other one before the words are over, or a while after them', () => {
  // In each round of 11 seconds the first speaks until 4.6, and the second begins at 6. The rounds take turns.
  assert.deepEqual([2, 4, 5].map(onScreen), [0, 1, 1]);
  assert.deepEqual([15, 16, 17].map(onScreen), [0, 0, 1]);
  assert.equal(onScreen(4 + 22 * 300), 1);
});

test('guide: its colours are those of the design system', () => {
  const colours = read('../design/project/tokens.json').color.tokens as { name: string; value: string }[];
  assert.deepEqual(['orange', 'sand', 'blue'].map((n) => colours.find((c) => c.name === `guide-${n}`)?.value), [WARM, PALE, COOL]);
});
