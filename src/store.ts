import { useEffect, useState } from 'preact/hooks';
import { load, remove, save } from './db.ts';
import { API } from './feed.ts';
import { choose, emptyLibrary, mergePacks, type Film, type Library, type Packs } from './library.ts';
import type { Pack } from './pack.ts';
import { READ, type Look } from './art.ts';
import { choosePoster, readLook } from './look.ts';
import type { Person } from './people.ts';
import { fetchMeta, fetchPerson, isOld, isPast, isStale, type Meta, posterUrl } from './tmdb.ts';

interface PackFile { slug: string; hash: string; pack: Pack }

/** The number and poster of a film that need not be on this phone. */
export interface Named { tmdbId: number; poster: string | null; at: string }
export const namedAs = (film: { title: string; year: number | null }) => `${film.title}, ${film.year}`;

export const state = {
  ready: false,
  /** Nothing has been kept on this phone yet, so this is the first visit. The tour is shown once. */
  first: false,
  library: emptyLibrary(),
  packs: new Map() as Packs,
  packFiles: [] as PackFile[],
  meta: {} as Record<string, Meta>,
  /** Kept on this phone only, and never part of a backup. */
  /** Whose public Letterboxd diary this phone follows. */
  member: '',
  /** Films asked for from this phone, and where the request is. */
  requested: {} as Record<string, string>,
  /** The chosen order of each list. */
  sorted: {} as Record<string, string>,
  /** When the diary last brought something new. */
  /** Whether the pictures move. Null leaves it to the phone's own setting. */
  motion: null as boolean | null,
  passed: new Set<string>(),
  looks: {} as Record<string, Look>,
  /** People whose page has been opened, by TMDB's number. */
  people: {} as Record<number, Person>,
  /** The strongest colour of posters of films that are not on this phone, by poster. */
  shades: {} as Record<string, string>,
  /** What TMDB has on films that makers named in a pack, by title and year. */
  named: {} as Record<string, Named>,
  problem: null as string | null,
};

const listeners = new Set<() => void>();
let version = 0;
const changed = () => { version++; listeners.forEach((listener) => listener()); };

export function useStore() {
  const [drawn, redraw] = useState(version);
  useEffect(() => {
    const listener = () => redraw(version);
    listeners.add(listener);
    if (drawn !== version) listener(); // something changed between drawing and listening
    return () => { listeners.delete(listener); };
  }, []);
  return state;
}

async function keep(values: Record<string, unknown>): Promise<boolean> {
  try {
    await save(values);
    return true;
  } catch {
    state.problem = 'This could not be saved on your phone. Copy any new writing somewhere safe, then reopen Ebert.';
    changed();
    return false;
  }
}

export function setLibrary(library: Library): Promise<boolean> {
  const merged = mergePacks(library, state.packFiles.map((f) => f.pack));
  state.library = merged.library;
  state.packs = merged.packs;
  changed();
  return keep({ library: state.library });
}

/** Applies an edit to a copy of the library, then saves it. */
export function edit(change: (library: Library) => void): Promise<boolean> {
  const library = structuredClone(state.library);
  change(library);
  return setLibrary(library);
}

export async function start() {
  const saved = await load(['library', 'packFiles', 'meta', 'member', 'requested', 'sorted', 'motion', 'looks', 'people', 'shades', 'named']);
  // Packs saved in the first format cannot be shown. The new ones arrive with the next refresh.
  state.packFiles = (saved.packFiles ?? []).filter((f: PackFile) => f.pack.pillars);
  state.meta = saved.meta ?? {};
  state.member = saved.member ?? '';
  state.requested = saved.requested ?? {};
  state.sorted = saved.sorted ?? {};
  state.motion = saved.motion ?? null;
  state.looks = saved.looks ?? {};
  state.people = Object.fromEntries(Object.entries((saved.people ?? {}) as Record<string, Person>).filter(([, person]) => !isPast(person.at)));
  state.shades = saved.shades ?? {};
  state.named = Object.fromEntries(Object.entries((saved.named ?? {}) as Record<string, Named>).filter(([, film]) => !isPast(film.at)));
  const merged = mergePacks({ ...emptyLibrary(), ...saved.library }, state.packFiles.map((f) => f.pack));
  state.library = merged.library;
  state.packs = merged.packs;
  state.first = !saved.library;
  state.ready = true;
  changed();
  void remove('feedChangedAt');
  void remove('tmdbKey'); // Older versions asked each person for a key of their own.
}

const site = async (path: string) => {
  const response = await fetch(import.meta.env.BASE_URL + path, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
};

export async function setMotion(motion: boolean): Promise<void> {
  state.motion = motion;
  changed();
  await keep({ motion });
}

/** The Letterboxd name shown on pack requests. */
export function forgetMember(): Promise<boolean> {
  state.member = '';
  changed();
  return keep({ member: '' });
}

export async function setSort(list: string, sort: string): Promise<void> {
  state.sorted = { ...state.sorted, [list]: sort };
  changed();
  await keep({ sorted: state.sorted });
}

export async function requestPack(film: Film, link: string, member: string | null): Promise<void> {
  const response = await fetch(`${API}/requests`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: film.title, year: film.year, link, tmdbId: film.tmdbId, member }),
  });
  const answer = await response.json().catch(() => null);
  if (!response.ok || !answer?.url) throw new Error(answer?.error ?? 'The request could not be sent. Try again later.');
  state.requested = { ...state.requested, [film.id]: answer.url };
  changed();
  await keep({ requested: state.requested });
}

async function refreshPacks() {
  const index: { slug: string; hash: string }[] = await site('packs/2/index.json');
  const files = await Promise.all(index.map(async ({ slug, hash }) =>
    state.packFiles.find((f) => f.slug === slug && f.hash === hash) ?? { slug, hash, pack: (await site(`packs/2/${slug}.json`)) as Pack }));
  if (files.length === state.packFiles.length && files.every((f, i) => f === state.packFiles[i])) return;
  state.packFiles = files;
  if (await keep({ packFiles: files })) await setLibrary(state.library);
}

let refreshing: Promise<unknown> | undefined;
/** Looks for new packs. Offline it simply fails, and what is saved stays. */
export function refresh(): Promise<unknown> {
  return (refreshing ??= refreshPacks().catch(() => {}).finally(() => { refreshing = undefined; }));
}

// Film details from TMDB: asked for once per film per session, three at a time, then kept for a few months.
const tried = new Set<string>();
/** Films nothing could be found out about since the app was opened. */
export const lost = new Set<string>();
const queue: Film[] = [];
let working = 0;

/** Takes a film off tonight. It goes to the end of the shelf there until the app is reopened. */
export function passOver(film: Film) {
  state.passed.add(film.id);
  return edit((l) => choose(l, null));
}

export function wantMeta(film: Film) {
  if ((state.meta[film.id] && !isStale(state.meta[film.id])) || tried.has(film.id) || !navigator.onLine) return;
  tried.add(film.id);
  queue.push(film);
  if (working < 3) void work();
}

/** Which poster its colours come from, and whether it has lettering. Another picture than the film's own gives its own colours. */
const readAs = (meta: Meta) => ({ own: meta.twin ? meta.own : undefined, clean: !!meta.own });

/** What TMDB has on films that were shown by their posters somewhere, since the app was opened. */
const fetched = new Map<number, Meta>();
/** A poster chosen while the film was already shown with another one. It is saved at once, but takes its place only while nobody is looking. */
const later: { meta: Record<string, Meta>; looks: Record<string, Look> } = { meta: {}, looks: {} };
const keepFilms = () => keep({ meta: { ...state.meta, ...later.meta }, looks: { ...state.looks, ...later.looks } });
export function changeOver() {
  if (!Object.keys(later.meta).length) return;
  state.meta = { ...state.meta, ...later.meta }; state.looks = { ...state.looks, ...later.looks };
  later.meta = {}; later.looks = {};
  changed();
}

/** A film opened from a list keeps the poster it had there, and its colours if they are known, so its page never starts out empty. */
export function shownAs(film: Film, poster: string | null | undefined) {
  if (!poster || state.meta[film.id]) return;
  const { others: _, ...known } = (film.tmdbId ? fetched.get(film.tmdbId) : undefined) ?? { tmdbId: film.tmdbId ?? 0, runtime: null, genres: [], crew: [] }, look = strangers.get(poster);
  state.meta = { ...state.meta, [film.id]: { ...known, poster, shape: undefined } }; // without a shape it is asked for as if nothing were known
  if (look) state.looks = { ...state.looks, [film.id]: look };
  changed();
}

async function work() {
  working++;
  for (let film = queue.shift(); film; film = queue.shift()) {
    try {
      const { id } = film, found = (film.tmdbId && fetched.get(film.tmdbId)) || await fetchMeta(film, state.packs.has(id));
      if (!found) { lost.add(id); changed(); continue; }
      const { others = [], ...meta } = found, own = meta.poster, shown = !!own && state.meta[id]?.poster === own;
      const at = new Date().toISOString();
      // Who made it need not wait for the poster to be settled.
      if (shown) { state.meta = { ...state.meta, [id]: { ...meta, shape: undefined, at } }; changed(); }
      // The poster is settled before it is shown, so it never changes in front of him. If it cannot be read now, that is tried again another day.
      if (own) await choosePoster(own, others).then(({ poster, twin, settled }) => { if (poster !== own) Object.assign(meta, { own, twin, poster }); if (!settled) meta.shape = undefined; }, () => { meta.shape = undefined; });
      // Its colours are read before it is shown, so the two arrive together.
      const look = meta.poster ? await readLook(meta.poster, readAs(meta)).catch(() => null) : null;
      if (shown && meta.poster !== own) {
        later.meta[id] = { ...meta, at };
        if (look) later.looks[id] = look;
        if (document.hidden) changeOver();
      } else {
        state.meta = { ...state.meta, [id]: { ...meta, at } };
        if (look) { if (!isRead(film)) readAt.set(id, performance.now()); state.looks = { ...state.looks, [id]: look }; }
        changed();
      }
      await keepFilms();
      if (state.library.films.some((f) => f.id === id && f.tmdbId !== meta.tmdbId) && !state.library.films.some((f) => f.tmdbId === meta.tmdbId))
        await edit((library) => { library.films.find((f) => f.id === id)!.tmdbId = meta.tmdbId; });
    } catch { tried.delete(film.id); if (!state.meta[film.id]) { lost.add(film.id); changed(); } }
  }
  working--;
}

let gathering = false;
/** Gathers what is missing for every film on this phone, one after another with a rest between, so that they can be ordered and found by the people who made them. */
export async function wantAll(films: Film[]): Promise<void> {
  if (gathering || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  gathering = true;
  for (const film of films) {
    const known = state.meta[film.id];
    if ((known && !isStale(known)) || tried.has(film.id)) continue;
    wantMeta(film);
    // Each film needs several requests, and the Worker takes only so many a minute.
    do await new Promise((done) => setTimeout(done, 1500)); while (working || document.hidden);
    if (!navigator.onLine || !tried.has(film.id)) break; // it could not be reached, and the rest wait until the page is opened again
  }
  gathering = false;
}

/** Whether a film's poster has been read, by the rules of today. */
export const isRead = ({ id }: Film) => { const look = state.looks[id]; return !!look && look.poster === state.meta[id]?.poster && look.read === READ; };
/** Reads a film's poster once for its colours and shapes, and again only if the poster changes. */
const reading = new Set<string>();
/** When a film's colours were read, for those read since the app was opened. */
export const readAt = new Map<string, number>();
const toRead: Film[] = [];
let quiet = false;
/** The colours of films that are only on a list, read one after another with a rest between, so that their pages open with them. */
export function wantLooks(film: Film) {
  toRead.push(film);
  if (quiet) return;
  quiet = true;
  const next = async () => {
    const one = toRead.shift();
    if (!one) { quiet = false; return; }
    const poster = state.meta[one.id]?.poster;
    if (poster && !isRead(one)) { await wantLook(one); setTimeout(next, 120); } else void next();
  };
  setTimeout(next, 400);
}
export async function wantLook(film: Film): Promise<void> {
  const poster = state.meta[film.id]?.poster;
  if (!poster || isRead(film) || reading.has(poster)) return;
  reading.add(poster);
  try {
    const look = await readLook(poster, readAs(state.meta[film.id])); // several are read at once, so the others are gathered only after it
    state.looks = { ...state.looks, [film.id]: look };
    readAt.set(film.id, performance.now());
    changed();
    await keepFilms();
  } catch {
    // The app's own colours stand in until the poster can be read. What an older reading left may be wrong.
    if (state.looks[film.id] && state.looks[film.id].read !== READ) { const { [film.id]: _, ...looks } = state.looks; state.looks = looks; changed(); }
  }
  reading.delete(poster);
}

const asking = new Map<number, Promise<boolean>>();
/** Someone's photo and films. False when they could not be reached. */
export function wantPerson(id: number): Promise<boolean> {
  const asked = asking.get(id) ?? askPerson(id).finally(() => asking.delete(id));
  asking.set(id, asked);
  return asked;
}
/** Everyone a page names, fetched quietly with their photos, so that their own pages open at once. */
export async function wantPeople(ids: number[], wanted: () => boolean): Promise<void> {
  if (!navigator.onLine || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  for (const id of ids) {
    if (!wanted()) return;
    if (!await wantPerson(id)) return;
    const photo = state.people[id]?.photo;
    if (photo) await loadPhoto(photo, 342).catch(() => {});
  }
}
const photos = new Map<string, HTMLImageElement>();
/** A photo that can be drawn at once. */
export const readyPhoto = (photo: string) => photos.get(photo);
export async function loadPhoto(photo: string, width: 342 | 780): Promise<HTMLImageElement> {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = posterUrl(photo, width);
  await image.decode();
  photos.delete(photo);
  photos.set(photo, image);
  if (photos.size > 12) photos.delete(photos.keys().next().value!);
  return image;
}
async function askPerson(id: number): Promise<boolean> {
  const known = state.people[id];
  if (known && !isOld(known)) return true;
  try {
    const person = await fetchPerson(id);
    if (!person) return !!known;
    state.people = { ...state.people, [id]: { ...person, at: new Date().toISOString() } };
    changed();
    await keep({ people: state.people });
    return true;
  } catch { return !!known; }
}

/** Looks up films that makers named in a pack, for their posters. Those that cannot be found keep their names alone. */
export async function wantNamed(films: { title: string; year: number; tmdbId?: number }[]): Promise<void> {
  const unknown = films.filter((film) => !state.named[namedAs(film)]);
  if (!unknown.length) return;
  await Promise.all(unknown.map(async (film) => {
    const found = await fetchMeta({ title: film.title, year: film.year, tmdbId: film.tmdbId ?? null }, true).catch(() => null);
    if (found) fetched.set(found.tmdbId, found);
    if (found) state.named = { ...state.named, [namedAs(film)]: { tmdbId: found.tmdbId, poster: found.poster, at: new Date().toISOString() } };
  }));
  changed();
  await keep({ named: state.named });
}

const shading = new Set<string>();
/** The strongest colour of a poster, read once, one after another so that the page stays smooth. */
export async function wantShades(posters: string[]): Promise<void> {
  const left = posters.filter((poster) => !state.shades[poster] && !shading.has(poster));
  for (const poster of left) shading.add(poster);
  for (const poster of left) {
    try {
      const { colours: [colour] } = await readLook(poster, { place: false });
      state.shades = { ...state.shades, [poster]: colour };
      changed();
    } catch { /* its part stays grey until next time */ }
    shading.delete(poster);
  }
  if (left.length) await keep({ shades: state.shades });
}

/** How posters of films that are not on this phone are shown on the Films page. Kept while the app is open. */
const strangers = new Map<string, Look>();
export const strangerLook = (poster: string | null) => (poster ? strangers.get(poster) : undefined);
export async function wantStrangers(posters: string[], wanted: () => boolean): Promise<void> {
  for (const poster of posters) {
    if (!wanted()) return;
    if (strangers.has(poster)) continue;
    try { strangers.set(poster, await readLook(poster)); changed(); } catch { /* it is shown from its top */ }
  }
}
