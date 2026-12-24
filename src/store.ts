import { useEffect, useState } from 'preact/hooks';
import { load, save } from './db.ts';
import { API, fetchFeed, type FeedEntry } from './feed.ts';
import { emptyLibrary, mergeFeed, mergePacks, type Film, type Library, type Packs } from './library.ts';
import type { Pack } from './pack.ts';
import { BadKey, fetchMeta, type Meta } from './tmdb.ts';

interface PackFile { slug: string; hash: string; pack: Pack }

export const state = {
  ready: false,
  library: emptyLibrary(),
  packs: new Map() as Packs,
  packFiles: [] as PackFile[],
  meta: {} as Record<string, Meta>,
  /** Kept on this phone only, and never part of a backup. */
  tmdbKey: '',
  /** Whose public Letterboxd diary this phone follows. */
  member: '',
  /** Films asked for from this phone, and where the request is. */
  requested: {} as Record<string, string>,
  /** The chosen order of each list. */
  sorted: {} as Record<string, string>,
  /** When the diary last brought something new. */
  feedChangedAt: null as string | null,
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

export function setKey(key: string): Promise<boolean> {
  state.tmdbKey = key;
  tried.clear();
  changed();
  return keep({ tmdbKey: key });
}

export async function start() {
  const saved = await load(['library', 'packFiles', 'meta', 'tmdbKey', 'member', 'requested', 'sorted', 'feedChangedAt']);
  // Packs saved in the first format cannot be shown. The new ones arrive with the next refresh.
  state.packFiles = (saved.packFiles ?? []).filter((f: PackFile) => f.pack.pillars);
  state.meta = saved.meta ?? {};
  state.tmdbKey = saved.tmdbKey ?? '';
  state.member = saved.member ?? '';
  state.requested = saved.requested ?? {};
  state.sorted = saved.sorted ?? {};
  state.feedChangedAt = saved.feedChangedAt ?? null;
  const merged = mergePacks({ ...emptyLibrary(), ...saved.library }, state.packFiles.map((f) => f.pack));
  state.library = merged.library;
  state.packs = merged.packs;
  state.ready = true;
  changed();
}

const site = async (path: string) => {
  const response = await fetch(import.meta.env.BASE_URL + path, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
};

async function refreshFeed() {
  const { member } = state;
  if (!member) return;
  const { entries } = await fetchFeed(member);
  if (state.member === member) await takeFeed(entries);
}

async function takeFeed(entries: FeedEntry[]) {
  const merged = mergeFeed(state.library, entries);
  if (JSON.stringify(merged) === JSON.stringify(state.library)) return;
  if (await setLibrary(merged)) {
    state.feedChangedAt = new Date().toISOString();
    await keep({ feedChangedAt: state.feedChangedAt });
    changed();
  }
}

/** Reads the diary before saving the name, so a wrong name is never kept. */
export async function follow(member: string): Promise<boolean> {
  const { entries } = await fetchFeed(member);
  state.member = member;
  if (!(await keep({ member }))) return false;
  changed();
  await takeFeed(entries);
  return true;
}

/** What the diary already brought stays. */
export function unfollow(): Promise<boolean> {
  Object.assign(state, { member: '', feedChangedAt: null });
  changed();
  return keep({ member: '', feedChangedAt: null });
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
/** Offline, both simply fail and what is saved stays. */
export function refresh(): Promise<unknown> {
  return (refreshing ??= Promise.allSettled([refreshFeed(), refreshPacks()]).finally(() => { refreshing = undefined; }));
}

// Film details from TMDB: asked for once per film per session, three at a time, then kept.
const tried = new Set<string>();
const queue: Film[] = [];
let working = 0;

export function wantMeta(film: Film) {
  if (!state.tmdbKey || state.meta[film.id] || tried.has(film.id) || !navigator.onLine) return;
  tried.add(film.id);
  queue.push(film);
  if (working < 3) void work();
}

async function work() {
  working++;
  for (let film = queue.shift(); film; film = queue.shift()) {
    try {
      const meta = await fetchMeta(film, state.tmdbKey);
      if (!meta) continue;
      state.meta = { ...state.meta, [film.id]: meta };
      changed();
      await keep({ meta: state.meta });
      const { id } = film;
      if (state.library.films.some((f) => f.id === id && !f.tmdbId) && !state.library.films.some((f) => f.tmdbId === meta.tmdbId))
        await edit((library) => { library.films.find((f) => f.id === id)!.tmdbId = meta.tmdbId; });
    } catch (error) {
      if (error instanceof BadKey) queue.length = 0;
      else tried.delete(film.id);
    }
  }
  working--;
}
