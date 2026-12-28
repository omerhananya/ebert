// Finds films by their name or by who made them, even when a letter is wrong. The rules are in docs/RULES.md.
import { listed, plain, type Film } from './library.ts';
import type { Meta } from './tmdb.ts';

/** How many letters are wrong, missing, extra, or swapped, counted against the start of a word. */
function slips(typed: string, word: string): number {
  const rows = [Array.from({ length: word.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= typed.length; i++) {
    rows[i] = [i];
    for (let j = 1; j <= word.length; j++) {
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + (typed[i - 1] === word[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && typed[i - 1] === word[j - 2] && typed[i - 2] === word[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
    }
  }
  return Math.min(...rows[typed.length]);
}
/** 0 when every typed word starts a word of the name, more for each slip, and null when it is something else. */
export function near(query: string, name: string): number | null {
  const words = plain(name).split(' ');
  let sum = 0;
  for (const typed of plain(query).split(' ')) {
    const best = Math.min(...words.map((word) => slips(typed, word)));
    if (best > (typed.length < 4 ? 0 : typed.length < 8 ? 1 : 2)) return null;
    sum += best;
  }
  return sum;
}

export interface Hit { film: Film; /** Why it was found, when that is not its name. */ why: string | null }
/** The films that fit best, with the people in them who do. A slip counts only when nothing was typed right. Names that begin with what was typed come first, and among them those that are `wanted`. */
export function lookUp(films: Film[], meta: Record<string, Meta | undefined>, query: string, wanted: (film: Film) => boolean = () => false): { hits: Hit[]; people: string[] } {
  if (!plain(query)) return { hits: [], people: [] };
  const found: (Hit & { score: number; who: string[] })[] = [];
  for (const film of films) {
    const about = meta[film.id], title = near(query, film.title);
    const crew = (about?.crew ?? []).filter((c) => c.job === 'Director').map((c) => c.name), cast = [...about?.cast ?? [], ...about?.billed ?? []];
    const of = (names: string[]) => [...new Set(names)].map((name) => ({ name, score: near(query, name) })).filter((p): p is { name: string; score: number } => p.score !== null);
    const [made, played] = [of(crew), of(cast)], score = Math.min(title ?? 9, ...made.map((p) => p.score), ...played.map((p) => p.score));
    if (score === 9) continue;
    const best = (list: typeof made) => list.filter((p) => p.score === score).map((p) => p.name);
    const [by, by2] = [best(made), best(played)];
    found.push({ film, score, who: [...by, ...by2], why: title === score ? null : by.length ? `Directed by ${listed(by)}` : `Starring ${listed(by2)}` });
  }
  const best = Math.min(...found.map((f) => f.score)), hits = found.filter((f) => f.score === best);
  const often = new Map<string, number>();
  for (const name of hits.flatMap((f) => [...new Set(f.who)])) often.set(name, (often.get(name) ?? 0) + 1);
  const begins = (film: Film) => Number(plain(film.title).replace(/^(the|a|an) /, '').startsWith(plain(query)) || plain(film.title).startsWith(plain(query)));
  hits.sort((a, b) => Number(!!a.why) - Number(!!b.why) || begins(b.film) - begins(a.film) || Number(wanted(b.film)) - Number(wanted(a.film)) || a.film.title.localeCompare(b.film.title, 'en') || (a.film.year ?? 0) - (b.film.year ?? 0));
  return { hits: hits.map(({ film, why }) => ({ film, why })), people: [...often.keys()].sort((a, b) => often.get(b)! - often.get(a)!).slice(0, 3) };
}
