import assert from 'node:assert/strict';
import { test } from 'node:test';
import { around, calledOn, filmsOf, linked, makers, personPage, readPersonPage, twoLines, type Credit, type Person } from '../src/people.ts';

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

test('people: a name takes two lines at most, as even as they can be', () => {
  assert.deepEqual(twoLines('Paul Thomas Anderson'), ['Paul Thomas', 'Anderson']);
  assert.deepEqual(twoLines('Robert De Niro'), ['Robert', 'De Niro']);
  assert.deepEqual(twoLines('Zendaya'), ['Zendaya']);
});
