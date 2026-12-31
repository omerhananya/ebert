// What a film on Films is said to be when it shares nobody with the one above it. The rule is in docs/RULES.md.
import file from '../content/essential.json' with { type: 'json' };
import type { Guide } from './lessons.ts';
import type { Film } from './library.ts';
import type { Meta } from './tmdb.ts';

/** The movements, as they are named in the line. Where the Guide says one was over sooner than its chapter is, `until` has that year. */
const MOVEMENTS: Record<string, { says: string; until?: number }> = {
  'early-cinema': { says: 'early cinema' }, expressionism: { says: 'German Expressionism' }, 'french-impressionism': { says: 'French Impressionism' }, surrealism: { says: 'Surrealism' }, 'soviet-montage': { says: 'Soviet Montage' },
  'italian-neorealism': { says: 'Italian Neorealism' }, 'french-new-wave': { says: 'French New Wave' }, 'new-hollywood': { says: 'New Hollywood', until: 1980 }, 'hong-kong': { says: 'Hong Kong cinema' },
};
const KINDS: Record<string, string> = {
  westerns: 'western', horror: 'horror', musicals: 'musical', war: 'war film', 'science-fiction': 'science fiction', fantasy: 'fantasy', mystery: 'mystery', thrillers: 'thriller', action: 'action', comedy: 'comedy',
  'sports-films': 'sports film', documentary: 'documentary', 'experimental-film': 'experimental film', animation: 'animation', drama: 'drama',
};
/** The years a chapter is about: “France, 1959 to 1964”, or “1980s and 1990s”. */
const yearsOf = (when: string) => { const all = [...when.matchAll(/(\d{4})(s?)/g)]; return [Number(all[0][1]), Number(all.at(-1)![1]) + (all.at(-1)![2] ? 9 : 0)]; };

/**
 * The line for each film that the Guide can say something of, by TMDB's number. A chapter on a movement also shows films from other times, beside its own,
 * and those do not belong to it. One made in its last year can have come out in the next. Kept in content/essential.json, so that Films need not wait for the whole Guide.
 */
export function essentials({ parts, chapters }: Guide): Record<string, string> {
  const said: Record<string, string> = {}, inPart = (id: string) => parts.find((p) => p.id === id)!.chapters.map((c) => chapters.find((one) => one.id === c)!);
  const say = (id: number, line: string) => { said[id] ??= line; };
  for (const { id, when, films = [] } of chapters) if (MOVEMENTS[id]) {
    const { says, until } = MOVEMENTS[id], [from, to] = yearsOf(when!);
    for (const film of films) if (film.year >= from && film.year <= (until ?? to + 1)) say(film.tmdbId, `essential ${says}`);
  }
  for (const { name, films = [] } of inPart('whole-films')) for (const film of films) if (film.title === name) say(film.tmdbId, 'a whole chapter in the Guide');
  for (const [id, says] of Object.entries(KINDS)) for (const film of chapters.find((c) => c.id === id)?.films ?? []) say(film.tmdbId, `essential ${says}`);
  return said;
}

const LINES: Record<string, string> = file;
/** What the Guide says of a film, by its number at TMDB. */
export const essential = (tmdbId: number | null | undefined): string | null => (tmdbId ? LINES[tmdbId] ?? null : null);
/** A film's own line: what the Guide says of it, or else who is in it or made it. In a documentary or an animated film the director comes first, since those billed are not seen acting. Null while nothing is known. */
export function ownLine(film: Pick<Film, 'tmdbId'>, meta: Meta | undefined): string | null {
  const says = essential(meta?.tmdbId ?? film.tmdbId);
  if (says || !meta) return says;
  const star = meta.cast?.[0], maker = meta.crew.find((c) => c.job === 'Director')?.name, by = maker && `directed by ${maker}`, stars = star && `starring ${star}`;
  return (meta.genres.some((g) => g === 'Documentary' || g === 'Animation') ? by || stars : stars || by) || meta.genres[0]?.toLowerCase() || null;
}
