import { useEffect, useState } from 'preact/hooks';
import { load, remove, save, saveLibrary } from './db.ts';
import { API } from './api.ts';
import { readDiary, type FeedEntry } from './feed.ts';
import { choose, emptyLibrary, isSame, joinSame, mergeDiary, mergePacks, type Film, type Library, type Packs, type Turns } from './library.ts';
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
  /** What had stood on Tonight before this visit, and which visit this is since the app was opened. */
  turns: {} as Turns,
  visit: 0,
  /** Films nothing could be found out about since the app was opened. */
  lost: new Set<string>() as ReadonlySet<string>,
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

const UNSAVED = 'This could not be saved on your phone. Copy any new writing somewhere safe, then reopen Ebert.';
/** Says on every page that something could not be saved, until something can be. */
function told(problem: string | null) {
  if (state.problem === problem) return;
  state.problem = problem;
  changed();
}

async function keep(values: Record<string, unknown>): Promise<boolean> {
  try { await save(values); } catch { told(UNSAVED); return false; }
  told(null);
  return true;
}

interface Change { make: (library: Library) => Library; /** Kept here even if it cannot be saved, as words being typed are. */ stays?: boolean; saved?: boolean }
/** The version of the library this tab knows, and that library. Every save makes a new version. */
let seen: string | undefined, onPhone = emptyLibrary();
/** Changes made here that are not on the phone yet, the oldest first. */
let waiting: Change[] = [];
let saving: Promise<void> | undefined;
const tabs = typeof BroadcastChannel === 'undefined' ? undefined : new BroadcastChannel('ebert');

/** Shows a library, together with the films only a pack knows about. */
function take(library: Library) {
  const merged = mergePacks({ ...emptyLibrary(), ...library }, state.packFiles.map((f) => f.pack));
  state.library = merged.library;
  state.packs = merged.packs;
  changed();
}
/** What is not on the phone yet, done again on top of `library`. So nothing written in one tab is lost to another. */
const redo = (library: Library) => take(waiting.reduce((now, { make }) => { try { return make(now); } catch { return now; /* what it changed is gone */ } }, library));

async function saveNow() {
  let count = waiting.length, put = state.library;
  try {
    seen = await saveLibrary<Library>(seen, redo, () => { count = waiting.length; return (put = state.library); });
    onPhone = put;
    for (const change of waiting.splice(0, count)) change.saved = true;
    tabs?.postMessage(seen);
    told(null);
  } catch {
    waiting.forEach((change, i) => { if (i < count) change.saved = false; });
    waiting = waiting.filter((change, i) => i >= count || change.stays);
    redo(onPhone); // what could not be saved is taken back, so the words are where they were written
    told(UNSAVED);
  }
}

/** Shows a change at once, and then saves it. Whatever is changed while one save is under way goes into the next. */
async function apply(change: Change, whole = false): Promise<boolean> {
  const library = change.make(state.library);
  waiting.push(change);
  if (whole) take(library); else { state.library = library; changed(); }
  while (change.saved === undefined) await (saving ??= saveNow().finally(() => { saving = undefined; }));
  return change.saved;
}

/** Puts another library in the place of this one, made from it. */
export const setLibrary = (make: Change['make']): Promise<boolean> => apply({ make }, true);

/** Applies an edit to a copy of the library, then saves it. */
export const edit = (change: (library: Library) => void): Promise<boolean> => apply({ make: (library) => { const copy = structuredClone(library); change(copy); return copy; } });

/** Changes only words that are still being written. It runs for every letter, so nothing else is copied. */
export const draft = (change: (unsaved: Library['unsaved']) => void): Promise<boolean> => apply({ stays: true, make: (library) => { const unsaved = { ...library.unsaved }; change(unsaved); return { ...library, unsaved }; } });

/** Takes over what another tab saved. */
async function catchUp() {
  if (waiting.length || saving) return; // the next save finds out by itself
  const saved = await load(['library', 'version']).catch(() => null);
  if (!saved?.library || saved.version === seen || waiting.length || saving) return;
  seen = saved.version;
  onPhone = saved.library;
  take(saved.library);
}
tabs?.addEventListener('message', () => void catchUp());

export async function start() {
  const saved = await load(['library', 'version', 'packFiles', 'meta', 'member', 'requested', 'sorted', 'motion', 'looks', 'people', 'shades', 'named', 'turns']);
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
  state.turns = offered = saved.turns ?? {};
  seen = saved.version;
  onPhone = saved.library ?? emptyLibrary();
  take(onPhone);
  // Before anything is shown, so that a film never changes while it is looked at.
  if (joinSame(state.library) !== state.library) void setLibrary(joinSame);
  state.first = !saved.library;
  state.ready = true;
  changed();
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

const yesterday = () => { const day = new Date(); day.setDate(day.getDate() - 1); return [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); };

/** Takes in what is new in the diary of the member it was read from. */
async function takeDiary(member: string, entries: FeedEntry[]): Promise<void> {
  if (state.member !== member) return; // another name was given meanwhile
  const make = (library: Library) => mergeDiary(library, entries, yesterday());
  if (make(state.library) !== state.library) await setLibrary(make);
}

async function refreshDiary() {
  const { member } = state;
  if (member) await takeDiary(member, await readDiary(member));
}

/** Follows a member's public diary, once it could be read. */
export async function follow(member: string): Promise<boolean> {
  const entries = await readDiary(member);
  state.member = member;
  changed();
  const kept = await keep({ member });
  await takeDiary(member, entries);
  return kept;
}

/** The Letterboxd name: whose diary is followed, and who a pack request is from. */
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

/** The packs in `index`, each read only if it is new. One that cannot be read holds up no other, and until it can be, its older version stays. */
export async function gatherPacks(index: { slug: string; hash: string }[], saved: PackFile[], read: (slug: string) => Promise<Pack>): Promise<PackFile[]> {
  const files = await Promise.all(index.map(async ({ slug, hash }) => {
    const old = saved.find((f) => f.slug === slug);
    return old?.hash === hash ? old : read(slug).then((pack) => ({ slug, hash, pack }), () => old);
  }));
  return files.filter((file) => !!file);
}

async function refreshPacks() {
  const files = await gatherPacks(await site('packs/2/index.json'), state.packFiles, (slug) => site(`packs/2/${slug}.json`));
  if (files.length === state.packFiles.length && files.every((f, i) => f === state.packFiles[i])) return;
  state.packFiles = files;
  if (await keep({ packFiles: files })) await setLibrary((library) => library);
}

let refreshing: Promise<unknown> | undefined;
/** Looks for new packs and new diary entries. Offline it simply fails, and what is saved stays. */
export function refresh(): Promise<unknown> {
  void catchUp();
  return (refreshing ??= Promise.allSettled([refreshPacks(), refreshDiary()]).finally(() => { refreshing = undefined; }));
}

// Film details from TMDB: asked for once per film per session, three at a time, then kept for a few months.
const tried = new Set<string>();
const queue: Film[] = [];
let working = 0;

/** The same with the films of this visit. It counts from the next one on, so that nothing changes under a finger. */
let offered: Turns = {};
export function offer(films: Film[]) {
  const now = Math.max(0, ...Object.values(state.turns)) + 1;
  if (films.every((f) => offered[f.id] === now)) return;
  offered = Object.fromEntries([...Object.entries(offered).filter(([id]) => state.library.films.some((f) => f.id === id)), ...films.map((f) => [f.id, now])]);
  void keep({ turns: offered });
}
/** Whoever comes back after a while finds other films on Tonight. */
export function comeBack() {
  state.turns = offered;
  state.visit++;
  changed();
}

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

const lose = (id: string) => { state.lost = new Set([...state.lost, id]); changed(); };

async function work() {
  working++;
  for (let film = queue.shift(); film; film = queue.shift()) {
    try {
      const { id } = film, found = (film.tmdbId && fetched.get(film.tmdbId)) || await fetchMeta(film, state.packs.has(id));
      if (!found) { lose(id); continue; }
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
      // Another entry with this number is the same film, and the two are joined when the app is next opened. If it cannot be, this one stays without.
      if (state.library.films.some((f) => f.id === id && f.tmdbId !== meta.tmdbId && !state.library.films.some((other) => other.tmdbId === meta.tmdbId && !isSame(other, f, meta.tmdbId))))
        await edit((library) => { library.films.find((f) => f.id === id)!.tmdbId = meta.tmdbId; });
    } catch { tried.delete(film.id); if (!state.meta[film.id]) { lose(film.id); } }
  }
  working--;
}

let gathering = false;
/** Gathers what is missing for every film on this phone, one after another with a rest between, so that they can be ordered and found by the people who made them. */
export async function wantAll(films: Film[], wanted: () => boolean): Promise<void> {
  if (gathering || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  gathering = true;
  for (const film of films) {
    if (!wanted()) break;
    const known = state.meta[film.id];
    if ((known && !isStale(known)) || tried.has(film.id)) continue;
    wantMeta(film);
    // Each film needs several requests, and the Worker takes only so many a minute.
    do await new Promise((done) => setTimeout(done, 1500)); while (wanted() && (working || document.hidden));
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
