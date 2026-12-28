import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allOf, around, calledOn, filmsOf, lineageOf, seriesOf, linked, makers, personPage, readPersonPage, rolesOf, twoLines, type Credit, type Person, mainWork, writesToo, otherJob } from '../src/people.ts';

const credit = (title: string, released: string, votes: number, works: Credit['works'] = ['camera']): Credit => ({ title, year: Number(released.slice(0, 4)) || null, tmdbId: votes, poster: null, works, released, votes });
const person = (films: Credit[]): Person => ({ id: 2950, name: 'Robert Elswit', photo: null, films });
const none = () => false;

test('people: a page is read back from its address, and nothing else is', () => {
  assert.deepEqual(readPersonPage(personPage(2950, 'camera')), { id: 2950, work: 'camera' });
  for (const page of ['camera', 'person-0-camera', 'person-2950-driving', 'person-x-camera', 'person-2950-']) assert.equal(readPersonPage(page), null, page);
});

test('people: only films of that work that are out, oldest first', () => {
  const films = filmsOf(person([credit('Later', '2099-01-01', 500), credit('B', '2007-12-26', 900), credit('A', '1996-02-28', 400), credit('No date', '', 300), credit('Wrote', '2001-01-01', 800, ['story'])]), 'camera', '2026-12-25', none);
  assert.deepEqual(films.map((f) => f.title), ['A', 'B']);
});

test('people: odds and ends are left out, unless he has the film', () => {
  const all = person([credit('Known', '2000-01-01', 5000), credit('Clip', '2001-01-01', 49), credit('Small', '2002-01-01', 50)]);
  assert.deepEqual(filmsOf(all, 'camera', '2026-12-25', none).map((f) => f.title), ['Known', 'Small']);
  assert.deepEqual(filmsOf(all, 'camera', '2026-12-25', (f) => f.title === 'Clip').map((f) => f.title), ['Known', 'Clip', 'Small']);
});

test('people: at most 24, the most rated, with his own among them', () => {
  const many = person(Array.from({ length: 40 }, (_, i) => credit(`F${i}`, `${1980 + i}-01-01`, 1000 + i)));
  const films = filmsOf(many, 'camera', '2026-12-25', (f) => f.title === 'F0');
  assert.equal(films.length, 24);
  assert.equal(films[0].title, 'F0');
  assert.equal(films[1].title, 'F17');
});

test('people: the picture takes eight films in a row, with this one among them', () => {
  const films = Array.from({ length: 20 }, (_, i) => i);
  for (const here of [0, 3, 10, 19]) { const eight = around(films, here); assert.equal(eight.length, 8); assert.ok(eight.includes(here)); }
  assert.deepEqual(around([1, 2, 3], 2), [1, 2, 3]);
  assert.deepEqual(around([], 0), []);
});

const meta = { crew: [{ name: 'Joel Coen', job: 'Director' }, { name: 'Joel Coen', job: 'Screenplay' }, { name: 'Ethan Coen', job: 'Director' }, { name: 'Mary Zophres', job: 'Costume Design' }, { name: 'Craig Berkey', job: 'Sound Designer' }] };
test('people: what they are called comes from this film', () => {
  assert.equal(calledOn(meta, 'Joel Coen', 'directing'), 'Director and writer');
  assert.equal(calledOn(meta, 'Ethan Coen', 'directing'), 'Director');
  assert.equal(calledOn(meta, 'Craig Berkey', 'sound'), 'Sound designer');
  assert.equal(calledOn(undefined, 'Anyone', 'sound'), 'Composer');
  assert.equal(calledOn(meta, 'Joel Coen', 'acting'), 'Actor');
});

test('people: names in a line become links, longest first, and the words stay the same', () => {
  const people = [{ name: 'Ann Lee', id: 1 }, { name: 'Ann Lee Jones', id: 2 }];
  const parts = linked('Written by Ann Lee Jones, Bo, and Ann Lee', people);
  assert.deepEqual(parts, ['Written by ', people[1], ', Bo, and ', people[0]]);
  assert.deepEqual(linked('Nobody here', people), ['Nobody here']);
  assert.deepEqual(makers({ ...meta, tmdbId: 1, poster: null, runtime: null, genres: [], ids: { 'Joel Coen': 1223 } }, 'directing'), [{ name: 'Joel Coen', id: 1223 }]);
});

const crew = (names: Record<string, [id: number, job: string]>) => ({ tmdbId: 7, poster: null, runtime: null, genres: [],
  crew: Object.entries(names).map(([name, [, job]]) => ({ name, job })), ids: Object.fromEntries(Object.entries(names).map(([name, [id]]) => [name, id])) });
const by = (id: number, name: string, films: Credit[]): Person => ({ id, name, photo: null, films });
const one = (id: number, year: number, ...works: Credit['works']): Credit => ({ ...credit(`Film ${id}`, `${year}-05-01`, 100, works), tmdbId: id });
const read = (kin: ReturnType<typeof lineageOf>) => kin.map((k) => [k.work, k.who.map((p) => p.name).join('+'), k.films.map((f) => f.credit.tmdbId)]);

test('lineage: all of the director’s films, then only those on the phone by the crew, each named once', () => {
  const meta = crew({ Ann: [1, 'Director'], Bo: [2, 'Director of Photography'], Cy: [3, 'Editor'], Di: [4, 'Sound Designer'] });
  const people = {
    1: by(1, 'Ann', [one(9, 2010, 'directing'), one(7, 2007, 'directing'), one(5, 2001, 'directing')]),
    2: by(2, 'Bo', [one(7, 2007, 'camera'), one(5, 2001, 'camera'), one(20, 2003, 'camera'), one(21, 2004, 'camera')]),
    3: by(3, 'Cy', [one(20, 2003, 'editing'), one(7, 2007, 'editing')]),
    4: by(4, 'Di', [one(30, 2003, 'sound')]),
  };
  const mine = (f: Credit) => [7, 20, 30].includes(f.tmdbId), here = (f: Credit) => f.tmdbId === 7;
  // Cy's film was already named with Bo, and Di is no composer.
  assert.deepEqual(read(lineageOf(meta, people, '2026-12-25', mine, here)), [['directing', 'Ann', [5, 7, 9]], ['camera', 'Bo', [20]]]);
  assert.deepEqual(read(lineageOf(meta, {}, '2026-12-25', mine, here)), []);
  assert.deepEqual(lineageOf(undefined, people, '2026-12-25', mine, here), []);
});

test('lineage: the series in its own place, and none of it again under the director', () => {
  const part = (tmdbId: number, released: string) => ({ title: `Film ${tmdbId}`, year: null, tmdbId, poster: null, released }), here = (f: { tmdbId: number }) => f.tmdbId === 7;
  const meta = { ...crew({ Ann: [1, 'Director'] }), series: [part(9, '2010-05-01'), part(7, '2007-05-01'), part(11, '2028-05-01'), part(12, '')] }, ids = (films: { tmdbId: number }[]) => films.map((f) => f.tmdbId);
  assert.deepEqual(ids(seriesOf(meta, '2026-12-25', here)), [7, 9]); // only what is out
  assert.deepEqual(seriesOf({ ...meta, series: meta.series.slice(1) }, '2026-12-25', here), []); // nothing beside it yet
  assert.deepEqual(seriesOf({ ...meta, series: null }, '2026-12-25', here), []);
  const people = { 1: by(1, 'Ann', [one(5, 2001, 'directing'), one(7, 2007, 'directing'), one(9, 2010, 'directing')]) };
  assert.deepEqual(read(lineageOf(meta, people, '2026-12-25', () => false, here, [7, 9])), [['directing', 'Ann', [5, 7]]]);
  const long = Array.from({ length: 25 }, (_, i) => part(i + 1, `${1970 + i}-01-01`));
  assert.deepEqual(ids(seriesOf({ ...meta, series: long }, '2026-12-25', here)), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});

test('lineage: a first film with nothing around it has none', () => {
  assert.deepEqual(lineageOf(crew({ Ann: [1, 'Director'] }), { 1: by(1, 'Ann', [one(7, 2007, 'directing')]) }, '2026-12-25', () => true, (f) => f.tmdbId === 7), []);
});

test('lineage: two directors share one list, which says when only one of them made a film', () => {
  const meta = crew({ Ann: [1, 'Director'], Bo: [2, 'Director'] });
  const [kin] = lineageOf(meta, { 1: by(1, 'Ann', [one(5, 2001, 'directing'), one(7, 2007, 'directing'), one(9, 2020, 'directing')]), 2: by(2, 'Bo', [one(5, 2001, 'directing'), one(7, 2007, 'directing')]) }, '2026-12-25', () => false, (f) => f.tmdbId === 7);
  assert.deepEqual(kin.films.map((f) => [f.credit.tmdbId, f.by]), [[5, undefined], [7, undefined], [9, ['Ann']]]);
});

test('people: a name takes two lines at most, as even as they can be', () => {
  assert.deepEqual(twoLines('Paul Thomas Anderson'), ['Paul Thomas', 'Anderson']);
  assert.deepEqual(twoLines('Robert De Niro'), ['Robert', 'De Niro']);
  assert.deepEqual(twoLines('Zendaya'), ['Zendaya']);
});

test('people: a page has every kind of work, and none crowds out another', () => {
  const acted = Array.from({ length: 30 }, (_, i): Credit => ({ ...credit(`Acted ${i}`, `${1980 + i}-01-01`, 9000 + i, ['acting']), called: ['Actor'] }));
  const both: Credit = { ...credit('Both', '2015-01-01', 9900, ['directing', 'acting']), called: ['Director', 'Actor'] }, small: Credit = { ...credit('Small', '1994-06-01', 100, ['directing']), called: ['Director'] };
  const films = allOf(person([...acted, both, small]), '2026-12-25', none);
  assert.equal(films.length, 25);
  assert.equal(films.filter((f) => f.title === 'Both').length, 1);
  assert.equal(films.some((f) => f.title === 'Small'), true); // the acting has 24 films with more ratings
  assert.deepEqual(rolesOf(films), ['Actor', 'Director']);
  assert.deepEqual(rolesOf([...films, credit('Kept from before', '2016-01-01', 9000)]), []);
});

test('people: someone has one picture, that of the work they are known for', () => {
  const both = ['directing', 'story'] as Credit['works'];
  const films = [credit('A', '1997-01-01', 10, both), credit('B', '1999-01-01', 10, both), credit('C', '2002-01-01', 10, ['directing'])];
  assert.equal(mainWork({ known: 'story', films }), 'story');
  assert.equal(mainWork({ known: 'acting', films }), 'directing', 'no film of theirs is for that work');
  assert.equal(mainWork({ known: null, films: films.slice(0, 2) }), 'directing', 'as often one as the other');
  assert.equal(mainWork({ films: [] }), null);
  assert.ok(writesToo(films));
  assert.ok(!writesToo(films.slice(1).concat(credit('D', '2007-01-01', 10, ['directing']))));
});

test('people: every film on this phone is shown, however many there are', () => {
  const films = Array.from({ length: 40 }, (_, i) => credit(`Film ${i}`, `${1980 + i}-01-01`, 100 + i)), here = (f: Credit) => f.votes < 130;
  assert.equal(filmsOf(person(films), 'camera', '2026-12-26', here).length, 30);
  assert.equal(filmsOf(person(films), 'camera', '2026-12-26', (f) => f.votes < 110).length, 24);
});

test('lineage: a film says what someone did on it when that was another job', () => {
  const credit = (called: string[]) => ({ title: '', year: 2000, tmdbId: 1, poster: null, works: ['staging' as const], released: '2000-01-01', votes: 1, called });
  assert.equal(otherJob(credit(['Production designer']), 'staging'), null);
  assert.equal(otherJob(credit(['Art director', 'Actor']), 'staging'), 'as art director');
  assert.equal(otherJob(credit(['Director']), 'directing'), null);
});
