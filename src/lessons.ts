// The Guide's own text, and where the packs talk about the same things.
import guide from '../content/guide.json' with { type: 'json' };
import { isWatched, plain, type Film, type Library } from './library.ts';
import { PILLARS, sourcesFor, withTerms, type Pack, type PackNote, type Pillar } from './pack.ts';

export interface Book { id: string; person: string; title: string; year: number; url?: string }
/** Something a book says, and where in it. */
export interface Cited { text: string; source: string; at: string }
/** Some text under a name of its own, by paragraph. In all of a chapter's text, *this* is the name of a film. */
export interface Told { name: string; text: string[] }
export interface Named { title: string; year: number; tmdbId: number }
export interface Chapter {
  id: string; name: string; when?: string; ask: string;
  /** The pillar it is about, by the chapter of the book that its pages are in. Whole kinds of film and movements have none. */
  pillar?: Pillar;
  /** The book that all of it comes from, and its pages. */
  source: string; at: string;
  /** What it is, and what it does to someone watching. */
  is: string[]; does: string;
  /** Which part its drawing stands beside, and the words under what is drawn. */
  drawing: { by: 'is' | 'does' | 'more'; says?: string[] };
  ways?: { film?: Named; each: { name: string; text: string }[] };
  more?: Told[];
  /** Films, with what to look for in them. The first one is large, so its poster has to have no border of its own. */
  films?: (Named & { text: string })[];
  after?: Told;
  /** What finds it in the packs. */
  words: string[];
}
export interface Part { id: string; name: string; idea: string; chapters: string[] }
export interface Meaning extends Cited { term: string }
export interface Guide { sources: Book[]; parts: Part[]; chapters: Chapter[]; terms: Meaning[] }

export const { sources: BOOKS, parts: PARTS, terms: TERMS } = guide as Guide;
/** In the order of the parts. */
export const CHAPTERS = PARTS.flatMap((part) => part.chapters.map((id) => (guide as Guide).chapters.find((c) => c.id === id)!));
/** The chapter at an address in the app. */
export const chapterAt = (to: string) => CHAPTERS.find((c) => to === `guide/${c.id}`);
export const partOf = (chapter: string) => PARTS.find((part) => part.chapters.includes(chapter));

/** Text of a chapter in pieces: *this* is the name of a film, and {what is said|Term} leads to the meaning of a term. */
export const pieces = (text: string) => text.split(/(\*[^*]+\*|\{[^{}|]+\|[^{}|]+\})/).filter(Boolean).map((s) => {
  const [said, term] = s.slice(1, -1).split('|');
  return s[0] === '*' ? { film: said } : s[0] === '{' ? { said, term } : s;
});
/** All the text of a chapter in which terms can be marked, in the order in which it is read. */
export const textOf = ({ is, does, ways, more = [], after }: Chapter) => [...is, ...ways?.each.map((w) => w.text) ?? [], does, ...more.flatMap((m) => m.text), ...after?.text ?? []];
export const termsOf = (chapter: Chapter) => textOf(chapter).flatMap(pieces).flatMap((p) => (typeof p !== 'string' && p.term ? [p.term] : []));

const isNamed = (film: Film) => (named: Named) => (film.tmdbId ? named.tmdbId === film.tmdbId : named.year === film.year && plain(named.title) === plain(film.title));
/** The chapters that name a film, in the Guide's order. */
export const chaptersOn = (film: Film) => CHAPTERS.filter((c) => [...c.films ?? [], ...(c.ways?.film ? [c.ways.film] : [])].some(isNamed(film)));

const among = (list: string[] | undefined, term: string) => !!list?.some((t) => t.toLowerCase() === term.toLowerCase());
/** The chapter that a term belongs to, if there is one: of those that mention it, the one that is about it, or else the first. */
export const chapterOf = (term: string) => {
  const listed = CHAPTERS.filter((c) => among(termsOf(c), term));
  return listed.find((c) => among(c.words, term)) ?? listed[0];
};

const uses = (text: string, word: string) => withTerms(text, [{ term: word, definition: '', sources: [] }]).some((part) => typeof part !== 'string');

export interface Passage { film: Film; pack: Pack; pillar: Pillar; note: PackNote }
/**
 * What the packs say, under a pillar or a theme, that uses a chapter's words: at most one passage for each film, the one with most of them, and two films at most.
 * Until a film has been watched, nothing with a spoiler is shown from it.
 */
export function passages({ words }: Pick<Chapter, 'words'>, library: Library, packs: Map<string, Pack>): Passage[] {
  return library.films.flatMap((film) => {
    const pack = packs.get(film.id), watched = isWatched(library, film);
    if (!pack) return [];
    const said = [...PILLARS.flatMap((pillar) => pack.pillars[pillar].notes.map((note) => ({ pillar, note }))), ...pack.themes.flatMap((theme) => theme.links.map((note) => ({ pillar: note.pillar, note })))];
    const found = said.map((one) => ({ film, pack, ...one, hits: words.filter((w) => uses(one.note.text, w)).length }))
      .filter(({ hits, note }) => hits > 0 && (watched || note.spoiler === 'none') && sourcesFor(pack, note).length > 0);
    return found.sort((a, b) => b.hits - a.hits).slice(0, 1);
  }).sort((a, b) => b.hits - a.hits || a.film.title.localeCompare(b.film.title)).slice(0, 2);
}
