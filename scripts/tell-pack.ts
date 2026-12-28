// Writes the pull request of a new pack: what is missing and what a person has to decide come first, and everything else is folded away.
// `node scripts/tell-pack.ts packs/<slug>.json <folder>` reads what each step wrote from that folder.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Pack } from '../src/pack.ts';
import { tellGaps, type Gaps } from './check-gaps.ts';

/** How far the pack came. Only a line that a reviewer has read is ever in it, unless nobody reviewed it at all. */
export type Came = 'unreviewed' | 'reviewed' | 'repaired';
export interface Told { came: Came; reason?: string; gaps: Gaps; decide: string[]; author: string; review?: string; repair?: string; again?: string }

const CAME: Record<Came, string> = {
  unreviewed: '**Nobody has reviewed this pack.** It is as its author left it.',
  reviewed: '**Reviewed, and not repaired.** What the review cut or left open is in its notes below.',
  repaired: 'Reviewed, repaired, and every repaired line reviewed again.',
};
/** GitHub takes 65,536 characters. */
const MOST = 14_000;
const folded = (title: string, text?: string) => {
  if (!text?.trim()) return [];
  const inside = text.trim().replace(/<\/?(details|summary)>/gi, '');
  return [`<details>\n<summary>${title}</summary>\n\n${inside.length > MOST ? `${inside.slice(0, MOST)}\n\nThe rest is left out here.` : inside}\n\n</details>`];
};

export function tellPack(pack: Pack, told: Told): string {
  const { lines } = tellGaps(pack, told.gaps), decide = told.decide.map((d) => d.trim()).filter(Boolean);
  return [
    CAME[told.came] + (told.reason ? ` Reason: ${told.reason}` : ''),
    `## What is missing\n\n${lines.map((l) => l.replace(/ Searched: .*$/s, '')).join('\n') || 'Nothing.'}`,
    `## For you to decide\n\n${decide.join('\n') || (told.came === 'repaired' ? 'Nothing.' : 'See what the review left open, below.')}`,
    ...folded('Themes, sources, and what was left out', told.author),
    ...folded('Where the missing parts were looked for', lines.join('\n')),
    ...folded('The review', told.review),
    ...folded('The repair', told.repair),
    ...folded('The second review', told.again),
  ].join('\n\n') + '\n';
}

if (import.meta.main) {
  const [file, from] = process.argv.slice(2);
  const read = (name: string) => existsSync(join(from, name)) ? readFileSync(join(from, name), 'utf8') : '';
  console.log(tellPack(JSON.parse(readFileSync(file, 'utf8')) as Pack, {
    came: (process.env.CAME || 'unreviewed') as Came, reason: process.env.REASON, gaps: JSON.parse(read('gaps.json') || '{}') as Gaps,
    decide: [read('decide.md'), read('decide-again.md')], author: read('pr.md'), review: read('review.md'), repair: read('repair.md'), again: read('again.md'),
  }));
}
