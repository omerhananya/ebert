// Names what a pack leaves out, so that no gap goes by unseen. The author has to say for each where it was looked for, in `.pack/gaps.json`.
// `node scripts/check-gaps.ts packs/<slug>.json [gaps.json]` prints them for the pull request, and fails while one is not accounted for.
import { existsSync, readFileSync } from 'node:fs';
import { PILLARS, type Pack } from '../src/pack.ts';

/** For each gap: the searches made for it, at least two, and why it stays. */
export type Gaps = Record<string, { searched?: string[]; why?: string }>;

/** What a pack may leave out, though nearly every film has it. */
export const gapsOf = (pack: Pack): string[] => [
  ...PILLARS.filter((p) => !pack.pillars[p].after).map((p) => `${p}, after`),
  ...(['frame', 'sound', 'acting'] as const).filter((fact) => !pack.facts[fact] || [pack.facts[fact]].flat().length === 0).map((fact) => `facts, ${fact}`),
];

/** The gaps in plain words, and those nobody has accounted for. */
export function tellGaps(pack: Pack, said: Gaps): { lines: string[]; open: string[] } {
  const open: string[] = [], lines = gapsOf(pack).map((gap) => {
    const { searched, why } = said[gap] ?? {};
    if (why?.trim() && new Set(searched).size >= 2) return `- **${gap}:** ${why.trim()} Searched: ${searched!.join('; ')}.`;
    open.push(gap);
    return `- **${gap}:** left out, and not accounted for.`;
  });
  return { lines, open };
}

if (import.meta.main) {
  const [file, saved = '.pack/gaps.json'] = process.argv.slice(2);
  const { lines, open } = tellGaps(JSON.parse(readFileSync(file, 'utf8')) as Pack, existsSync(saved) ? JSON.parse(readFileSync(saved, 'utf8')) as Gaps : {});
  console.log(lines.join('\n') || 'None. Every pillar has its paragraph for after the film, and every picture its facts.');
  process.exitCode = open.length ? 1 : 0;
}
