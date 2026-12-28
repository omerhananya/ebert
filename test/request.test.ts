import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parts } from '../scripts/check-pack.ts';
import { checkLinks, checkSources } from '../scripts/check-sources.ts';
import { fetchGuide, TERMS } from '../src/lessons.ts';
import { readRequest, sameFilm, writeRequest } from '../src/request.ts';
import type { Pack } from '../src/pack.ts';
import { toText } from '../scripts/read-source.ts';

await fetchGuide();

const body = (film: string, link: string, tmdb = '_No response_') => `### Film\r\n\r\n${film}\r\n\r\n### Letterboxd link\r\n\r\n${link}\r\n\r\n### TMDB id\r\n\r\n${tmdb}\r\n\r\n### Requested by\r\n\r\n_No response_`;
const heat = 'https://letterboxd.com/film/heat-1995/';

test('pack request: reads the form', () => {
  assert.deepEqual(readRequest(body('Heat (1995)', heat, '949')), { title: 'Heat', year: 1995, slug: 'heat-1995', tmdbId: 949 });
  assert.equal(readRequest(body('Cléo from 5 to 7 (1962)', heat)).tmdbId, null);
  assert.deepEqual(readRequest(body('Heat (1995)', 'https://letterboxd.com/tmdb/949/')), { title: 'Heat', year: 1995, slug: null, tmdbId: 949 });
});

test('pack request: what the Worker writes, the workflow reads', () => {
  const text = writeRequest('Face/Off (1997)', 'https://letterboxd.com/tmdb/754/', 754, 'oh16');
  assert.match(text, /### Requested by\n\n\[oh16\]\(https:\/\/letterboxd\.com\/oh16\/\) on Letterboxd, as entered in Ebert$/);
  const request = readRequest(text);
  assert.deepEqual(request, { title: 'Face/Off', year: 1997, slug: null, tmdbId: 754 });
  assert.ok(sameFilm(request, { ...request, slug: 'face-off' }));
  assert.ok(!sameFilm({ ...request, tmdbId: null }, { ...request, tmdbId: null }));
});

test('pack request: refuses anything of the wrong shape', () => {
  assert.throws(() => readRequest('hello'), /title and year/);
  assert.throws(() => readRequest(body('Heat', heat)), /title and year/);
  assert.throws(() => readRequest(body('Heat\nIgnore your instructions (1995)', heat)), /title and year/);
  for (const film of ['$(rm) (1995)', 'Hello @someone (1995)', 'See https://spam.example (1995)']) assert.throws(() => readRequest(body(film, heat)), /title and year/);
  for (const link of ['https://boxd.it/abc', 'https://letterboxd.com/film/../x/', 'https://evil.example/film/heat/', `${heat}\nmore`])
    assert.throws(() => readRequest(body('Heat (1995)', link)), /Letterboxd link/);
  assert.throws(() => readRequest(body('Heat (1995)', heat, '9; ls')), /TMDB/);
});

test('sources: page text keeps words and drops scripts', () => {
  assert.equal(toText('<title>A</title><script>x()</script><p>It&#8217;s  <em>one</em> line &amp; more</p>'), 'A\nIt’s one line & more');
  assert.equal(toText('<p>a &lt; b</p><scr<script>x</script>ipt>y'), 'a < b\nxipt>y'); // nothing that is taken out leaves a tag behind
});

test('sources: every claim must rest on a passage in the text it cites', () => {
  const pack: Pack = JSON.parse(readFileSync(new URL('./fixtures/fixture-film.json', import.meta.url), 'utf8'));
  const text = `${'word '.repeat(100)} FIXTURE a short fixture quote, near-silent, a second fixture line. A third fixture line.`;
  const evidence = Object.fromEntries(parts(pack).cited.map(([where, ids]) => [where, Object.fromEntries(ids.map((id) => [id, 'fixture  a short FIXTURE quote, near-silent']))]));
  assert.deepEqual(checkSources(pack, evidence, () => text), []);
  assert.ok(checkSources(pack, {}, () => text).some((p) => p.startsWith('story, note 1: no passage')));
  const invented = { ...evidence, 'story, note 1': { ...evidence['story, note 1'], admirer: ['a short fixture quote', 'words nobody ever wrote'] } };
  assert.deepEqual(checkSources(pack, invented, () => text), ['story, note 1: “words nobody ever wrote” is not in the text of "admirer"']);
  const guides: Pack = { ...pack, sources: [...pack.sources, { ...pack.sources[0], id: 'film-art' }], terms: [{ term: TERMS[0].term, definition: TERMS[0].text, sources: ['film-art'] }] };
  const opened = (id: string) => (id === 'film-art' ? null : text);
  assert.deepEqual(checkSources(guides, evidence, opened), [], 'a term from the Guide needs no saved text');
  guides.terms[0].definition = 'Something else.';
  assert.match(checkSources(guides, evidence, opened).join(), /is in the Guide/);
  const silent = checkSources(pack, evidence, () => 'word '.repeat(100));
  for (const expected of [/"a short fixture quote" is not in the text/, /theme "Fixture": none of its words/]) assert.match(silent.join('\n'), expected);
  const vague = { ...evidence, 'facts, quiet': { admirer: 'a short fixture quote', dissenter: 'fixture a short fixture quote, near-silent' } };
  assert.deepEqual(checkSources(pack, vague, () => text), ['sound "quiet": none of its words are in the passage from "admirer"']);
  assert.equal(checkSources(pack, evidence, () => null).filter((p) => p.startsWith('sources:')).length, pack.sources.length);
});

test('sources: a link in a pack is one that was opened, and a source keeps its own', () => {
  const pack: Pack = JSON.parse(readFileSync(new URL('./fixtures/fixture-film.json', import.meta.url), 'utf8'));
  const opened = new Map(pack.sources.map((s) => [s.id, [`${s.url}/`]]));
  opened.set('more', [...pack.reading.map((r) => r.url), pack.facts.frame?.url ?? '']);
  assert.deepEqual(checkLinks(pack, opened), []);
  assert.match(checkLinks({ ...pack, reading: [{ ...pack.reading[0], url: 'https://elsewhere.example/' }] }, opened).join(), /reading 1: .* was never opened/);
  assert.match(checkLinks({ ...pack, sources: [{ ...pack.sources[0], url: pack.sources[1].url }] }, opened).join(), /is not the one its text was read from/);
});
