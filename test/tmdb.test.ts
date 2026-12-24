import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pickResult } from '../src/tmdb.ts';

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
