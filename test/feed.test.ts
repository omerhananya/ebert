import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseFeed, reviewText } from '../worker/parse-feed.ts';
import { filmLink, memberName } from '../src/feed.ts';

// A copy of the live public feed, taken on 24 December 2026.
const entries = parseFeed(readFileSync(new URL('./fixtures/feed.xml', import.meta.url), 'utf8'));

test('reads every field of a diary entry', () => {
  assert.equal(entries.length, 10);
  assert.deepEqual(entries[0], {
    id: 'letterboxd-watch-1649477497', title: 'There Will Be Blood', year: 2007, watchedDate: '2026-12-23',
    rating: 5, liked: true, rewatch: false, review: null,
    link: 'https://letterboxd.com/oh16/film/there-will-be-blood/',
    filmLink: 'https://letterboxd.com/film/there-will-be-blood/', tmdbId: 7345,
  });
});

test('a rewatch is its own entry for the same film', () => {
  const dune = entries.filter((e) => e.tmdbId === 438631);
  assert.deepEqual(dune.map((e) => e.rewatch), [true, false]);
  assert.equal(new Set(dune.map((e) => e.id)).size, 2);
  assert.equal(new Set(dune.map((e) => e.filmLink)).size, 1);
});

test('film link drops the member and the viewing number', () => {
  assert.equal(filmLink('https://letterboxd.com/oh16/film/dune-2021/1/'), 'https://letterboxd.com/film/dune-2021/');
  assert.equal(filmLink('https://letterboxd.com/oh16/list/x/'), null);
});

// Constructed: the live feed held no written review when this was made.
test('keeps review paragraphs and drops the poster and the watched line', () => {
  assert.equal(reviewText('<p><img src="x"/></p> <p>Watched on Friday December 18, 2026.</p>'), null);
  assert.equal(reviewText('<p><img src="x"/></p> <p>One &amp; <i>two</i>.<br/>Three.</p> <p>It&#039;s four.</p>'), "One & two.\nThree.\n\nIt's four.");
});

test('skips items that are not films, and keeps missing ratings empty', () => {
  const xml = (item: string) => `<rss><channel>${item}</channel></rss>`;
  assert.deepEqual(parseFeed(xml('<item><title>A list</title></item>')), []);
  assert.deepEqual(parseFeed(xml('')), []);
  const [e] = parseFeed(xml('<item><guid>1</guid><link>https://letterboxd.com/a/film/b/</link><letterboxd:filmTitle>1917</letterboxd:filmTitle></item>'));
  assert.equal(e.title, '1917');
  assert.equal(e.rating, null);
});

test('refuses a page that is not a feed', () => {
  assert.throws(() => parseFeed('<html><body>Just a moment</body></html>'), /not a Letterboxd feed/);
});

test('member name: takes a name or a profile link', () => {
  for (const text of ['oh16', ' OH16 ', '@oh16', 'https://letterboxd.com/oh16/', 'letterboxd.com/oh16']) assert.equal(memberName(text), 'oh16');
  for (const text of ['', 'a', 'two words', 'https://letterboxd.com/film/heat-1995/', 'a/b']) assert.equal(memberName(text), null);
});
