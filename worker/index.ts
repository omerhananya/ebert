// Three jobs for the app. It reads a member's public Letterboxd diary, because Letterboxd does not let web pages read its feeds.
// And it opens pack requests on GitHub, because the key for that cannot be in a public page. It also brings film details, the people who made them, posters and photos from TMDB, for the same reason, and keeps copies so TMDB is asked less often. Nothing about who asked is stored. A diary is reused for ten minutes, so Letterboxd is asked no more often than that per member and place.
import type { Feed } from '../src/feed.ts';
import { BadRequest, requestPack } from './github.ts';
import { parseFeed } from './parse-feed.ts';
import { details, person, search } from './tmdb.ts';

interface Limit { limit(options: { key: string }): Promise<{ success: boolean }> }
export interface Env { LIMIT: Limit; REQUESTS: Limit; FILMS: Limit; GITHUB_APP_KEY: string; TMDB_KEY: string }
interface Context { waitUntil(work: Promise<unknown>): void }

const APP = 'https://omerhananya.github.io';
const headers = { 'access-control-allow-origin': APP, 'x-content-type-options': 'nosniff' };
const refuse = (status: number, error: string) => Response.json({ error }, { status, headers });

export async function answer(request: Request, env: Env, context: Context, cache: Pick<Cache, 'match' | 'put'>, get: typeof fetch): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname === '/films' || pathname === '/people' || pathname.startsWith('/posters/')) return films(request, env, context, cache, get);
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

const HOUR = 3600;
/** TMDB's terms allow keeping a copy for up to six months. */
const POSTER_KEPT = 90 * 24 * HOUR;

/** Raise this when an answer gains or loses a part, and every saved answer is asked for again. */
const SHAPE = '10';

async function films(request: Request, env: Env, context: Context, cache: Pick<Cache, 'match' | 'put'>, get: typeof fetch): Promise<Response> {
  if (request.method !== 'GET') return refuse(405, 'Only GET works here.');
  const url = new URL(request.url);
  const poster = /^\/posters\/(w154|w342|w780)\/(\w{10,60}\.(?:jpg|png))$/.exec(url.pathname);
  const people = url.pathname === '/people';
  const [text, title, id, year] = ['search', 'title', 'id', 'year'].map((name) => url.searchParams.get(name)?.trim() ?? '');
  const asked: Record<string, string> = poster ? {} : people ? { id } : text ? { search: text.toLowerCase() } : id ? { id } : { title, year };
  if (!poster && ((!people && url.pathname !== '/films') || (people && !id) || (text || title || id).length > 200 || !((!people && (text || title)) || /^[1-9]\d{0,8}$/.test(id)) || !/^(\d{4})?$/.test(year))) return refuse(404, 'Nothing here.');

  // Only what was understood goes into the key, so extra words in a link cannot get past the saved copy.
  const key = new URL(poster ? url.pathname : `${url.pathname}?${new URLSearchParams({ ...asked, shape: SHAPE })}`, request.url).href;
  const saved = await cache.match(key);
  if (saved) return saved;
  const { success } = await env.FILMS.limit({ key: request.headers.get('cf-connecting-ip') ?? 'unknown' });
  if (!success) return refuse(429, 'Too many requests. Try again in a minute.');

  let response: Response;
  try {
    if (poster) {
      const image = await get(`https://image.tmdb.org/t/p/${poster[1]}/${poster[2]}`);
      if (image.status === 404) return refuse(404, 'TMDB has no such poster.');
      // TMDB leaves the type of some large posters out. Then the name says it.
      const type = image.headers.get('content-type') ?? (poster[2].endsWith('.png') ? 'image/png' : 'image/jpeg');
      if (!image.ok || !type.startsWith('image/')) throw new Error(`TMDB answered ${image.status} for a poster`);
      // The phone reads the date to know when its own copy is too old.
      response = new Response(image.body, { headers: { ...headers, 'content-type': type, 'cache-control': `public, max-age=${POSTER_KEPT}`, date: new Date().toUTCString(), 'access-control-expose-headers': 'date' } });
    } else {
      const answer = people ? { person: await person(Number(id), env.TMDB_KEY, get) } : text ? await search(text, env.TMDB_KEY, get) : { film: await details({ title, year: Number(year) || null, tmdbId: Number(id) || null }, env.TMDB_KEY, get) };
      response = Response.json(answer, { headers: { ...headers, 'cache-control': `public, max-age=${24 * HOUR}` } });
    }
  } catch (error) {
    // A network error can name the whole address, and the key can be part of it.
    console.error((error as Error).message.replaceAll(env.TMDB_KEY || '-', 'KEY'));
    return refuse(502, 'TMDB did not answer. Try again later.');
  }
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
