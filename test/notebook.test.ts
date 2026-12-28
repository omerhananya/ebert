import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyPack } from '../scripts/draft.ts';
import { Notebook } from '../scripts/notebook.ts';

const pages: Record<string, string> = { maker: 'Interview with Ada Stone. “We kept the lamp low,” Stone says.', other: 'Nobody cites this page here.' };
const texts = { read: (id: string) => pages[id] ?? null, opened: () => new Map<string, string[]>() };
const pack = emptyPack({ title: 'A Film', year: 2001, director: 'Someone', runtime: 90, letterboxd: 'https://letterboxd.com/film/a-film/', tmdbId: 1 });
pack.sources.push({ id: 'maker', person: 'Ada Stone', role: 'filmmaker', outlet: 'A Paper', year: 2001, url: 'https://example.com/', access: 'first-hand' });

test('notebook: only what stands on a page is kept, once, and the author sees only what is cited', () => {
  const book = new Notebook(texts);
  assert.equal(book.keep({ source: 'maker', passage: 'We kept the lamp low', about: ['camera'] }), null);
  assert.match(book.keep({ source: 'maker', passage: 'We kept the light low', about: ['camera'] })!, /letter for letter/);
  assert.match(book.keep({ source: 'maker', passage: 'We kept the lamp low', about: ['story'] })!, /already/);
  assert.match(book.keep({ source: 'never', passage: 'We kept the lamp low', about: ['story'] })!, /letter for letter/);
  assert.equal(book.keep({ source: 'other', passage: 'Nobody cites this page', about: ['story'] }), null);
  assert.equal(book.tell(pack), '## maker: Ada Stone, filmmaker, A Paper, 2001\n- [camera] We kept the lamp low');
  const lacks = book.lacks(pack).join('\n');
  assert.match(lacks, /camera: 1 of 14 passages, from 1 of 4 people/); assert.match(lacks, /story: 0 of 14/); assert.match(lacks, /people who made the film: 1 of 10/);
});
