// How evenings, films, and the Guide hang together: where an evening leads, and what lies between two of them. The rules are in docs/RULES.md.
import { chaptersOn, type Chapter } from './lessons.ts';
import { isOut, isWatched, listedAs, momentsOf, pillarsOf, plain, sharing, watchedLatest, wordsOf, type Film, type Library, type Note, type Words } from './library.ts';
import { PILLARS, primerOf, voices, type Pack, type Pillar } from './pack.ts';
import type { Meta } from './tmdb.ts';

type Moment = Note & { at: number };
/** The moments of the last evening with a film that have words, and are about a pillar. */
export const momentsAbout = (library: Library, filmId: string, pillar: Pillar): Moment[] => momentsOf(library, filmId).filter((n) => n.text && pillarsOf(n).includes(pillar));

export interface Next {
  /** What the reader kept that the chapter is about. */
  moment?: Moment;
  chapter?: Chapter;
  /** `inChapter` when the chapter names it too. `says` is what it shares with the film otherwise. */
  film?: { film: Film; inChapter: boolean; says: string; listed: boolean };
}
/** Only what is true of both films connects them: a chapter that names them, someone who did the same work on both, or a theme of the same name. */
export function whereNext(library: Library, film: Film, meta: Record<string, Meta>, packs: Map<string, Pack>): Next {
  const about = (chapter: Chapter) => (chapter.pillar ? momentsAbout(library, film.id, chapter.pillar)[0] : undefined);
  const chapters = chaptersOn(film), chapter = chapters.find(about) ?? chapters[0], next: Next = { chapter, moment: chapter && about(chapter) };
  const day = dayOf(new Date().toISOString()), others = library.films.filter((f) => f.id !== film.id && (packs.has(f.id) || isOut(f, meta[f.id]?.released, day))), waits = new Map(library.watchlist.map((w, i) => [w.filmId, i]));
  const listed = others.filter((f) => listedAs(library, f)).sort((a, b) => waits.get(a.id)! - waits.get(b.id)!);
  const together = chapter && listed.find((f) => chaptersOn(f).includes(chapter));
  if (together) return { ...next, film: { film: together, inChapter: true, says: '', listed: true } };
  // The closest tie first, and of two equal ones the film that is higher on the list.
  const closest = (films: Film[]) => films.flatMap((f) => { const tie = sharing(film.id, f.id, meta, packs); return tie ? [{ film: f, ...tie }] : []; }).sort((a, b) => a.rank - b.rank)[0];
  const own = closest(listed), found = own ?? closest(others.filter((f) => packs.has(f.id) && !isWatched(library, f)));
  return found ? { ...next, film: { film: found.film, inChapter: false, says: found.says, listed: !!own } } : next;
}
export const leadsOn = (next: Next) => !!(next.chapter || next.film);

/** The film that the last evening leads to, which stands first among Tonight's suggestions. A last film that was logged somewhere else leads nowhere. */
export function ledTo(library: Library, meta: Record<string, Meta>, packs: Map<string, Pack>): string | undefined {
  const last = watchedLatest(library).find((w) => w.date);
  return last && last.film.markedWatched === last.date ? whereNext(library, last.film, meta, packs).film?.film.id : undefined;
}

/** A film on the day it was seen, and what was written about it. `day` is null when nobody knows it. */
export interface Evening { film: Film; day: string | null; words: Words[] }
/** The day of a moment where the reader is. A day by itself is kept. */
const dayOf = (at: string) => {
  if (at.length === 10) return at;
  const d = new Date(at);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
};
const after = (day: string, days: number) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
/** Every evening with something written about its film, and every one that was marked as seen in the app, newest first. */
export function evenings(library: Library): Evening[] {
  const seen = new Map<string, Set<string>>(), found = new Map<string, Evening>(), films = new Map(library.films.map((f) => [f.id, f]));
  const saw = (id: string, day: string) => seen.set(id, (seen.get(id) ?? new Set()).add(day));
  const at = (id: string, day: string | null) => { const key = `${id} ${day}`, one = found.get(key) ?? { film: films.get(id)!, day, words: [] }; found.set(key, one); return one; };
  for (const v of library.viewings) if (v.date) saw(v.filmId, v.date);
  for (const f of library.films) if (f.markedWatched) { saw(f.id, f.markedWatched); at(f.id, f.markedWatched); }
  for (const w of wordsOf(library)) {
    const written = w.date && dayOf(w.date), days = [...seen.get(w.filmId) ?? []].sort();
    // A film that ends after midnight was seen the day after its moments were kept.
    const late = written && w.kind === 'During' ? days.find((d) => d >= written && d <= after(written, 1)) : undefined;
    at(w.filmId, written && (late ?? days.findLast((d) => d <= written) ?? written)).words.push(w);
  }
  const last = (e: Evening) => e.words.map((w) => w.date ?? '').sort().at(-1) ?? '';
  // Within an evening the moments come first, in the order of the film, and then the rest as it was written.
  return [...found.values()].map((e) => ({ ...e, words: e.words.sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity) || (a.date ?? '').localeCompare(b.date ?? '')) }))
    .sort((a, b) => (b.day ?? '').localeCompare(a.day ?? '') || last(b).localeCompare(last(a)) || a.film.title.localeCompare(b.film.title, 'en'));
}
/** What two films that were seen one after the other have in common: a chapter that names both, or else a person or a theme. */
export function between(a: Film, b: Film, meta: Record<string, Meta>, packs: Map<string, Pack>): { chapter?: Chapter; says: string } | null {
  if (a.id === b.id) return null;
  const theirs = chaptersOn(b), chapter = chaptersOn(a).find((c) => theirs.includes(c));
  if (chapter) return { chapter, says: chapter.name };
  const says = sharing(a.id, b.id, meta, packs)?.says;
  return says ? { says: says[0].toUpperCase() + says.slice(1) } : null;
}

/** The other films whose packs have this theme, three at most: first those in which the most people raise it. `page` is the theme's page there. */
export function alsoAbout(theme: string, filmId: string, library: Library, packs: Map<string, Pack>): { film: Film; page: string }[] {
  return library.films.flatMap((film) => {
    const pack = film.id === filmId ? undefined : packs.get(film.id), i = pack?.themes.findIndex((t) => plain(t.name) === plain(theme)) ?? -1;
    return pack && i >= 0 ? [{ film, page: `theme-${i + 1}`, people: voices(pack, pack.themes[i].links.flatMap((l) => l.sources)) }] : [];
  }).sort((a, b) => b.people - a.people || a.film.title.localeCompare(b.film.title, 'en')).slice(0, 3).map(({ film, page }) => ({ film, page }));
}

type Role = [jobs: string[], made: string, too: string];
/** The work a pillar is known for, in the words of the credits. For the story the writers come first, and then the directors. */
const KNOWN_FOR: Record<Pillar, Role[]> = {
  story: [[['Screenplay', 'Writer'], 'Written', 'wrote'], [['Director'], 'Directed', 'directed']],
  acting: [],
  staging: [[['Production Design', 'Production Designer'], 'Designed', 'designed']],
  camera: [[['Director of Photography'], 'Shot', 'shot']],
  sound: [[['Original Music Composer'], 'Scored', 'scored']],
};
/** For a film without a primer: whom the reader knows from a film they have seen, one for each pillar. The film seen last comes first, and one that no other page has named. */
export function knownFrom(library: Library, film: Film, meta: Record<string, Meta>): { pillar: Pillar; text: string; film: Film }[] {
  const own = meta[film.id], seen = watchedLatest(library).map((w) => w.film).filter((f) => f.id !== film.id && meta[f.id]), named = new Set<string>();
  if (!own) return [];
  return PILLARS.flatMap((pillar) => {
    const met: { text: string; film: Film }[] = [], cast = (m: Meta) => [...(m.cast ?? []), ...(m.billed ?? [])];
    if (pillar === 'acting') for (const name of own.cast ?? []) for (const f of seen) if (cast(meta[f.id]).includes(name)) met.push({ film: f, text: `Starring ${name}, who was also in ${f.title}.` });
    for (const [jobs, made, too] of KNOWN_FOR[pillar]) {
      const who = (m: Meta) => [...new Set(m.crew.filter((c) => jobs.includes(c.job)).map((c) => c.name))];
      for (const name of who(own)) for (const f of seen) if (who(meta[f.id]).includes(name)) met.push({ film: f, text: `${made} by ${name}, who also ${too} ${f.title}.` });
    }
    const one = met.find((m) => !named.has(m.film.id)) ?? met[0];
    if (!one) return [];
    named.add(one.film.id);
    return [{ pillar, ...one }];
  });
}
/** Whether there is anything to read before a film. */
export const hasPrimer = (library: Library, film: Film, meta: Record<string, Meta>, pack?: Pack) => (!!pack && primerOf(pack).length > 0) || knownFrom(library, film, meta).length > 0;
