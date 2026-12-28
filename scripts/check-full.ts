// Says where a pack is thinner than the approved ones. Its lines can all be true and still be too few, so this is asked for before a pack is handed over.
import { PILLARS, type Pack } from '../src/pack.ts';

/** What every approved pack reaches, or all but one of them. */
export const FULL = { sources: 18, makers: 8, words: 650, together: 13, shortest: 20, themes: 3, links: 10, anecdotes: 4, stories: 100, quotes: 6 };
const words = (text: string) => text.trim().split(/\s+/).length;

export function thinIn(pack: Pack): string[] {
  const who = new Map(pack.sources.map((s) => [s.id, s.person])), thin: string[] = [];
  const paragraphs = PILLARS.flatMap((p) => [...pack.pillars[p].notes.map((n, i) => ({ at: `${p}, note ${i + 1}`, ...n })), ...pack.pillars[p].after ? [{ at: `${p}, after`, ...pack.pillars[p].after }] : []]);
  const least = (what: string, have: number, need: number) => { if (have < need) thin.push(`${what}: ${have}, and ${need} are needed`); };
  least('cited sources', pack.sources.length, FULL.sources);
  least('cited pages with people who made the film', pack.sources.filter((s) => s.role === 'filmmaker').length, FULL.makers);
  for (const p of PILLARS) least(`notes on ${p}`, pack.pillars[p].notes.length, 3);
  least('words in the paragraphs of the five pillars', paragraphs.reduce((sum, n) => sum + words(n.text), 0), FULL.words);
  least('paragraphs that bring two people together', paragraphs.filter((n) => new Set(n.sources.map((id) => who.get(id))).size > 1).length, FULL.together);
  for (const n of paragraphs) if (words(n.text) < FULL.shortest) thin.push(`${n.at} has only ${words(n.text)} words`);
  least('themes', pack.themes.length, FULL.themes);
  least('lines under the themes', pack.themes.reduce((sum, t) => sum + t.links.length, 0), FULL.links);
  least('anecdotes', pack.anecdotes.length, FULL.anecdotes);
  least('words in the anecdotes', pack.anecdotes.reduce((sum, a) => sum + words(a.text), 0), FULL.stories);
  least('short quotes in the paragraphs, answers, and anecdotes', [...paragraphs, ...pack.reactions.flatMap((r) => r.views), ...pack.anecdotes].filter((n) => 'quote' in n && n.quote).length, FULL.quotes);
  return thin;
}
