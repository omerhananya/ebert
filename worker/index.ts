// Reads one member's public Letterboxd diary for the app, because Letterboxd does not let web pages read its feeds.
// Nothing is stored. An answer is reused for ten minutes, so Letterboxd is asked no more often than that per member and place.
import type { Feed } from '../src/feed.ts';
import { parseFeed } from './parse-feed.ts';

export interface Env { LIMIT: { limit(options: { key: string }): Promise<{ success: boolean }> } }
interface Context { waitUntil(work: Promise<unknown>): void }

const APP = 'https://omerhananya.github.io';
const headers = { 'access-control-allow-origin': APP, 'x-content-type-options': 'nosniff' };
const refuse = (status: number, error: string) => Response.json({ error }, { status, headers });

export async function answer(request: Request, env: Env, context: Context, cache: Pick<Cache, 'match' | 'put'>, get: typeof fetch): Promise<Response> {
  const member = /^\/feed\/([a-z0-9_]{2,15})$/.exec(new URL(request.url).pathname)?.[1];
  if (!member) return refuse(404, 'Nothing here.');
  if (request.method !== 'GET') return refuse(405, 'Only GET works here.');
  const { success } = await env.LIMIT.limit({ key: request.headers.get('cf-connecting-ip') ?? 'unknown' });
  if (!success) return refuse(429, 'Too many requests. Try again in a minute.');

  const key = new URL(`/feed/${member}`, request.url).href;
  const saved = await cache.match(key);
  if (saved) return saved;

  const page = await get(`https://letterboxd.com/${member}/rss/`, { headers: { 'user-agent': 'feed-sync/1.0' } }).catch(() => null);
  if (page?.status === 404) return refuse(404, 'Letterboxd has no member by that name.');
  if (!page?.ok) return refuse(502, 'Letterboxd did not answer. Try again later.');
  let feed: Feed;
  try { feed = { entries: parseFeed(await page.text()) }; } catch { return refuse(502, 'Letterboxd did not answer with a diary. Try again later.'); }

  const response = Response.json(feed, { headers: { ...headers, 'cache-control': 'public, max-age=600' } });
  context.waitUntil(cache.put(key, response.clone()));
  return response;
}

export default {
  fetch: (request: Request, env: Env, context: Context) =>
    answer(request, env, context, (caches as unknown as { default: Cache }).default, (input, init) => fetch(input, init)),
};
