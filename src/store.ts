// What this phone keeps, and every change to it. What TMDB knows about films and people is gathered in details.ts.
import { isSettled, remember, takeChoices, withChosen } from './chosen.ts';
import { useEffect, useState } from 'preact/hooks';
import { load, loadEach, one, remove, save, saveLibrary } from './db.ts';
import { API } from './api.ts';
import { readDiary, type FeedEntry } from './feed.ts';
import { unchoose, emptyLibrary, joinSame, mergeDiary, mergePacks, type Film, type Library, type Packs, type Turns } from './library.ts';
import type { Pack } from './pack.ts';
import type { Look } from './art.ts';
import type { Person } from './people.ts';
import { isPast, SHAPE, type Meta } from './tmdb.ts';

/** What this phone keeps under a name each. */
interface Kept { library: Library; version: string; packFiles: PackFile[]; member: string; requested: Record<string, string>; sorted: Record<string, string>; motion: boolean | null; shades: Record<string, string>; named: Record<string, Named>; turns: Turns; choices: unknown }
/** What it keeps one by one, by number or name. */
type Many = { meta: Record<string, Meta>; looks: Record<string, Look>; people: Record<string, Person> };
interface PackFile { slug: string; hash: string; pack: Pack }

/** The number and poster of a film that need not be on this phone. */
export interface Named {
  tmdbId: number; poster: string | null; at: string;
  /** The one it is shown with at full width, by the rules for a film's own page, and how many of its 90 rows are empty at the top. */
  large?: { poster: string; empty: number };
}

export const state = {
  ready: false,
  /** Nothing has been kept on this phone yet, so this is the first visit. The tour is shown once. */
  first: false,
  library: emptyLibrary(),
  packs: new Map() as Packs,
  packFiles: [] as PackFile[],
  meta: {} as Record<string, Meta>,
  // From here on: kept on this phone only, and never part of a backup.
  /** Whose public Letterboxd diary this phone follows. */
  member: '',
  /** Films asked for from this phone, and where the request is. */
  requested: {} as Record<string, string>,
  /** The chosen order of each list. */
  sorted: {} as Record<string, string>,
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
  /** How far choosing every poster again has come, while it does. */
  choosing: null as { done: number; all: number } | null,
  problem: null as string | null,
};

const listeners = new Set<() => void>();
let version = 0;
export const changed = () => { version++; listeners.forEach((listener) => listener()); };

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

export async function keep(values: Record<string, unknown>): Promise<boolean> {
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
  const saved = await load<Kept>(['library', 'version']).catch(() => null);
  if (!saved?.library || saved.version === seen || waiting.length || saving) return;
  seen = saved.version;
  onPhone = saved.library;
  take(saved.library);
}
tabs?.addEventListener('message', () => void catchUp());

export async function start() {
  const saved = await load<Kept>(['library', 'version', 'packFiles', 'member', 'requested', 'sorted', 'motion', 'shades', 'named', 'turns', 'choices']);
  const { meta, looks, people } = await loadEach<Many>(['meta', 'looks', 'people']);
  // Packs saved in the first format cannot be shown. The new ones arrive with the next refresh.
  state.packFiles = (saved.packFiles ?? []).filter((f) => f.pack.pillars);
  takeChoices(saved.choices);
  // What was chosen before choices were kept by number.
  for (const [id, one] of Object.entries(meta)) if (one.poster && one.shape === SHAPE && !isSettled(one.tmdbId)) remember(one.tmdbId, { poster: one.poster, empty: looks[id]?.place?.empty ?? 0, ...(one.own && { own: one.own, twin: one.twin }) }, one.at);
  state.meta = Object.fromEntries(Object.entries(meta).map(([id, one]) => [id, withChosen(one)]));
  state.member = saved.member ?? '';
  state.requested = saved.requested ?? {};
  state.sorted = saved.sorted ?? {};
  state.motion = saved.motion ?? null;
  state.looks = looks;
  state.people = Object.fromEntries(Object.entries(people).filter(([, person]) => !isPast(person.at)));
  state.shades = saved.shades ?? {};
  state.named = Object.fromEntries(Object.entries(saved.named ?? {}).filter(([, film]) => !isPast(film.at)));
  state.turns = offered = saved.turns ?? {};
  seen = saved.version;
  onPhone = saved.library ?? emptyLibrary();
  // Impressions begun right after a film were once kept apart from those on its Notes.
  for (const [key, text] of Object.entries(onPhone.unsaved ?? {})) if (key.endsWith(' stayed')) {
    const to = key.replace(/stayed$/, 'review');
    onPhone.unsaved[to] = [onPhone.unsaved[to], text].filter(Boolean).join('\n\n');
    delete onPhone.unsaved[key];
  }
  take(onPhone);
  // Before anything is shown, so that a film never changes while it is looked at.
  if (joinSame(state.library) !== state.library) void setLibrary(joinSame);
  state.first = !saved.library;
  state.ready = true;
  changed();
  const here = new Set(state.library.films.map((f) => f.id)), left = (all: object) => Object.keys(all).filter((id) => !here.has(id));
  // What nobody needs any more, and what TMDB does not want kept for longer. Older versions also asked each person for a key of their own.
  void remove(['tmdbKey', ...left(meta).map((id) => one('meta', id)), ...left(looks).map((id) => one('looks', id)), ...Object.keys(people).filter((id) => !state.people[Number(id)]).map((id) => one('people', id))]).catch(() => {});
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
  return edit(unchoose);
}
