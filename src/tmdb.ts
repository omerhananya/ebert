// Film details and posters from TMDB, through the Worker, which holds the key.
import { API } from './api.ts';
import type { FilmRef } from './library.ts';
import type { Person } from './people.ts';

export interface Meta {
  tmdbId: number;
  poster: string | null;
  /** The film's own poster at TMDB, when `poster` is another one. */
  own?: string;
  /** `poster` is the same picture as `own`, only without its words. */
  twin?: boolean;
  /** Posters without lettering, in TMDB's order. Only in the Worker's answer: the app keeps the one it picks. */
  others?: string[];
  runtime: number | null;
  /** The day it came out, or will. Null when TMDB has none, and left out when these details are from before it was asked for. */
  released?: string | null;
  /** Every film of the series it belongs to, itself among them. Null when it stands alone, and left out when these details are from before it was asked for. */
  series?: Part[] | null;
  genres: string[];
  crew: { name: string; job: string }[];
  /** The three billed first. */
  cast?: string[];
  /** Those billed after them, so that a film can be found by them too. */
  billed?: string[];
  /** TMDB's number for each of these people, by name. */
  ids?: Record<string, number>;
  /** The film's page on each site, or null when none is known. */
  imdb?: string | null;
  tomatoes?: string | null;
  /** YouTube's name for its trailer. */
  trailer?: string | null;
  /** Which version of these details this is. */
  shape?: number;
  /** The day it was asked for. */
  at?: string;
}
export interface Found extends FilmRef {
  tmdbId: number;
  poster: string | null;
  /** The day it came out, where the answer has it. */
  released?: string;
}

/** An answer that never comes would hold up everything after it. In ms. */
const PATIENCE = 25_000;
async function get<T>(query: Record<string, string>): Promise<T> {
  // The app keeps the details itself, so the browser's own copy could only be an older one.
  const response = await fetch(`${API}/films?${new URLSearchParams(query)}`, { cache: 'no-store', signal: AbortSignal.timeout(PATIENCE) });
  if (!response.ok) throw new Error(`The film details could not be read: ${response.status}`);
  return response.json();
}

/** One film of a series. `released` is empty while no day is known. */
export interface Part extends Found { released: string }

/** Someone TMDB finds by name, with up to two of the films they are known for. */
export interface Someone { id: number; name: string; known: string[] }
export async function searchFilms(text: string): Promise<{ films: Found[]; people: Someone[] }> {
  const { films, people = [] } = await get<{ films: Found[]; people?: Someone[] }>({ search: text });
  return { films, people };
}

interface Answer { film: Meta | null }
/** Raise this when the details gain a part or films are matched better, and every film is asked for again. */
export const SHAPE = 10;

/** Letterboxd's export has no TMDB numbers, so the number on a film from there was itself found by title, and is looked up again. Its diary has them, and a film's own link with them. */
export async function fetchMeta(film: FilmRef & { shortLink?: string | null }, sure: boolean): Promise<Meta | null> {
  const byTitle = { title: film.title, ...(film.year && { year: String(film.year) }) };
  const guessed = !sure && !film.filmLink && !!film.shortLink && film.year !== null;
  let found: Meta | null = !film.tmdbId || guessed ? (await get<Answer>(byTitle)).film : null;
  if (!found && film.tmdbId) found = (await get<Answer>({ id: String(film.tmdbId) })).film;
  // A Worker from before this version sends no series, and is asked again another day.
  return found && { ...found, shape: found.series !== undefined ? SHAPE : undefined };
}

export async function fetchPerson(id: number): Promise<Person | null> {
  const response = await fetch(`${API}/people?${new URLSearchParams({ id: String(id) })}`, { cache: 'no-store', signal: AbortSignal.timeout(PATIENCE) });
  if (!response.ok) throw new Error(`The details could not be read: ${response.status}`);
  return (await response.json()).person;
}
/** Someone's films are looked up again after a month, because they make new ones, and when they were kept without what each was for or what they are known for. */
export const isOld = (person: Person, now = new Date()) => !person.at || person.known === undefined || person.films.some((f) => !f.called) || now.getTime() - Date.parse(person.at) > 30 * 24 * 3600 * 1000;

export const posterUrl = (path: string, width: 154 | 342 | 780) => `${API}/posters/w${width}${path}`;

const MONTHS_KEPT = 5;
/** TMDB asks that nothing be kept longer than six months. */
export function isPast(at: string | undefined, now = new Date()): boolean {
  const oldest = new Date(now);
  oldest.setMonth(oldest.getMonth() - MONTHS_KEPT);
  return !at || new Date(at) < oldest;
}
export function isStale(meta: Meta, now = new Date()): boolean {
  // The day of a film that is still to come is often moved, so it is asked for again after two weeks.
  const waits = (meta.released ?? '9999') > now.toISOString() && now.getTime() - Date.parse(meta.at ?? '') > 14 * 24 * 3600 * 1000;
  return meta.shape !== SHAPE || waits || isPast(meta.at, now);
}
