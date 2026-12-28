// Which poster each film is shown with. Those the Guide and the packs name are chosen before the app is built, by scripts/posters.ts. The phone chooses
// the others by the same rules, once each, and keeps the choice by the film's number, so that it is the same on every page and in a backup.
import file from '../content/posters.json' with { type: 'json' };
import { isPast, SHAPE, type Meta } from './tmdb.ts';

/** `own` is TMDB's poster where another one is shown, and `empty` how many of its 90 rows are empty at the top. */
export interface Chosen { poster: string; empty: number; own?: string; twin?: boolean }
/** One this phone made: when, and by which version of the rules. */
export interface Choice extends Chosen { at: string; rules: number }
export type Choices = Record<string, Choice>;

// TMDB wants nothing to be kept for longer than six months. After that each phone chooses for itself.
const shipped = isPast(file.at) ? {} : file.films as unknown as Record<string, [string, number, string?, number?]>;
let made: Choices = {};

export function chosenFor(tmdbId: number | null | undefined): Chosen | undefined {
  if (!tmdbId) return;
  const one = shipped[tmdbId];
  return one ? { poster: one[0], empty: one[1], ...(one[2] && { own: one[2], twin: !!one[3] }) } : made[tmdbId];
}
/** Whether that choice was made by the rules of today. One by older rules is shown until the phone has chosen again. */
export const isSettled = (tmdbId: number | null | undefined) => !!tmdbId && (!!shipped[tmdbId] || made[tmdbId]?.rules === SHAPE);
/** The poster a film is shown with where the page knows only what TMDB said. */
export const shownWith = (film: { tmdbId?: number | null; poster?: string | null }) => chosenFor(film.tmdbId)?.poster ?? film.poster ?? null;

export const choices = () => made;
export const forgetChoices = () => { made = {}; };
export function remember(tmdbId: number, { poster, empty, own, twin }: Chosen, at = new Date().toISOString(), rules = SHAPE) {
  if (tmdbId && !shipped[tmdbId]) made = { ...made, [tmdbId]: { poster, empty, ...(own && { own, twin: !!twin }), at, rules } };
}
const isPath = (path: unknown) => typeof path === 'string' && /^\/[\w-]+\.(jpg|jpeg|png|webp)$/.test(path);
/** Takes choices that were saved, on this phone or in a backup. Those too old to keep are left out, and none takes the place of one by newer rules. */
export function takeChoices(saved: unknown) {
  if (!saved || typeof saved !== 'object') return;
  for (const [id, one] of Object.entries(saved as Choices)) {
    if (/^\d+$/.test(id) && Number.isInteger(one?.rules) && one.rules <= SHAPE && one.rules >= (made[id]?.rules ?? 0) && !isPast(one.at) && isPath(one.poster) && (one.own === undefined || isPath(one.own)) && Number.isFinite(one.empty)) remember(Number(id), one, one.at, one.rules);
  }
}

/** Details of a film with the poster that was chosen for it, if one was. */
export function withChosen(meta: Meta): Meta {
  const one = chosenFor(meta.tmdbId);
  if (!one || meta.poster === one.poster) return meta;
  const { own: _, twin: __, ...rest } = meta;
  return { ...rest, poster: one.poster, ...(one.own && { own: one.own, twin: one.twin }) };
}
