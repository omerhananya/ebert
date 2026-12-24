import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addFilm, findFilm, type Film } from '../src/library.ts';
import { pickResult, toFound } from '../src/tmdb.ts';

const results = [
  { id: 1, title: 'Heat', release_date: '1986-03-13' },
  { id: 2, title: 'Heat', release_date: '1995-12-15' },
  { id: 3, title: 'City of God', original_title: 'Cidade de Deus', release_date: '2002-08-30' },
];
test('picks the first result with the same title and year, or nothing', () => {
  assert.equal(pickResult(results, { title: 'Heat', year: 1995 }), 2);
  assert.equal(pickResult(results, { title: 'Cidade de Deus', year: 2002 }), 3);
  assert.equal(pickResult(results, { title: 'Heat', year: 2020 }), null);
  assert.equal(pickResult(results, { title: 'Heat', year: null }), 1);
});

test('search results become films, and one already on the phone is recognised', () => {
  const found = toFound([{ id: 2, title: 'Heat', release_date: '1995-12-15', poster_path: '/heat.jpg' }, { id: 9, title: 'Untitled', release_date: '' }]);
  assert.deepEqual(found, [
    { title: 'Heat', year: 1995, tmdbId: 2, poster: '/heat.jpg' },
    { title: 'Untitled', year: null, tmdbId: 9, poster: null },
  ]);
  const films: Film[] = [];
  const known = addFilm(films, { title: 'Heat', year: 1995 });
  assert.equal(findFilm(films, found[0]), known);
  assert.equal(addFilm(films, found[1]).tmdbId, 9);
  assert.equal(films.length, 2);
});
