import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as lib from '../src/library.ts';
import { chaptersOn, CHAPTERS } from '../src/lessons.ts';
import { alsoAbout, between, evenings, knownFrom, ledTo, whereNext } from '../src/next.ts';
import { type Pack } from '../src/pack.ts';
import type { Meta } from '../src/tmdb.ts';

const packOf = (name: string): Pack => JSON.parse(readFileSync(new URL(`../packs/${name}.json`, import.meta.url), 'utf8'));
const meta = (job: string, name: string) => ({ crew: [{ name, job }], cast: [] }) as unknown as Meta;
/** No Country seen on the last evening, with the others waiting. */
function evening(...waiting: [title: string, year: number, tmdbId: number][]) {
  const library = lib.emptyLibrary(), film = lib.addFilm(library.films, { title: 'No Country for Old Men', year: 2007, tmdbId: 6977 });
  film.markedWatched = '2026-12-26';
  const others = waiting.map(([title, year, tmdbId]) => lib.addFilm(library.films, { title, year, tmdbId }));
  library.watchlist = others.map((f) => ({ filmId: f.id, added: '2026-12-01' }));
  return { library, film, others };
}

test('where next: a film that the same chapter names comes before one that shares a person', () => {
  const { library, film, others: [sicario, zodiac] } = evening(['Sicario', 2015, 273481], ['Zodiac', 2007, 1949]);
  const known = { [film.id]: meta('Director of Photography', 'Roger Deakins'), [sicario.id]: meta('Director of Photography', 'Roger Deakins') };
  const next = whereNext(library, film, known, new Map());
  assert.equal(next.chapter?.id, 'sound-off-screen');
  assert.deepEqual([next.film?.film.id, next.film?.inChapter], [zodiac.id, true]);
  zodiac.markedWatched = '2026-12-20';
  assert.deepEqual(whereNext(library, film, known, new Map()).film, { film: sicario, inChapter: false, says: 'also shot by Roger Deakins', listed: true });
  library.watchlist = [];
  assert.equal(whereNext(library, film, known, new Map()).film, undefined); // on no list, and without a pack
});

test('where next: the closest tie wins, and a pack is offered only when nothing on the watchlist is tied to the film', () => {
  const { library, others: [heat, network] } = evening(['Heat', 1995, 949], ['Network', 1976, 10774]), dog = lib.addFilm(library.films, { title: 'Dog Day Afternoon', year: 1975, tmdbId: 968 }), all = lib.addFilm(library.films, { title: 'You Can See Everything', year: 2026, tmdbId: 1765072 });
  const packs = new Map([[dog.id, packOf('dog-day-afternoon')], [all.id, packOf('you-can-see-everything')]]);
  const lead = { crew: [{ name: 'Sidney Lumet', job: 'Director' }], cast: ['Al Pacino'] } as unknown as Meta;
  const known = { [dog.id]: lead, [heat.id]: { crew: [], cast: ['Al Pacino'] } as unknown as Meta, [network.id]: meta('Director', 'Sidney Lumet') };
  assert.equal(whereNext(library, dog, known, packs).film?.film.id, network.id);
  assert.equal(whereNext(library, dog, {}, packs).film?.says, 'also about truth');
  assert.equal(whereNext(library, dog, {}, packs).film?.listed, false);
  all.markedWatched = '2026-12-01';
  assert.equal(whereNext(library, dog, {}, packs).film, undefined);
});

test('where next: it begins with a moment only when that is about what the chapter is about', () => {
  const { library, film } = evening();
  lib.begin(library, film.id, '2026-12-26T18:00:00.000Z');
  lib.keepMoment(library, film.id, 'one', '2026-12-26T18:41:00.000Z');
  Object.assign(library.notes[0], { text: 'The phone downstairs', pillar: 'camera' });
  assert.equal(whereNext(library, film, {}, new Map()).moment, undefined);
  delete library.notes[0].pillar;
  library.notes[0].pillars = ['camera', 'sound'];
  assert.equal(whereNext(library, film, {}, new Map()).moment?.id, 'one');
  library.notes[0].text = '';
  assert.equal(whereNext(library, film, {}, new Map()).moment, undefined);
});

test('where next: the film it names stands first among the suggestions for tonight, unless the last viewing was logged elsewhere', () => {
  const { library, film, others: [, zodiac] } = evening(['Sicario', 2015, 273481], ['Zodiac', 2007, 1949]);
  const led = () => ledTo(library, {}, new Map());
  assert.equal(led(), zodiac.id);
  assert.equal(lib.evening(library, new Map(), () => ({}), new Set(), {}, led())[0].id, zodiac.id);
  library.pinned = library.watchlist[0].filmId; // what was chosen still comes before it
  assert.deepEqual(lib.evening(library, new Map(), () => ({}), new Set(), {}, led()).map((f) => f.title), ['Sicario', 'Zodiac']);
  assert.ok(!lib.evening(library, new Map(), () => ({}), new Set([zodiac.id]), {}, led()).slice(0, 1).includes(zodiac));
  library.viewings.push({ filmId: film.id, date: '2026-12-27', rating: null, liked: false, rewatch: true, review: null, feedId: null, entryLink: null, exportLink: null });
  assert.equal(led(), undefined);
});

test('where next: a film is told apart from another of its name by its number, or else by its year', () => {
  const film = (title: string, year: number, tmdbId: number | null) => chaptersOn({ ...lib.addFilm([], { title, year }), tmdbId }).map((c) => c.id);
  assert.deepEqual(film('No Country for Old Men', 2007, null), ['sound-off-screen']);
  assert.deepEqual(film('No Country for Old Men', 1999, null), []);
  assert.deepEqual(film('Anything', 2007, 6977), ['sound-off-screen']);
  assert.equal(CHAPTERS.find((c) => c.id === 'sound-off-screen')!.pillar, 'sound');
});

test('the Notebook by evening: words stand with the evening they belong to, also after midnight, and later ones with the last time the film was seen', () => {
  const { library, film, others: [zodiac, heat] } = evening(['Zodiac', 2007, 1949], ['Heat', 1995, 949]), note = (id: string, filmId: string, createdAt: string, more = {}) => library.notes.push({ id, filmId, text: id, createdAt, updatedAt: createdAt, ...more });
  const seen = (filmId: string, date: string | null, review: string | null = null) => library.viewings.push({ filmId, date, rating: null, liked: false, rewatch: false, review, feedId: null, entryLink: null, exportLink: null });
  seen(film.id, '2026-03-01'); seen(heat.id, '2026-05-05'); seen(heat.id, null, 'undated');
  film.markedWatched = '2026-12-27'; // it ended after midnight
  note('late', film.id, '2026-12-26T22:30:00', { moment: 'during', at: 5400 });
  note('early', film.id, '2026-12-26T21:30:00', { moment: 'during', at: 1800 });
  note('days later', film.id, '2026-12-30T12:00:00');
  note('in spring', film.id, '2026-03-04T12:00:00');
  note('before it', zodiac.id, '2026-12-01T12:00:00');
  assert.deepEqual(evenings(library).map((e) => [e.film.title, e.day, e.words.map((w) => w.text)]), [
    ['No Country for Old Men', '2026-12-27', ['early', 'late', 'days later']],
    ['Zodiac', '2026-12-01', ['before it']],
    ['No Country for Old Men', '2026-03-01', ['in spring']],
    ['Heat', null, ['undated']],
  ]);
  assert.equal(evenings(library).flatMap((e) => e.words).length, lib.wordsOf(library).length); // nothing written is left out
});

test('between two evenings: only what is true of both films, and nothing for the same one twice', () => {
  const { film, others: [zodiac, sicario] } = evening(['Zodiac', 2007, 1949], ['Sicario', 2015, 273481]);
  const known = { [film.id]: meta('Director of Photography', 'Roger Deakins'), [sicario.id]: meta('Director of Photography', 'Roger Deakins') };
  assert.equal(between(film, zodiac, {}, new Map())?.chapter?.id, 'sound-off-screen');
  assert.deepEqual(between(film, sicario, known, new Map()), { says: 'Also shot by Roger Deakins' });
  assert.equal(between(zodiac, sicario, known, new Map()), null);
  assert.equal(between(film, film, known, new Map()), null);
});

test('the end of a theme: other films with the same word, those most people raise it in first, and three at most', () => {
  const library = lib.emptyLibrary(), dog = lib.addFilm(library.films, { title: 'Dog Day Afternoon', year: 1975 }), packs = new Map([[dog.id, packOf('dog-day-afternoon')]]), raised = packOf('you-can-see-everything');
  assert.deepEqual(alsoAbout('Truth', dog.id, library, packs), []);
  for (const title of ['D', 'C', 'B', 'A']) packs.set(lib.addFilm(library.films, { title, year: 2000 }).id, structuredClone(raised));
  const few = packs.get(library.films.find((f) => f.title === 'A')!.id)!;
  few.themes[0].links = few.themes[0].links.slice(0, 1);
  assert.deepEqual(alsoAbout('Truth', dog.id, library, packs).map((a) => [a.film.title, a.page]), [['B', 'theme-1'], ['C', 'theme-1'], ['D', 'theme-1']]);
  assert.deepEqual(alsoAbout('Honesty', dog.id, library, packs), []);
});

test('before a film without a pack: one person for each pillar, only from films that were seen, and another film for each while there is one', () => {
  const { library, film: seen, others: [tenet, oppenheimer, batman] } = evening(['Tenet', 2020, 577922], ['Oppenheimer', 2023, 872585], ['The Batman', 2022, 414906]);
  const crew = (...made: [string, string][]) => made.map(([job, name]) => ({ job, name })), of = (made: [string, string][], cast: string[] = [], billed: string[] = []) => ({ crew: crew(...made), cast, billed }) as unknown as Meta;
  const known = {
    [tenet.id]: of([['Writer', 'Christopher Nolan'], ['Director', 'Christopher Nolan'], ['Director of Photography', 'Hoyte van Hoytema'], ['Original Music Composer', 'Ludwig Göransson']], ['John David Washington', 'Robert Pattinson']),
    [oppenheimer.id]: of([['Writer', 'Christopher Nolan'], ['Director of Photography', 'Hoyte van Hoytema']]),
    [batman.id]: of([], ['Zoë Kravitz'], ['Robert Pattinson']),
    [seen.id]: of([['Director', 'Christopher Nolan']]),
  };
  const said = () => knownFrom(library, tenet, known).map((k) => [k.pillar, k.text]);
  assert.deepEqual(said(), [['story', 'Directed by Christopher Nolan, who also directed No Country for Old Men.']]); // the others have not been seen
  oppenheimer.markedWatched = '2026-12-27'; batman.markedWatched = '2026-12-01';
  assert.deepEqual(said(), [
    ['story', 'Written by Christopher Nolan, who also wrote Oppenheimer.'],
    ['acting', 'Starring Robert Pattinson, who was also in The Batman.'],
    ['camera', 'Shot by Hoyte van Hoytema, who also shot Oppenheimer.'],
  ]);
  assert.deepEqual(knownFrom(library, tenet, {}), []);
});
