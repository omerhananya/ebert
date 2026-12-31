import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { essential, essentials, ownLine } from '../src/essential.ts';
import type { Guide } from '../src/lessons.ts';
import type { Meta } from '../src/tmdb.ts';

const read = (path: string) => JSON.parse(readFileSync(new URL(`../content/${path}`, import.meta.url), 'utf8')), guide: Guide = read('guide.json');
const idOf = (title: string) => guide.chapters.flatMap((c) => c.films ?? []).find((f) => f.title === title)!.tmdbId;
const meta = (more: Partial<Meta>) => ({ tmdbId: 1, poster: null, runtime: null, genres: [], crew: [], ...more }) as Meta;

test('essential: the saved lines are those of the Guide of today', () => {
  assert.deepEqual(read('essential.json'), essentials(guide), 'The Guide has changed. Run: npm run essential');
});

test('essential: a film belongs to a movement only when it was made in its years', () => {
  const says = (title: string) => essential(idOf(title));
  assert.equal(says('The 400 Blows'), 'essential French New Wave');
  assert.equal(says('Breathless'), 'essential French New Wave'); // it also has a chapter of its own
  assert.equal(says('Nosferatu'), 'essential German Expressionism');
  assert.equal(says('Police Story'), 'essential Hong Kong cinema');
  assert.equal(says('Umberto D.'), 'essential Italian Neorealism'); // made in the last year of it, and out in the next
  assert.equal(says('Citizen Kane'), 'a whole chapter in the Guide');
  assert.equal(says('The Searchers'), 'essential western');
  for (const beside of ['Beetlejuice', 'The Apple', 'Kill Bill: Vol. 1', 'Dragon Gate Inn', 'Blue Velvet', 'Hugo', 'Stranger Than Paradise']) assert.equal(says(beside), null, beside);
});

test('essential: every other film says who is in it, or who made it', () => {
  const by = [{ name: 'Mo', job: 'Director' }], film = { tmdbId: null };
  assert.equal(ownLine(film, meta({ cast: ['Tom Cruise', 'Bo'], crew: by })), 'starring Tom Cruise');
  assert.equal(ownLine(film, meta({ cast: ['Bo'], crew: by, genres: ['Animation'] })), 'directed by Mo');
  assert.equal(ownLine(film, meta({ cast: [], crew: by })), 'directed by Mo');
  assert.equal(ownLine(film, meta({ genres: ['Drama'] })), 'drama');
  assert.equal(ownLine(film, undefined), null);
  assert.equal(ownLine({ tmdbId: idOf('The 400 Blows') }, undefined), 'essential French New Wave');
});
