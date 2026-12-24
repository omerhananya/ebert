// Two jobs for the app. It reads a member's public Letterboxd diary, because Letterboxd does not let web pages read its feeds.
// And it opens pack requests on GitHub, because the key for that cannot be in a public page. Nothing is stored. An answer is reused for ten minutes, so Letterboxd is asked no more often than that per member and place.
import type { Feed } from '../src/feed.ts';
import { BadRequest, requestPack } from './github.ts';
import { parseFeed } from './parse-feed.ts';

interface Limit { limit(options: { key: string }): Promise<{ success: boolean }> }
export interface Env { LIMIT: Limit; REQUESTS: Limit; GITHUB_APP_KEY: string }
interface Context { waitUntil(work: Promise<unknown>): void }

const APP = 'https://omerhananya.github.io';
const headers = { 'access-control-allow-origin': APP, 'x-content-type-options': 'nosniff' };
const refuse = (status: number, error: string) => Response.json({ error }, { status, headers });

export async function answer(request: Request, env: Env, context: Context, cache: Pick<Cache, 'match' | 'put'>, get: typeof fetch): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname === '/requests') return takeRequest(request, env, get);
  const member = /^\/feed\/([a-z0-9_]{2,15})$/.exec(pathname)?.[1];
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

async function takeRequest(request: Request, env: Env, get: typeof fetch): Promise<Response> {
  if (request.headers.get('origin') !== APP) return refuse(403, 'Requests come from Ebert.');
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...headers, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
  if (request.method !== 'POST') return refuse(405, 'Only POST works here.');
  const { success } = await env.REQUESTS.limit({ key: request.headers.get('cf-connecting-ip') ?? 'unknown' });
  if (!success) return refuse(429, 'That is a lot of requests at once. Try again in a minute.');
  const text = await request.text();
  let input: unknown;
  try { if (text.length > 2000) throw new Error(); input = JSON.parse(text); } catch { return refuse(400, 'This request could not be read.'); }
  try {
    return Response.json(await requestPack(input, env.GITHUB_APP_KEY, get), { headers });
  } catch (error) {
    if (error instanceof BadRequest) return refuse(400, error.message);
    console.error((error as Error).message);
    return refuse(502, 'GitHub did not take the request. Try again later.');
  }
}

export default {
  fetch: (request: Request, env: Env, context: Context) =>
    answer(request, env, context, (caches as unknown as { default: Cache }).default, (input, init) => fetch(input, init)),
};
