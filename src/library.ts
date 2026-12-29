// Omer's film library: pure functions over plain data. Each rule is described in docs/RULES.md.
import type { Choices } from './chosen.ts';
import type { FeedEntry } from './feed.ts';
import { PILLARS, type Pack, type Pillar } from './pack.ts';
import type { Meta } from './tmdb.ts';

export interface Film {
  id: string;
  title: string;
  year: number | null;
  filmLink: string | null;
  tmdbId: number | null;
  /** Short boxd.it link to the film, from the export. */
  shortLink: string | null;
  /** In the export's watched file. */
  seen: boolean;
  /** Day he marked it watched here. */
  markedWatched: string | null;
  /** The moment he did, which only decides the order of one day. */
  markedAt?: string;
  /** From the export's ratings file. */
  rating: number | null;
  /** Given here, from 0.5 to 5. It counts before any from Letterboxd. Null when it was taken away. */
  score?: number | null;
  /** When that was given or taken away. */
  scoredAt?: string;
}

export interface Viewing {
  filmId: string;
  date: string | null;
  /** The moment it was logged on Letterboxd or marked here, which only decides the order of one day. */
  logged?: string;
  rating: number | null;
  liked: boolean;
  rewatch: boolean;
  review: string | null;
  feedId: string | null;
  entryLink: string | null;
  /** The diary link from the export. */
  exportLink: string | null;
}

export interface Note {
  id: string;
  filmId: string;
  text: string;
  createdAt: string;
  updatedAt: string;
  /** When it was written, if that was during the film or right after it. */
  moment?: 'during' | 'after';
  /** For a moment kept while the film ran: how many seconds in. It may have no words. */
  at?: number;
  /** When the film of that evening was begun, which holds its moments together. Those from before there were pauses have none. */
  evening?: string;
  /** What it is about. Without any, it is about the whole film. */
  pillars?: Pillar[];
  /** The same in notes from when there could only be one. */
  pillar?: Pillar;
  /** The question it answers, as it was asked. */
  question?: string;
  /** Impressions of the whole film. */
  review?: boolean;
  /** Where the words come from, when they are someone else's: a line he kept from something he read. */
  from?: Source;
}
export interface Source { title: string; author: string; outlet: string; url: string }
/** What he has said of something to read. */
export type Mark = 'later' | 'read';

/** Everything personal, and all of it goes in the backup. */
export interface Library {
  films: Film[];
  viewings: Viewing[];
  /** Newest first. `here` marks a film added in Ebert that is not known to be on Letterboxd yet. */
  /** `tonight` while a film is on it only because it was chosen for tonight. */
  watchlist: { filmId: string; added: string; here?: boolean; tonight?: boolean }[];
  notes: Note[];
  /** Unsaved text, by film. */
  unsaved: Record<string, string>;
  /** What he marked to read later or as read, by link. */
  marks: Record<string, Mark>;
  pinned: string | null;
  /** The film that is running now. `from` is when it would have begun had it never been paused, `began` when it did if it was, and `paused` since when it stands still. */
  sitting: { filmId: string; from: string; began?: string; paused?: string } | null;
  lastImport: string | null;
  lastBackup: string | null;
}

export const emptyLibrary = (): Library => ({
  films: [], viewings: [], watchlist: [], notes: [], unsaved: {}, marks: {}, pinned: null, sitting: null, lastImport: null, lastBackup: null,
});

export interface FilmRef {
  title: string;
  year: number | null;
  filmLink?: string | null;
  tmdbId?: number | null;
}

export const plain = (text: string) =>
  text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Film link first, then TMDB id, then title and year. */
export function findFilm(films: Film[], ref: FilmRef): Film | undefined {
  const differs = (a: unknown, b: unknown) => a != null && b != null && a !== b;
  const title = plain(ref.title);
  return (
    (ref.filmLink ? films.find((f) => f.filmLink === ref.filmLink) : undefined) ??
    (ref.tmdbId ? films.find((f) => f.tmdbId === ref.tmdbId && !differs(f.filmLink, ref.filmLink)) : undefined) ??
    films.find((f) => plain(f.title) === title && f.year === ref.year && !differs(f.filmLink, ref.filmLink) && !differs(f.tmdbId, ref.tmdbId))
  );
}

/** The film's name in an id made below, or nothing where the id has none. */
export const nameIn = (id: string) => { const name = plain(id.replace(/-(\d{4}|undated)(-\d{1,2})?$/, '')); return name === 'film' ? '' : name; };

const idFor = (ref: FilmRef) => `${plain(ref.title).replaceAll(' ', '-') || 'film'}-${ref.year ?? 'undated'}`;

/** Finds the film or adds it, and fills in any link or id it lacked. Changes `films`. */
export function addFilm(films: Film[], ref: FilmRef): Film {
  const known = findFilm(films, ref);
  if (known) {
    known.filmLink ??= ref.filmLink ?? null;
    known.tmdbId ??= ref.tmdbId ?? null;
    return known;
  }
  const base = idFor(ref);
  let id = base;
  for (let n = 2; films.some((f) => f.id === id); n++) id = `${base}-${n}`;
  const film: Film = {
    id, title: ref.title, year: ref.year, filmLink: ref.filmLink ?? null, tmdbId: ref.tmdbId ?? null,
    shortLink: null, seen: false, markedWatched: null, rating: null,
  };
  films.push(film);
  return film;
}

/**
 * Brings in the latest of a Letterboxd diary. An entry that is known, from here or from the export, is brought up to date and never doubled.
 * A film chosen for tonight is done once an entry for it is new and from `since` or later. The same library comes back when there is nothing new.
 */
export function mergeDiary(before: Library, entries: FeedEntry[], since: string): Library {
  const library = copy(before);
  for (const e of [...entries].reverse()) { // oldest first, as they happened
    const same = findFilm(library.films, e) ?? (e.tmdbId ? library.films.find((f) => f.shortLink && !f.filmLink && plain(f.title) === plain(e.title) && f.year === e.year) : undefined);
    // The diary says which film it is. A number found by its title was a guess.
    if (same && e.tmdbId && (!same.filmLink || same.filmLink === e.filmLink)) same.tmdbId = e.tmdbId;
    const { id: filmId } = addFilm(library.films, e);
    const said = { filmId, date: e.watchedDate, rating: e.rating, liked: e.liked, rewatch: e.rewatch, review: e.review, feedId: e.id, entryLink: e.link, ...(e.logged ? { logged: e.logged } : {}) };
    const known = library.viewings.find((v) => v.feedId === e.id) ?? library.viewings.find((v) => !v.feedId && v.filmId === filmId && v.date === e.watchedDate);
    if (known) { Object.assign(known, said); continue; }
    library.viewings.push({ ...said, exportLink: null });
    if ((e.watchedDate ?? '') >= since) moveOn(library, filmId);
  }
  return JSON.stringify(library) === JSON.stringify(before) ? before : library;
}

const copy = (library: Library): Library => structuredClone(library);

export interface ExportRow extends FilmRef {
  link: string;
  added: string;
}
export interface ExportViewing extends ExportRow {
  date: string | null;
  rating: number | null;
  rewatch: boolean;
  review: string | null;
}
export interface LetterboxdExport {
  watchlist: ExportRow[];
  watched: ExportRow[];
  ratings: (ExportRow & { rating: number | null })[];
  liked: ExportRow[];
  diary: ExportViewing[];
  reviews: ExportViewing[];
}

/** Safe to repeat: updates what it knows, adds what it does not, and never touches notes. What was put right on Letterboxd is put right here. */
export function mergeExport(before: Library, data: LetterboxdExport, today: string): Library {
  const library = copy(before);
  const byLink = new Map<string, Film>(), byName = new Map<string, Film[]>(), nameOf = (of: FilmRef) => `${plain(of.title)} ${of.year}`;
  const note = (film: Film) => {
    if (film.shortLink) byLink.set(film.shortLink, film);
    const named = byName.get(nameOf(film));
    if (!named) byName.set(nameOf(film), [film]); else if (!named.includes(film)) named.push(film);
  };
  library.films.forEach(note);
  const add = (row: ExportRow): Film => {
    let id = idFor(row);
    for (let n = 2; ids.has(id); n++) id = `${idFor(row)}-${n}`;
    ids.add(id);
    const film: Film = { id, title: row.title, year: row.year, filmLink: row.filmLink ?? null, tmdbId: row.tmdbId ?? null, shortLink: null, seen: false, markedWatched: null, rating: null };
    library.films.push(film);
    note(film);
    return film;
  };
  const ids = new Set(library.films.map((f) => f.id));
  /** The film a row's link leads to. Two films can have one title and one year, and then only their links tell them apart. */
  const film = (row: ExportRow) => {
    const known = byLink.get(row.link);
    if (known) {
      // It can have been given another title or year there since.
      if (known.title !== row.title || known.year !== row.year) { known.title = row.title; known.year = row.year; note(known); }
      return known;
    }
    const found = byName.get(nameOf(row))?.find((f) => !f.shortLink) ?? add(row);
    found.shortLink = row.link;
    note(found);
    return found;
  };

  library.watchlist = data.watchlist
    .map((row): Library['watchlist'][number] => ({ filmId: film(row).id, added: row.added }))
    .reverse();
  const listed = new Set(library.watchlist.map((w) => w.filmId));
  library.watchlist = [...before.watchlist.filter((w) => w.here && !listed.has(w.filmId)), ...library.watchlist]
    .sort((a, b) => b.added.localeCompare(a.added));
  for (const row of data.watched) film(row).seen = true;
  for (const row of data.ratings) film(row).rating = row.rating;
  const liked = new Set(data.liked.map((row) => film(row).id));

  // Diary and review links point at the viewing, not the film. A review is written about a viewing in the diary, so the two are one row.
  const rows = new Map<string, ExportViewing>();
  for (const row of [...data.diary, ...data.reviews]) rows.set(row.link, { ...row, date: row.date ?? rows.get(row.link)?.date ?? null, review: row.review ?? rows.get(row.link)?.review ?? null });
  const byId = new Map(library.films.map((f) => [f.id, f])), byEntry = new Map(library.viewings.flatMap((v) => (v.exportLink ? [[v.exportLink, v] as const] : [])));
  const loose = library.viewings.filter((v) => !v.exportLink);
  for (const row of rows.values()) {
    const named = byName.get(nameOf(row)), entry = byEntry.get(row.link);
    // The row has no link to its film. Of two with one name, the one that has been watched is meant.
    const { id } = byId.get(entry?.filmId ?? '') ?? named?.find((f) => f.seen) ?? named?.[0] ?? add(row);
    const known = entry ?? loose.find((v) => !v.exportLink && v.filmId === id && v.date === row.date);
    if (known) Object.assign(known, { exportLink: row.link, date: row.date, rating: row.rating, rewatch: row.rewatch, review: row.review });
    else {
      library.viewings.push({
        filmId: id, date: row.date, rating: row.rating, liked: liked.has(id), rewatch: row.rewatch, review: row.review,
        feedId: null, entryLink: null, exportLink: row.link,
      });
    }
  }
  library.lastImport = today;
  return library;
}

export function viewingsOf(library: Library, filmId: string): Viewing[] {
  return library.viewings.filter((v) => v.filmId === filmId).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}

/** The last day a film was seen, wherever that was written down. */
export const lastSeen = (library: Library, film: Film): string | null => [viewingsOf(library, film.id)[0]?.date, film.markedWatched].filter((day) => !!day).sort().at(-1) ?? null;
/** The scores of the times before the last one, newest first. */
export const scoredBefore = (library: Library, film: Film) =>
  viewingsOf(library, film.id).filter((v): v is Viewing & { date: string; rating: number } => !!v.date && v.rating !== null && v.date < lastSeen(library, film)!);

export function isWatched(library: Library, film: Film): boolean {
  return film.seen || !!film.markedWatched || library.viewings.some((v) => v.filmId === film.id);
}

export function ratingOf(library: Library, film: Film): number | null {
  if (film.score !== undefined) return film.score;
  return viewingsOf(library, film.id).find((v) => v.rating !== null)?.rating ?? film.rating;
}
/** The score given here. Null takes it away, also one from Letterboxd. Changes `library`. */
export function rate(library: Library, filmId: string, score: number | null, now = new Date().toISOString()) { Object.assign(library.films.find((f) => f.id === filmId)!, { score, scoredAt: now }); }
/** A score as it is said: 4½. */
export const stars = (rating: number) => `${Math.floor(rating) || ''}${rating % 1 ? '½' : ''}`;

export type Packs = Map<string, Pack>;

/** Chooses a film for tonight. Whoever does that wants to see it, so it goes on the watchlist too, and stays there when another is chosen. Changes `library`. */
export function choose(library: Library, filmId: string, today: string) {
  if (library.pinned === filmId) return;
  for (const entry of library.watchlist) delete entry.tonight;
  library.pinned = filmId;
  const film = library.films.find((f) => f.id === filmId);
  if (!film || isWatched(library, film) || listedAs(library, film)) return;
  addToWatchlist(library, filmId, today);
  library.watchlist[0].tonight = true;
}
/** Takes the film off tonight. That may have been a slip of the finger, so it leaves the watchlist as well if only that had put it there. Changes `library`. */
export function unchoose(library: Library) {
  library.watchlist = library.watchlist.filter((w) => !(w.tonight && w.filmId === library.pinned));
  library.pinned = null;
}
/** Once the film for tonight has been watched, tonight is open again. Changes `library`. */
export function moveOn(library: Library, done: string) {
  if (library.pinned === done) library.pinned = null;
}
export const tonight = (library: Library): Film | undefined => library.films.find((f) => f.id === library.pinned);

const SAME_EVENING = 6 * 3600, NEXT_EVENING = 48 * 3600; // seconds a film can run, and stay paused
const secondsIn = (from: string, now: string) => Math.max(0, Math.floor((Date.parse(now) - Date.parse(from)) / 1000));
/** How many seconds of the film have run. It stands still while it is paused. */
export const playedOf = ({ from, paused }: NonNullable<Library['sitting']>, now: string) => secondsIn(from, paused ?? now);
/** Whether this film is still running or paused, so that opening it again goes on with it. */
export const isRunning = (library: Library, filmId: string, now: string) => {
  const s = library.sitting;
  return s?.filmId === filmId && playedOf(s, now) < SAME_EVENING && (!s.paused || secondsIn(s.paused, now) < NEXT_EVENING);
};
/** Pauses the film, or lets it go on from where it was. Changes `library`. */
export function pause(library: Library, filmId: string, now: string) {
  begin(library, filmId, now);
  const s = library.sitting!;
  if (!s.paused) { s.paused = now; return; }
  s.began ??= s.from;
  s.from = new Date(Date.parse(s.from) + Math.max(0, Date.parse(now) - Date.parse(s.paused))).toISOString();
  delete s.paused;
}
/** The film begins, unless it is running already. Changes `library`. */
export function begin(library: Library, filmId: string, now: string) { if (!isRunning(library, filmId, now)) library.sitting = { filmId, from: now }; }
/** Keeps the moment something struck the reader. Changes `library`. */
export function keepMoment(library: Library, filmId: string, id: string, now: string) {
  if (library.sitting?.filmId !== filmId) begin(library, filmId, now); // a film can be longer than an evening
  library.notes.push({ id, filmId, text: '', createdAt: now, updatedAt: now, moment: 'during', at: playedOf(library.sitting!, now), evening: library.sitting!.began ?? library.sitting!.from });
}
/** When the film of a moment's evening was begun. Without a pause that follows from the moment itself. */
const began = (n: { createdAt: string; at: number; evening?: string }) => (n.evening ? Date.parse(n.evening) : Date.parse(n.createdAt) - n.at * 1000);
/** The moments kept while this film runs, or else the last time it ran, in the order of the film. */
export function momentsOf(library: Library, filmId: string, now = new Date().toISOString()): (Note & { at: number })[] {
  const kept = library.notes.filter((n): n is Note & { at: number } => n.filmId === filmId && n.at !== undefined);
  const of = (from: number) => kept.filter((n) => Math.abs(began(n) - from) < 1500), sitting = library.sitting?.filmId === filmId ? Date.parse(library.sitting.began ?? library.sitting.from) : null;
  // One that was opened, left, and has no moments does not hide those of the evening before it.
  const here = sitting !== null && (isRunning(library, filmId, now) || of(sitting).length > 0);
  return of(here ? sitting : Math.max(...kept.map(began))).sort((a, b) => a.at - b.at || a.createdAt.localeCompare(b.createdAt)); // whole seconds are kept, so a beginning can be one off
}
/** Before each moment, how many whole minutes a pause there can have lasted. */
export const gapsOf = (kept: { at: number }[]) => kept.map((n, i) => Math.floor((n.at - (kept[i - 1]?.at ?? 0)) / 60));
/** For a pause nobody told the app of: this moment of the latest evening and all after it come so much earlier in the film, though never before the one they follow. Less than nothing takes that back. Changes `library`. */
export function pausedBefore(library: Library, filmId: string, id: string, seconds: number, now = new Date().toISOString()) {
  const kept = momentsOf(library, filmId, now), i = kept.findIndex((n) => n.id === id);
  if (i < 0) return;
  const less = Math.min(seconds, kept[i].at - (kept[i - 1]?.at ?? 0)), evening = new Date(began(kept[0])).toISOString();
  if (isRunning(library, filmId, now)) { const s = library.sitting!; s.began ??= s.from; s.from = new Date(Date.parse(s.from) + less * 1000).toISOString(); }
  kept.forEach((n, at) => { n.evening = evening; if (at >= i) { n.at -= less; n.updatedAt = now; } });
}
/** Whether a film this long can be over by now. An unknown length says nothing. */
export const canBeOver = (library: Library, minutes: number | null, now: string) => !!library.sitting && !!minutes && playedOf(library.sitting, now) > minutes * 60 * 0.85;
/** The film has been watched to its end. The day it was seen before is kept as a viewing, with the score it had then. Changes `library`. */
export function finish(library: Library, filmId: string, day: string, now = new Date().toISOString()) {
  const film = library.films.find((f) => f.id === filmId)!, before = film.markedWatched;
  const last = viewingsOf(library, filmId)[0];
  const there = library.viewings.find((v) => v.filmId === filmId && v.date === before);
  if (before && before !== day && there) there.rating = ratingOf(library, film); // Letterboxd has that evening already
  else if (before && before !== day) library.viewings.push({ filmId, date: before, rating: ratingOf(library, film), liked: false, rewatch: false, review: null, feedId: null, entryLink: null, exportLink: null, ...(film.markedAt ? { logged: film.markedAt } : {}) });
  else if (!before && last && last.date !== day && film.score !== undefined) last.rating = film.score;
  Object.assign(film, { markedWatched: day, markedAt: now });
  if (library.sitting?.filmId === filmId) library.sitting = null;
  moveOn(library, filmId);
}
/** How far into a film, in hours and minutes. */
export const clockOf = (seconds: number) => `${Math.floor(seconds / 3600)}:${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}`;


const watchedSince = (library: Library, film: Film, added: string) =>
  (film.markedWatched ?? '') >= added || library.viewings.some((v) => v.filmId === film.id && (v.date ?? '') >= added);

/** Where a film stands: from Letterboxd, added here and still to be sent, or not on the list. */
/** What a film's bead says: full once it has been seen, half full on the watchlist, and open otherwise. */
export type Stands = 'full' | 'half' | '';
export const standsAs = (library: Library, film?: Film): Stands => (!film ? '' : isWatched(library, film) ? 'full' : listedAs(library, film) ? 'half' : '');

export function listedAs(library: Library, film: Film): 'letterboxd' | 'here' | null {
  const entry = library.watchlist.find((w) => w.filmId === film.id);
  if (!entry || watchedSince(library, film, entry.added)) return null;
  return entry.here ? 'here' : 'letterboxd';
}

/** Changes `library`. */
export function addToWatchlist(library: Library, filmId: string, today: string) {
  library.watchlist = [{ filmId, added: today, here: true }, ...library.watchlist.filter((w) => w.filmId !== filmId)];
}

/** The watchlist, films with a pack first. While it has fewer films than Tonight holds, films it does not have but that have a pack fill it up, after its own. */
export function watchlist(library: Library, packs: Packs, asked: Asked = {}, wanted: (film: Film) => boolean = () => true): Film[] {
  const listed = library.watchlist.flatMap(({ filmId, added }) => {
    const film = library.films.find((f) => f.id === filmId);
    return film && !watchedSince(library, film, added) && wanted(film) ? [film] : [];
  });
  const others = library.films.filter((f) => packs.has(f.id) && !isWatched(library, f) && !listed.includes(f) && wanted(f));
  const own = [...listed, ...others.filter((f) => f.id in asked)];
  return [...own.filter((f) => packs.has(f.id)), ...own.filter((f) => !packs.has(f.id)), ...others.filter((f) => !(f.id in asked)).slice(0, Math.max(0, TONIGHT - own.length))];
}

/** The films on Tonight's shelf, from left to right: all but the one that is shown large. When that one leaves the shelf, the film that was large takes its place, and no other moves. */
export function standing(row: string[], films: string[], shown: string): string[] {
  const come = films.filter((id) => id !== shown && !row.includes(id));
  return [...row.flatMap((id) => (id !== shown && films.includes(id) ? id : come.splice(0, 1))), ...come];
}

/** How many films Tonight holds: one large, the others on the shelf. */
export const TONIGHT = 7;
/** The packs asked for from this phone, by film. */
export type Asked = Record<string, string>;

/** The visit to the app at which a film last stood on Tonight, by film. */
export type Turns = Record<string, number>;

/** Whether a film can be watched by a day. With only a year it counts from the end of that year, and with neither not at all. */
export const isOut = (film: Film, released: string | null | undefined, day: string) => (released ?? (film.year ? `${film.year}-12-31` : '9999')) <= day;

/** `out` is false for a film that cannot be watched yet, and `paint` how much of each colour is on its poster. */
type Details = (film: Film) => { director?: string; runtime?: number | null; out?: boolean; paint?: number[] };

/** Up to three films to suggest from `left`, each for one plain reason. Fewer when there is no reason for more. */
export function picks(library: Library, left: Film[], details: Details): Film[] {
  left = [...left];
  const chosen: Film[] = [];
  const take = (film: Film | undefined) => {
    if (!film || chosen.length === 3) return;
    chosen.push(film);
    left.splice(left.indexOf(film), 1);
  };
  const last = watchedLatest(library).find((w) => w.date)?.film;
  // A pack writes two directors with "and", and TMDB's are a list, so they are compared one by one.
  const directors = (film: Film) => details(film).director?.split(/, and |, | and /) ?? [], made = last ? directors(last) : [];
  const same = left.find((f) => directors(f).some((name) => made.includes(name)));
  if (same) take(same);
  else if (last?.year) take(left.find((f) => f.year === last.year));
  const short = left.filter((f) => details(f).runtime).sort((a, b) => details(a).runtime! - details(b).runtime!);
  if (short.length > 1) take(short[0]);
  const oldest = [...library.watchlist].sort((a, b) => a.added.localeCompare(b.added)).map((w) => left.find((f) => f.id === w.filmId)).filter((f) => !!f);
  if (oldest.length > 1) take(oldest[0]);
  return chosen;
}

/** The films of `from` that bring the most colour to those that are there, best first. More of a colour that is there already counts for less than a new one. Where nothing is known of their posters, they stay in their order. */
export function colourful(there: Film[], from: Film[], many: number, paint: (film: Film) => number[] | undefined): Film[] {
  const sum: number[] = [], left = [...from], out: Film[] = [];
  const add = (film: Film) => paint(film)?.forEach((part, i) => { sum[i] = (sum[i] ?? 0) + part; });
  const brings = (film: Film) => (paint(film) ?? []).reduce((all, part, i) => all + Math.sqrt((sum[i] ?? 0) + part) - Math.sqrt(sum[i] ?? 0), 0);
  there.forEach(add);
  while (left.length && out.length < many) {
    const gains = left.map(brings), [film] = left.splice(gains.indexOf(Math.max(...gains)), 1);
    out.push(film);
    add(film);
  }
  return out;
}

/** The films on Tonight, the large one first: the film he chose, the one the last evening `led` to, the suggestions, then those of the watchlist that bring the most colour. A film just taken off tonight goes last.
 * One that is not out yet is here only if he chose it.
 * `turns` has the visit at which a film last stood here. Those that have waited longest come first, so that each visit brings others. `stood` are the films of this visit so far, which stay. */
export function evening(library: Library, packs: Packs, details: Details, passed: ReadonlySet<string> = new Set(), asked: Asked = {}, led?: string, turns: Turns = {}, stood: string[] = []): Film[] {
  const chosen = library.films.filter((f) => f.id === library.pinned), all = watchlist(library, packs, asked, (f) => details(f).out !== false).filter((f) => !chosen.includes(f));
  const turn = (f: Film) => turns[f.id] ?? 0, last = Math.max(0, ...Object.values(turns));
  const left = all.filter((f) => !passed.has(f.id)).sort((a, b) => turn(a) - turn(b));
  // Suggestions come from what the person put there, and only without any of that from the packs that fill it up.
  const own = left.filter((f) => f.id in asked || listedAs(library, f));
  const from = own.length ? own : left, waited = from.filter((f) => turn(f) === turn(from[0]));
  const first = [...chosen, ...left.filter((f) => f.id === led && (!last || turn(f) < last)), ...stood.flatMap((id) => left.find((f) => f.id === id) ?? [])];
  const reasoned = [...new Set([...first, ...(stood.length ? [] : picks(library, waited, details))])], others = left.filter((f) => !reasoned.includes(f));
  // Colour chooses among the half that has waited longest. Whoever it passes over stays there, and in time comes as the shortest or the one waiting longest.
  const half = others.slice(0, Math.max(TONIGHT, Math.ceil(left.length / 2)));
  const paint = (f: Film) => details(f).paint, seven = [...new Set([...reasoned, ...colourful(reasoned, half, TONIGHT - reasoned.length, paint), ...all])].slice(0, TONIGHT);
  // The first is shown large, so without a film that has to be first it is the most colourful of them.
  return first.length ? seven : [...new Set([...colourful([], seven.filter((f) => !passed.has(f.id)), 1, paint), ...seven])];
}

/** Names or words in a sentence: "A and B", or "A, B, and C". */
export const listed = (words: string[]) => new Intl.ListFormat('en-US').format(words);

const byTitle = (a: Film, b: Film) => a.title.localeCompare(b.title, 'en');
/** What a list can be sorted by, and what its two ways are called. Before anyone chooses, each film on the watchlist leads to the next; see order.ts. */
export type Sorts = Record<string, [string, string] | null>;
export const WATCHLIST_SORTS: Sorts = { 'Packs first': null, Added: ['Newest first', 'Oldest first'], 'Release year': ['Newest first', 'Oldest first'], Title: ['A to Z', 'Z to A'] };
export const WATCHED_SORTS: Sorts = { Date: ['Latest first', 'Earliest first'], Rating: ['Highest first', 'Lowest first'] };
const BACK = ', turned around';
/** An order as it is saved: what it goes by, and whether it is turned around. Nothing, or an order there no longer is, means the list's own. */
export function orderOf(sorts: Sorts, saved = ''): { by: string; back: boolean } {
  const back = saved.endsWith(BACK), by = back ? saved.slice(0, -BACK.length) : saved;
  return Object.hasOwn(sorts, by) ? { by, back } : { by: '', back: false };
}
/** What a touch on one of them makes of the order: first its own way, then turned around, then the list's own order again. */
export function turnTo(sorts: Sorts, { by, back }: { by: string; back: boolean }, name: string): string {
  return by !== name ? name : !back && sorts[name] ? name + BACK : '';
}

export function sortWatchlist(library: Library, packs: Packs, sort = '', asked: Asked = {}): Film[] {
  const films = watchlist(library, packs, asked), { by, back } = orderOf(WATCHLIST_SORTS, sort), way = back ? -1 : 1;
  if (by === 'Title') return films.sort((a, b) => way * byTitle(a, b));
  // Films without a year, or that are not on the list itself, are last either way.
  if (by === 'Release year') return films.sort((a, b) => Number(!a.year) - Number(!b.year) || way * ((b.year ?? 0) - (a.year ?? 0)) || byTitle(a, b));
  if (by === 'Added') {
    const added = new Map(library.watchlist.map((w) => [w.filmId, w.added]));
    const listed = films.filter((f) => added.has(f.id)).sort((a, b) => added.get(b.id)!.localeCompare(added.get(a.id)!));
    return [...(back ? listed.reverse() : listed), ...films.filter((f) => !added.has(f.id))];
  }
  return films;
}

export interface Seen { film: Film; date: string | null; rating: number | null }
export function sortWatched(library: Library, sort = ''): Seen[] {
  const seen = watchedLatest(library), { by, back } = orderOf(WATCHED_SORTS, sort);
  if (by === 'Rating') {
    const rated = seen.filter((s) => s.rating !== null).sort((a, b) => (back ? -1 : 1) * (b.rating! - a.rating!));
    return [...rated, ...seen.filter((s) => s.rating === null)];
  }
  const dated = seen.filter((s) => s.date);
  if (back) dated.reverse();
  return [...dated, ...seen.filter((s) => !s.date)];
}

/** The day of a moment where the reader is. A day by itself is kept. */
export const dayOf = (at: string) => {
  if (at.length === 10) return at;
  const d = new Date(at);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
};
/** For films seen on one day: the earliest moment known for a film on a day, from marking it, its score, its notes of that evening, or its entry on Letterboxd. Empty when none is. */
export function momentsSeen(library: Library): (filmId: string, day: string | null) => string {
  const found = new Map<string, string>();
  const knew = (id: string, day: string | null, at?: string | null) => {
    if (!day || !at || at.length === 10 || dayOf(at) < day) return;
    const key = `${id} ${day}`, had = found.get(key);
    if (!had || at < had) found.set(key, at);
  };
  for (const v of library.viewings) knew(v.filmId, v.date, v.logged);
  for (const f of library.films) { knew(f.id, f.markedWatched, f.markedAt); if (f.scoredAt) knew(f.id, dayOf(f.scoredAt), f.scoredAt); }
  for (const n of library.notes) if (n.moment) knew(n.filmId, dayOf(n.createdAt), n.createdAt);
  return (id, day) => found.get(`${id} ${day}`) ?? '';
}

/** Each watched film once, by its latest viewing, with undated films last. Of one day, the film seen last is first. */
export function watchedLatest(library: Library): Seen[] {
  const latest = new Map<string, string>(), place = new Map<string, number>(), moment = momentsSeen(library);
  library.viewings.forEach(({ filmId, date }, i) => { if (date && date > (latest.get(filmId) ?? '')) { latest.set(filmId, date); place.set(filmId, i); } });
  return library.films.filter((f) => isWatched(library, f))
    .map((film) => ({ film, date: [latest.get(film.id), film.markedWatched].filter(Boolean).sort().at(-1) ?? null, rating: ratingOf(library, film) }))
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || moment(b.film.id, b.date).localeCompare(moment(a.film.id, a.date)) || (place.get(b.film.id) ?? -1) - (place.get(a.film.id) ?? -1) || a.film.title.localeCompare(b.film.title, 'en'));
}

/** Films only a pack knows about join the library, and each pack is keyed by its film. */
export function mergePacks(before: Library, packs: Pack[]): { library: Library; packs: Packs } {
  const library = copy(before);
  const byFilm: Packs = new Map();
  for (const pack of packs) {
    const { title, year, letterboxd, tmdbId } = pack.film;
    byFilm.set(addFilm(library.films, { title, year, filmLink: letterboxd, tmdbId }).id, pack);
  }
  return { library, packs: byFilm };
}

/** Whether two entries are one film: TMDB has one number for both, and no link says otherwise. Two with a short link each are two films on Letterboxd. */
export const isSame = (a: Film, b: Film, number = b.tmdbId) =>
  !!a.tmdbId && a.tmdbId === number && !(a.shortLink && b.shortLink) && !(a.filmLink && b.filmLink && a.filmLink !== b.filmLink);

/**
 * Makes one film of two entries for it, as when Letterboxd and a pack give it another year. The one from Letterboxd stays, and everything about the
 * other goes over to it. The same library comes back when there is nothing to join.
 */
export function joinSame(before: Library): Library {
  const into = new Map<string, string>(), byNumber = new Map<number, Film[]>();
  for (const film of before.films) if (film.tmdbId) byNumber.set(film.tmdbId, [...byNumber.get(film.tmdbId) ?? [], film]);
  for (const films of byNumber.values()) {
    const stays = films.find((f) => f.shortLink) ?? films[0], more = films.filter((f) => f !== stays && isSame(stays, f));
    // With two from Letterboxd nobody can say which of them the other one is.
    if (films.filter((f) => f.shortLink).length < 2) for (const film of more) into.set(film.id, stays.id);
  }
  if (!into.size) return before;
  const library = copy(before), to = (id: string) => into.get(id) ?? id, byId = new Map(library.films.map((f) => [f.id, f]));
  for (const [from, id] of into) {
    const gone = byId.get(from)!, film = byId.get(id)!;
    film.filmLink ??= gone.filmLink;
    film.rating ??= gone.rating;
    if (film.score === undefined && gone.score !== undefined) Object.assign(film, { score: gone.score, scoredAt: gone.scoredAt });
    film.seen ||= gone.seen;
    if ((gone.markedWatched ?? '') > (film.markedWatched ?? '')) Object.assign(film, { markedWatched: gone.markedWatched, markedAt: gone.markedAt });
  }
  library.films = library.films.filter((f) => !into.has(f.id));
  for (const item of [...library.viewings, ...library.notes, ...library.watchlist]) item.filmId = to(item.filmId);
  library.watchlist = library.watchlist.filter((w, i, all) => all.findIndex((o) => o.filmId === w.filmId) === i); // the newest is first
  // Unsaved text is kept by film, or by film and page.
  library.unsaved = {};
  for (const [key, text] of Object.entries(before.unsaved)) {
    const [id, ...rest] = key.split(' '), now = [to(id), ...rest].join(' ');
    library.unsaved[now] = [library.unsaved[now], text].filter(Boolean).join('\n\n');
  }
  library.pinned &&= to(library.pinned);
  if (library.sitting) library.sitting.filmId = to(library.sitting.filmId);
  return library;
}

export interface Backup {
  app: 'ebert';
  version: 1;
  savedAt: string;
  library: Library;
  /** Which poster was chosen for each film, by its number. The pictures themselves are not in it. */
  posters?: Choices;
}

/** Impressions are of the whole film: written right after it, or later. */
export const isImpression = (n: Note) => !!n.review || (n.moment === 'after' && !pillarsOf(n).length && !n.question);
/** Something he wrote: a note, impressions, or a review that came from Letterboxd, which has no `id` and is not changed here. */
export interface Words { id?: string; filmId: string; text: string; date: string | null; kind: 'Note' | 'During' | 'Impressions' | 'On Letterboxd' | 'A line you kept'; from?: Source; pillars: Pillar[]; question?: string; at?: number }
/** The pillars a note is about, in their own order. */
export const pillarsOf = ({ pillars, pillar }: Pick<Note, 'pillars' | 'pillar'>): Pillar[] => PILLARS.filter((p) => (pillars ? pillars.includes(p) : p === pillar));

/** A long text is only begun where it stands among others. It is read in full where it is opened. */
export const begun = (text: string) => (text.length > 220 ? `${text.slice(0, text.lastIndexOf(' ', 200) > 0 ? text.lastIndexOf(' ', 200) : 200).replace(/[\s.,;:!?–—-]+$/, '')}…` : text);
/** What belongs together: the moments first, in the order of the film, and then the rest as it was written. */
export const inOrder = (words: Words[]): Words[] => words.sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity) || (a.date ?? '').localeCompare(b.date ?? ''));

/** Everything he wrote, or only about one film, newest first. What has no date comes last. A moment without a word is not among it. */
export const wordsOf = (library: Library, filmId?: string): Words[] => keptOf(library, filmId).filter((w) => w.text.trim());
/** The same with the moments that have no word yet. */
export function keptOf(library: Library, filmId?: string): Words[] {
  const ours = (item: { filmId: string }) => !filmId || item.filmId === filmId;
  return [
    ...library.notes.filter((n) => ours(n) && (n.at !== undefined || n.text.trim())).map((n): Words => ({ id: n.id, ...(n.at !== undefined && { at: n.at }), filmId: n.filmId, text: n.text, date: n.createdAt, from: n.from, question: n.question, pillars: pillarsOf(n), kind: n.from ? 'A line you kept' : isImpression(n) ? 'Impressions' : n.moment === 'during' ? 'During' : 'Note' })),
    ...library.viewings.filter((v) => v.review?.trim() && ours(v)).map((v): Words => ({ filmId: v.filmId, text: v.review!, date: v.date, pillars: [], kind: 'On Letterboxd' })),
  ].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}

const ROLES: [says: string, who: (meta: Meta) => string[]][] = [
  ...([['by', 'Director'], ['written by', 'Screenplay', 'Writer'], ['shot by', 'Director of Photography'], ['scored by', 'Original Music Composer'], ['designed by', 'Production Design', 'Production Designer']])
    .map(([says, ...jobs]): [string, (meta: Meta) => string[]] => [says, (meta) => meta.crew.filter((c) => jobs.includes(c.job)).map((c) => c.name)]),
  ['starring', (meta) => meta.cast ?? []],
];
/** What two films share, in words: someone who did the same work on both, or else a theme of the same name. The lower the `rank`, the sooner it was looked for. */
export function sharing(a: string, b: string, meta: Record<string, Meta>, packs: Map<string, Pack>): { says: string; rank: number } | null {
  if (meta[a] && meta[b]) for (const [rank, [says, who]] of ROLES.entries()) {
    const name = who(meta[a]).find((person) => who(meta[b]).includes(person));
    if (name) return { says: `also ${says} ${name}`, rank };
  }
  const theme = packs.get(a)?.themes.find((t) => packs.get(b)?.themes.some((other) => plain(other.name) === plain(t.name)));
  return theme ? { says: `also about ${theme.name.toLowerCase()}`, rank: ROLES.length } : null;
}
export const sharedBy = (...of: Parameters<typeof sharing>) => sharing(...of)?.says ?? null;
/** The lines kept from other films that come back on this one, film by film, newest first. */
export function returning(library: Library, filmId: string, meta: Record<string, Meta>, packs: Map<string, Pack>): { film: Film; why: string; lines: Words[] }[] {
  const kept = wordsOf(library).filter((w) => w.from && w.filmId !== filmId);
  return [...new Set(kept.map((w) => w.filmId))].flatMap((id) => {
    const why = sharedBy(filmId, id, meta, packs);
    return why ? [{ film: library.films.find((f) => f.id === id)!, why, lines: kept.filter((w) => w.filmId === id) }] : [];
  });
}

/** One touch of a bead: from nothing to later, then to read, then to nothing again. */
export function markNext(library: Library, url: string) {
  const now = library.marks[url];
  if (now === 'read') delete library.marks[url]; else library.marks[url] = now ? 'read' : 'later';
}
/** A copied line without the quotation marks around it, as the app sets its own. */
export const bare = (line: string) => {
  const said = line.trim(), inside = said.slice(1, -1);
  return /^["“”«„]/.test(said) && /["“”»]$/.test(said) && !/["“”«»„]/.test(inside) ? inside.trim() : said;
};

/** Whether something was written or scored here that the last backup does not have. */
export const isBehind = ({ lastBackup, notes, films }: Library) => !!lastBackup && [...notes.map((n) => n.updatedAt), ...films.map((f) => f.scoredAt ?? '')].some((at) => at > lastBackup);

export const makeBackup = (library: Library, savedAt: string, posters?: Choices): Backup => ({ app: 'ebert', version: 1, savedAt, library, ...(posters && { posters }) });

export function readBackup(text: string): Backup {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error('This file is not an Ebert backup.');
  }
  // Until all of it has been looked at below, it can be anything.
  const fields = (of: unknown) => (of && typeof of === 'object' ? of : {}) as Record<string, unknown>, data = fields(file), given = fields(data.library);
  if (data.app !== 'ebert' || !data.library) throw new Error('This file is not an Ebert backup.');
  if (data.version !== 1) throw new Error('This backup was made by a newer version of Ebert.');
  const damaged = new Error('This backup is damaged, so nothing was restored.');
  const all = { ...emptyLibrary(), ...given } as Library;
  type Is = (value: unknown) => boolean;
  const isText = (value: unknown): value is string => typeof value === 'string', maybe = (is: Is): Is => (value) => value == null || is(value);
  const number = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
  const time = (value: unknown) => isText(value) && !Number.isNaN(Date.parse(value));
  // Only addresses on the web are ever opened.
  const link = (value: unknown) => isText(value) && /^https:\/\//.test(value);
  const each = (list: unknown, parts: Record<string, Is>) => Array.isArray(list) && list.every((item) => item && typeof item === 'object' && Object.entries(parts).every(([name, is]) => is(fields(item)[name])));
  const words = (of: unknown) => !!of && typeof of === 'object' && !Array.isArray(of) && Object.values(of).every(isText);
  const fine = ['films', 'viewings', 'watchlist', 'notes'].every((name) => Array.isArray(given[name]))
    && each(all.films, { id: isText, title: isText, year: maybe(number), filmLink: maybe(link), shortLink: maybe(link), tmdbId: maybe(number), markedWatched: maybe(isText), markedAt: maybe(isText), rating: maybe(number), score: maybe((score) => number(score) && score > 0 && score <= 5), scoredAt: maybe(isText) })
    && each(all.viewings, { filmId: isText, date: maybe(isText), logged: maybe(isText), rating: maybe(number), review: maybe(isText), entryLink: maybe(link), exportLink: maybe(link) })
    && each(all.watchlist, { filmId: isText, added: isText })
    && each(all.notes, { id: isText, filmId: isText, text: isText, createdAt: isText, updatedAt: isText, at: (at) => at === undefined || number(at) && at >= 0, evening: maybe(time), question: maybe(isText), from: maybe((from) => ['title', 'author', 'outlet'].every((name) => isText(fields(from)[name])) && link(fields(from).url)) })
    && maybe((s) => { const { filmId, from, began, paused } = fields(s); return isText(filmId) && time(from) && maybe(time)(began) && maybe(time)(paused); })(all.sitting) && words(all.unsaved) && words(all.marks) && [all.pinned, all.lastImport, all.lastBackup].every(maybe(isText));
  if (!fine) throw damaged;
  const ids = new Set(all.films.map((f) => f.id));
  if (ids.size !== all.films.length || [...all.viewings, ...all.watchlist, ...all.notes, ...(all.sitting ? [all.sitting] : [])].some((item) => !ids.has(item.filmId))) throw damaged;
  return { ...data, library: all } as Backup;
}
