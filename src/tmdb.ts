// Film details and posters from TMDB, through the Worker, which holds the key.
import { API } from './feed.ts';
import type { FilmRef } from './library.ts';

export interface Meta {
  tmdbId: number;
  poster: string | null;
  /** Posters without lettering, in TMDB's order. Only in the Worker's answer: the app keeps the one it picks. */
  others?: string[];
  runtime: number | null;
  genres: string[];
  crew: { name: string; job: string }[];
  /** The three billed first. */
  cast?: string[];
  /** The film's page on each site, or null when none is known. */
  imdb?: string | null;
  tomatoes?: string | null;
  /** Which version of these details this is. */
  shape?: number;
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

/** Raise this when the details gain a part or films are matched better, and every film is asked for again. */
const SHAPE = 2;

/** Letterboxd's export has no TMDB numbers, so the number on a film from there was itself found by title, and is looked up again. */
export async function fetchMeta(film: FilmRef & { shortLink?: string | null }, sure: boolean): Promise<Meta | null> {
  const byTitle = { title: film.title, ...(film.year && { year: String(film.year) }) };
  const guessed = !sure && !!(film.filmLink ?? film.shortLink) && film.year !== null;
  let found: Meta | null = !film.tmdbId || guessed ? (await get(byTitle)).film : null;
  if (!found && film.tmdbId) found = (await get({ id: String(film.tmdbId) })).film;
  // A Worker from before this version sends no other posters, and is asked again another day.
  return found && { ...found, shape: found.others ? SHAPE : undefined };
}

export const posterUrl = (path: string, width: 154 | 342 | 780) => `${API}/posters/w${width}${path}`;

const MONTHS_KEPT = 5;
/** TMDB asks that nothing be kept longer than six months. */
export function isStale(meta: Meta, now = new Date()): boolean {
  const oldest = new Date(now);
  oldest.setMonth(oldest.getMonth() - MONTHS_KEPT);
  return !meta.at || meta.shape !== SHAPE || new Date(meta.at) < oldest;
}
