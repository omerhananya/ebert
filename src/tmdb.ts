import { plain, type FilmRef } from './library.ts';

export interface Meta {
  tmdbId: number;
  poster: string | null;
  runtime: number | null;
  crew: { name: string; job: string }[];
}

const JOBS = ['Director', 'Director of Photography', 'Original Music Composer', 'Editor', 'Production Design'];

export class BadKey extends Error {}

/** Takes either kind of key TMDB gives: the short API key or the long read access token. */
async function get(path: string, key: string, query: Record<string, string> = {}): Promise<any> {
  const url = new URL(`https://api.themoviedb.org/3/${path}`);
  for (const [name, value] of Object.entries(query)) url.searchParams.set(name, value);
  const short = /^[0-9a-f]{32}$/i.test(key);
  if (short) url.searchParams.set('api_key', key);
  const response = await fetch(url, short ? {} : { headers: { authorization: `Bearer ${key}` } });
  if (response.status === 401) throw new BadKey('TMDB did not accept this key.');
  if (!response.ok) throw new Error(`TMDB answered ${response.status}.`);
  return response.json();
}

export const testKey = (key: string) => get('configuration', key);

/** The first result with the same title and year, or nothing. */
export function pickResult(results: { id: number; title: string; original_title?: string; release_date?: string }[], film: FilmRef): number | null {
  const wanted = plain(film.title);
  return results.find((r) =>
    (plain(r.title) === wanted || plain(r.original_title ?? '') === wanted) &&
    (film.year === null || r.release_date?.slice(0, 4) === String(film.year)))?.id ?? null;
}

export interface Found extends FilmRef {
  tmdbId: number;
  poster: string | null;
}

/** TMDB's search results as films, in TMDB's order. */
export const toFound = (results: { id: number; title: string; release_date?: string; poster_path?: string | null }[]): Found[] =>
  results.map((r) => ({ title: r.title, year: Number(r.release_date?.slice(0, 4)) || null, tmdbId: r.id, poster: r.poster_path ?? null }));

export const searchFilms = async (text: string, key: string): Promise<Found[]> =>
  toFound((await get('search/movie', key, { query: text })).results ?? []);

export async function fetchMeta(film: FilmRef, key: string): Promise<Meta | null> {
  let id = film.tmdbId ?? null;
  if (!id) {
    const found = await get('search/movie', key, { query: film.title, ...(film.year && { year: String(film.year) }) });
    id = pickResult(found.results ?? [], film);
  }
  if (!id) return null;
  const movie = await get(`movie/${id}`, key, { append_to_response: 'credits' });
  return {
    tmdbId: id,
    poster: movie.poster_path ?? null,
    runtime: movie.runtime || null,
    crew: (movie.credits?.crew ?? []).filter((c: any) => JOBS.includes(c.job)).map((c: any) => ({ name: c.name, job: c.job })),
  };
}
