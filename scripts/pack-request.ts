// Reads a pack request issue. Its text comes from strangers, so only values of the expected shape get through.
import { appendFileSync, existsSync } from 'node:fs';

export interface Request { title: string; year: number; /** Null until Letterboxd is asked which film the TMDB id is. */ slug: string | null; tmdbId: number | null }

/** GitHub writes an issue form as "### Label", a blank line, then the answer. */
export function readRequest(body: string): Request {
  const answers = new Map(body.replaceAll('\r', '').split(/^### /m).slice(1).map((part) => {
    const [label, ...rest] = part.split('\n');
    const answer = rest.join('\n').trim();
    return [label.trim(), answer === '_No response_' ? '' : answer];
  }));
  const film = answers.get('Film')?.match(/^([^\n`<>{}$\\]{1,150}?) \((\d{4})\)$/);
  if (!film) throw new Error('Film should be a title and year, such as There Will Be Blood (2007).');
  const link = answers.get('Letterboxd link')?.match(/^https:\/\/letterboxd\.com\/(?:film\/([a-z0-9-]{1,120})|tmdb\/(\d{1,9}))\/?$/);
  if (!link) throw new Error('The Letterboxd link should be the film\'s own page, such as https://letterboxd.com/film/there-will-be-blood/.');
  const tmdb = answers.get('TMDB id') ?? '';
  if (!/^\d{0,9}$/.test(tmdb)) throw new Error('The TMDB id should be a number.');
  return { title: film[1], year: Number(film[2]), slug: link[1] ?? null, tmdbId: Number(link[2] ?? tmdb) || null };
}

/** Letterboxd sends /tmdb/<id>/ on to the film's page. */
async function findSlug(tmdbId: number): Promise<string> {
  const response = await fetch(`https://letterboxd.com/tmdb/${tmdbId}/`, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(20_000) }).catch(() => null);
  const slug = response?.headers.get('location')?.match(/^(?:https:\/\/letterboxd\.com)?\/film\/([a-z0-9-]{1,120})\/$/)?.[1];
  if (!slug) throw new Error('Letterboxd did not say which film this is. Edit the request to use the film\'s own Letterboxd page.');
  return slug;
}

if (import.meta.main) {
  let request: Request;
  try {
    request = readRequest(process.env.BODY ?? '');
    request.slug ??= await findSlug(request.tmdbId!);
    if (existsSync(new URL(`../packs/${request.slug}.json`, import.meta.url))) throw new Error('This film already has a pack.');
  } catch (error) {
    appendFileSync(process.env.GITHUB_OUTPUT!, `problem=${(error as Error).message}\n`);
    process.exit(0);
  }
  appendFileSync(process.env.GITHUB_OUTPUT!, Object.entries(request).map(([key, value]) => `${key}=${value ?? ''}\n`).join(''));
}
