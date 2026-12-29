// What TMDB knows about films and the people who made them, and how their posters look. It is gathered as pages need it, and kept on this phone.
import { READ, type Look } from './art.ts';
import { choices, chosenFor, forgetChoices, isSettled, remember, withChosen, type Chosen } from './chosen.ts';
import { one } from './db.ts';
import { isSame, type Film } from './library.ts';
import { choosePoster, dropCopies, readLook } from './look.ts';
import { changed, edit, keep, state } from './store.ts';
import { fetchMeta, fetchPerson, isOld, isStale, posterUrl, type Meta } from './tmdb.ts';

/** How a film that need not be on this phone is kept. */
export const namedAs = (film: { title: string; year: number | null }) => `${film.title}, ${film.year}`;

// Film details from TMDB: asked for once per film per session, three at a time, then kept for a few months.
const tried = new Set<string>();
const queue: Film[] = [];
let working = 0;

const isOther = (film: Film, known: Meta) => !!film.filmLink && !!film.tmdbId && !!known.tmdbId && known.tmdbId !== film.tmdbId;
export function wantMeta(film: Film) {
  const known = state.meta[film.id];
  // What was found by title goes when the diary has said which film it is.
  if ((known && !isStale(known) && !isOther(film, known)) || tried.has(film.id) || !navigator.onLine) return;
  tried.add(film.id);
  queue.push(film);
  if (working < 3) void work();
}

/** Which poster its colours come from, and whether it has lettering. Another picture than the film's own gives its own colours. */
const readAs = (meta: Meta) => ({ own: meta.twin ? meta.own : undefined, clean: !!meta.own });

/** What TMDB has on films that were shown by their posters somewhere, since the app was opened. */
const fetched = new Map<number, Meta>();
/** A poster chosen while the film was already shown with another one. It is saved at once, but takes its place only once its page is left, or while nobody is looking. */
const later: { meta: Record<string, Meta>; looks: Record<string, Look> } = { meta: {}, looks: {} };
/** Saves what is known of one film, and of no other. */
const keepFilm = (id: string) => {
  const meta = later.meta[id] ?? state.meta[id], look = later.looks[id] ?? state.looks[id];
  return keep({ ...(meta && { [one('meta', id)]: meta }), ...(look && { [one('looks', id)]: look }) });
};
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

/** Films that could not be reached the last time they were asked for, or whose posters could not. */
const failed = new Set<string>();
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
      const before = isSettled(meta.tmdbId);
      if (before) Object.assign(meta, withChosen(meta));
      else if (own) await choosePoster(own, others).then(({ poster, twin, settled }) => { if (poster !== own) Object.assign(meta, { own, twin, poster }); if (!settled) { meta.shape = undefined; failed.add(id); } }, () => { meta.shape = undefined; failed.add(id); });
      // Its colours are read before it is shown, so the two arrive together.
      const look = meta.poster ? await readLook(meta.poster, readAs(meta)).catch(() => null) : null;
      if (!before && look && meta.poster && meta.shape) {
        remember(meta.tmdbId, { poster: meta.poster, empty: look.place?.empty ?? 0, ...(meta.own && { own: meta.own, twin: meta.twin }) });
        void keep({ choices: choices() });
        void dropCopies(meta.poster, others).catch(() => {});
      }
      if (shown && meta.poster !== own) {
        later.meta[id] = { ...meta, at };
        if (look) later.looks[id] = look;
        if (document.hidden) changeOver();
      } else {
        state.meta = { ...state.meta, [id]: { ...meta, at } };
        if (look) { if (!isRead(film)) readAt.set(id, performance.now()); state.looks = { ...state.looks, [id]: look }; }
        changed();
      }
      await keepFilm(id);
      // Another entry with this number is the same film, and the two are joined when the app is next opened. If it cannot be, this one stays without.
      if (state.library.films.some((f) => f.id === id && f.tmdbId !== meta.tmdbId && !state.library.films.some((other) => other.tmdbId === meta.tmdbId && !isSame(other, f, meta.tmdbId))))
        await edit((library) => { library.films.find((f) => f.id === id)!.tmdbId = meta.tmdbId; });
    } catch { failed.add(film.id); tried.delete(film.id); if (!state.meta[film.id]) { lose(film.id); } }
  }
  working--;
}

let gathering = false;
/** Asked for by the page that was opened while the one before was still gathering. */
let after: { films: Film[]; wanted: () => boolean } | null = null;
/** Gathers what is missing for every film on this phone, one after another with a rest between, so that they can be ordered and found by the people who made them. */
export async function wantAll(films: Film[], wanted: () => boolean): Promise<void> {
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  if (gathering) { after = { films, wanted }; return; }
  gathering = true;
  for (const film of films) {
    if (!wanted()) break;
    const known = state.meta[film.id];
    if ((known && !isStale(known) && !isOther(film, known)) || tried.has(film.id)) continue;
    wantMeta(film);
    // Each film needs several requests, and the Worker takes only so many a minute.
    do await new Promise((done) => setTimeout(done, 1500)); while (wanted() && (working || document.hidden));
    if (!navigator.onLine || !tried.has(film.id)) break; // it could not be reached, and the rest wait until the page is opened again
  }
  gathering = false;
  const then = after;
  after = null;
  if (then?.wanted()) await wantAll(then.films, then.wanted);
}

let saving = false;
/** Saves the posters of the films on the watchlist, the small copies, before they are asked for, so that they are there without a connection. The app's own worker keeps them. Slowly, one after another, and only while the app is looked at. */
export async function saveAhead(films: () => Film[], rest = 600): Promise<void> {
  if (saving || !('caches' in globalThis) || !navigator.serviceWorker?.controller || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  saving = true;
  try {
    for (const film of films()) {
      const poster = state.meta[film.id]?.poster;
      if (!poster || await caches.match(posterUrl(poster, 342), { ignoreVary: true })) continue;
      if (!navigator.onLine || document.hidden || state.choosing) break; // it goes on the next time the app is opened
      if (!await fetch(posterUrl(poster, 342)).then((got) => got.ok || got.status === 404, () => false)) break;
      await new Promise((done) => setTimeout(done, rest));
    }
  } catch { /* a phone without room, or that keeps nothing in private browsing */ }
  saving = false;
}

/**
 * Forgets every poster that was chosen and every picture kept, and chooses them all again, one film after another, those waiting to be seen first.
 * What is shown now stays until the new one is there. It goes on when its page is left, and what is not reached this time is chosen when it is next needed.
 */
export async function chooseAgain(rest = 20_000): Promise<boolean> {
  if (state.choosing) return true;
  if (!navigator.onLine) return false;
  const waiting = new Set(state.library.watchlist.map((w) => w.filmId)), films = [...state.library.films].sort((a, b) => Number(waiting.has(b.id)) - Number(waiting.has(a.id)));
  state.choosing = { done: 0, all: films.length };
  state.meta = Object.fromEntries(Object.entries(state.meta).map(([id, meta]) => [id, { ...meta, shape: undefined }]));
  [state.named, state.shades] = [{}, {}];
  forgetChoices();
  gone.clear();
  for (const known of [tried, fetched, strangers]) known.clear();
  changed();
  try {
    await keep({ named: {}, shades: {}, choices: {}, ...Object.fromEntries(Object.entries(state.meta).map(([id, meta]) => [one('meta', id), meta])) });
    if ('caches' in globalThis) for (const name of await caches.keys()) if (name.startsWith('posters')) await caches.delete(name);
    let missed = 0;
    for (const film of films) {
      if (!navigator.onLine) return false;
      const ask = async () => { failed.delete(film.id); wantMeta(film); while (working) await new Promise((next) => setTimeout(next, 50)); return !failed.has(film.id); };
      // The Worker takes only so many requests a minute, so one that was turned down is asked for once more, later.
      if (!await ask()) { await new Promise((next) => setTimeout(next, missed ? rest / 20 : rest)); tried.delete(film.id); if (!await ask()) missed++; }
      changeOver(); // it was asked for, so nobody has to leave the app first
      state.choosing = { ...state.choosing, done: state.choosing.done + 1 };
      changed();
    }
    return !missed;
  } finally { state.choosing = null; changed(); }
}

/** Whether a film's poster has been read, by the rules of today. */
export const isRead = ({ id }: Film) => { const look = state.looks[id]; return !!look && look.poster === state.meta[id]?.poster && look.read === READ; };
/** Whether it is also known how much colour is on it, which an older version did not ask. */
const isPainted = (film: Film) => isRead(film) && !!state.looks[film.id].paint;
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
    if (poster && !isPainted(one)) { await wantLook(one); setTimeout(next, 120); } else void next();
  };
  setTimeout(next, 400);
}
export async function wantLook(film: Film): Promise<void> {
  const poster = state.meta[film.id]?.poster;
  if (!poster || isPainted(film) || reading.has(poster)) return;
  reading.add(poster);
  const before = isRead(film); // then nothing is seen to change
  try {
    const look = await readLook(poster, readAs(state.meta[film.id])); // several are read at once, so the others are gathered only after it
    state.looks = { ...state.looks, [film.id]: look };
    if (!before) readAt.set(film.id, performance.now());
    changed();
    await keepFilm(film.id);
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
    await keep({ [one('people', id)]: state.people[id] });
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

/** Chooses the poster of a film that is not on this phone, reads its colours, and keeps the choice. */
async function decide(found: Meta): Promise<Chosen & { settled: boolean }> {
  const before = isSettled(found.tmdbId) && chosenFor(found.tmdbId);
  if (before) return { ...before, settled: true };
  const own = found.poster!, others = found.others ?? [], { poster, twin, settled } = await choosePoster(own, others);
  const look = await readLook(poster, { own: twin ? own : undefined, clean: poster !== own }), one = { poster, empty: look.place?.empty ?? 0, ...(poster !== own && { own, twin }) };
  strangers.set(poster, look);
  state.shades = { ...state.shades, [poster]: look.colours[0] };
  if (settled) {
    remember(found.tmdbId, one);
    await keep({ choices: choices(), shades: state.shades });
    await dropCopies(poster, [own, ...others]).catch(() => {});
  }
  return { ...one, settled };
}
/** Films whose poster was asked for since the app was opened, so that one that cannot be had is not asked for again and again. */
const gone = new Set<number>();
/** Two at a time, since most of it is waiting for pictures. More would ask the Worker for more than it gives one person in a minute. */
const lanes: Promise<unknown>[] = [Promise.resolve(), Promise.resolve()];
let lane = 0;
/** Chooses the posters of films a page leads to, before they are opened: a few at a time, and only while the page is there and the phone has nothing else to do. */
export async function wantChoices(films: { title: string; year: number | null; tmdbId?: number | null; poster?: string | null }[], wanted: () => boolean): Promise<void> {
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  const known = new Set(state.library.films.map((f) => f.tmdbId));
  await Promise.all(films.map(({ title, year, tmdbId, poster }) => {
    if (!tmdbId || !poster || known.has(tmdbId)) return;
    const one = async () => {
      while (wanted() && (working || document.hidden)) await new Promise((done) => setTimeout(done, 300));
      if (!wanted() || !navigator.onLine || gone.has(tmdbId) || isSettled(tmdbId)) return;
      gone.add(tmdbId);
      const found = fetched.get(tmdbId) ?? await fetchMeta({ title, year, tmdbId }, true);
      if (!found?.poster) return;
      fetched.set(tmdbId, found);
      await decide(found);
      gone.delete(tmdbId); // a choice that was made is known by itself
      changed();
    };
    lane = (lane + 1) % lanes.length;
    // What could not be reached is asked for again when a page next leads to it.
    return lanes[lane] = lanes[lane].then(one).catch(() => { gone.delete(tmdbId); });
  }));
}

const settling = new Set<string>();
/** The poster a named film is shown with at full width, chosen as for its own page, and how much empty sky it begins with. */
export async function wantLarge(film: { title: string; year: number; tmdbId?: number }): Promise<void> {
  const key = namedAs(film), entry = state.named[key];
  if (!entry?.poster || entry.large || settling.has(key)) return;
  settling.add(key);
  const own = entry.poster;
  let large = { poster: own, empty: 0 }, sure = false;
  try {
    const found = fetched.get(entry.tmdbId) ?? await fetchMeta({ title: film.title, year: film.year, tmdbId: entry.tmdbId }, true);
    if (found) fetched.set(entry.tmdbId, found);
    if (found) { const { settled, ...one } = await decide(found); large = { poster: one.poster, empty: one.empty }; sure = settled; }
  } catch { /* the film's own poster is shown from its top until the next visit */ }
  settling.delete(key);
  state.named = { ...state.named, [key]: { ...entry, large } };
  changed();
  if (sure) await keep({ named: state.named });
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
