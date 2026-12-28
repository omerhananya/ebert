import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createVerify, generateKeyPairSync } from 'node:crypto';
import { test } from 'node:test';
import { readRequest, writeRequest } from '../src/request.ts';
import { answer } from '../worker/index.ts';
import { released } from '../worker/tmdb.ts';

const KEY = '0123456789abcdef0123456789abcdef';
const limit = (success: boolean) => ({ limit: async () => ({ success }) });

function setup(reply: (url: string) => Response, allowed = true) {
  const kept = new Map<string, Response>();
  const asked: string[] = [];
  const cache = { match: async (key: any) => kept.get(key)?.clone(), put: async (key: any, value: Response) => { kept.set(key, value); } };
  const get = async (url: any) => { asked.push(String(url)); return reply(String(url)); };
  const call = (path: string, method = 'GET') =>
    answer(new Request(`https://api.test${path}`, { method }), { DIARIES: limit(allowed), REQUESTS: limit(allowed), FILMS: limit(allowed), POSTERS: limit(allowed), GITHUB_APP_KEY: '', TMDB_KEY: KEY }, { waitUntil() {} }, cache, get as typeof fetch);
  return { call, asked };
}

test('worker: answers nothing it was not made for', async () => {
  const { call, asked } = setup(() => new Response('x'));
  for (const path of ['/', '/feed/oh16', '/films/', '/people', '/posters/w999/abcdefghij12.jpg', '/posters/w342/../../x.jpg']) assert.equal((await call(path)).status, 404, path);
  assert.deepEqual(asked, []);
});

const xml = readFileSync(new URL('./fixtures/feed.xml', import.meta.url), 'utf8');

test('diary: is returned, and Letterboxd is asked once', async () => {
  const { call, asked } = setup(() => new Response(xml));
  const first = await call('/diary/oh16');
  assert.equal(first.status, 200);
  assert.equal(first.headers.get('access-control-allow-origin'), 'https://omerhananya.github.io');
  assert.equal((await first.json()).entries.length, 10);
  assert.equal((await (await call('/diary/oh16')).json()).entries.length, 10);
  assert.deepEqual(asked, ['https://letterboxd.com/oh16/rss/']);
});

test('diary: only a member name leads to Letterboxd', async () => {
  const { call, asked } = setup(() => new Response(xml));
  for (const path of ['/diary/', '/diary/a', '/diary/../film/x', '/diary/a%2Fb', '/diary/name-with-dash', '/diary/abcdefghijklmnop']) assert.equal((await call(path)).status, 404, path);
  assert.equal((await call('/diary/oh16', 'POST')).status, 405);
  assert.deepEqual(asked, []);
});

test('diary: says what went wrong, and does not keep it', async () => {
  assert.equal((await setup(() => new Response('', { status: 404 })).call('/diary/nobody')).status, 404);
  assert.equal((await setup(() => new Response('', { status: 403 })).call('/diary/oh16')).status, 502);
  const { call, asked } = setup(() => new Response('<html>Just a moment</html>'));
  assert.equal((await call('/diary/oh16')).status, 502);
  await call('/diary/oh16');
  assert.equal(asked.length, 2);
  assert.equal((await setup(() => new Response(xml), false).call('/diary/oh16')).status, 429);
});

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const GITHUB_APP_KEY = privateKey.export({ type: 'pkcs8', format: 'pem' }) as string;
const heat = { title: 'Heat', year: 1995, link: 'https://letterboxd.com/tmdb/949/', tmdbId: 949, member: 'oh16' };

function github(waiting: { html_url: string; body: string; created_at?: string; user?: { type: string } }[]) {
  const opened: any[] = [], soon = (days: number) => new Date(Date.now() + days * 86400e3).toISOString().slice(0, 10);
  const get = async (url: any, init: any) => {
    if (new URL(String(url)).origin === 'https://api.themoviedb.org') return String(url).includes('/movie/949') ? Response.json({ id: 949, title: 'Heat', release_date: '1995-12-15' }) : String(url).includes('/movie/950') ? Response.json({ id: 950, title: 'Later', release_date: soon(-9), release_dates: { results: [{ release_dates: [{ type: 1, release_date: soon(-9) }, { type: 3, release_date: soon(9) }] }] } }) : String(url).includes('/search/') ? Response.json({ results: [] }) : new Response('', { status: 404 });
    const path = String(url).replace('https://api.github.com', '');
    const token = init.headers.authorization.slice(7);
    if (path.endsWith('/installation') || path.endsWith('/access_tokens')) {
      const [head, claims, signature] = token.split('.');
      assert.ok(createVerify('RSA-SHA256').update(`${head}.${claims}`).verify(publicKey, signature, 'base64url'));
      assert.equal(JSON.parse(Buffer.from(claims, 'base64url').toString()).iss, '6382042');
      if (path.endsWith('/installation')) return Response.json({ id: 7 });
      assert.deepEqual(JSON.parse(init.body), { repositories: ['ebert'], permissions: { issues: 'write' } });
      return Response.json({ token: 'short' });
    }
    assert.equal(token, 'short');
    if (init.method === 'GET') return Response.json(waiting);
    opened.push(JSON.parse(init.body));
    return Response.json({ html_url: 'https://github.com/new' });
  };
  const send = (body: unknown, { origin = 'https://omerhananya.github.io', method = 'POST', allowed = true } = {}) =>
    answer(new Request('https://api.test/requests', { method, headers: { origin }, ...(method === 'POST' && { body: JSON.stringify(body) }) }),
      { DIARIES: limit(allowed), REQUESTS: limit(allowed), FILMS: limit(allowed), POSTERS: limit(allowed), GITHUB_APP_KEY, TMDB_KEY: KEY }, { waitUntil() {} }, {} as Cache, get as typeof fetch);
  return { send, opened };
}

test('requests: opens an issue the workflow can read', async () => {
  const { send, opened } = github([]);
  assert.deepEqual(await (await send(heat)).json(), { url: 'https://github.com/new', already: false });
  assert.equal(opened[0].title, 'Pack request: Heat (1995)');
  assert.deepEqual(opened[0].labels, ['pack-request']);
  assert.equal(readRequest(opened[0].body).tmdbId, 949);
  assert.match(opened[0].body, /letterboxd\.com\/oh16\//);
});

test('requests: a film already asked for is not asked for twice', async () => {
  const { send, opened } = github([{ html_url: 'https://github.com/old', body: writeRequest('Heat (1995)', 'https://letterboxd.com/film/heat-1995/', 949, null) }]);
  assert.deepEqual(await (await send(heat)).json(), { url: 'https://github.com/old', already: true });
  assert.equal(opened.length, 0);
});

test('requests: a film that is not out yet is not asked for, even after a festival', async () => {
  const { send, opened } = github([]), answer = await send({ ...heat, title: 'Later', tmdbId: 950 });
  assert.equal(answer.status, 400);
  assert.deepEqual(await answer.json(), { error: 'This film is not out yet.' });
  assert.equal(opened.length, 0);
});

test('requests: a stranger cannot choose the words', async () => {
  const { send, opened } = github([]);
  await send({ ...heat, title: 'Buy now at my shop', year: 1995, link: 'https://letterboxd.com/film/you-are-all-fools/' });
  assert.equal(opened[0].title, 'Pack request: Heat (1995)');
  assert.doesNotMatch(opened[0].body, /shop|fools/);
  await send({ ...heat, link: 'https://letterboxd.com/film/heat-1995/' });
  assert.match(opened[1].body, /film\/heat-1995\//);
  // A day's worth for everyone together.
  const today = (type: string) => github(Array.from({ length: 10 }, () => ({ html_url: '', body: '', created_at: new Date().toISOString(), user: { type } })));
  const busy = today('Bot'), byHand = today('User');
  assert.equal((await busy.send(heat)).status, 400);
  assert.equal(busy.opened.length, 0);
  // Those opened by hand on GitHub cannot keep the app from sending one.
  assert.equal((await byHand.send(heat)).status, 200);
});

test('requests: refuses other sites, floods, bad text and a full queue', async () => {
  const { send, opened } = github([]);
  assert.equal((await send(heat, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await send(heat, { allowed: false })).status, 429);
  assert.equal((await send(heat, { method: 'OPTIONS' })).status, 204);
  assert.equal((await send(null)).status, 400);
  assert.equal((await send({ ...heat, title: 'Hi @someone', tmdbId: null })).status, 400);
  assert.equal((await send({ ...heat, tmdbId: 5 })).status, 400);
  assert.equal((await send({ ...heat, title: 'x'.repeat(3000) })).status, 400);
  await send({ ...heat, member: '@someone' });
  assert.ok(!opened[0].body.includes('someone'));
  const full = github(Array.from({ length: 50 }, () => ({ html_url: '', body: '', user: { type: 'Bot' } })));
  assert.equal((await full.send(heat)).status, 400);
  assert.equal(full.opened.length, 0);
});

const movie = { poster_path: '/abcdefghij12.jpg', images: { posters: [{ file_path: '/plain1.jpg' }, { file_path: '/abcdefghij12.jpg' }, { file_path: '/plain2.jpg' }] }, runtime: 170, release_date: '1995-12-15', genres: [{ id: 80, name: 'Crime' }], external_ids: { imdb_id: 'tt0113277', wikidata_id: 'Q42198' }, videos: { results: [{ site: 'YouTube', type: 'Teaser', key: 'aaaaaaaaaaa', official: true }, { site: 'YouTube', type: 'Trailer', key: 'bbbbbbbbbbb', official: true, published_at: '2017-05-01' }, { site: 'YouTube', type: 'Trailer', key: 'ccccccccccc', official: false, published_at: '2008-01-01' }, { site: 'YouTube', type: 'Trailer', key: 'ddddddddddd', official: true, published_at: '2012-01-01' }, { site: 'YouTube', type: 'Trailer', key: '"><script>', official: true, published_at: '2001-01-01' }, { site: 'Vimeo', type: 'Trailer', key: 'eeeeeeeeeee', official: true, published_at: '2001-01-01' }] }, credits: { cast: ['Al Pacino', 'Robert De Niro', 'Val Kilmer', 'Jon Voight'].map((name) => ({ name })), crew: [{ id: 638, name: 'Michael Mann', job: 'Director' }, { id: 5, name: 'Someone', job: 'Driver' }] } };
const tmdb = (url: string) => Response.json(new URL(url).hostname === 'www.wikidata.org' ? { claims: { P1258: [{ mainsnak: { datavalue: { value: 'm/heat_1995' } } }] } } : url.includes('/search/person') ? { results: [{ id: 638, name: 'Michael Mann', known_for: [{ media_type: 'movie', title: 'Heat' }, { media_type: 'tv', name: 'Miami Vice' }] }, { id: 7, name: 'Michael Mann', known_for: [] }] } : url.includes('/search/') ? { results: [{ id: 949, title: 'Heat', release_date: '1995-12-15', poster_path: '/abcdefghij12.jpg' }] } : movie);

test('worker: finds a film and its details, asks TMDB once, and never shows the key', async () => {
  const { call, asked } = setup(tmdb);
  const response = await call('/films?title=Heat&year=1995');
  const text = await response.text();
  assert.deepEqual(JSON.parse(text).film, { tmdbId: 949, poster: '/abcdefghij12.jpg', others: ['/plain1.jpg', '/plain2.jpg'], runtime: 170, released: '1995-12-15', series: null, genres: ['Crime'], crew: [{ name: 'Michael Mann', job: 'Director' }], cast: ['Al Pacino', 'Robert De Niro', 'Val Kilmer'], billed: ['Jon Voight'], ids: { 'Michael Mann': 638 }, imdb: 'tt0113277', trailer: 'ddddddddddd', tomatoes: 'm/heat_1995' });
  assert.ok(!text.includes(KEY) && ![...response.headers.values()].some((v) => v.includes(KEY)));
  await call('/films?title=Heat&year=1995&again=1');
  assert.equal(asked.length, 3);
  assert.ok(!asked[2].includes(KEY)); // Wikidata is never sent it
  const searched = await (await call('/films?search=heat')).json();
  assert.deepEqual([searched.films[0].tmdbId, searched.films[0].released], [949, '1995-12-15']);
  assert.deepEqual(searched.people, [{ id: 638, name: 'Michael Mann', known: ['Heat'] }]); // not a namesake without a film
  assert.equal((await (await call('/films?title=Nothing&year=1995')).json()).film, null);
});

test('worker: a film is out from its first day anywhere but at a festival', () => {
  const on = (...days: [number, string][]) => ({ release_date: '2026-09-02', release_dates: { results: days.map(([type, day]) => ({ release_dates: [{ type, release_date: `${day}T00:00:00.000Z` }] })) } });
  assert.equal(released(on([1, '2026-09-02'], [3, '2027-02-05'], [4, '2027-01-20'])), '2027-01-20');
  assert.equal(released(on([1, '2026-09-02'])), '2026-09-02');
  assert.equal(released({ release_date: '' }), null);
  assert.equal(released({}), null);
});

test('worker: a film of a series comes with all of them', async () => {
  const parts = [{ id: 949, title: 'Heat', release_date: '1995-12-15', poster_path: null }, { id: 950, title: 'Heat 2' }];
  const { call } = setup((url) => (url.includes('/collection/12') ? Response.json({ parts }) : url.includes('/movie/') ? Response.json({ ...movie, belongs_to_collection: { id: 12 } }) : tmdb(url)));
  const { film } = await (await call('/films?id=949')).json();
  assert.deepEqual(film.series, [{ title: 'Heat', year: 1995, tmdbId: 949, poster: null, released: '1995-12-15' }, { title: 'Heat 2', year: null, tmdbId: 950, poster: null, released: '' }]);
});

test('worker: a film still has its details when Wikidata fails or gives an odd answer', async () => {
  for (const reply of [() => { throw new Error('down'); }, () => new Response('busy', { status: 429 }), () => Response.json({ claims: { P1258: [{ mainsnak: { datavalue: { value: '//elsewhere.example' } } }] } })]) {
    const { call } = setup((url) => (new URL(url).hostname === 'www.wikidata.org' ? reply() : tmdb(url)));
    const { film } = await (await call('/films?id=949')).json();
    assert.equal(film.tomatoes, null);
    assert.equal(film.imdb, 'tt0113277');
  }
});

test('worker: brings posters, only from TMDB, and keeps them', async () => {
  const { call, asked } = setup(() => new Response('picture', { headers: { 'content-type': 'image/jpeg', 'set-cookie': 'a=b' } }));
  const response = await call('/posters/w342/abcdefghij12.jpg');
  assert.equal(await response.text(), 'picture');
  assert.equal(response.headers.get('set-cookie'), null);
  assert.ok(Date.parse(response.headers.get('date')!));
  await call('/posters/w342/abcdefghij12.jpg');
  assert.deepEqual(asked, ['https://image.tmdb.org/t/p/w342/abcdefghij12.jpg']);
  for (const path of ['/posters/w9999/abcdefghij12.jpg', '/posters/w342/../../x.jpg', '/posters/w342/abcdefghij12.svg', '/posters/w342/a%2Fb.jpg', '/films', '/films?id=1/../2', '/films?id=0', '/films?title=Heat&year=95', `/films?search=${'a'.repeat(201)}`])
    assert.equal((await call(path)).status, 404, path);
  assert.equal((await call('/films?id=949', 'POST')).status, 405);
  assert.equal(asked.length, 1);
});

test('worker: a poster whose type TMDB leaves out is still brought', async () => {
  const { call } = setup(() => new Response(new Uint8Array([255, 216]))); // bytes alone have no type
  for (const [name, type] of [['abcdefghij12.jpg', 'image/jpeg'], ['abcdefghij12.png', 'image/png']]) {
    const response = await call(`/posters/w780/${name}`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), type);
  }
});

test('worker: a failure at TMDB is not kept, and the key stays out of the log', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const { call, asked } = setup((url) => { throw new Error(`could not reach ${url}`); });
  assert.equal((await call('/films?id=949')).status, 502);
  assert.ok(!String(log.mock.calls[0].arguments[0]).includes(KEY));
  assert.equal((await call('/films?id=949')).status, 502);
  assert.equal(asked.length, 2);
  assert.equal((await setup(() => new Response('<html>', { headers: { 'content-type': 'text/html' } })).call('/posters/w342/abcdefghij12.jpg')).status, 502);
  assert.equal((await setup(tmdb, false).call('/films?id=949')).status, 429);
});

test('worker: finds someone and their films, asks TMDB once, and never shows the key', async () => {
  const film = (id: number, title: string, more: object) => ({ id, title, release_date: '1995-12-15', poster_path: null, vote_count: 7, ...more });
  const { call, asked } = setup(() => Response.json({ id: 638, name: 'Michael Mann', profile_path: '/face.jpg', known_for_department: 'Directing', biography: 'Long', movie_credits: {
    crew: [film(949, 'Heat', { job: 'Director' }), film(949, 'Heat', { job: 'Screenplay' }), film(1, 'Other', { job: 'Driver' })],
    cast: [film(2, 'A Documentary', { character: 'Self' }), film(3, 'A Part', { character: 'Guard' })],
  } }));
  const text = await (await call('/people?id=638')).text();
  assert.deepEqual(JSON.parse(text).person, { id: 638, name: 'Michael Mann', photo: '/face.jpg', known: 'directing', films: [
    { title: 'Heat', year: 1995, tmdbId: 949, poster: null, works: ['directing', 'story'], called: ['Director', 'Writer'], released: '1995-12-15', votes: 7 },
    { title: 'A Part', year: 1995, tmdbId: 3, poster: null, works: ['acting'], called: ['Actor'], released: '1995-12-15', votes: 7 },
  ] });
  assert.ok(!text.includes(KEY));
  await call('/people?id=638&more=1');
  assert.equal(asked.length, 1);
  for (const path of ['/people', '/people?id=', '/people?id=abc', '/people?search=mann', '/people?id=1/../2', '/people?title=Heat']) assert.equal((await call(path)).status, 404, path);
  assert.equal(asked.length, 1);
});
