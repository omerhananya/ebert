import assert from 'node:assert/strict';
import { createVerify, generateKeyPairSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { readRequest, writeRequest } from '../src/request.ts';
import { answer } from '../worker/index.ts';

const xml = readFileSync(new URL('./fixtures/feed.xml', import.meta.url), 'utf8');

const limit = (success: boolean) => ({ limit: async () => ({ success }) });

function setup(reply: () => Response, allowed = true) {
  const kept = new Map<string, Response>();
  const asked: string[] = [];
  const cache = { match: async (key: any) => kept.get(key)?.clone(), put: async (key: any, value: Response) => { kept.set(key, value); } };
  const get = async (url: any) => { asked.push(String(url)); return reply(); };
  const call = (path: string, method = 'GET') =>
    answer(new Request(`https://api.test${path}`, { method }), { LIMIT: limit(allowed), REQUESTS: limit(allowed), GITHUB_APP_KEY: '' }, { waitUntil() {} }, cache, get as typeof fetch);
  return { call, asked };
}

test('worker: returns a diary, and asks Letterboxd once', async () => {
  const { call, asked } = setup(() => new Response(xml));
  const first = await call('/feed/oh16');
  assert.equal(first.status, 200);
  assert.equal(first.headers.get('access-control-allow-origin'), 'https://omerhananya.github.io');
  assert.equal((await first.json()).entries.length, 10);
  assert.equal((await (await call('/feed/oh16')).json()).entries.length, 10);
  assert.deepEqual(asked, ['https://letterboxd.com/oh16/rss/']);
});

test('worker: only ever asks for a member feed', async () => {
  const { call, asked } = setup(() => new Response(xml));
  for (const path of ['/', '/feed/', '/feed/a', '/feed/../film/x', '/feed/a%2Fb', '/feed/name-with-dash', '/feed/abcdefghijklmnop'])
    assert.equal((await call(path)).status, 404, path);
  assert.equal((await call('/feed/oh16', 'POST')).status, 405);
  assert.deepEqual(asked, []);
});

test('worker: says what went wrong, and does not keep it', async () => {
  assert.equal((await setup(() => new Response('', { status: 404 })).call('/feed/nobody')).status, 404);
  assert.equal((await setup(() => new Response('', { status: 403 })).call('/feed/oh16')).status, 502);
  const { call, asked } = setup(() => new Response('<html>Just a moment</html>'));
  assert.equal((await call('/feed/oh16')).status, 502);
  await call('/feed/oh16');
  assert.equal(asked.length, 2);
  assert.equal((await setup(() => new Response(xml), false).call('/feed/oh16')).status, 429);
});

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const GITHUB_APP_KEY = privateKey.export({ type: 'pkcs8', format: 'pem' }) as string;
const heat = { title: 'Heat', year: 1995, link: 'https://letterboxd.com/tmdb/949/', tmdbId: 949, member: 'oh16' };

function github(waiting: { html_url: string; body: string }[]) {
  const opened: any[] = [];
  const get = async (url: any, init: any) => {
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
      { LIMIT: limit(true), REQUESTS: limit(allowed), GITHUB_APP_KEY }, { waitUntil() {} }, {} as Cache, get as typeof fetch);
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

test('requests: refuses other sites, floods, bad text and a full queue', async () => {
  const { send, opened } = github([]);
  assert.equal((await send(heat, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await send(heat, { allowed: false })).status, 429);
  assert.equal((await send(heat, { method: 'OPTIONS' })).status, 204);
  assert.equal((await send(null)).status, 400);
  assert.equal((await send({ ...heat, title: 'Hi @someone' })).status, 400);
  assert.equal((await send({ ...heat, title: 'x'.repeat(3000) })).status, 400);
  await send({ ...heat, member: '@someone' });
  assert.ok(!opened[0].body.includes('someone'));
  const full = github(Array.from({ length: 50 }, () => ({ html_url: '', body: '' })));
  assert.equal((await full.send(heat)).status, 400);
  assert.equal(full.opened.length, 0);
});
