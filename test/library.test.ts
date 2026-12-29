import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { strToU8, zipSync } from 'fflate';
import { parseCsv, readExport } from '../src/export.ts';
import * as lib from '../src/library.ts';
import type { Film } from '../src/library.ts';
import type { FeedEntry } from '../src/feed.ts';
import { evenings } from '../src/next.ts';

const pack = JSON.parse(readFileSync(new URL('./fixtures/fixture-film.json', import.meta.url), 'utf8'));

// Same files and columns as a real export of 24 December 2026, with made-up links.
const files = (extra: Record<string, string> = {}) => ({
  'watchlist.csv': 'Date,Name,Year,Letterboxd URI\n2026-08-11,Good Time,2017,https://boxd.it/w1\n2026-08-11,Eraserhead,1977,https://boxd.it/w2\n2026-09-01,"Love, Actually",2003,https://boxd.it/w3\n',
  'watched.csv': 'Date,Name,Year,Letterboxd URI\n2026-08-13,Dune,2021,https://boxd.it/f1\n2026-08-13,Untitled,,https://boxd.it/f2\n',
  'ratings.csv': 'Date,Name,Year,Letterboxd URI,Rating\n2026-08-13,Dune,2021,https://boxd.it/f1,5\n2026-08-13,Untitled,,https://boxd.it/f2,2.5\n',
  'diary.csv': 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2026-12-14,Dune,2021,https://boxd.it/d1,4,,,2026-11-06\n2026-08-13,Dune,2021,https://boxd.it/d0,3,,,2024-01-01\n',
  'reviews.csv': 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date\n2026-12-14,Dune,2021,https://boxd.it/d1,4,,"Sand, ""lots"".\nTwo lines.",,2026-11-06\n',
  'deleted/diary.csv': 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2026-01-01,Deleted Film,1999,https://boxd.it/x,1,,,2026-01-01\n',
  'likes/films.csv': 'Date,Name,Year,Letterboxd URI\n',
  ...extra,
});
const zip = (contents: Record<string, string>) => zipSync(Object.fromEntries(Object.entries(contents).map(([k, v]) => [k, strToU8(v)])));
const data = readExport(zip(files()));
const imported = (library = lib.emptyLibrary()) => lib.mergeExport(library, data, '2026-12-24');
const film = (library: lib.Library, title: string) => library.films.find((f) => f.title === title)!;
const none: lib.Packs = new Map();
/** The import, and a few films watched since. */
const more = () => {
  const library = imported();
  for (const [title, year, date, rating] of [['Heat', 1995, '2026-12-18', 4.5], ['Alien', 1979, '2026-10-02', null], ['Ran', 1985, null, 5]] as const)
    library.viewings.push({ filmId: lib.addFilm(library.films, { title, year }).id, date, rating, liked: false, rewatch: false, review: null, feedId: null, entryLink: null, exportLink: null });
  return library;
};

test('csv: commas, quotes, line breaks, CRLF and no final newline', () => {
  assert.deepEqual(parseCsv('a,b\r\n"1,2","say ""hi""\nthere"\r\n3,'), [{ a: '1,2', b: 'say "hi"\nthere' }, { a: '3', b: '' }]);
});

test('export: reads the top level only', () => {
  assert.equal(data.watchlist.length, 3);
  assert.equal(data.reviews[0].review, 'Sand, "lots".\nTwo lines.');
  assert.ok(!data.diary.some((d) => d.title === 'Deleted Film'));
});

test('export: explains a wrong file', () => {
  assert.throws(() => readExport(strToU8('hello')), /not a zip/);
  assert.throws(() => readExport(zip({ 'a.txt': 'x' })), /does not look like a Letterboxd export/);
});

test('repeating an import changes nothing, and notes survive', () => {
  const once = imported();
  once.notes.push({ id: 'n', filmId: film(once, 'Dune').id, text: 'mine', createdAt: '1', updatedAt: '1' });
  assert.deepEqual(imported(once), once);
  assert.deepEqual(lib.viewingsOf(once, 'dune-2021').map((v) => v.date), ['2026-11-06', '2024-01-01']);
});

test('a film with no year is kept and matched again', () => {
  const twice = imported(imported());
  assert.equal(twice.films.filter((f) => f.title === 'Untitled').length, 1);
  assert.equal(film(twice, 'Untitled').rating, 2.5);
});

test('matching: link, then TMDB id, then title and year', () => {
  const films: lib.Film[] = [];
  const a = lib.addFilm(films, { title: 'Heat', year: 1995, filmLink: 'L1', tmdbId: 1 });
  assert.equal(lib.findFilm(films, { title: 'Other', year: 1, filmLink: 'L1', tmdbId: 9 }), a);
  assert.equal(lib.findFilm(films, { title: 'Other', year: 1, tmdbId: 1 }), a);
  assert.equal(lib.findFilm(films, { title: 'HEAT', year: 1995 }), a);
  assert.equal(lib.findFilm(films, { title: 'Heat', year: 1986 }), undefined);
  const b = lib.addFilm(films, { title: 'Heat', year: 1995, filmLink: 'L2' });
  assert.notEqual(b.id, a.id);
});

test('watched and rating', () => {
  const library = more();
  assert.equal(lib.isWatched(library, film(library, 'Good Time')), false);
  assert.equal(lib.isWatched(library, film(library, 'Dune')), true);
  assert.equal(lib.ratingOf(library, film(library, 'Dune')), 4);
  film(library, 'Good Time').markedWatched = '2026-12-24';
  assert.equal(lib.isWatched(library, film(library, 'Good Time')), true);
});

test('tonight: only the film he chose', () => {
  const library = imported();
  assert.equal(lib.tonight(library), undefined);
  library.pinned = film(library, 'Good Time').id;
  assert.equal(lib.tonight(library)?.title, 'Good Time');
});

test('tonight: once the chosen film is watched, tonight is open again', () => {
  const library = imported(), [a, b] = library.films.map((f) => f.id);
  lib.choose(library, a, '2026-12-28');
  assert.equal(lib.evening(library, none, () => ({}))[0].id, a);
  lib.moveOn(library, b);
  assert.equal(library.pinned, a);
  lib.moveOn(library, a);
  assert.equal(library.pinned, null);
});

test('a film chosen for tonight goes on the watchlist, and leaves it again only if that was taken back', () => {
  const library = imported(), day = '2026-12-28', listed = (id: string) => library.watchlist.some((w) => w.filmId === id);
  const [a, b] = ['Ran', 'Alien'].map((title) => lib.addFilm(library.films, { title, year: 1985 }).id), own = library.watchlist[0].filmId;
  lib.choose(library, a, day);
  assert.ok(listed(a));
  lib.unchoose(library);
  assert.deepEqual([listed(a), library.pinned], [false, null]);
  lib.choose(library, a, day); lib.choose(library, b, day);
  assert.ok(listed(a) && listed(b)); // another one instead: it is still to be seen
  lib.choose(library, a, day); lib.unchoose(library);
  assert.ok(listed(a));
  lib.choose(library, own, day); lib.unchoose(library);
  assert.ok(listed(own)); // it was there before
  const seen = library.films.find((f) => lib.isWatched(library, f) && !listed(f.id))!;
  lib.choose(library, seen.id, day);
  assert.equal(listed(seen.id), false); // a film to be seen again
});

test('watchlist: packs first, then newest added, dropping films watched since', () => {
  const titles = (library: lib.Library, packs = none) => lib.watchlist(library, packs).map((f) => f.title);
  const library = imported();
  assert.deepEqual(titles(library), ['Love, Actually', 'Eraserhead', 'Good Time']);
  const eraserhead = film(library, 'Eraserhead');
  assert.deepEqual(titles(library, new Map([[eraserhead.id, pack]])), ['Eraserhead', 'Love, Actually', 'Good Time']);
  eraserhead.markedWatched = '2020-01-01'; // before he listed it, so he wants to see it again
  assert.equal(titles(library).length, 3);
  eraserhead.markedWatched = '2026-12-24';
  assert.deepEqual(titles(library), ['Love, Actually', 'Good Time']);
  const merged = lib.mergePacks(library, [pack]);
  assert.deepEqual(titles(merged.library, merged.packs), ['Love, Actually', 'Good Time', 'Fixture Film']);
});

test('packs fill Tonight and the watchlist only after a person\'s own films, and only up to seven', () => {
  const packs = Array.from({ length: 30 }, (_, i) => ({ ...pack, film: { ...pack.film, title: `Pack ${i}`, tmdbId: 900 + i, letterboxd: `https://letterboxd.com/film/pack-${i}/` } }));
  const seen = (library: lib.Library, asked?: lib.Asked) => {
    const merged = lib.mergePacks(library, packs), names = (films: Film[]) => films.map((f) => f.title);
    return { list: names(lib.watchlist(merged.library, merged.packs, asked)), tonight: names(lib.evening(merged.library, merged.packs, () => ({}), new Set(), asked)) };
  };
  assert.equal(seen(lib.emptyLibrary()).list.length, lib.TONIGHT);
  const three = seen(imported());
  assert.equal(three.list.length, lib.TONIGHT);
  assert.ok(three.tonight.slice(0, 3).every((title) => !title.startsWith('Pack')), three.tonight.join());
  const many = imported();
  for (let i = 0; i < 8; i++) lib.addToWatchlist(many, lib.addFilm(many.films, { title: `Own ${i}`, year: 2000 }).id, '2026-12-01');
  assert.ok(seen(many).list.every((title) => !title.startsWith('Pack')));
  const id = lib.mergePacks(many, packs).library.films.find((f) => f.title === 'Pack 4')!.id;
  assert.equal(seen(many, { [id]: 'https://github.com/x' }).list[0], 'Pack 4');
});

test('one film entered twice becomes one, with all that was said of it', () => {
  const library = imported(), dune = film(library, 'Dune');
  const other = lib.addFilm(library.films, { title: 'Dune', year: 2022, filmLink: 'https://letterboxd.com/film/dune-2021/', tmdbId: 438631 });
  assert.equal(lib.joinSame(library), library); // nothing says yet that they are the same
  dune.tmdbId = 438631;
  library.notes.push({ id: 'n', filmId: other.id, text: 'mine', createdAt: '1', updatedAt: '1' });
  lib.addToWatchlist(library, other.id, '2026-12-20');
  library.unsaved = { [dune.id]: 'one', [other.id]: 'two', [`${other.id} write-story`]: 'three', n: 'four' };
  lib.choose(library, other.id, '2026-12-28');
  const views = lib.viewingsOf(library, dune.id).length, now = lib.joinSame(library);
  assert.equal(now.films.length, library.films.length - 1);
  assert.deepEqual(now.films.filter((f) => f.title === 'Dune').map((f) => [f.id, f.filmLink]), [[dune.id, other.filmLink]]);
  assert.equal(now.notes[0].filmId, dune.id);
  assert.equal(lib.viewingsOf(now, dune.id).length, views);
  assert.deepEqual(now.unsaved, { [dune.id]: 'one\n\ntwo', [`${dune.id} write-story`]: 'three', n: 'four' });
  assert.equal(now.pinned, dune.id);
  assert.ok(now.watchlist.every((w) => now.films.some((f) => f.id === w.filmId)));
  assert.equal(lib.joinSame(now), now);
  lib.readBackup(JSON.stringify(lib.makeBackup(now, '2026-12-26'))); // a backup of it can be restored
  // Two that Letterboxd itself tells apart stay two.
  film(library, 'Untitled').tmdbId = 438631;
  library.films = library.films.filter((f) => f !== other);
  assert.equal(lib.joinSame(library), library);
});

test('watched: each film once, latest viewing first, undated last', () => {
  const library = more();
  const seen = lib.watchedLatest(library);
  assert.equal(new Set(seen.map((s) => s.film.id)).size, seen.length);
  assert.equal(seen.length, library.films.filter((f) => lib.isWatched(library, f)).length);
  const dates = seen.map((s) => s.date ?? '');
  assert.deepEqual(dates, [...dates].sort().reverse());
  const first = seen[0].film;
  library.viewings.push({ ...library.viewings.find((v) => v.filmId === first.id)!, date: '2030-01-01' });
  assert.equal(lib.watchedLatest(library)[0].date, '2030-01-01');
  assert.equal(lib.watchedLatest(library).length, seen.length);
});

test('sorting: every order keeps the same films', () => {
  const library = more();
  const packs = new Map([[film(library, 'Eraserhead').id, pack]]);
  const same = (a: Film[], b: Film[], sort: string) => { assert.equal(a.length, b.length, sort); assert.deepEqual(new Set(a), new Set(b), sort); };
  const watched = (sort: string) => lib.sortWatched(library, sort).map((s) => s.film);
  const both = (sorts: typeof lib.WATCHED_SORTS) => ['', ...Object.keys(sorts).flatMap((name) => [name, lib.turnTo(sorts, { by: name, back: false }, name)])];
  for (const sort of both(lib.WATCHLIST_SORTS)) same(lib.sortWatchlist(library, packs, sort), lib.watchlist(library, packs), sort);
  for (const sort of both(lib.WATCHED_SORTS)) same(watched(sort), lib.watchedLatest(library).map((s) => s.film), sort);
  assert.equal(lib.sortWatchlist(library, packs, 'Packs first')[0].title, 'Eraserhead');
  const years = lib.sortWatchlist(library, packs, 'Release year').map((f) => f.year ?? 0);
  assert.deepEqual(years, [...years].sort((a, b) => b - a));
  const ratings = watched('Rating').map((f) => lib.ratingOf(library, f) ?? -1);
  assert.deepEqual(ratings, [...ratings].sort((a, b) => b - a));
  const lowest = watched(lib.turnTo(lib.WATCHED_SORTS, { by: 'Rating', back: false }, 'Rating')).map((f) => lib.ratingOf(library, f) ?? 9);
  assert.deepEqual(lowest, [...lowest].sort((a, b) => a - b));
});

test('sorting: a second touch turns an order around, and a third leaves the list its own order', () => {
  const sorts = lib.WATCHLIST_SORTS, touch = (saved: string, name: string) => lib.turnTo(sorts, lib.orderOf(sorts, saved), name);
  const once = touch('', 'Title'), twice = touch(once, 'Title');
  assert.deepEqual([once, twice].map((s) => lib.orderOf(sorts, s)), [{ by: 'Title', back: false }, { by: 'Title', back: true }]);
  assert.equal(touch(twice, 'Title'), '');
  assert.equal(touch(twice, 'Added'), 'Added');
  assert.equal(touch('Packs first', 'Packs first'), ''); // it has only one way
  assert.deepEqual(lib.orderOf(sorts, 'One leads to the next'), { by: '', back: false }); // as it was saved before
  const library = more(), titles = (sort: string) => lib.sortWatchlist(library, new Map(), sort).map((f) => f.title);
  assert.deepEqual(titles(twice), titles(once).reverse());
});

test('backup restores exactly, and refuses other files', () => {
  const library = more();
  library.notes.push({ id: 'n', filmId: library.films[0].id, text: 'mine', createdAt: '1', updatedAt: '1' });
  library.unsaved = { [library.films[0].id]: 'half a thought' };
  const text = JSON.stringify(lib.makeBackup(library, '2026-12-24T00:00:00Z'));
  assert.deepEqual(lib.readBackup(text).library, library);
  assert.throws(() => lib.readBackup('nope'), /not an Ebert backup/);
  assert.throws(() => lib.readBackup('{}'), /not an Ebert backup/);
  assert.throws(() => lib.readBackup('{"app":"ebert","version":1,"library":{}}'), /damaged/);
  const orphan = lib.makeBackup({ ...library, films: [] }, 'x');
  assert.throws(() => lib.readBackup(JSON.stringify(orphan)), /damaged/);
});

test('a film added here stays through imports until Letterboxd has it', () => {
  const library = imported();
  const { id } = lib.addFilm(library.films, { title: 'Heat', year: 1995, tmdbId: 949 });
  lib.addToWatchlist(library, id, '2026-12-24');
  assert.equal(lib.listedAs(library, film(library, 'Heat')), 'here');
  assert.equal(lib.watchlist(library, none)[0].title, 'Heat');

  const again = imported(library);
  assert.equal(lib.listedAs(again, film(again, 'Heat')), 'here');
  assert.equal(again.watchlist.length, 4);

  const sent = readExport(zip(files({ 'watchlist.csv': 'Date,Name,Year,Letterboxd URI\n2026-12-25,Heat,1995,https://boxd.it/h\n' })));
  const after = lib.mergeExport(again, sent, '2026-12-25');
  assert.equal(lib.listedAs(after, film(after, 'Heat')), 'letterboxd');
  assert.equal(after.watchlist.length, 1);

  film(library, 'Heat').markedWatched = '2026-12-24';
  assert.equal(lib.listedAs(library, film(library, 'Heat')), null);
});

test('adding a film again after watching it puts it back on the list once', () => {
  const library = imported();
  const { id } = film(library, 'Eraserhead');
  film(library, 'Eraserhead').markedWatched = '2026-12-01';
  assert.equal(lib.listedAs(library, film(library, 'Eraserhead')), null);
  lib.addToWatchlist(library, id, '2026-12-24');
  assert.equal(library.watchlist.filter((w) => w.filmId === id).length, 1);
  assert.equal(lib.listedAs(library, film(library, 'Eraserhead')), 'here');
});

test('what is next: a reason each, never a watched film, and no film twice', () => {
  const library = lib.emptyLibrary();
  const add = (title: string, year: number, added?: string) => {
    const f = lib.addFilm(library.films, { title, year, filmLink: null, tmdbId: null });
    if (added) library.watchlist.push({ filmId: f.id, added });
    return f;
  };
  const seen = add('Seen', 2007);
  add('Long', 1990, '2026-01-01'); add('Same hand', 1997, '2026-02-01'); add('Short', 2001, '2026-03-01'); add('Newest', 2002, '2026-04-01');
  library.viewings.push({ filmId: seen.id, date: '2026-12-01', rating: null, rewatch: false, review: null, source: 'here' } as never);
  const facts: Record<string, { director?: string; runtime?: number }> = { Seen: { director: 'A' }, 'Same hand': { director: 'A', runtime: 150 }, Short: { runtime: 80 }, Long: { runtime: 200 } };
  const pick = () => lib.picks(library, lib.watchlist(library, none), (f) => facts[f.title] ?? {}).map((f) => f.title);
  assert.deepEqual(pick(), ['Same hand', 'Short', 'Long']);
  library.watchlist = library.watchlist.slice(0, 1);
  assert.deepEqual(pick(), []); // with nothing to compare it with there is no reason, and it comes with the rest
  library.watchlist = [];
  assert.deepEqual(pick(), []);
});

test('an evening: moments keep their time into the film, and the film that is over leaves tonight', () => {
  const library = imported(), [a, b] = library.films.map((f) => f.id), at = (minutes: number) => new Date(Date.UTC(2026, 11, 24, 20, minutes, 0, 400)).toISOString();
  library.pinned = a;
  library.films[0].markedWatched = '2025-01-01';
  lib.rate(library, a, 3.5);
  lib.begin(library, a, at(0));
  assert.deepEqual(lib.momentsOf(library, a), []);
  lib.keepMoment(library, a, 'one', at(4));
  lib.begin(library, a, at(30)); // opened again: it goes on
  lib.keepMoment(library, a, 'two', at(67));
  assert.deepEqual(lib.momentsOf(library, a).map((n) => [n.id, lib.clockOf(n.at)]), [['one', '0:04'], ['two', '1:07']]);
  assert.equal(lib.wordsOf(library, a).length, 0); // nothing has been said of them yet
  assert.equal(lib.canBeOver(library, 158, at(67)), false);
  assert.equal(lib.canBeOver(library, 158, at(140)), true);
  assert.equal(lib.canBeOver(library, null, at(140)), false);
  library.notes[0].text = 'The wind';
  const back = lib.readBackup(JSON.stringify(lib.makeBackup(library, '2026-12-24'))).library;
  assert.deepEqual([back.sitting, back.notes], [library.sitting, library.notes]);
  lib.finish(library, a, '2026-12-24');
  assert.deepEqual([library.sitting, library.pinned, library.films[0].markedWatched], [null, null, '2026-12-24']);
  // Seen again: the page says the new day, and the time before keeps its own score.
  lib.rate(library, a, 5);
  assert.equal(lib.lastSeen(library, library.films[0]), '2026-12-24');
  assert.equal(lib.ratingOf(library, library.films[0]), 5);
  assert.deepEqual(lib.scoredBefore(library, library.films[0]).map((v) => [v.date, v.rating]).at(0), ['2025-01-01', 3.5]);
  assert.equal(lib.momentsOf(library, a).length, 2);
  // Another evening with it begins from nothing, and only its own moments are shown.
  lib.begin(library, a, at(3000));
  assert.deepEqual(lib.momentsOf(library, a, at(3001)), []);
  assert.equal(lib.momentsOf(library, a, at(3000 + 24 * 60)).length, 2); // one that was only opened hides nothing for long
  lib.keepMoment(library, a, 'three', at(3010));
  assert.deepEqual(lib.momentsOf(library, a).map((n) => n.id), ['three']);
  // One left running is not taken up again the next day.
  assert.equal(lib.isRunning(library, a, at(3000 + 24 * 60)), false);
  lib.begin(library, b, at(3020));
  assert.equal(library.sitting!.filmId, b);
});

test('a paused film stands still, and goes on from there', () => {
  const library = imported(), a = library.films[0].id, at = (minutes: number) => new Date(Date.UTC(2026, 11, 24, 20, minutes)).toISOString(), clocks = () => lib.momentsOf(library, a, at(200)).map((n) => [n.id, lib.clockOf(n.at)]);
  lib.begin(library, a, at(0));
  lib.keepMoment(library, a, 'one', at(10));
  lib.pause(library, a, at(20));
  lib.keepMoment(library, a, 'while paused', at(35));
  assert.equal(lib.canBeOver(library, 20, at(600)), true);
  assert.equal(lib.canBeOver(library, 60, at(600)), false);
  const back = lib.readBackup(JSON.stringify(lib.makeBackup(library, '2026-12-24'))).library;
  assert.deepEqual([back.sitting, back.notes], [library.sitting, library.notes]);
  lib.pause(library, a, at(50));
  lib.keepMoment(library, a, 'two', at(60));
  lib.pause(library, a, at(61));
  lib.pause(library, a, at(71));
  lib.keepMoment(library, a, 'three', at(80));
  assert.deepEqual(clocks(), [['one', '0:10'], ['while paused', '0:20'], ['two', '0:30'], ['three', '0:40']]);
  // Paused, it is still there the next evening, but not for ever.
  lib.pause(library, a, at(90));
  assert.equal(lib.isRunning(library, a, at(90 + 24 * 60)), true);
  assert.equal(lib.isRunning(library, a, at(90 + 49 * 60)), false);
  lib.pause(library, a, at(90 + 24 * 60));
  lib.keepMoment(library, a, 'next day', at(95 + 24 * 60));
  lib.finish(library, a, '2026-12-25');
  assert.deepEqual(clocks().at(-1), ['next day', '0:55']);
  assert.equal(clocks().length, 5);
});

test('a pause that was forgotten is taken out of the times after it, and can be put back', () => {
  const library = imported(), a = library.films[0].id, at = (minutes: number) => new Date(Date.UTC(2026, 11, 24, 20, minutes, 0, 400)).toISOString(), clocks = (now = at(200)) => lib.momentsOf(library, a, now).map((n) => lib.clockOf(n.at));
  lib.begin(library, a, at(0));
  for (const [id, minute] of [['one', 10], ['two', 40], ['three', 50]] as const) lib.keepMoment(library, a, id, at(minute));
  for (const note of library.notes) delete note.evening; // kept before the app knew of pauses
  lib.pausedBefore(library, a, 'two', 15 * 60, at(55));
  assert.deepEqual(clocks(at(55)), ['0:10', '0:25', '0:35']);
  lib.keepMoment(library, a, 'four', at(60)); // what comes afterwards is right as well
  lib.finish(library, a, '2026-12-24');
  assert.deepEqual(clocks(), ['0:10', '0:25', '0:35', '0:45']);
  lib.pausedBefore(library, a, 'two', -15 * 60);
  assert.deepEqual(clocks(), ['0:10', '0:40', '0:50', '1:00']);
  lib.pausedBefore(library, a, 'two', 900 * 60); // never before the one it follows
  assert.deepEqual(clocks(), ['0:10', '0:10', '0:20', '0:30']);
});

test('a backup with a broken sitting or time is refused, and one from before there were any still opens', () => {
  const library = imported(), text = (change: (l: any) => void) => { const l = structuredClone(library) as any; change(l); return JSON.stringify(lib.makeBackup(l, '2026-12-24')); };
  assert.equal(lib.readBackup(text((l) => { delete l.sitting; })).library.sitting, null);
  assert.throws(() => lib.readBackup(text((l) => { l.sitting = { filmId: 'nowhere', from: '2026-12-24T20:00:00Z' }; })), /damaged/);
  assert.throws(() => lib.readBackup(text((l) => { l.sitting = { filmId: l.films[0].id, from: 'soon' }; })), /damaged/);
  assert.throws(() => lib.readBackup(text((l) => { l.sitting = { filmId: l.films[0].id, from: '2026-12-24T20:00:00Z', paused: 'soon' }; })), /damaged/);
  assert.throws(() => lib.readBackup(text((l) => { l.notes.push({ id: 'n', filmId: l.films[0].id, text: '', createdAt: '', updatedAt: '', at: 'soon' }); })), /damaged/);
});

test('a note jotted during the film survives a backup', () => {
  const library = imported();
  library.notes.push({ id: 'n', filmId: library.films[0].id, text: 'Silence', createdAt: '2026-12-24T20:00:00.000Z', updatedAt: '2026-12-24T20:00:00.000Z', moment: 'during' });
  assert.equal(lib.readBackup(JSON.stringify(lib.makeBackup(library, '2026-12-24'))).library.notes[0].moment, 'during');
});

test('the evening: his film first, then the suggestions, then the watchlist', () => {
  const library = lib.emptyLibrary();
  for (let i = 0; i < 9; i++) {
    const added = lib.addFilm(library.films, { title: `Film ${i}`, year: 1990 + i });
    library.watchlist.push({ filmId: added.id, added: `2026-01-0${9 - i}` });
  }
  const facts: Record<string, { runtime: number }> = { 'Film 4': { runtime: 80 }, 'Film 5': { runtime: 100 } };
  const titles = (passed?: Set<string>) => lib.evening(library, none, (f) => facts[f.title] ?? {}, passed).map((f) => f.title.slice(5)).join('');
  assert.equal(titles(), '4801235'); // the shortest, the one waiting longest, then the top of the list
  library.pinned = film(library, 'Film 7').id;
  assert.equal(titles(), '7480123');
  assert.equal(titles(new Set([film(library, 'Film 4').id])).includes('4'), false);
  library.watchlist = library.watchlist.slice(4, 6);
  assert.equal(titles(new Set([film(library, 'Film 4').id])), '754'); // just taken off, so last
  assert.equal(new Set(titles()).size, titles().length);
});

test('lists: a comma before the last of three or more', () => {
  assert.equal(lib.listed(['A']), 'A');
  assert.equal(lib.listed(['A', 'B']), 'A and B');
  assert.equal(lib.listed(['A', 'B', 'C']), 'A, B, and C');
});

test('his words: newest first, with reviews from Letterboxd', () => {
  const library = lib.emptyLibrary(), note = (id: string, createdAt: string, more = {}) => ({ id, filmId: 'a', text: id, createdAt, updatedAt: createdAt, ...more });
  library.notes.push(note('jot', '2026-12-01T20:00:00Z', { moment: 'during' }), note('after', '2026-12-01T22:00:00Z', { moment: 'after' }), note('later', '2026-12-09T10:00:00Z'), { ...note('other', '2026-12-10T10:00:00Z'), filmId: 'b' }, note('draft', '2026-12-08T10:00:00Z', { review: true }));
  const viewing = (review: string | null, date: string | null) => ({ filmId: 'a', date, rating: null, liked: false, rewatch: false, review, feedId: null, entryLink: null, exportLink: null });
  library.viewings.push(viewing('from there', '2026-12-05'), viewing(null, '2026-12-06'), viewing('undated', null));
  assert.deepEqual(lib.wordsOf(library, 'a').map((w) => [w.text, w.kind]), [['later', 'Note'], ['draft', 'Impressions'], ['from there', 'On Letterboxd'], ['after', 'Impressions'], ['jot', 'During'], ['undated', 'On Letterboxd']]);
  assert.equal(lib.wordsOf(library)[0].text, 'other');
});

test('marking something to read: later, then read, then nothing', () => {
  const library = lib.emptyLibrary(), seen = [0, 1, 2].map(() => { lib.markNext(library, 'https://a.example'); return library.marks['https://a.example']; });
  assert.deepEqual(seen, ['later', 'read', undefined]);
  const older = JSON.parse(JSON.stringify(lib.makeBackup(library, '2026-12-25'))); delete older.library.marks;
  assert.deepEqual(lib.readBackup(JSON.stringify(older)).library.marks, {});
});

test('a kept line: without its own quotation marks, and said to be kept', () => {
  assert.equal(lib.bare(' “It’s a line.” '), 'It’s a line.');
  const library = lib.emptyLibrary(), { id } = lib.addFilm(library.films, { title: 'Heat', year: 1995 });
  library.notes.push({ id: 'k', filmId: id, text: 'a line', createdAt: '2026-01-02T00:00:00Z', updatedAt: '', from: { title: 'A piece', author: 'A. Writer', outlet: 'Paper', url: 'https://a.example' } });
  assert.equal(lib.wordsOf(library, id)[0].kind, 'A line you kept');
});

test('a note says every pillar it is about, in their order, and one saved when there could only be one still does', () => {
  const library = lib.emptyLibrary(), { id } = lib.addFilm(library.films, { title: 'Heat', year: 1995 });
  library.notes.push({ id: 'both', filmId: id, text: 'far and loud', createdAt: '2026-01-02T00:00:00Z', updatedAt: '', pillars: ['sound', 'camera'] }, { id: 'n', filmId: id, text: 'far away', createdAt: '2026-01-01T00:00:00Z', updatedAt: '', pillar: 'camera' }, { id: 'odd', filmId: id, text: 'odd', createdAt: '2025-01-01T00:00:00Z', updatedAt: '', pillar: 'plot' as never });
  assert.deepEqual(lib.wordsOf(library).map((w) => w.pillars), [['camera', 'sound'], ['camera'], []]);
});

test('a kept line comes back on films that share a person in the same work, or else a theme', () => {
  const library = lib.emptyLibrary(), [a, b, c, d] = ['A', 'B', 'C', 'D'].map((title) => lib.addFilm(library.films, { title, year: 2000 }).id);
  const from = { title: 'Piece', author: 'W', outlet: 'O', url: 'https://a.example' };
  library.notes.push({ id: '1', filmId: a, text: 'first', createdAt: '2026-01-01T00:00:00Z', updatedAt: '', from }, { id: '2', filmId: a, text: 'second', createdAt: '2026-01-02T00:00:00Z', updatedAt: '', from }, { id: '3', filmId: a, text: 'mine', createdAt: '2026-01-03T00:00:00Z', updatedAt: '' });
  const of = (crew: [string, string][], cast: string[] = []) => ({ tmdbId: 1, poster: null, runtime: null, genres: [], crew: crew.map(([name, job]) => ({ name, job })), cast });
  const meta = { [a]: of([['P', 'Director'], ['Q', 'Director of Photography']], ['R']), [b]: of([['Q', 'Director of Photography'], ['P', 'Screenplay']], ['R']), [c]: of([['R', 'Director']]), [d]: of([], ['R']) };
  const themed = (...names: string[]) => ({ themes: names.map((name) => ({ name })) }) as never, packs = new Map([[a, themed('Faith', 'Family')], [c, themed('family')]]);
  assert.deepEqual(lib.returning(library, b, meta, packs).map((r) => [r.film.id, r.why, r.lines.map((w) => w.text)]), [[a, 'also shot by Q', ['second', 'first']]]);
  assert.equal(lib.returning(library, d, meta, packs)[0].why, 'also starring R');
  assert.equal(lib.returning(library, c, meta, packs)[0].why, 'also about family');
  assert.deepEqual(lib.returning(library, c, meta, new Map()), []);
  assert.deepEqual(lib.returning(library, a, meta, packs), []);
});

test('a film id gives back the name it was made from', () => {
  for (const [title, year] of [['The Exorcist', 1973], ['Blade Runner 2049', 2017], ['1917', 2019], ['Amélie', null]] as const) {
    const films: Film[] = [];
    assert.equal(lib.nameIn(lib.addFilm(films, { title, year }).id), lib.plain(title));
    films[0].tmdbId = 1;
    assert.equal(lib.nameIn(lib.addFilm(films, { title, year, tmdbId: 2 }).id), lib.plain(title), 'a second one with the same name');
  }
  assert.equal(lib.nameIn(lib.addFilm([], { title: '!!', year: 1999 }).id), '');
  assert.equal(lib.nameIn(''), '');
});

test('importing again: what was put right on Letterboxd is put right here', () => {
  const row = 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n', again = (extra: Record<string, string>, from = imported()) => lib.mergeExport(from, readExport(zip(files(extra))), '2026-12-26');
  const put = again({ 'diary.csv': `${row}2026-12-14,Dune,2021,https://boxd.it/d1,,Yes,,2025-12-20\n`, 'reviews.csv': 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date\n' });
  const { date, rating, rewatch } = put.viewings.find((v) => v.exportLink === 'https://boxd.it/d1')!;
  assert.deepEqual({ date, rating, rewatch }, { date: '2025-12-20', rating: null, rewatch: true });
  assert.equal(put.viewings.length, imported().viewings.length); // nothing is taken away
  // A new name is the same film.
  const named = again({ 'watched.csv': 'Date,Name,Year,Letterboxd URI\n2026-08-13,Dune: Part One,2021,https://boxd.it/f1\n', 'ratings.csv': 'Date,Name,Year,Letterboxd URI,Rating\n', 'diary.csv': `${row}2026-12-26,Dune: Part One,2021,https://boxd.it/d9,4,,,2026-12-26\n`, 'reviews.csv': 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date\n' });
  const dunes = named.films.filter((f) => /Dune/.test(f.title));
  assert.deepEqual(dunes.map((f) => [f.id, f.title]), [['dune-2021', 'Dune: Part One']]);
  assert.ok(named.viewings.some((v) => v.exportLink === 'https://boxd.it/d9' && v.filmId === 'dune-2021'));
});

test('importing: two films with one title and one year stay two', () => {
  const twice = { 'watched.csv': 'Date,Name,Year,Letterboxd URI\n2026-08-13,Blackout,2023,https://boxd.it/a\n2026-08-13,Blackout,2023,https://boxd.it/b\n', 'ratings.csv': 'Date,Name,Year,Letterboxd URI,Rating\n2026-08-13,Blackout,2023,https://boxd.it/a,5\n2026-08-13,Blackout,2023,https://boxd.it/b,1\n' };
  const library = lib.mergeExport(lib.emptyLibrary(), readExport(zip(files(twice))), '2026-12-26');
  assert.deepEqual(library.films.filter((f) => f.title === 'Blackout').map((f) => [f.id, f.rating]), [['blackout-2023', 5], ['blackout-2023-2', 1]]);
  assert.deepEqual(lib.mergeExport(library, readExport(zip(files(twice))), '2026-12-26'), library);
});

test('a backup with anything wrong in it is refused as a whole', () => {
  const library = imported(), read = (change: (l: any) => void) => { const own = structuredClone(library); change(own); return () => lib.readBackup(JSON.stringify(lib.makeBackup(own, 'x'))); };
  library.notes.push({ id: 'n', filmId: library.films[0].id, text: 'mine', createdAt: '1', updatedAt: '1' });
  for (const wrong of [
    (l: any) => { delete l.watchlist[0].added; }, (l: any) => { l.unsaved = null; }, (l: any) => { l.marks = null; }, (l: any) => { delete l.notes[0].text; }, (l: any) => { delete l.films[0].title; },
    (l: any) => { l.films[0].filmLink = 'javascript:alert(1)'; }, (l: any) => { l.notes[0].from = { title: 'a', author: 'b', outlet: 'c', url: 'javascript:alert(1)' }; }, (l: any) => { l.films.push(l.films[0]); }, (l: any) => { l.films[0] = null; },
  ]) assert.throws(read(wrong), /damaged/, String(wrong));
  // One from an older version has fewer parts, and is whole.
  assert.deepEqual(read((l) => { delete l.marks; })().library, library);
});

test('what is next: one director in common is enough, however the names are joined', () => {
  const library = imported(), made: Record<string, string> = { Dune: 'Joel Coen and Ethan Coen', 'Good Time': 'Someone Else', Eraserhead: 'Joel Coen, Ethan Coen' };
  assert.equal(lib.picks(library, [film(library, 'Good Time'), film(library, 'Eraserhead')], (f) => ({ director: made[f.title] }))[0].title, 'Eraserhead');
});

test('a kept line loses only the marks around it', () => {
  assert.equal(lib.bare(' “All of it.” '), 'All of it.');
  for (const line of ['“I was wrong,” he said', 'He called it “perfect”', '“One,” he said, “two.”']) assert.equal(lib.bare(line), line);
});

test('Tonight brings other films at each visit, and what was chosen stays first', () => {
  const library = lib.emptyLibrary(), none = new Map();
  const ids = Array.from({ length: 17 }, (_, i) => { const { id } = lib.addFilm(library.films, { title: `Film ${String.fromCharCode(65 + i)}`, year: 1950 + i }); library.watchlist.push({ filmId: id, added: `2026-01-${10 + i}` }); return id; });
  const seen: string[][] = [];
  let turns: lib.Turns = {};
  for (let visit = 1; visit <= 3; visit++) {
    const shelf = lib.evening(library, none, () => ({ runtime: 100 }), new Set(), {}, undefined, turns).map((f) => f.id);
    assert.equal(shelf.length, lib.TONIGHT);
    seen.push(shelf);
    turns = { ...turns, ...Object.fromEntries(shelf.map((id) => [id, visit])) };
  }
  assert.equal(new Set([...seen[0], ...seen[1]]).size, 14); // nobody comes back before the others have been there
  assert.equal(new Set(seen.flat()).size, 17);
  library.pinned = seen[2][3];
  assert.equal(lib.evening(library, none, () => ({}), new Set(), {}, ids[0], turns)[0].id, library.pinned);
  library.pinned = null;
  const led = (id: string) => lib.evening(library, none, () => ({}), new Set(), {}, id, turns)[0].id === id;
  assert.equal(led(ids.find((id) => !seen[2].includes(id))!), true); // where the last evening led comes first, but not twice running
  assert.equal(led(seen[2][5]), false);
});

test('Tonight fills up with the posters that bring the most colour, and keeps them for the visit', () => {
  const library = lib.emptyLibrary(), none = new Map(), one = (i: number, much = 1) => Array.from({ length: 9 }, (_, k) => (k === i ? much : 0));
  const add = (title: string) => { const { id } = lib.addFilm(library.films, { title, year: 1950 + library.films.length }); library.watchlist.push({ filmId: id, added: `2026-01-${10 + library.films.length}` }); return id; };
  const paint: Record<string, number[]> = { 'Black 1': one(0, 0), 'Red 1': one(0), 'Red 2': one(0, 0.9), 'Black 2': one(0, 0), Blue: one(5), Green: one(3, 0.5), 'Black 3': one(0, 0), Yellow: one(2, 0.7) };
  for (const title of [...Object.keys(paint), 'Unread 1', 'Unread 2', 'Unread 3', 'Unread 4', 'Unread 5', 'Unread 6', 'Unread 7', 'Unread 8']) add(title);
  const film = (title: string) => library.films.find((f) => f.title === title)!, of = (f: Film) => paint[f.title];
  assert.deepEqual(lib.colourful([film('Red 1')], library.films.filter((f) => f.title !== 'Red 1'), 4, of).map((f) => f.title), ['Blue', 'Yellow', 'Green', 'Red 2']); // a second red counts for less than any new colour
  const shown = (known: (f: Film) => number[] | undefined, stood?: string[]) => lib.evening(library, none, (f) => ({ paint: known(f) }), new Set(), {}, undefined, {}, stood);
  const row = shown(of);
  assert.equal(row.length, lib.TONIGHT);
  for (const title of ['Red 1', 'Blue', 'Green', 'Yellow']) assert.ok(row.includes(film(title)), title);
  assert.equal(row[0].title, 'Red 1'); // the strongest is shown large
  const early = shown(() => undefined), ids = early.map((f) => f.id);
  assert.ok(!early.includes(film('Yellow')));
  assert.deepEqual(shown(of, ids).map((f) => f.id), ids); // what is read later changes the next visit, not this one
  library.watchlist = library.watchlist.filter((w) => w.filmId !== ids[2]);
  const after = shown(of, ids);
  assert.deepEqual([after.length, after.filter((f) => ids.includes(f.id)).length], [lib.TONIGHT, lib.TONIGHT - 1]); // and only an empty place is filled
});

test('Tonight has only films that are out, or that were chosen for it', () => {
  const day = '2026-12-26', film = (year: number | null) => ({ year }) as Film;
  assert.deepEqual(['2026-12-26', '2026-12-27'].map((released) => lib.isOut(film(2026), released, day)), [true, false]);
  assert.deepEqual([2025, 2026, null].map((year) => lib.isOut(film(year), null, day)), [true, false, false]); // only a year counts from its end
  assert.equal(lib.isOut(film(2026), undefined, '2026-12-31'), true);
  const library = lib.emptyLibrary(), add = (title: string) => { const { id } = lib.addFilm(library.films, { title, year: 2026, filmLink: null, tmdbId: null }); library.watchlist.push({ filmId: id, added: '2026-01-01' }); return id; };
  add('Out'); const later = add('Later'), shelf = () => lib.evening(library, new Map(), (f) => ({ out: f.id !== later })).map((f) => f.title);
  assert.deepEqual(shelf(), ['Out']);
  library.pinned = later;
  assert.deepEqual(shelf(), ['Later', 'Out']);
  assert.equal(lib.watchlist(library, new Map()).length, 2); // it stays on the watchlist
});

test('an evening: a film longer than six hours keeps its clock, and one that Letterboxd has already is not kept twice', () => {
  const library = imported(), a = library.films[0].id, at = (hours: number) => new Date(Date.UTC(2026, 11, 24, hours)).toISOString();
  lib.begin(library, a, at(10));
  lib.keepMoment(library, a, 'one', at(11));
  lib.keepMoment(library, a, 'late', at(17));
  assert.deepEqual(lib.momentsOf(library, a).map((n) => lib.clockOf(n.at)), ['1:00', '7:00']);
  library.viewings = [];
  lib.finish(library, a, '2026-12-01');
  lib.rate(library, a, 4.5);
  library.viewings.push({ filmId: a, date: '2026-12-01', rating: 4, liked: false, rewatch: false, review: null, feedId: 'x', entryLink: null, exportLink: null });
  lib.finish(library, a, '2026-12-27');
  assert.deepEqual(library.viewings.map((v) => [v.date, v.rating]), [['2026-12-01', 4.5]]);
});

test('diary: its number for a film wins over one that was found by title', () => {
  const library = lib.emptyLibrary(), film = lib.addFilm(library.films, { title: 'Twins', year: 1990, tmdbId: 6 });
  film.shortLink = 'https://boxd.it/x';
  const entry = { id: 'e', link: 'https://letterboxd.com/me/film/twins/', title: 'Twins', year: 1990, filmLink: 'https://letterboxd.com/film/twins/', tmdbId: 5, watchedDate: '2026-12-01', rating: 4, liked: false, rewatch: false, review: null } as Parameters<typeof lib.mergeDiary>[1][number];
  const after = lib.mergeDiary(library, [entry], '2026-12-01');
  assert.deepEqual(after.films.map((f) => [f.tmdbId, f.filmLink]), [[5, entry.filmLink]]);
});

test('the film shown large is not on the shelf, and the last one takes the place of the next', () => {
  const films = ['a', 'b', 'c', 'd'], first = lib.standing([], films, 'a');
  assert.deepEqual(first, ['b', 'c', 'd']);
  const next = lib.standing(first, films, 'c');
  assert.deepEqual(next, ['b', 'a', 'd']);
  assert.deepEqual(lib.standing(next, films, 'a'), first, 'and the way back leaves the shelf as it was');
  assert.deepEqual(lib.standing(next, ['a', 'c', 'd', 'e'], 'c'), ['e', 'a', 'd'], 'a film that is gone leaves its place to a new one');
  assert.deepEqual(lib.standing(next, ['c', 'd'], 'c'), ['d']);
});

test('watched: films of one day stand in the order they were seen, whatever they are called', () => {
  const library = lib.emptyLibrary(), day = '2026-12-27', add = (title: string) => lib.addFilm(library.films, { title, year: 2000 });
  const late = add('The Darjeeling Limited'), early = add('Sicario'), at = (hour: number) => new Date(2026, 11, 27, hour).toISOString();
  const order = () => lib.watchedLatest(library).map((s) => s.film.title);
  lib.finish(library, early.id, day, at(1)); lib.finish(library, late.id, day, at(18));
  assert.deepEqual(order(), ['The Darjeeling Limited', 'Sicario']);
  assert.deepEqual(evenings(library).map((e) => e.film.title), ['The Darjeeling Limited', 'Sicario']);
  // From Letterboxd alone, also when the moments come with a later reading of the same diary.
  const entry = (title: string, id: string, logged?: string): FeedEntry => ({ id, title, year: 2000, watchedDate: day, rating: null, liked: false, rewatch: false, review: null, link: `https://letterboxd.com/a/film/${id}/`, filmLink: `https://letterboxd.com/film/${id}/`, tmdbId: null, logged });
  const first = lib.mergeDiary(lib.emptyLibrary(), [entry('Sicario', 's'), entry('The Darjeeling Limited', 'd')], '2027-01-01');
  assert.equal(lib.watchedLatest(first)[0].film.title, 'Sicario'); // the order of the diary is all there is
  const then = lib.mergeDiary(first, [entry('Sicario', 's', at(2)), entry('The Darjeeling Limited', 'd', at(20))], '2027-01-01');
  assert.equal(lib.watchedLatest(then)[0].film.title, 'The Darjeeling Limited');
  assert.equal(then.viewings.length, 2);
  assert.equal(lib.mergeDiary(then, [entry('Sicario', 's')], '2027-01-01'), then); // an answer without them takes nothing away
});
