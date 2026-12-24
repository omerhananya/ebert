import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { answer } from '../worker/index.ts';

const xml = readFileSync(new URL('./fixtures/feed.xml', import.meta.url), 'utf8');

function setup(reply: () => Response, allowed = true) {
  const kept = new Map<string, Response>();
  const asked: string[] = [];
  const cache = { match: async (key: any) => kept.get(key)?.clone(), put: async (key: any, value: Response) => { kept.set(key, value); } };
  const get = async (url: any) => { asked.push(String(url)); return reply(); };
  const call = (path: string, method = 'GET') =>
    answer(new Request(`https://api.test${path}`, { method }), { LIMIT: { limit: async () => ({ success: allowed }) } }, { waitUntil() {} }, cache, get as typeof fetch);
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
