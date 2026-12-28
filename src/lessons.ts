// The Guide's own text, and where the packs talk about the same things.
import { isWatched, plain, type Film, type Library } from './library.ts';
import { PILLARS, sourcesFor, withTerms, type Pack, type PackNote, type Pillar, type Term } from './pack.ts';

export interface Book { id: string; person: string; title: string; year: number; url?: string }
/** Something a book says, and where in it. */
export interface Cited { text: string; source: string; at: string }
/** Some text under a name of its own, by paragraph. In all of a chapter's text, *this* is the name of a film. */
export interface Named { title: string; year: number; tmdbId: number }
export interface Told { name: string; text: string[] }
/** `spoils` is a film that the text gives away, so it waits until that has been seen. */
export interface Passing extends Told { spoils?: Named }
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
  more?: Passing[];
  /** Films, with what to look for in them. The first one is large, so its poster has to have no border of its own. */
  films?: (Named & { text: string })[];
  after?: Told;
  /** What finds it in the packs. */
  words: string[];
}
export interface Part { id: string; name: string; idea: string; chapters: string[] }
/** What the terms are about, on their page. */
export const TOPICS = ['Story', 'Light', 'Frame', 'Moving', 'Cutting', 'Sound', 'Making', 'Ideas'] as const;
export interface Meaning extends Cited { term: string; topic: (typeof TOPICS)[number] }
export interface Guide { sources: Book[]; parts: Part[]; chapters: Chapter[]; terms: Meaning[] }

// The text is half of the app's size, and Tonight and Films do without it. So the app starts first, and then fetches it. Until it is there, all of these are empty.
export let BOOKS: Book[] = [], PARTS: Part[] = [], TERMS: Meaning[] = [];
/** In the order of the parts. */
export let CHAPTERS: Chapter[] = [];
let asked: Promise<void> | undefined;
/** Fetches the text once. If it cannot be had, whoever asks next tries again. */
export const fetchGuide = (): Promise<void> => (asked ??= import('../content/guide.json', { with: { type: 'json' } }).then(({ default: file }) => {
  const guide = file as Guide;
  ({ sources: BOOKS, parts: PARTS, terms: TERMS } = guide);
  CHAPTERS = PARTS.flatMap((part) => part.chapters.map((id) => guide.chapters.find((c) => c.id === id)!));
}, (error) => { asked = undefined; throw error; }));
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

/** Terms that mean nothing else in a sentence about a film, so every pack has a line under them. Cut, plot, or long shot can mean something else: a pack has to say so itself. */
export const PLAIN_TERMS = ['Academy ratio', 'Anamorphic lens', 'Aspect ratio', 'Backlighting', 'Canted framing', 'Cinematography', 'Close-up', 'Continuity editing', 'Crane shot', 'Crosscutting', 'Deep focus', 'Depth of field', 'Diegetic sound', 'Editing', 'Elliptical editing', 'Establishing shot', 'Extreme close-up', 'Extreme long shot', 'Eyeline match', 'Film noir', 'Flashback', 'Focal length', 'Freeze-frame', 'Graphic match', 'Handheld camera', 'High-key lighting', 'Jump cut', 'Key light', 'Kuleshov effect', 'Long take', 'Low-key lighting', 'Match on action', 'Medium close-up', 'Medium shot', 'Mise-en-scène', 'Montage sequence', 'Motion capture', 'Nondiegetic sound', 'Point-of-view shot', 'Racking focus', 'Rear projection', 'Shot/reverse shot', 'Slow motion', 'Sound bridge', 'Split screen', 'Steadicam', 'Storyboard', 'Telephoto lens', 'Three-point lighting', 'Time-lapse', 'Tracking shot', 'Voice-over', 'Whip pan', 'Wide-angle lens', 'Zoom lens'];
const MOST_IN_ONE = 2, MOST_ON_PAGE = 4;
/** A term as a card shows it. */
export const asTerm = (m: Meaning): Term => ({ term: m.term, definition: m.text, sources: [m.source] });
/** The terms a pack's text can lead to: its own, and those of the Guide that are always meant. */
export function termsFor(pack: Pack): Term[] {
  const own = pack.terms.filter((t) => sourcesFor(pack, t).length);
  return [...own, ...TERMS.filter((m) => PLAIN_TERMS.includes(m.term) && !among(own.map((t) => t.term), m.term)).map(asTerm)];
}
/** The paragraphs of one page, cut where a term gets its line: each term once on the page, two in a paragraph and four on the page at most, the first ones first. */
export function withLines(texts: string[], terms: Term[]): ReturnType<typeof withTerms>[] {
  const used = new Set<Term>();
  return texts.map((text) => {
    let here = 0;
    // Each is found first and only then left out, so that no shorter term is seen inside a longer one that already has its line.
    return withTerms(text, terms).reduce<ReturnType<typeof withTerms>>((parts, part) => {
      const before = parts.at(-1), marked = typeof part !== 'string' && !used.has(part.term) && here < MOST_IN_ONE && used.size < MOST_ON_PAGE;
      if (marked) { used.add(part.term); here++; return [...parts, part]; }
      const said = typeof part === 'string' ? part : part.said;
      return typeof before === 'string' ? [...parts.slice(0, -1), before + said] : [...parts, said];
    }, []);
  });
}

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

/** TMDB's genres that have a chapter, or half of one. Its “Music” has none, since a film about a band need not be a musical. */
const KINDS: Record<string, string> = { Comedy: 'comedy', Action: 'action', Thriller: 'thrillers', Crime: 'thrillers', Mystery: 'mystery', 'Science Fiction': 'science-fiction', Fantasy: 'fantasy', Western: 'westerns', War: 'war', Horror: 'horror', Documentary: 'documentary', Animation: 'animation', Romance: 'drama', Drama: 'drama' };
/** Two kinds of film that TMDB does not know. Only the Guide says so of a film. */
const OWN_KINDS: Record<string, string> = { musicals: 'Musical', 'sports-films': 'Sport' };
export interface Kind { name: string; chapter?: string }
/** Every kind a film is, with the chapter that explains it, if there is one. A kind whose chapter in the Guide shows this very film comes first, so that a way from there leads back. The others keep TMDB's order. */
export function kindsOf(film: Film, genres: string[] = []): Kind[] {
  const shown = new Set(chaptersOn(film).map((c) => c.id)), own = Object.keys(OWN_KINDS).filter((id) => shown.has(id));
  const all: Kind[] = [
    ...own.map((id) => ({ name: OWN_KINDS[id], chapter: id })),
    ...genres.filter((g) => g !== 'TV Movie' && !(g === 'Music' && own.includes('musicals'))).map((name) => ({ name, chapter: KINDS[name] })),
  ];
  const first = (kind: Kind) => (kind.chapter && shown.has(kind.chapter) ? 0 : 1);
  return all.sort((a, b) => first(a) - first(b)).map(({ name, chapter }, i) => ({ name: i ? name.toLowerCase() : name[0] + name.slice(1).toLowerCase(), chapter }));
}
