import { useEffect, useState } from 'preact/hooks';
import { load, remove, save } from './db.ts';
import { API } from './feed.ts';
import { emptyLibrary, mergePacks, type Film, type Library, type Packs } from './library.ts';
import type { Pack } from './pack.ts';
import { READ, type Look } from './art.ts';
import { readLook } from './look.ts';
import { fetchMeta, isStale, type Meta } from './tmdb.ts';

interface PackFile { slug: string; hash: string; pack: Pack }

export const state = {
  ready: false,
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
  /** The same for posters that are only being tried, by poster, until the app closes. */
  tries: {} as Record<string, Look>,
  problem: null as string | null,
};

const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

export function useStore() {
  const [, redraw] = useState(0);
  useEffect(() => {
    const listener = () => redraw((n) => n + 1);
    listeners.add(listener);
    listener();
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
  const saved = await load(['library', 'packFiles', 'meta', 'member', 'requested', 'sorted', 'motion', 'looks']);
  // Packs saved in the first format cannot be shown. The new ones arrive with the next refresh.
  state.packFiles = (saved.packFiles ?? []).filter((f: PackFile) => f.pack.pillars);
  state.meta = saved.meta ?? {};
  state.member = saved.member ?? '';
  state.requested = saved.requested ?? {};
  state.sorted = saved.sorted ?? {};
  state.motion = saved.motion ?? null;
  state.looks = saved.looks ?? {};
  const merged = mergePacks({ ...emptyLibrary(), ...saved.library }, state.packFiles.map((f) => f.pack));
  state.library = merged.library;
  state.packs = merged.packs;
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
const queue: Film[] = [];
let working = 0;

/** Takes a film off tonight. It goes to the end of the shelf there until the app is reopened. */
export function passOver(film: Film) {
  state.passed.add(film.id);
  return edit((l) => { l.pinned = null; });
}

export function wantMeta(film: Film) {
  if ((state.meta[film.id] && !isStale(state.meta[film.id])) || tried.has(film.id) || !navigator.onLine) return;
  tried.add(film.id);
  queue.push(film);
  if (working < 3) void work();
}

async function work() {
  working++;
  for (let film = queue.shift(); film; film = queue.shift()) {
    try {
      const meta = await fetchMeta(film, state.packs.has(film.id));
      if (!meta) continue;
      state.meta = { ...state.meta, [film.id]: { ...meta, at: new Date().toISOString() } };
      changed();
      await keep({ meta: state.meta });
      const { id } = film;
      if (state.library.films.some((f) => f.id === id && f.tmdbId !== meta.tmdbId) && !state.library.films.some((f) => f.tmdbId === meta.tmdbId))
        await edit((library) => { library.films.find((f) => f.id === id)!.tmdbId = meta.tmdbId; });
    } catch { tried.delete(film.id); }
  }
  working--;
}

/** The poster a film is shown with: the chosen one, or the one TMDB shows first. */
export const posterOf = (film: Film): string | null => state.library.posters[film.id] ?? state.meta[film.id]?.poster ?? null;

/** Shows a film with another of its posters from now on, and in that poster's colours. */
export function choosePoster(film: Film, poster: string): Promise<boolean> {
  if (state.tries[poster]) { state.looks = { ...state.looks, [film.id]: state.tries[poster] }; void keep({ looks: state.looks }); }
  return edit((l) => { if (poster === state.meta[film.id]?.poster) delete l.posters[film.id]; else l.posters[film.id] = poster; });
}

/** Reads a film's poster once for its colours and shapes, and again only if the poster changes. */
const reading = new Set<string>();
export async function wantLook(film: Film, tried?: string): Promise<void> {
  const own = posterOf(film), poster = tried ?? own, only = poster !== own;
  if (!poster || (only ? state.tries[poster] : state.looks[film.id]?.poster === poster && state.looks[film.id].read === READ) || reading.has(poster)) return;
  reading.add(poster);
  try {
    const look = await readLook(poster); // several are read at once, so the others are gathered only after it
    if (only) state.tries = { ...state.tries, [poster]: look };
    if (posterOf(film) === poster) state.looks = { ...state.looks, [film.id]: look };
    changed();
    if (posterOf(film) === poster) await keep({ looks: state.looks });
  } catch {
    // The app's own colours stand in until the poster can be read. What an older reading left may be wrong.
    if (!only && state.looks[film.id] && state.looks[film.id].read !== READ) { const { [film.id]: _, ...looks } = state.looks; state.looks = looks; changed(); }
  }
  reading.delete(poster);
}
