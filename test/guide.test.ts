import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkGuide } from '../scripts/check-pack.ts';
import { CHAPTERS, passages, type Guide } from '../src/lessons.ts';
import { emptyLibrary, type Film } from '../src/library.ts';
import type { Pack } from '../src/pack.ts';
import { drawScene, SHOWN } from '../src/scene.ts';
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
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen }) } });
  for (const name of SHOWN) for (const t of [0, 3.3, 20, 4000]) for (const pick of [0, 1, 2]) for (const much of [0, 0.4, 1]) for (const [w, h] of [[390, 372], [320, 230]]) drawScene(name, pen as never, w, h, t, { much, pick, since: 16.8 });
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
  const path = ['', 'guide', 'guide/suspense', 'guide/faces', 'guide/terms'].reduce<string[]>((p, to) => plan(p, to).path, []);
  assert.deepEqual(path, ['guide', 'guide/terms']);
  assert.equal(up(path), 'guide');
  assert.deepEqual(above('guide'), []);
});
