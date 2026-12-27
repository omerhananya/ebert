// A reviewer may correct a pack and cut from it, and never add to it. This compares the pack before and after.
import type { Pack } from '../src/pack.ts';
import { PILLARS } from '../src/pack.ts';

const quotesOf = (pack: Pack) => JSON.stringify(pack).matchAll(/"quote":\{"text":("(?:[^"\\]|\\.)*")/g);

/** Everything the review added, in plain words. An empty list means it only corrected and cut. */
export function addedBy(before: Pack, after: Pack): string[] {
  const problems: string[] = [];
  const same = (what: string, a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) problems.push(`${what} was changed`); };
  const within = (what: string, had: string[], has: string[]) => { for (const one of has) if (!had.includes(one)) problems.push(`${what} “${one}” is new`); };
  const fewer = (what: string, had: unknown[], has: unknown[]) => { if (has.length > had.length) problems.push(`${what}: ${has.length}, and there were ${had.length}`); };
  same('the film', before.film, after.film);
  within('the line', (before.lines ?? []).map((l) => `${l.text} (${l.person}, ${l.source})`), (after.lines ?? []).map((l) => `${l.text} (${l.person}, ${l.source})`));
  within('the source', before.sources.map((s) => `${s.id} ${s.url}`), after.sources.map((s) => `${s.id} ${s.url}`));
  within('the reading', before.reading.map((r) => r.url), after.reading.map((r) => r.url));
  within('the influence', before.drewOn.map((d) => d.title), after.drewOn.map((d) => d.title));
  within('the term', before.terms.map((t) => t.term), after.terms.map((t) => t.term));
  within('the theme', before.themes.map((t) => t.name), after.themes.map((t) => t.name));
  within('the quote', [...quotesOf(before)].map((m) => m[1]), [...quotesOf(after)].map((m) => m[1]));
  for (const p of PILLARS) {
    fewer(`${p}, notes`, before.pillars[p].notes, after.pillars[p].notes);
    if (after.pillars[p].after && !before.pillars[p].after) problems.push(`${p}, after is new`);
  }
  for (const theme of after.themes) fewer(`theme ${theme.name}, links`, before.themes.find((t) => t.name === theme.name)?.links ?? theme.links, theme.links);
  fewer('cues', before.during, after.during);
  fewer('questions', before.reactions, after.reactions);
  fewer('answers', before.reactions.flatMap((r) => r.views), after.reactions.flatMap((r) => r.views));
  fewer('anecdotes', before.anecdotes, after.anecdotes);
  return problems;
}
