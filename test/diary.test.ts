import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { memberName } from '../src/feed.ts';
import * as lib from '../src/library.ts';
import { parseDiary, reviewText } from '../worker/diary.ts';

// A copy of the live public feed, taken on 24 December 2026.
const xml = readFileSync(new URL('./fixtures/feed.xml', import.meta.url), 'utf8'), entries = parseDiary(xml);
const LATER = '2027-01-01';

test('diary: every field of an entry is read', () => {
  assert.equal(entries.length, 10);
  assert.deepEqual(entries[0], {
    id: 'letterboxd-watch-1649477497', title: 'There Will Be Blood', year: 2007, watchedDate: '2026-12-23', logged: new Date(/There Will Be Blood[\s\S]*?<pubDate>([^<]+)/.exec(xml)![1]).toISOString(),
    rating: 5, liked: true, rewatch: false, review: null,
    link: 'https://letterboxd.com/oh16/film/there-will-be-blood/',
    filmLink: 'https://letterboxd.com/film/there-will-be-blood/', tmdbId: 7345,
  });
  const dune = entries.filter((e) => e.tmdbId === 438631);
  assert.deepEqual(dune.map((e) => e.rewatch), [true, false]);
  assert.equal(new Set(dune.map((e) => e.filmLink)).size, 1);
});

const feed = (item: string) => `<rss><channel>${item}</channel></rss>`;
const LINK = '<guid>1</guid><link>https://letterboxd.com/a_b/film/b-c/</link>';

test('diary: words are read as they were written', () => {
  assert.equal(reviewText('<p><img src="x"/></p> <p>Watched on Friday December 18, 2026.</p>'), null);
  assert.equal(reviewText('<p><img src="x"/></p> <p>One &amp; <i>two</i>.<br/>Three.</p> <p>It&#039;s four.</p>'), "One & two.\nThree.\n\nIt's four.");
  const [e] = parseDiary(feed(`<item>${LINK}<letterboxd:filmTitle>Tom &amp; Viv</letterboxd:filmTitle><description><![CDATA[ <p>Not &lt;bad&gt;.</p> ]]></description></item>`));
  assert.deepEqual([e.title, e.review, e.rating, e.year, e.watchedDate], ['Tom & Viv', 'Not <bad>.', null, null, null]);
});

test('diary: what is not a film, or leads elsewhere, is left out', () => {
  const film = '<letterboxd:filmTitle>1917</letterboxd:filmTitle>';
  assert.deepEqual(parseDiary(feed('')), []);
  assert.deepEqual(parseDiary(feed(`<item>${LINK}<title>A list</title></item>`)), []);
  for (const link of ['javascript:alert(1)//film/b/', 'https://example.com/a/film/b/', 'https://letterboxd.com/a/list/b/']) assert.deepEqual(parseDiary(feed(`<item><guid>1</guid><link>${link}</link>${film}</item>`)), [], link);
  assert.equal(parseDiary(feed(`<item>${LINK}${film}</item>`))[0].title, '1917');
  assert.throws(() => parseDiary('<html><body>Just a moment</body></html>'), /not a Letterboxd feed/);
});

test('diary: comes in once, however often it is read', () => {
  const once = lib.mergeDiary(lib.emptyLibrary(), entries, LATER);
  assert.equal(once.viewings.length, 10);
  assert.equal(lib.mergeDiary(once, entries, LATER), once);
  const film = once.films.find((f) => f.title === 'There Will Be Blood')!;
  assert.ok(lib.isWatched(once, film));
  assert.equal(lib.ratingOf(once, film), 5);
  const changed = lib.mergeDiary(once, [{ ...entries[0], rating: 3, watchedDate: '2026-12-22' }], LATER);
  assert.equal(changed.viewings.length, 10);
  assert.equal(lib.ratingOf(changed, film), 3);
});

test('diary: an entry the export brought is the same one, and keeps its link', () => {
  const library = lib.emptyLibrary(), film = lib.addFilm(library.films, { title: 'There Will Be Blood', year: 2007 });
  library.viewings.push({ filmId: film.id, date: '2026-12-23', rating: 5, liked: false, rewatch: false, review: null, feedId: null, entryLink: null, exportLink: 'https://boxd.it/x' });
  library.notes.push({ id: 'n', filmId: film.id, text: 'Mine', createdAt: '2026-12-23', updatedAt: '2026-12-23' });
  const merged = lib.mergeDiary(library, [entries[0]], LATER);
  assert.equal(merged.viewings.length, 1);
  assert.deepEqual([merged.viewings[0].exportLink, merged.viewings[0].feedId], ['https://boxd.it/x', entries[0].id]);
  assert.equal(merged.films.length, 1);
  assert.deepEqual(merged.notes, library.notes);
});

test('diary: logging the film for tonight moves tonight on, and an old viewing does not', () => {
  const library = lib.emptyLibrary(), a = lib.addFilm(library.films, entries[0]).id;
  lib.choose(library, a, '2026-12-28');
  lib.addToWatchlist(library, a, '2026-12-01');
  const old = lib.mergeDiary(library, [entries[0]], '2026-12-24');
  assert.equal(old.pinned, a);
  const now = lib.mergeDiary(library, [entries[0]], '2026-12-22');
  assert.equal(now.pinned, null);
  assert.equal(lib.listedAs(now, now.films.find((f) => f.id === a)!), null);
  // Read again, it is not new any more, so a film chosen for a second evening stays.
  lib.choose(now, a, '2026-12-28');
  assert.equal(lib.mergeDiary(now, [entries[0]], '2026-12-22').pinned, a);
});

test('diary: a member name is a name or a link to the profile', () => {
  for (const text of ['oh16', ' OH16 ', '@oh16', 'https://letterboxd.com/oh16/', 'letterboxd.com/oh16']) assert.equal(memberName(text), 'oh16');
  for (const text of ['', 'a', 'two words', 'https://letterboxd.com/film/heat-1995/', 'a/b']) assert.equal(memberName(text), null);
});
