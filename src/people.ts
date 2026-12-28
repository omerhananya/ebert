// The people who made a film, and their other films. Pure functions over plain data. The rules are in docs/RULES.md.
import type { Pillar } from './pack.ts';
import type { Found, Meta, Part } from './tmdb.ts';

/** What someone does on a film. Each has a picture: the one of its pillar, or its own for the two that belong to none. */
export type Work = Pillar | 'editing' | 'directing';
export const WORKS: Work[] = ['story', 'acting', 'staging', 'camera', 'sound', 'editing', 'directing'];

/** TMDB's names for the jobs, with the work each belongs to and what someone who does it is called. */
export const JOBS: Record<string, { work: Work; called: string }> = {
  Director: { work: 'directing', called: 'Director' },
  Screenplay: { work: 'story', called: 'Writer' },
  Writer: { work: 'story', called: 'Writer' },
  Editor: { work: 'editing', called: 'Editor' },
  'Director of Photography': { work: 'camera', called: 'Cinematographer' },
  'Production Design': { work: 'staging', called: 'Production designer' },
  'Production Designer': { work: 'staging', called: 'Production designer' },
  'Art Direction': { work: 'staging', called: 'Art director' },
  'Set Decoration': { work: 'staging', called: 'Set decorator' },
  'Original Music Composer': { work: 'sound', called: 'Composer' },
  'Sound Designer': { work: 'sound', called: 'Sound designer' },
  'Supervising Sound Editor': { work: 'sound', called: 'Sound editor' },
  'Sound Re-Recording Mixer': { work: 'sound', called: 'Sound mixer' },
  'Production Sound Mixer': { work: 'sound', called: 'Sound mixer' },
};

/** `called` is what they are called for all they did on the film. Answers kept from before it was sent have none. */
export interface Credit extends Found { works: Work[]; called?: string[]; released: string; votes: number }
/** `known` is the work TMDB says they are known for, or null when it is none that the app shows. Answers kept from before it was sent have none. */
export interface Person { id: number; name: string; photo: string | null; known?: Work | null; films: Credit[]; at?: string }

/** TMDB's names for the departments someone can be known for. */
export const DEPARTMENTS: Record<string, Work> = { Directing: 'directing', Writing: 'story', Acting: 'acting', Camera: 'camera', Editing: 'editing', Art: 'staging', Sound: 'sound' };

/**
 * The one work whose picture someone's page has, whichever credit led there: what TMDB says they are known for, if they have a film for it.
 * Otherwise what they did on the most films, and of two as frequent, the one that comes first here.
 */
const FIRST: Work[] = ['directing', 'story', 'acting', 'camera', 'editing', 'staging', 'sound'];
export function mainWork(person: Pick<Person, 'known' | 'films'>): Work | null {
  const often = (work: Work) => person.films.filter((f) => f.works.includes(work)).length;
  if (person.known && often(person.known)) return person.known;
  const most = [...FIRST].sort((a, b) => often(b) - often(a))[0];
  return often(most) ? most : null;
}
/** Whether a director writes their films: at least half of those they directed. */
export function writesToo(films: Credit[]): boolean {
  const directed = films.filter((f) => f.works.includes('directing'));
  return directed.length > 0 && directed.filter((f) => f.works.includes('story')).length * 2 >= directed.length;
}

/** The page of someone who worked on a film, after the film's own path. */
export const personPage = (id: number, work: Work) => `person-${id}-${work}`;
export function readPersonPage(page: string): { id: number; work: Work } | null {
  const [, id, work] = /^person-([1-9]\d{0,9})-([a-z]+)$/.exec(page) ?? [];
  return WORKS.includes(work as Work) ? { id: Number(id), work: work as Work } : null;
}

/** What they are called on this film. A director who also wrote it is both. */
export function calledOn(meta: Pick<Meta, 'crew'> | undefined, name: string, work: Work): string {
  if (work === 'acting') return 'Actor';
  const jobs = meta?.crew.filter((c) => c.name === name).map((c) => JOBS[c.job]).filter(Boolean) ?? [];
  if (work === 'directing') return jobs.some((j) => j.work === 'story') ? 'Director and writer' : 'Director';
  return jobs.find((j) => j.work === work)?.called ?? Object.values(JOBS).find((j) => j.work === work)!.called;
}

const MOST = 24;
/**
 * The films to show for one kind of work, oldest first. Unreleased ones are left out, and so are those with fewer than one rating for every
 * hundred that the best known has, which keeps out music videos and odds and ends. Of the rest, the 24 with the most ratings. A film in
 * `keep` stays whatever its ratings.
 */
export function filmsOf(person: Person, work: Work, today: string, keep: (film: Credit) => boolean): Credit[] {
  const out = person.films.filter((f) => f.works.includes(work) && f.released && f.released <= today);
  const least = Math.max(0, ...out.map((f) => f.votes)) / 100;
  const kept = out.filter(keep), rest = out.filter((f) => !keep(f) && f.votes >= least).sort((a, b) => b.votes - a.votes);
  const known = [...kept, ...rest.slice(0, Math.max(0, MOST - kept.length))];
  return known.sort((a, b) => a.released.localeCompare(b.released) || a.title.localeCompare(b.title));
}

/** Everything to show on someone's page, whatever way the reader came: the films of each kind of work, once each, oldest first. */
export function allOf(person: Person, today: string, keep: (film: Credit) => boolean): Credit[] {
  const shown = new Set(WORKS.flatMap((work) => filmsOf(person, work, today, keep)));
  return [...shown].sort((a, b) => a.released.localeCompare(b.released) || a.title.localeCompare(b.title));
}
/** What someone is called for all of these films together, the most frequent first. Empty while any of them does not say. */
export function rolesOf(films: Credit[]): string[] {
  if (films.some((f) => !f.called)) return [];
  const often = new Map<string, number>();
  for (const role of films.flatMap((f) => f.called!)) often.set(role, (often.get(role) ?? 0) + 1);
  return [...often.keys()].sort((a, b) => often.get(b)! - often.get(a)!);
}

export const PARTS = 8;
/** The films the picture is made of: eight that follow each other, with the one the reader came from among them. */
export function around<T>(films: T[], here: number, parts = PARTS): T[] {
  const from = Math.min(Math.max(0, here - Math.floor(parts / 2)), Math.max(0, films.length - parts));
  return films.slice(from, from + parts);
}

/** Cuts a line of names where someone who has a page is named. The longest name is found first, so no one is cut in two. */
export function linked(text: string, people: { name: string; id: number }[]): (string | { name: string; id: number })[] {
  const names = [...people].filter((p) => p.name).sort((a, b) => b.name.length - a.name.length);
  for (const person of names) {
    const at = text.indexOf(person.name);
    if (at < 0) continue;
    const rest = names.filter((p) => p !== person);
    return [...linked(text.slice(0, at), rest), person, ...linked(text.slice(at + person.name.length), rest)].filter((part) => part !== '');
  }
  return text ? [text] : [];
}

/** Everyone TMDB credits with one kind of work on a film, as far as they have a page there. */
export function makers(meta: Meta | undefined, work: Work): { name: string; id: number }[] {
  const names = work === 'acting' ? meta?.cast ?? [] : meta?.crew.filter((c) => JOBS[c.job]?.work === work).map((c) => c.name) ?? [];
  return [...new Set(names)].flatMap((name) => (meta?.ids?.[name] ? [{ name, id: meta.ids[name] }] : []));
}

/** Films that belong together because of who made them. */
export interface Kin {
  work: Work;
  who: { name: string; id: number }[];
  /** `by` names who made it, when that is not everyone in `who`. */
  films: { credit: Credit; by?: string[] }[];
}
/** Whose other films stand on the page Lineage, after the director's, and in which order. */
const CREW: Work[] = ['camera', 'editing', 'staging', 'sound'];
const CALLED = ['Cinematographer', 'Editor', 'Production designer', 'Composer'];
/** What someone did on a film of their kin when it was not the job of that name: “as art director” for a production designer. */
export function otherJob(credit: Credit, work: Work): string | null {
  const jobs = Object.values(JOBS).filter((j) => j.work === work), did = (credit.called ?? []).filter((c) => jobs.some((j) => j.called === c));
  return !CREW.includes(work) || !did.length || did.includes(CALLED[CREW.indexOf(work)]) ? null : `as ${did[0].toLowerCase()}`;
}
/** Everyone whose films Lineage asks for: the directors, then the crew, two for each kind of work at most. */
export function relatives(meta: Meta | undefined): { work: Work; who: { name: string; id: number }[] }[] {
  const crew = CREW.map((work) => ({ work, who: makers(meta, work).filter((p) => CALLED.includes(calledOn(meta, p.name, work))).slice(0, 2) }));
  return [{ work: 'directing' as Work, who: makers(meta, 'directing').slice(0, 2) }, ...crew].filter(({ who }) => who.length);
}
/**
 * The films around a film. First all of the director's, this one among them, then those on this phone that someone else in the crew made too.
 * A film that has been named is not named again. People who have not been looked up yet are passed over.
 */
export function lineageOf(meta: Meta | undefined, people: Record<number, Person>, today: string, mine: (film: Credit) => boolean, here: (film: Credit) => boolean, before: number[] = []): Kin[] {
  const kin: Kin[] = [], named = new Set(before);
  for (const { work, who } of relatives(meta)) {
    // Two who direct together have their films in one list. Two of the crew have one each.
    for (const group of work === 'directing' ? [who] : who.map((p) => [p])) {
      const found = new Map<number, { credit: Credit; by: string[] }>(), known = group.filter((p) => people[p.id]);
      for (const p of known) for (const credit of filmsOf(people[p.id], work, today, mine)) {
        if (work === 'directing' ? !here(credit) && named.has(credit.tmdbId) : !mine(credit) || here(credit) || named.has(credit.tmdbId)) continue;
        const film = found.get(credit.tmdbId) ?? { credit, by: [] };
        film.by.push(p.name);
        found.set(credit.tmdbId, film);
      }
      if (![...found.values()].some(({ credit }) => !here(credit))) continue;
      for (const id of found.keys()) named.add(id);
      const films = [...found.values()].sort((a, b) => a.credit.released.localeCompare(b.credit.released) || a.credit.title.localeCompare(b.credit.title));
      kin.push({ work, who: known, films: films.map(({ credit, by }) => (by.length < known.length && !here(credit) ? { credit, by } : { credit })) });
    }
  }
  return kin;
}

/** The other films of its series that are out, and this one among them, oldest first. Of a long series, the `most` in a row around this film. */
export function seriesOf(meta: Meta | undefined, today: string, here: (film: Part) => boolean, most = 12): Part[] {
  const films = (meta?.series ?? []).filter((f) => here(f) || (f.released && f.released <= today)).sort((a, b) => (a.released || '9999').localeCompare(b.released || '9999'));
  const own = films.findIndex(here);
  return own < 0 || films.length < 2 ? [] : around(films, own, most);
}

/** Breaks a name into the two lines that leave the longer one shortest. A single word stays on one. */
export function twoLines(name: string): string[] {
  const words = name.trim().split(/\s+/);
  let best = [name.trim()], least = Infinity;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')], long = Math.max(...lines.map((l) => l.length));
    if (long < least) { least = long; best = lines; }
  }
  return best;
}
