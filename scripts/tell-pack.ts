// Writes the pull request of a new pack from what each stage left as data: what is missing and what a person has to decide come first, and the rest is folded away.
// `node scripts/tell-pack.ts packs/<slug>.json <folder>` reads that data from the folder.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Pack } from '../src/pack.ts';
import { thinIn } from './check-full.ts';
import { tellGaps, type Gaps } from './check-gaps.ts';
import type { Judged, Question } from './draft.ts';

/** How far the pack came. Only a line that a reviewer has judged is ever in it, unless nobody reviewed it at all. */
export type Came = 'unreviewed' | 'reviewed' | 'repaired';
type Point = { where: string; point: string };
export interface Reviewed { judged: Judged[]; questions: Question[]; fell: string[]; decide: Point[]; cost: number }
export interface Repaired { settled: { id: string; outcome: string; why: string; source?: string; passage?: string }[]; decide: Point[]; changed: string[]; questions: Question[]; cost: number }
export interface Told { came: Came; reason?: string; gaps: Gaps; author: { near: { name: string; why: string }[]; cost: number }; review?: Reviewed; repair?: Repaired; again?: Reviewed }

const CAME: Record<Came, string> = {
  unreviewed: '**Nobody has reviewed this pack.** It is as its author left it.',
  reviewed: '**Reviewed, and not repaired.** What the review cut or left open is listed below.',
  repaired: 'Reviewed, repaired, and every repaired line reviewed again.',
};
/** GitHub takes 65,536 characters. */
const MOST = 14_000;
/** Text from an agent can neither close a fold nor start a heading. */
const plain = (text: string) => text.replaceAll('<', '‹').replaceAll('>', '›').replace(/\s+/g, ' ').trim();
const folded = (title: string, lines: string[]) => {
  const inside = lines.join('\n');
  return inside ? [`<details>\n<summary>${title}</summary>\n\n${inside.length > MOST ? `${inside.slice(0, MOST)}…\n\nThe rest is left out here.` : inside}\n\n</details>`] : [];
};
const verdicts = ({ judged, fell }: Reviewed) => [
  `${judged.length} parts judged: ${['keep', 'correct', 'cut'].map((v) => `${judged.filter((j) => j.verdict === v).length} ${v === 'cut' ? 'cut' : v === 'keep' ? 'kept' : 'corrected'}`).join(', ')}.`, '',
  ...judged.filter((j) => j.verdict !== 'keep').map((j) => `- **${j.where}, ${j.verdict === 'cut' ? 'cut' : 'corrected'}** (${j.reason}): ${plain(j.why ?? '')}\n  - Before: ${plain(j.before)}${j.after ? `\n  - After: ${plain(j.after)}` : ''}${j.passages.map((p) => `\n  - ${p.source}: “${plain(p.passage)}”`).join('')}`),
  ...fell.map((f) => `- Fell with it: ${f}`),
];

export function tellPack(pack: Pack, told: Told): string {
  const { lines } = tellGaps(pack, told.gaps), { review, repair, again } = told, name = (id: string) => pack.sources.find((s) => s.id === id)?.person ?? id;
  const open = repair?.questions.filter((q) => repair.settled.some((s) => s.id === q.id && s.outcome === 'open')) ?? (told.came === 'reviewed' ? review?.questions ?? [] : []);
  const decide = [...[...repair?.decide ?? [], ...again?.decide ?? []].map((d) => `- **${d.where}:** ${plain(d.point)}`), ...open.map((q) => `- **${q.where}**, still open: ${plain(q.ask)}`)];
  const cost = [told.author.cost, review?.cost, repair?.cost, again?.cost].map((c) => c ?? 0);
  const outside = (pack as unknown as { leftOut: { what: string; why: string }[] }).leftOut;
  return [
    CAME[told.came] + (told.reason ? ` Reason: ${plain(told.reason)}` : ''),
    `## What is missing\n\n${[...lines.map((l) => l.replace(/ Searched: .*$/s, '')), ...thinIn(pack).map((t) => `- **Thin:** ${t}.`)].join('\n') || 'Nothing.'}`,
    `## For you to decide\n\n${decide.join('\n') || 'Nothing.'}`,
    ...folded('Themes, and who raises them', [
      ...pack.themes.map((t) => `- **${t.name}:** ${t.links.map((l) => `${l.pillar} (${l.sources.map(name).join(', ')})`).join('; ')}`),
      ...told.author.near.map((n) => `- Nearly: **${plain(n.name)}.** ${plain(n.why)}`),
    ]),
    ...folded('Sources', pack.sources.map((s) => `- ${s.person}, ${s.role}, ${s.outlet}, ${s.year}${s.access === 'second-hand' ? `, second-hand through ${s.quotedBy}` : ''}: ${s.url}`)),
    ...folded('Left out, and where the missing parts were looked for', [...lines, ...outside.map((o) => `- ${plain(o.what)}: ${plain(o.why)}`)]),
    ...review ? folded('The review', verdicts(review)) : [],
    ...repair ? folded('The repair', [`Changed: ${repair.changed.join('; ') || 'nothing'}.`, '', ...repair.settled.map((s) => `- **${repair.questions.find((q) => q.id === s.id)?.where}, ${s.outcome}:** ${plain(repair.questions.find((q) => q.id === s.id)?.ask ?? '')} ${plain(s.why)}${s.passage ? `\n  - ${s.source}: “${plain(s.passage)}”` : ''}`)]) : [],
    ...again ? folded('The second review', verdicts(again)) : [],
    `It cost about $${cost.reduce((a, b) => a + b, 0).toFixed(2)}: research ${cost[0].toFixed(2)}, review ${cost[1].toFixed(2)}, repair ${cost[2].toFixed(2)}, second review ${cost[3].toFixed(2)}.`,
  ].join('\n\n') + '\n';
}

if (import.meta.main) {
  const [file, from] = process.argv.slice(2);
  const read = (name: string) => existsSync(join(from, name)) ? JSON.parse(readFileSync(join(from, name), 'utf8')) : undefined;
  console.log(tellPack(JSON.parse(readFileSync(file, 'utf8')) as Pack, {
    came: (process.env.CAME || 'unreviewed') as Came, reason: process.env.REASON, gaps: read('gaps.json') ?? {}, author: read('author.json') ?? { near: [], cost: 0 },
    review: read('review.json'), repair: read('repair.json'), again: read('again.json'),
  }));
}
