// The Guide's own text, and where the packs talk about the same things.
import guide from '../content/guide.json' with { type: 'json' };
import { isWatched, type Film, type Library } from './library.ts';
import { PILLARS, sourcesFor, withTerms, type Pack, type PackNote, type Pillar } from './pack.ts';

export interface Book { id: string; person: string; title: string; year: number; url?: string }
/** Something a book says, and where in it. */
export interface Cited { text: string; source: string; at: string }
export interface Chapter { id: string; name: string; ask: string; words: string[]; terms: string[]; is?: Cited; does?: Cited; but?: Cited }
export interface Meaning extends Cited { term: string }
export interface Guide { sources: Book[]; chapters: Chapter[]; terms: Meaning[] }

export const { sources: BOOKS, chapters: CHAPTERS, terms: TERMS } = guide as Guide;

/** The chapter that a term belongs to, if there is one. */
export const chapterOf = (term: string) => CHAPTERS.find((c) => c.terms.some((t) => t.toLowerCase() === term.toLowerCase()));

const uses = (text: string, word: string) => withTerms(text, [{ term: word, definition: '', sources: [] }]).some((part) => typeof part !== 'string');

export interface Passage { film: Film; pack: Pack; pillar: Pillar; note: PackNote }
/**
 * What the packs say that uses a chapter's words: at most one passage for each film, the one with most of them, and two films at most.
 * Until a film has been watched, nothing with a spoiler is shown from it.
 */
export function passages({ words }: Pick<Chapter, 'words'>, library: Library, packs: Map<string, Pack>): Passage[] {
  return library.films.flatMap((film) => {
    const pack = packs.get(film.id), watched = isWatched(library, film);
    if (!pack) return [];
    const found = PILLARS.flatMap((pillar) => pack.pillars[pillar].notes.map((note) => ({ film, pack, pillar, note, hits: words.filter((w) => uses(note.text, w)).length })))
      .filter(({ hits, note }) => hits > 0 && (watched || note.spoiler === 'none') && sourcesFor(pack, note).length > 0);
    return found.sort((a, b) => b.hits - a.hits).slice(0, 1);
  }).sort((a, b) => b.hits - a.hits || a.film.title.localeCompare(b.film.title)).slice(0, 2);
}
