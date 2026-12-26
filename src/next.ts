// Where an evening leads: one chapter of the Guide, and one film. The rules are in docs/RULES.md.
import { chaptersOn, type Chapter } from './lessons.ts';
import { isWatched, listedAs, momentsOf, sharing, watchedLatest, type Film, type Library, type Note } from './library.ts';
import type { Pack, Pillar } from './pack.ts';
import type { Meta } from './tmdb.ts';

type Moment = Note & { at: number };
/** The moments of the last evening with a film that have words, and are about a pillar. */
export const momentsAbout = (library: Library, filmId: string, pillar: Pillar): Moment[] => momentsOf(library, filmId).filter((n) => n.text && n.pillar === pillar);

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
  const others = library.films.filter((f) => f.id !== film.id), waits = new Map(library.watchlist.map((w, i) => [w.filmId, i]));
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
