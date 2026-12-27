import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as lib from '../src/library.ts';
import { slidTo, tapped } from '../src/scoring.ts';

test('a touch fills a bead, a second leaves half of it, and a third takes the score away', () => {
  assert.equal(tapped(0, 0.7), 4);
  assert.equal(tapped(4, 0.7), 3.5);
  assert.equal(tapped(3.5, 0.7), 0);
  assert.equal(tapped(4, 0.3), 2);
  assert.deepEqual([tapped(0, 0), tapped(0, 1), tapped(0, -0.1)], [1, 5, 1]);
});

test('a finger that slides goes by halves, from none to five', () => {
  const all = [...new Set(Array.from({ length: 101 }, (_, i) => slidTo(i / 100)))];
  assert.deepEqual(all, [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]);
  for (const bead of [1, 2, 3, 4, 5]) assert.equal(slidTo((bead - 0.5) / 5), bead);
});

test('a score given here counts before one from Letterboxd, and so does one taken away', () => {
  const library = lib.emptyLibrary(), film = lib.addFilm(library.films, { title: 'Dune', year: 2021 }), now = () => lib.ratingOf(library, library.films[0]);
  film.rating = 3;
  assert.equal(now(), 3);
  library.viewings.push({ filmId: film.id, date: '2026-12-20', rating: 4, liked: false, rewatch: false, review: null, feedId: null, entryLink: null, exportLink: null });
  assert.equal(now(), 4);
  lib.rate(library, film.id, 2.5);
  assert.equal(now(), 2.5);
  const later = lib.mergeDiary(library, [{ id: 'x', title: 'Dune', year: 2021, watchedDate: '2026-12-26', rating: 5, liked: false, rewatch: true, review: null, link: 'https://letterboxd.com/x/' } as never], '2026-12-26');
  assert.equal(lib.ratingOf(later, later.films[0]), 2.5);
  lib.rate(library, film.id, null);
  assert.equal(now(), null);
  assert.deepEqual([0.5, 3, 4.5].map(lib.stars), ['½', '3', '4½']);
});

test('a backup keeps the scores, and one with an impossible score is refused', () => {
  const library = lib.emptyLibrary(), { id } = lib.addFilm(library.films, { title: 'Dune', year: 2021 });
  lib.rate(library, id, 4.5);
  const saved = (l: lib.Library) => JSON.stringify(lib.makeBackup(l, '2026-12-27'));
  assert.equal(lib.readBackup(saved(library)).library.films[0].score, 4.5);
  lib.rate(library, id, 9);
  assert.throws(() => lib.readBackup(saved(library)), /damaged/);
});

test('the line about the last backup says when something was written or scored after it', () => {
  const library = lib.emptyLibrary(), film = lib.addFilm(library.films, { title: 'Dune', year: 2021 }), at = (day: number) => `2026-12-${day}T10:00:00.000Z`;
  lib.rate(library, film.id, 4, at(20));
  assert.equal(lib.isBehind(library), false); // there is no backup to be behind
  library.lastBackup = at(21);
  assert.equal(lib.isBehind(library), false);
  library.notes.push({ id: 'n', filmId: film.id, text: 'words', createdAt: at(19), updatedAt: at(22) });
  assert.equal(lib.isBehind(library), true);
  library.lastBackup = at(23);
  assert.equal(lib.isBehind(library), false);
  lib.rate(library, film.id, null, at(24)); // a score taken away is a change too
  assert.equal(lib.isBehind(library), true);
  assert.equal(lib.readBackup(JSON.stringify(lib.makeBackup(library, at(25)))).library.films[0].scoredAt, at(24));
});
