// Asks TMDB with the owner's key, which never leaves the Worker.
import { plain, type FilmRef } from '../src/library.ts';
import { DEPARTMENTS, JOBS, type Credit, type Person, type Work } from '../src/people.ts';
import type { Found, Meta, Part, Someone } from '../src/tmdb.ts';

// What TMDB answers, as far as it is used. Any part of it can be missing.
type Result = { id: number; title: string; original_title?: string; release_date?: string; poster_path?: string | null; vote_count?: number };
interface Results { results?: Result[] }
interface Namesakes { results?: { id: number; name: string; known_for?: { media_type?: string; title?: string }[] }[] }
interface Series { parts?: Result[] }
type Role = { id: number; name: string };
type Video = { site?: string; type?: string; key?: string; official?: boolean; published_at?: string };
type Days = { release_date?: string; release_dates?: { results?: { release_dates?: { type?: number; release_date?: string }[] }[] } };
interface Movie extends Result, Days {
  release_date?: string; runtime?: number; belongs_to_collection?: { id?: number } | null; genres?: { name: string }[];
  credits?: { crew?: (Role & { job: string })[]; cast?: Role[] }; images?: { posters?: { file_path: string }[] }; videos?: { results?: Video[] };
  external_ids?: { imdb_id?: string | null; wikidata_id?: string | null };
}
interface Human { name: string; profile_path?: string | null; known_for_department?: string; movie_credits?: { crew?: (Result & { job: string })[]; cast?: (Result & { character?: string })[] } }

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
async function ask<T>(path: string, key: string, get: typeof fetch, query: Record<string, string> = {}): Promise<T | null> {
  const url = new URL(`https://api.themoviedb.org/3/${path}`);
  for (const [name, value] of Object.entries(query)) url.searchParams.set(name, value);
  const short = /^[0-9a-f]{32}$/i.test(key);
  if (short) url.searchParams.set('api_key', key);
  const response = await get(url, short ? {} : { headers: { authorization: `Bearer ${key}` } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`TMDB answered ${response.status}`);
  return response.json();
}

export async function search(text: string, key: string, get: typeof fetch): Promise<{ films: Found[]; people: Someone[] }> {
  const [films, people] = await Promise.all([ask<Results>('search/movie', key, get, { query: text }), ask<Namesakes>('search/person', key, get, { query: text })]);
  return {
    films: toFound(films?.results ?? []).map((film, i) => ({ ...film, released: films!.results![i].release_date ?? '' })),
    // Only people TMDB knows for a film, which leaves out namesakes and people from television.
    people: (people?.results ?? []).map((p): Someone => ({ id: p.id, name: p.name, known: (p.known_for ?? []).filter((f) => f.media_type === 'movie' && f.title).map((f) => f.title!).slice(0, 2) }))
      .filter((p) => p.known.length).slice(0, 3),
  };
}

/** The film's own page on Rotten Tomatoes, from Wikidata, since TMDB does not know it. Without an answer the app opens a search. */
async function tomatoes(id: unknown, get: typeof fetch): Promise<string | null> {
  if (typeof id !== 'string' || !/^Q\d+$/.test(id)) return null;
  try {
    const response = await get(`https://www.wikidata.org/w/api.php?action=wbgetclaims&entity=${id}&property=P1258&format=json`, { headers: { 'user-agent': 'film-links/1.0' } });
    const page = (await response.json() as { claims?: { P1258?: { mainsnak?: { datavalue?: { value?: string } } }[] } }).claims?.P1258?.[0]?.mainsnak?.datavalue?.value ?? '';
    return /^m\/[\w-]+$/.test(page) ? page : null;
  } catch { return null; }
}

/** The film's trailer on YouTube: an official one before any other, and then the first that came out. */
export function trailer(videos: Video[]): string | null {
  const all = videos.filter((v) => v.site === 'YouTube' && v.type === 'Trailer' && /^[\w-]{11}$/.test(v.key ?? ''));
  return all.sort((a, b) => Number(b.official ?? false) - Number(a.official ?? false) || (a.published_at ?? '').localeCompare(b.published_at ?? ''))[0]?.key ?? null;
}

/** A film by its name and number as TMDB has them. Its year stays when it is one off, because Letterboxd goes by the premiere. */
export async function named(film: FilmRef, key: string, get: typeof fetch): Promise<{ title: string; year: number; tmdbId: number; released: string | null } | null> {
  const id = film.tmdbId ?? (plain(film.title) ? pickResult((await ask<Results>('search/movie', key, get, { query: film.title, ...(film.year && { year: String(film.year) }) }))?.results ?? [], film) : null);
  const movie = id ? await ask<Movie>(`movie/${id}`, key, get, { append_to_response: 'release_dates' }) : null;
  const year = Number(movie?.release_date?.slice(0, 4));
  return movie?.title && year ? { title: movie.title, year: film.year && Math.abs(film.year - year) === 1 ? film.year : year, tmdbId: movie.id, released: released(movie) } : null;
}

/** The day a film came out anywhere: in a cinema, at home, or on television. TMDB marks a premiere at a festival as 1, and that alone lets nobody watch it. Without such a day it is TMDB's own, and null when none is set. */
export function released(movie: Days): string | null {
  const days = (movie.release_dates?.results ?? []).flatMap((place) => place.release_dates ?? []).filter((d) => d.type !== 1 && d.release_date).map((d) => d.release_date!.slice(0, 10)).sort();
  const day = days[0] ?? movie.release_date?.slice(0, 10);
  return day && /^\d{4}-\d\d-\d\d$/.test(day) ? day : null;
}

/** The films of a series as TMDB keeps them. Null for one film alone. */
async function series(id: unknown, key: string, get: typeof fetch): Promise<Part[] | null> {
  const parts = (Number.isInteger(id) && (await ask<Series>(`collection/${id}`, key, get))?.parts) || [];
  return parts.length > 1 ? toFound(parts).map((film, i) => ({ ...film, released: parts[i].release_date ?? '' })) : null;
}

export async function details(film: FilmRef, key: string, get: typeof fetch): Promise<Meta | null> {
  const id = film.tmdbId ?? pickResult((await ask<Results>('search/movie', key, get, { query: film.title, ...(film.year && { year: String(film.year) }) }))?.results ?? [], film);
  const movie = id ? await ask<Movie>(`movie/${id}`, key, get, { append_to_response: 'credits,external_ids,images,videos,release_dates', include_image_language: 'null' }) : null;
  if (!id || !movie) return null;
  const crew = (movie.credits?.crew ?? []).filter((c) => Object.hasOwn(JOBS, c.job));
  const [cast, billed] = [[0, 3], [3, 12]].map(([from, to]) => (movie.credits?.cast ?? []).slice(from, to)); // TMDB lists them in billing order
  return {
    tmdbId: id,
    poster: movie.poster_path ?? null,
    others: (movie.images?.posters ?? []).map((p) => p.file_path).filter((path) => path !== movie.poster_path).slice(0, 20),
    runtime: movie.runtime || null,
    released: released(movie),
    series: await series(movie.belongs_to_collection?.id, key, get),
    genres: (movie.genres ?? []).map((g) => g.name),
    crew: crew.map((c) => ({ name: c.name, job: c.job })),
    cast: cast.map((c) => c.name),
    billed: billed.map((c) => c.name),
    ids: Object.fromEntries([...crew, ...cast].filter((c) => c.id).map((c) => [c.name, c.id])),
    imdb: /^tt\d+$/.exec(movie.external_ids?.imdb_id ?? '')?.[0] ?? null,
    trailer: trailer(movie.videos?.results ?? []),
    tomatoes: await tomatoes(movie.external_ids?.wikidata_id, get),
  };
}

const NOT_ACTED = /\b(self|himself|herself|themselves|uncredited|archive footage)\b/i;

/** Someone who makes films: their photo, and every film they are credited on for work the app shows. */
export async function person(id: number, key: string, get: typeof fetch): Promise<Person | null> {
  const found = await ask<Human>(`person/${id}`, key, get, { append_to_response: 'movie_credits' });
  if (!found) return null;
  const films = new Map<number, Credit>();
  const add = (credit: Result, work: Work, called: string) => {
    const film: Credit = films.get(credit.id) ?? { ...toFound([credit])[0], works: [], called: [], released: credit.release_date ?? '', votes: credit.vote_count ?? 0 };
    if (!film.works.includes(work)) film.works.push(work);
    if (!film.called!.includes(called)) film.called!.push(called);
    films.set(credit.id, film);
  };
  for (const c of found.movie_credits?.crew ?? []) if (Object.hasOwn(JOBS, c.job)) add(c, JOBS[c.job].work, JOBS[c.job].called);
  for (const c of found.movie_credits?.cast ?? []) if (!NOT_ACTED.test(c.character ?? '')) add(c, 'acting', 'Actor');
  return { id, name: found.name, photo: found.profile_path ?? null, known: found.known_for_department && Object.hasOwn(DEPARTMENTS, found.known_for_department) ? DEPARTMENTS[found.known_for_department] : null, films: [...films.values()] };
}
