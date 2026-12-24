// Opens pack requests as the GitHub App, which can only touch this repository's issues.
import { readRequest, REPO, sameFilm, writeRequest } from '../src/request.ts';

const APP_ID = '6382042';
const MOST_WAITING = 50;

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

export async function requestPack(input: any, pem: string, get: typeof fetch): Promise<{ url: string; already: boolean }> {
  const film = `${input?.title} (${input?.year})`;
  const member = typeof input?.member === 'string' && /^[a-z0-9_]{2,15}$/.test(input.member) ? input.member : null;
  const body = writeRequest(film, String(input?.link), Number(input?.tmdbId) || null, member);
  let wanted;
  try { wanted = readRequest(body); } catch (error) { throw new BadRequest((error as Error).message); }

  const call = async (path: string, token: string, send?: unknown): Promise<any> => {
    const response = await get(`https://api.github.com${path}`, {
      method: send ? 'POST' : 'GET',
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'pack-requests' },
      ...(send ? { body: JSON.stringify(send) } : {}),
    });
    if (!response.ok) throw new Error(`GitHub answered ${response.status} to ${path}`);
    return response.json();
  };
  const app = await appToken(pem);
  const { id } = await call(`/repos/${REPO}/installation`, app);
  const { token } = await call(`/app/installations/${id}/access_tokens`, app, { repositories: [REPO.split('/')[1]], permissions: { issues: 'write' } });

  const waiting: { html_url: string; body: string | null }[] = await call(`/repos/${REPO}/issues?state=open&labels=pack-request&per_page=100`, token);
  const same = waiting.find((issue) => { try { return sameFilm(readRequest(issue.body ?? ''), wanted); } catch { return false; } });
  if (same) return { url: same.html_url, already: true };
  if (waiting.length >= MOST_WAITING) throw new BadRequest('Many requests are already waiting. Try again another day.');
  const issue = await call(`/repos/${REPO}/issues`, token, { title: `Pack request: ${film}`, body, labels: ['pack-request'] });
  return { url: issue.html_url, already: false };
}
