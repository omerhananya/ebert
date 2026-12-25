// Omer's film library: pure functions over plain data. Each rule is described in docs/RULES.md.
import type { FeedEntry } from './feed.ts';
import { PILLARS, pillarName, type Pack, type Pillar } from './pack.ts';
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
  /** From the export's ratings file. */
  rating: number | null;
}

export interface Viewing {
  filmId: string;
  date: string | null;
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
  /** What it is about. Without one, it is about the whole film. */
  pillar?: Pillar;
  /** A draft for Letterboxd. */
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
  watchlist: { filmId: string; added: string; here?: boolean }[];
  notes: Note[];
  /** Unsaved text, by film. */
  unsaved: Record<string, string>;
  /** What he marked to read later or as read, by link. */
  marks: Record<string, Mark>;
  pinned: string | null;
  /** The second film of a double feature, for when the pinned one is done. */
  then: string | null;
  lastImport: string | null;
  lastBackup: string | null;
}

export const emptyLibrary = (): Library => ({
  films: [], viewings: [], watchlist: [], notes: [], unsaved: {}, marks: {}, pinned: null, then: null, lastImport: null, lastBackup: null,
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

/** Finds the film or adds it, and fills in any link or id it lacked. Changes `films`. */
export function addFilm(films: Film[], ref: FilmRef): Film {
  const known = findFilm(films, ref);
  if (known) {
    known.filmLink ??= ref.filmLink ?? null;
    known.tmdbId ??= ref.tmdbId ?? null;
    return known;
  }
  const base = `${plain(ref.title).replaceAll(' ', '-') || 'film'}-${ref.year ?? 'undated'}`;
  let id = base;
  for (let n = 2; films.some((f) => f.id === id); n++) id = `${base}-${n}`;
  const film: Film = {
    id, title: ref.title, year: ref.year, filmLink: ref.filmLink ?? null, tmdbId: ref.tmdbId ?? null,
    shortLink: null, seen: false, markedWatched: null, rating: null,
  };
  films.push(film);
  return film;
}

const copy = (library: Library): Library => structuredClone(library);

export function mergeFeed(before: Library, entries: FeedEntry[]): Library {
  const library = copy(before);
  for (const e of entries) {
    const film = addFilm(library.films, e);
    const fresh: Viewing = {
      filmId: film.id, date: e.watchedDate, rating: e.rating, liked: e.liked, rewatch: e.rewatch, review: e.review,
      feedId: e.id, entryLink: e.link, exportLink: null,
    };
    const known =
      library.viewings.find((v) => v.feedId === e.id) ??
      library.viewings.find((v) => !v.feedId && v.filmId === film.id && v.date === e.watchedDate);
    if (known) Object.assign(known, fresh, { exportLink: known.exportLink });
    else library.viewings.push(fresh);
  }
  return library;
}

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

/** Safe to repeat: updates what it knows, adds what it does not, and never touches notes. */
export function mergeExport(before: Library, data: LetterboxdExport, today: string): Library {
  const library = copy(before);
  const film = (row: ExportRow) => {
    const known = library.films.find((f) => f.shortLink === row.link);
    if (known) return known;
    const found = addFilm(library.films, row);
    found.shortLink ??= row.link;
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

  // Diary and review links point at the viewing, not the film.
  for (const row of [...data.diary, ...data.reviews]) {
    const { id } = addFilm(library.films, row);
    const known =
      library.viewings.find((v) => v.exportLink === row.link) ??
      library.viewings.find((v) => !v.exportLink && v.filmId === id && v.date === row.date);
    if (known) {
      known.exportLink = row.link;
      known.rating = row.rating ?? known.rating;
      known.review = row.review ?? known.review;
    } else {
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

export function isWatched(library: Library, film: Film): boolean {
  return film.seen || !!film.markedWatched || library.viewings.some((v) => v.filmId === film.id);
}

export function ratingOf(library: Library, film: Film): number | null {
  return viewingsOf(library, film.id).find((v) => v.rating !== null)?.rating ?? film.rating;
}

export type Packs = Map<string, Pack>;

/** Chooses a film for tonight, or two in a row. Changes `library`. */
export function choose(library: Library, first: string | null, then: string | null = null) { library.pinned = first; library.then = first && then; }
/** Once a film has been watched, tonight moves on to the second one, if there is one. Changes `library`. */
export function moveOn(library: Library, done: string) {
  if (library.pinned === done) choose(library, library.then);
  else if (library.then === done) library.then = null;
}
export const tonight = (library: Library): Film | undefined => library.films.find((f) => f.id === library.pinned);


const watchedSince = (library: Library, film: Film, added: string) =>
  (film.markedWatched ?? '') >= added || library.viewings.some((v) => v.filmId === film.id && (v.date ?? '') >= added);

/** Where a film stands: from Letterboxd, added here and still to be sent, or not on the list. */
export function listedAs(library: Library, film: Film): 'letterboxd' | 'here' | null {
  const entry = library.watchlist.find((w) => w.filmId === film.id);
  if (!entry || watchedSince(library, film, entry.added)) return null;
  return entry.here ? 'here' : 'letterboxd';
}

/** Changes `library`. */
export function addToWatchlist(library: Library, filmId: string, today: string) {
  library.watchlist = [{ filmId, added: today, here: true }, ...library.watchlist.filter((w) => w.filmId !== filmId)];
}

export function watchlist(library: Library, packs: Packs): Film[] {
  const listed = library.watchlist.flatMap(({ filmId, added }) => {
    const film = library.films.find((f) => f.id === filmId);
    return film && !watchedSince(library, film, added) ? [film] : [];
  });
  const unlisted = library.films.filter((f) => packs.has(f.id) && !isWatched(library, f) && !listed.includes(f));
  return [...listed.filter((f) => packs.has(f.id)), ...unlisted, ...listed.filter((f) => !packs.has(f.id))];
}

type Details = (film: Film) => { director?: string; runtime?: number | null };

/** Up to three films to suggest from `left`, each for one plain reason. */
export function picks(library: Library, left: Film[], details: Details): Film[] {
  left = [...left];
  const chosen: Film[] = [];
  const take = (film: Film | undefined) => {
    if (!film || chosen.length === 3) return;
    chosen.push(film);
    left.splice(left.indexOf(film), 1);
  };
  const last = watchedLatest(library).find((w) => w.date)?.film;
  const director = last && details(last).director;
  const same = director && left.find((f) => details(f).director === director);
  if (same) take(same);
  else if (last?.year) take(left.find((f) => f.year === last.year));
  const short = left.filter((f) => details(f).runtime).sort((a, b) => details(a).runtime! - details(b).runtime!);
  if (short.length > 1) take(short[0]);
  const oldest = [...library.watchlist].sort((a, b) => a.added.localeCompare(b.added)).map((w) => left.find((f) => f.id === w.filmId)).filter((f) => !!f);
  if (oldest.length > 1) take(oldest[0]);
  while (left.length && chosen.length < 3) take(left[0]);
  return chosen;
}

/** How many films Tonight holds: one large, the others on the shelf. */
export const TONIGHT = 7;

/** The films on Tonight, the large one first: the film he chose, the suggestions, then the watchlist. A film just taken off tonight goes last. */
export function evening(library: Library, packs: Packs, details: Details, passed: ReadonlySet<string> = new Set()): Film[] {
  const chosen = [library.pinned, library.then].flatMap((id) => library.films.find((f) => f.id === id) ?? []), all = watchlist(library, packs).filter((f) => !chosen.includes(f));
  const left = all.filter((f) => !passed.has(f.id));
  return [...new Set([...chosen, ...picks(library, left, details), ...left, ...all])].slice(0, TONIGHT);
}

/** Names or words in a sentence: "A and B", or "A, B, and C". */
export const listed = (words: string[]) => new Intl.ListFormat('en-US').format(words);

export interface Shelf { name: string; films: Film[] }

/** Splits a sorted list under headings, keeping its order. */
function shelve(films: Film[], name: (film: Film) => string): Shelf[] {
  const shelves: Shelf[] = [];
  for (const film of films) {
    const heading = name(film);
    if (shelves.at(-1)?.name !== heading) shelves.push({ name: heading, films: [] });
    shelves.at(-1)!.films.push(film);
  }
  return shelves;
}

const byTitle = (a: Film, b: Film) => a.title.localeCompare(b.title, 'en');
export const WATCHLIST_SORTS = ['Packs first', 'Newest added', 'Oldest added', 'Release year', 'Title'];
export const WATCHED_SORTS = ['Latest', 'Oldest', 'Highest rated', 'Lowest rated'];

export function sortWatchlist(library: Library, packs: Packs, sort: string): Shelf[] {
  const films = watchlist(library, packs);
  if (sort === 'Title') return shelve([...films].sort(byTitle), () => 'By title');
  if (sort === 'Release year') return shelve([...films].sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || byTitle(a, b)), (f) => (f.year ? `${Math.floor(f.year / 10) * 10}s` : 'No year'));
  if (sort === 'Newest added' || sort === 'Oldest added') {
    const added = new Map(library.watchlist.map((w) => [w.filmId, w.added]));
    const listed = films.filter((f) => added.has(f.id)).sort((a, b) => added.get(b.id)!.localeCompare(added.get(a.id)!));
    if (sort === 'Oldest added') listed.reverse();
    return [...shelve(listed, () => sort), ...shelve(films.filter((f) => !added.has(f.id)), () => 'With a pack, not on your list')];
  }
  return shelve(films, (f) => (packs.has(f.id) ? 'With a pack' : 'Everything else'));
}

export function sortWatched(library: Library, sort: string, month: (date: string) => string): Shelf[] {
  const seen = watchedLatest(library);
  const info = new Map(seen.map((s) => [s.film.id, s]));
  const films = seen.map((s) => s.film);
  if (sort.endsWith('rated')) {
    const rating = (f: Film) => info.get(f.id)!.rating;
    const rated = films.filter((f) => rating(f) !== null).sort((a, b) => (sort === 'Highest rated' ? 1 : -1) * (rating(b)! - rating(a)!));
    return [...shelve(rated, (f) => `${rating(f)}/5`), ...shelve(films.filter((f) => rating(f) === null), () => 'Not rated')];
  }
  const dated = films.filter((f) => info.get(f.id)!.date);
  if (sort === 'Oldest') dated.reverse();
  return [...shelve(dated, (f) => month(info.get(f.id)!.date!)), ...shelve(films.filter((f) => !info.get(f.id)!.date), () => 'No date')];
}

/** Each watched film once, by its latest viewing, with undated films last. */
export function watchedLatest(library: Library): { film: Film; date: string | null; rating: number | null }[] {
  const latest = new Map<string, string>();
  for (const { filmId, date } of library.viewings) if (date && date > (latest.get(filmId) ?? '')) latest.set(filmId, date);
  return library.films.filter((f) => isWatched(library, f))
    .map((film) => ({ film, date: [latest.get(film.id), film.markedWatched].filter(Boolean).sort().at(-1) ?? null, rating: ratingOf(library, film) }))
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || a.film.title.localeCompare(b.film.title, 'en'));
}

export function search(library: Library, text: string): Film[] {
  const wanted = plain(text);
  if (!wanted) return [];
  return library.films
    .filter((f) => plain(f.title).includes(wanted))
    .sort((a, b) => a.title.localeCompare(b.title, 'en') || (a.year ?? 0) - (b.year ?? 0));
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

export interface Backup {
  app: 'ebert';
  version: 1;
  savedAt: string;
  library: Library;
}

/** Something he wrote: a note, a review drafted here, or a review that came from Letterboxd, which has no `id` and is not changed here. */
export interface Words { id?: string; filmId: string; text: string; date: string | null; kind: 'Note' | 'During' | 'After' | 'Review' | 'On Letterboxd' | 'A line you kept'; from?: Source; pillar?: Pillar }

/** Everything he wrote, or only about one film, newest first. What has no date comes last. */
export function wordsOf(library: Library, filmId?: string): Words[] {
  const ours = (item: { filmId: string }) => !filmId || item.filmId === filmId;
  return [
    ...library.notes.filter(ours).map((n): Words => ({ id: n.id, filmId: n.filmId, text: n.text, date: n.createdAt, from: n.from, pillar: PILLARS.find((p) => p === n.pillar), kind: n.from ? 'A line you kept' : n.review ? 'Review' : n.moment === 'during' ? 'During' : n.moment === 'after' ? 'After' : 'Note' })),
    ...library.viewings.filter((v) => v.review?.trim() && ours(v)).map((v): Words => ({ filmId: v.filmId, text: v.review!, date: v.date, kind: 'On Letterboxd' })),
  ].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}

/** The whole Notebook as Markdown, in the order it is shown in. `day` writes a date. */
export function markdownOf(library: Library, day: (date: string) => string): string {
  const all = wordsOf(library);
  const chapters = [...new Set(all.map((w) => w.filmId))].map((id) => {
    const { title, year } = library.films.find((f) => f.id === id)!;
    return [`## ${title}${year ? ` (${year})` : ''}`, ...all.filter((w) => w.filmId === id).map((w) => `### ${w.kind}${w.pillar ? `, ${pillarName(w.pillar)}` : ''}${w.date ? `, ${day(w.date)}` : ''}\n\n${w.from ? `${w.text.trim().replace(/^/gm, '> ')}\n\n${w.from.author}, [${w.from.title}](${w.from.url}), ${w.from.outlet}` : w.text.trim()}`)].join('\n\n');
  });
  return ['# Notebook', ...chapters].join('\n\n') + '\n';
}

/** The words shown under a film's title: the newest written right after it, or else the newest of all. A line he kept is not his own, so it never counts. */
export const lastTime = (words: Words[]): Words | undefined => words.find((w) => w.kind === 'After') ?? words.find((w) => !w.from);

const ROLES: [says: string, who: (meta: Meta) => string[]][] = [
  ...([['by', 'Director'], ['written by', 'Screenplay', 'Writer'], ['shot by', 'Director of Photography'], ['with music by', 'Original Music Composer'], ['designed by', 'Production Design', 'Production Designer']])
    .map(([says, ...jobs]): [string, (meta: Meta) => string[]] => [says, (meta) => meta.crew.filter((c) => jobs.includes(c.job)).map((c) => c.name)]),
  ['with', (meta) => meta.cast ?? []],
];
/** What two films share, in words: someone who did the same work on both, or else a theme of the same name. */
export function sharedBy(a: string, b: string, meta: Record<string, Meta>, packs: Map<string, Pack>): string | null {
  if (meta[a] && meta[b]) for (const [says, who] of ROLES) {
    const name = who(meta[a]).find((person) => who(meta[b]).includes(person));
    if (name) return `also ${says} ${name}`;
  }
  const theme = packs.get(a)?.themes.find((t) => packs.get(b)?.themes.some((other) => plain(other.name) === plain(t.name)));
  return theme ? `also about ${theme.name.toLowerCase()}` : null;
}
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
export const bare = (line: string) => line.trim().replace(/^["“”«„]+|["“”»]+$/g, '').trim();

export const makeBackup = (library: Library, savedAt: string): Backup => ({ app: 'ebert', version: 1, savedAt, library });

export function readBackup(text: string): Backup {
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not an Ebert backup.');
  }
  if (data?.app !== 'ebert' || !data.library) throw new Error('This file is not an Ebert backup.');
  if (data.version !== 1) throw new Error('This backup was made by a newer version of Ebert.');
  const empty = emptyLibrary();
  for (const key of ['films', 'viewings', 'watchlist', 'notes'] as const)
    if (!Array.isArray(data.library[key])) throw new Error('This backup is damaged, so nothing was restored.');
  const ids = new Set(data.library.films.map((f: Film) => f?.id));
  const owned = [...data.library.viewings, ...data.library.watchlist, ...data.library.notes];
  if (owned.some((item) => !ids.has(item?.filmId))) throw new Error('This backup is damaged, so nothing was restored.');
  return { ...data, library: { ...empty, ...data.library } };
}
