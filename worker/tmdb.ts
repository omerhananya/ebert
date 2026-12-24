// Asks TMDB with the owner's key, which never leaves the Worker.
import { plain, POSTER, type FilmRef } from '../src/library.ts';
import type { Found, Meta } from '../src/tmdb.ts';

const JOBS = [
  'Director', 'Screenplay', 'Writer', 'Editor', 'Director of Photography',
  'Production Design', 'Production Designer', 'Art Direction', 'Set Decoration',
  'Original Music Composer', 'Sound Designer', 'Supervising Sound Editor', 'Sound Re-Recording Mixer', 'Production Sound Mixer',
];
type Result = { id: number; title: string; original_title?: string; release_date?: string; poster_path?: string | null; vote_count?: number };

/**
 * The result with the same title and year. Letterboxd dates a film by its premiere and TMDB often by its release, so a year
 * either side also counts, but only when ten times as many people have rated that film.
 */
export function pickResult(results: Result[], film: FilmRef): number | null {
  const wanted = plain(film.title), named = results.filter((r) => plain(r.title) === wanted || plain(r.original_title ?? '') === wanted);
  if (film.year === null) return named[0]?.id ?? null;
  const known = (r: Result) => {
    const apart = Math.abs(Number(r.release_date?.slice(0, 4) || 0) - film.year!);
    return apart > 1 ? 0 : ((r.vote_count ?? 0) + 1) * (apart ? 1 : 10);
  };
  const best = named.filter(known).sort((a, b) => known(b) - known(a))[0];
  return best?.id ?? null;
}

/** TMDB's search results as films, in TMDB's order. */
export const toFound = (results: Result[]): Found[] =>
  results.map((r) => ({ title: r.title, year: Number(r.release_date?.slice(0, 4)) || null, tmdbId: r.id, poster: r.poster_path ?? null }));

/** Takes either kind of key TMDB gives: the short API key or the long read access token. Null when TMDB has no such film. */
async function ask(path: string, key: string, get: typeof fetch, query: Record<string, string> = {}): Promise<any> {
  const url = new URL(`https://api.themoviedb.org/3/${path}`);
  for (const [name, value] of Object.entries(query)) url.searchParams.set(name, value);
  const short = /^[0-9a-f]{32}$/i.test(key);
  if (short) url.searchParams.set('api_key', key);
  const response = await get(url, short ? {} : { headers: { authorization: `Bearer ${key}` } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`TMDB answered ${response.status}`);
  return response.json();
}

export const search = async (text: string, key: string, get: typeof fetch): Promise<Found[]> =>
  toFound((await ask('search/movie', key, get, { query: text }))?.results ?? []);

/** Posters TMDB marks as having no language, which are those without lettering. Its own order, upright and sharp enough only. */
export async function unlettered(id: number, key: string, get: typeof fetch): Promise<string[]> {
  const { posters = [] } = (await ask(`movie/${id}/images`, key, get, { include_image_language: 'null' })) ?? {};
  return posters
    .filter((p: any) => p.iso_639_1 === null && p.width >= 780 && Math.abs(p.width / p.height - 2 / 3) < 0.03 && POSTER.test(p.file_path))
    .slice(0, 8).map((p: any) => p.file_path);
}

/** The film's own page on Rotten Tomatoes, from Wikidata, since TMDB does not know it. Without an answer the app opens a search. */
async function tomatoes(id: unknown, get: typeof fetch): Promise<string | null> {
  if (typeof id !== 'string' || !/^Q\d+$/.test(id)) return null;
  try {
    const response = await get(`https://www.wikidata.org/w/api.php?action=wbgetclaims&entity=${id}&property=P1258&format=json`, { headers: { 'user-agent': 'film-links/1.0' } });
    const page = (await response.json() as any).claims?.P1258?.[0]?.mainsnak?.datavalue?.value;
    return /^m\/[\w-]+$/.test(page) ? page : null;
  } catch { return null; }
}

export async function details(film: FilmRef, key: string, get: typeof fetch): Promise<Meta | null> {
  const id = film.tmdbId ?? pickResult((await ask('search/movie', key, get, { query: film.title, ...(film.year && { year: String(film.year) }) }))?.results ?? [], film);
  const movie = id && await ask(`movie/${id}`, key, get, { append_to_response: 'credits,external_ids' });
  if (!movie) return null;
  return {
    tmdbId: id,
    poster: movie.poster_path ?? null,
    runtime: movie.runtime || null,
    genres: (movie.genres ?? []).map((g: any) => g.name),
    crew: (movie.credits?.crew ?? []).filter((c: any) => JOBS.includes(c.job)).map((c: any) => ({ name: c.name, job: c.job })),
    cast: (movie.credits?.cast ?? []).slice(0, 3).map((c: any) => c.name), // TMDB lists them in billing order
    imdb: /^tt\d+$/.test(movie.external_ids?.imdb_id) ? movie.external_ids.imdb_id : null,
    tomatoes: await tomatoes(movie.external_ids?.wikidata_id, get),
  };
}
