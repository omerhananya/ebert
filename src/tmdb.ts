// Film details and posters from TMDB, through the Worker, which holds the key.
import { API } from './feed.ts';
import type { FilmRef } from './library.ts';

export interface Meta {
  tmdbId: number;
  poster: string | null;
  runtime: number | null;
  genres: string[];
  crew: { name: string; job: string }[];
  /** The three billed first. Missing on details saved before Ebert asked for it. */
  cast?: string[];
  /** The film's page on each site, or null when none is known. Missing on older details too. */
  imdb?: string | null;
  tomatoes?: string | null;
  /** The day it was asked for. */
  at?: string;
}
export interface Found extends FilmRef {
  tmdbId: number;
  poster: string | null;
}

async function get(query: Record<string, string>): Promise<any> {
  // The app keeps the details itself, so the browser's own copy could only be an older one.
  const response = await fetch(`${API}/films?${new URLSearchParams(query)}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`The film details could not be read: ${response.status}`);
  return response.json();
}

export const searchFilms = async (text: string): Promise<Found[]> => (await get({ search: text })).films;

export const fetchMeta = async (film: FilmRef): Promise<Meta | null> =>
  (await get(film.tmdbId ? { id: String(film.tmdbId) } : { title: film.title, ...(film.year && { year: String(film.year) }) })).film;

export const posterUrl = (path: string, width: 154 | 342 | 780) => `${API}/posters/w${width}${path}`;

const MONTHS_KEPT = 5;
/** TMDB asks that nothing be kept longer than six months, and older versions of the app saved no genres. */
export function isStale(meta: Meta, now = new Date()): boolean {
  const oldest = new Date(now);
  oldest.setMonth(oldest.getMonth() - MONTHS_KEPT);
  return !meta.at || !meta.genres || !meta.cast || meta.tomatoes === undefined || new Date(meta.at) < oldest;
}
