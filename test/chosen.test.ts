// The choices of posters that are kept: those the app comes with, those a phone made, and those of a backup.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { chosenFor, choices, forgetChoices, isSettled, remember, shownWith, takeChoices, withChosen } from '../src/chosen.ts';
import { emptyLibrary, makeBackup, readBackup } from '../src/library.ts';
import { SHAPE, type Meta } from '../src/tmdb.ts';
import { rulesOf } from '../scripts/named-films.ts';

const root = new URL('../', import.meta.url), file = JSON.parse(readFileSync(new URL('content/posters.json', root), 'utf8'));
const now = new Date().toISOString();

test('the posters the app comes with are by the rules of today', () => {
  assert.equal(file.rules, rulesOf(root), 'src/pick.ts has changed. Raise SHAPE in src/tmdb.ts, and then: npm run posters');
  assert.equal(file.number, SHAPE, 'SHAPE has changed. Run: npm run posters');
  for (const [id, [poster, empty, own]] of Object.entries(file.films as Record<string, [string, number, string?]>)) {
    assert.match(poster, /^\/\w+\.(jpg|png)$/, id);
    assert.ok(empty >= 0 && empty < 90 && own !== poster, id);
  }
});

test('a film has one poster wherever it is named, and the app’s own list comes first', () => {
  const [id, [poster]] = Object.entries(file.films as Record<string, [string]>)[0], number = Number(id);
  remember(number, { poster: '/other.jpg', empty: 0 });
  assert.equal(shownWith({ tmdbId: number, poster: '/tmdb.jpg' }), poster);
  assert.equal(withChosen({ tmdbId: number, poster: '/tmdb.jpg' } as Meta).poster, poster);
  assert.equal(shownWith({ tmdbId: -1, poster: '/tmdb.jpg' }), '/tmdb.jpg');
  remember(99999991, { poster: '/mine.jpg', empty: 3, own: '/tmdb.jpg', twin: true });
  assert.equal(shownWith({ tmdbId: 99999991, poster: '/tmdb.jpg' }), '/mine.jpg');
});

test('a backup carries the choices, and one by older rules is shown until it is made again', () => {
  forgetChoices();
  remember(99999991, { poster: '/mine.jpg', empty: 3 });
  const backup = readBackup(JSON.stringify(makeBackup(emptyLibrary(), now, choices())));
  forgetChoices();
  takeChoices(backup.posters);
  assert.ok(isSettled(99999991));
  takeChoices({ 99999991: { poster: '/older.jpg', empty: 0, at: now, rules: SHAPE - 1 }, 99999992: { poster: '/older.jpg', empty: 0, at: now, rules: SHAPE - 1 } });
  assert.equal(chosenFor(99999991)?.poster, '/mine.jpg');
  assert.equal(chosenFor(99999992)?.poster, '/older.jpg');
  assert.equal(isSettled(99999992), false);
});

test('what is damaged, or too old to keep, is not taken from a backup', () => {
  forgetChoices();
  const one = { poster: '/a.jpg', empty: 0, at: now, rules: SHAPE };
  takeChoices({ 1000000001: { ...one, poster: 'https://elsewhere.example/a.jpg' }, 1000000002: { ...one, at: '2020-01-01' }, 1000000003: null, x: one, 1000000004: { ...one, rules: SHAPE + 1 } });
  takeChoices('nothing');
  assert.deepEqual(choices(), {});
});
