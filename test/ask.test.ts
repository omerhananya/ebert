import assert from 'node:assert/strict';
import { test } from 'node:test';
import { another, placeOf, QUESTIONS, questionsFor } from '../src/ask.ts';
import * as lib from '../src/library.ts';
import { PILLARS } from '../src/pack.ts';

test('questions: every pillar and the whole film have some, each with its page', () => {
  for (const about of [...PILLARS.map((p) => [p]), []]) assert.ok(questionsFor('heat-1995', about, []).length >= 3, about.join());
  for (const q of QUESTIONS) { assert.match(q.text, /\?$/); assert.match(placeOf(q), /^Film Art, page \d+$/); }
});

test('questions: the same order every time for a film, another for the next, and those answered last', () => {
  const of = (film: string, answered: string[] = []) => questionsFor(film, ['story'], answered).map((q) => q.id), first = questionsFor('heat-1995', ['story'], []);
  assert.deepEqual(of('heat-1995'), of('heat-1995'));
  assert.ok(new Set(['heat-1995', 'ran-1985', 'jaws-1975', 'alien-1979'].map((f) => of(f).join())).size > 1);
  assert.deepEqual(of('heat-1995', [first[0].text]), [...first.slice(1), first[0]].map((q) => q.id));
});

test('questions: a note about two pillars is asked about either of them, and nothing else', () => {
  const both = questionsFor('heat-1995', ['camera', 'sound'], []);
  assert.deepEqual(new Set(both.map((q) => q.pillar)), new Set(['camera', 'sound']));
  assert.equal(both.length, questionsFor('heat-1995', ['camera'], []).length + questionsFor('heat-1995', ['sound'], []).length);
});

test('questions: another goes through all of them and round again', () => {
  const all = questionsFor('heat-1995', ['sound'], []), seen = [all[0]];
  while (seen.length <= all.length) seen.push(another(all, seen.at(-1)!));
  assert.deepEqual(seen, [...all, all[0]]);
});

test('questions: an answer keeps its question, in the Notebook', () => {
  const library = lib.emptyLibrary(), { id } = lib.addFilm(library.films, { title: 'Heat', year: 1995 });
  library.notes.push({ id: 'n', filmId: id, text: 'The bank.', createdAt: '2026-01-01T00:00:00Z', updatedAt: '', question: 'What do you hear?' });
  assert.equal(lib.wordsOf(library)[0].question, 'What do you hear?');
});
