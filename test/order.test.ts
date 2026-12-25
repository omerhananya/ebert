import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lookUp, near } from '../src/find.ts';
import type { Film } from '../src/library.ts';
import { leadOn } from '../src/order.ts';
import type { Meta } from '../src/tmdb.ts';

const film = (title: string, year = 2000) => ({ id: title, title, year }) as Film;
const meta = (director: string, cast: string[], billed: string[] = []) => ({ cast, billed, crew: [{ name: director, job: 'Director' }], genres: [] }) as unknown as Meta;
const films = ['A', 'B', 'C', 'D', 'E'].map((t) => film(t));
const about = { A: meta('One', ['Ann']), B: meta('Two', ['Bo']), C: meta('One', ['Bo']), D: meta('Three', ['Cy']), E: meta('Four', ['Cy']) };

test('order: it opens on the newest film with a pack, and each film leads to the next', () => {
  const steps = leadOn(films, about, () => undefined, (f) => f.id === 'B' || f.id === 'E');
  assert.deepEqual(steps.slice(0, 3).map((s) => [s.film.id, s.link]), [['B', null], ['C', 'also with Bo'], ['A', 'also directed by One']]);
  assert.deepEqual(steps.slice(3).map((s) => s.film.id).sort(), ['D', 'E']);
  assert.equal(steps[3].link, null);
  assert.equal(steps[4].link, 'also with Cy');
});

test('order: the same films always give the same order, every film is in it once, and nobody leads twice running', () => {
  const many = Array.from({ length: 120 }, (_, i) => film(`Film ${i}`)), known = Object.fromEntries(many.map((f, i) => [f.id, meta(`Director ${i % 9}`, [`Actor ${i % 14}`, `Actor ${(i * 5) % 14}`])]));
  const colours = (f: Film) => [`#${(((f.title.length * 7919 + Number(f.title.slice(5)) * 104729) % 0xffffff) | 0).toString(16).padStart(6, '0')}`];
  const steps = leadOn(many, known, colours, () => false), again = leadOn(many, known, colours, () => false);
  assert.deepEqual(steps, again);
  assert.equal(new Set(steps.map((s) => s.film.id)).size, 120);
  const names = steps.map((s) => s.link?.replace(/^also (with|directed by) /, ''));
  for (let i = 1; i < names.length; i++) assert.ok(!names[i] || names[i] !== names[i - 1], `${i}: ${names[i]}`);
});

test('order: films nothing is known about yet stay at the end, as they came', () => {
  assert.deepEqual(leadOn([film('X'), ...films, film('Y')], about, () => undefined, () => false).slice(5).map((s) => s.film.id), ['X', 'Y']);
  assert.deepEqual(leadOn([film('X'), film('Y')], {}, () => undefined, () => true).map((s) => s.film.id), ['X', 'Y']);
});

test('search: case, accents, and punctuation do not matter, and a slip is forgiven in a longer word', () => {
  assert.equal(near('amelie', 'Amélie'), 0);
  assert.equal(near('love act', 'Love, Actually'), 0);
  assert.equal(near('goslign', 'Ryan Gosling'), 1);
  assert.equal(near('gozling', 'Ryan Gosling'), 1);
  assert.equal(near('hxt', 'Heat'), null);
  assert.equal(near('drive', 'Heat'), null);
});

test('search: films are found by title, director, and actor, with the reason, and a slip counts only when nothing was typed right', () => {
  const all = [film('Heat', 1995), film('Heart', 1987), film('Drive', 2011), film('Blade Runner 2049', 2017)];
  const who = { Heat: meta('Michael Mann', ['Al Pacino'], ['Ashley Judd']), Drive: meta('Nicolas Winding Refn', ['Ryan Gosling']), 'Blade Runner 2049': meta('Denis Villeneuve', ['Ryan Gosling']) };
  const found = (q: string) => lookUp(all, who, q);
  assert.deepEqual(found('heat').hits.map((h) => h.film.title), ['Heat']);
  assert.deepEqual(found('goslin').hits.map((h) => [h.film.title, h.why]), [['Blade Runner 2049', 'With Ryan Gosling'], ['Drive', 'With Ryan Gosling']]);
  assert.deepEqual(found('goslin').people, ['Ryan Gosling']);
  assert.deepEqual(found('mann').hits.map((h) => h.why), ['Directed by Michael Mann']);
  assert.deepEqual(found('ashley').hits.map((h) => h.film.title), ['Heat']);
  assert.deepEqual(found('  '), { hits: [], people: [] });
  assert.deepEqual(found('zzzzzz').hits, []);
});
