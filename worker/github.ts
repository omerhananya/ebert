// Opens pack requests as the GitHub App, which can only touch this repository's issues.
import { plain } from '../src/library.ts';
import { readRequest, REPO, sameFilm, writeRequest } from '../src/request.ts';

const APP_ID = '6382042';
const MOST_WAITING = 50, MOST_A_DAY = 10; // for everyone together

const base64url = (data: ArrayBuffer | string) =>
  btoa(typeof data === 'string' ? data : String.fromCharCode(...new Uint8Array(data))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

/** Proof that this is the app, good for a few minutes. */
async function appToken(pem: string): Promise<string> {
  const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
  const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const key = await crypto.subtle.importKey('pkcs8', der, algorithm, false, ['sign']);
  const now = Math.floor(Date.now() / 1000);
  const text = `${base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${base64url(JSON.stringify({ iss: APP_ID, iat: now - 60, exp: now + 300 }))}`;
  return `${text}.${base64url(await crypto.subtle.sign(algorithm, key, new TextEncoder().encode(text)))}`;
}

export class BadRequest extends Error {}

/** The film's own page when the link names the film, and otherwise the one Letterboxd keeps for its number. */
function linkTo(film: { title: string; tmdbId: number }, link: unknown): string {
  const slug = /^https:\/\/letterboxd\.com\/film\/([a-z0-9-]{1,120})\/?$/.exec(String(link))?.[1], name = plain(film.title).replaceAll(' ', '-');
  return slug && (slug === name || (slug.startsWith(`${name}-`) && /^[\d-]+$/.test(slug.slice(name.length)))) ? `https://letterboxd.com/film/${slug}/` : `https://letterboxd.com/tmdb/${film.tmdbId}/`;
}

/** `input` is a film TMDB knows, with what the app sent beside it. */
export async function requestPack(input: { title: string; year: number; tmdbId: number; link?: unknown; member?: unknown }, pem: string, get: typeof fetch): Promise<{ url: string; already: boolean }> {
  const film = `${input.title} (${input.year})`;
  const member = typeof input.member === 'string' && /^[a-z0-9_]{2,15}$/.test(input.member) ? input.member : null;
  const body = writeRequest(film, linkTo(input, input.link), input.tmdbId, member);
  let wanted;
  try { wanted = readRequest(body); } catch (error) { throw new BadRequest((error as Error).message); }

  const call = async <T>(path: string, token: string, send?: unknown): Promise<T> => {
    const response = await get(`https://api.github.com${path}`, {
      method: send ? 'POST' : 'GET',
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'pack-requests' },
      ...(send ? { body: JSON.stringify(send) } : {}),
    });
    if (!response.ok) throw new Error(`GitHub answered ${response.status} to ${path}`);
    return response.json();
  };
  const app = await appToken(pem);
  const { id } = await call<{ id: number }>(`/repos/${REPO}/installation`, app);
  const { token } = await call<{ token: string }>(`/app/installations/${id}/access_tokens`, app, { repositories: [REPO.split('/')[1]], permissions: { issues: 'write' } });

  const waiting = await call<{ html_url: string; body: string | null; created_at: string; user?: { type: string } }[]>(`/repos/${REPO}/issues?state=open&labels=pack-request&per_page=100`, token);
  const same = waiting.find((issue) => { try { return sameFilm(readRequest(issue.body ?? ''), wanted); } catch { return false; } });
  if (same) return { url: same.html_url, already: true };
  // Anyone on GitHub can open one by hand. Those wait too, but never use up what the app may send.
  const sent = waiting.filter((issue) => issue.user?.type === 'Bot');
  if (sent.length >= MOST_WAITING) throw new BadRequest('Many requests are already waiting. Try again another day.');
  if (sent.filter((issue) => Date.now() - Date.parse(issue.created_at) < 24 * 3600 * 1000).length >= MOST_A_DAY) throw new BadRequest('Many requests came in today. Try again tomorrow.');
  const issue = await call<{ html_url: string }>(`/repos/${REPO}/issues`, token, { title: `Pack request: ${film}`, body, labels: ['pack-request'] });
  return { url: issue.html_url, already: false };
}
