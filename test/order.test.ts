import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lookUp, near } from '../src/find.ts';
import type { Film } from '../src/library.ts';
import { leadOn, sharedNotes } from '../src/order.ts';
import type { Meta } from '../src/tmdb.ts';

const film = (title: string, year = 2000) => ({ id: title, title, year }) as Film;
const meta = (director: string, cast: string[], billed: string[] = []) => ({ cast, billed, crew: [{ name: director, job: 'Director' }], genres: [] }) as unknown as Meta;
const films = ['A', 'B', 'C', 'D', 'E'].map((t) => film(t));
const about = { A: meta('One', ['Ann']), B: meta('Two', ['Bo']), C: meta('One', ['Bo']), D: meta('Three', ['Cy']), E: meta('Four', ['Cy']) };

test('order: it opens on the newest film with a pack, and each film leads to the next', () => {
  const led = leadOn(films, about, () => undefined, (f) => f.id === 'B' || f.id === 'E');
  assert.deepEqual(led.slice(0, 3).map((f) => f.id), ['B', 'C', 'A']);
  assert.deepEqual(led.slice(3).map((f) => f.id).sort(), ['D', 'E']);
  assert.deepEqual(sharedNotes(led, about), [null, 'also starring Bo', 'directed by One too', null, 'starring Cy']);
});

test('order: the same films always give the same order, and every film is in it once', () => {
  const many = Array.from({ length: 120 }, (_, i) => film(`Film ${i}`)), known = Object.fromEntries(many.map((f, i) => [f.id, meta(`Director ${i % 9}`, [`Actor ${i % 14}`, `Actor ${(i * 5) % 14}`])]));
  const colours = (f: Film) => [`#${(((f.title.length * 7919 + Number(f.title.slice(5)) * 104729) % 0xffffff) | 0).toString(16).padStart(6, '0')}`];
  const steps = leadOn(many, known, colours, () => false), again = leadOn(many, known, colours, () => false);
  assert.deepEqual(steps, again);
  assert.equal(new Set(steps.map((f) => f.id)).size, 120);
});

test('order: films nothing is known about yet stay at the end, as they came', () => {
  assert.deepEqual(leadOn([film('X'), ...films, film('Y')], about, () => undefined, () => false).slice(5).map((f) => f.id), ['X', 'Y']);
  assert.deepEqual(leadOn([film('X'), film('Y')], {}, () => undefined, () => true).map((f) => f.id), ['X', 'Y']);
});

test('notes: neighbours who share someone always say so, even the same person again, and small parts count', () => {
  const all = ['Whiplash', 'La La Land', 'Babylon', 'Dog Day Afternoon', 'Serpico', 'Heat'].map((x) => film(x));
  const known = {
    Whiplash: meta('Damien Chazelle', ['Miles Teller']), 'La La Land': meta('Damien Chazelle', ['Ryan Gosling'], ['J.K. Simmons']), Babylon: meta('Damien Chazelle', ['Brad Pitt']),
    'Dog Day Afternoon': meta('Sidney Lumet', ['Al Pacino']), Serpico: meta('Sidney Lumet', ['Al Pacino'], ['Tony Roberts']), Heat: meta('Michael Mann', ['Al Pacino']),
  };
  assert.deepEqual(sharedNotes(all, known), [null, 'also directed by Damien Chazelle', 'directed by Damien Chazelle again', null, 'starring Al Pacino too', 'starring Al Pacino again']);
  const small = { ...known, Whiplash: meta('Damien Chazelle', ['Miles Teller'], ['J.K. Simmons']) };
  assert.equal(sharedNotes(all.slice(0, 2), small)[1], 'also directed by Damien Chazelle');
  assert.equal(sharedNotes([film('X'), film('Y')], { X: meta('P', ['A'], ['Z']), Y: meta('Q', ['B'], ['Z']) })[1], 'also starring Z');
  assert.deepEqual(sharedNotes(all, {}), all.map(() => null)); // nothing is known yet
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
  assert.deepEqual(found('goslin').hits.map((h) => [h.film.title, h.why]), [['Blade Runner 2049', 'Starring Ryan Gosling'], ['Drive', 'Starring Ryan Gosling']]);
  assert.deepEqual(found('goslin').people, ['Ryan Gosling']);
  assert.deepEqual(found('mann').hits.map((h) => h.why), ['Directed by Michael Mann']);
  assert.deepEqual(found('ashley').hits.map((h) => h.film.title), ['Heat']);
  assert.deepEqual(found('  '), { hits: [], people: [] });
  assert.deepEqual(found('zzzzzz').hits, []);
});

test('search: a name that begins with what was typed comes first, and what is on the watchlist before the rest', () => {
  const all = [film('Atlantic City', 1980), film('City Lights', 1931), film('City of God', 2002), film('Sin City', 2005)];
  assert.deepEqual(lookUp(all, {}, 'city', (f) => f.title === 'City of God').hits.map((h) => h.film.title), ['City of God', 'City Lights', 'Atlantic City', 'Sin City']);
  assert.equal(lookUp([film('A God', 1990), film('The Godfather', 1972)], {}, 'godf').hits[0].film.title, 'The Godfather');
});
