// What the gatherer hands to the author: exact passages from cited pages, and nothing in anybody else's words.
import type { Pack } from '../src/pack.ts';
import { flat } from './check-sources.ts';
import type { Texts } from './draft.ts';

export const ABOUT = ['story', 'acting', 'staging', 'camera', 'sound', 'ending', 'anecdote', 'opinion', 'influence'] as const;
export type About = typeof ABOUT[number];
export interface Kept { source: string; passage: string; about: About[] }
const LONGEST = 120;
/** How many passages of each kind an author needs to have a choice, and from how many people. A few more than FULL in check-full.ts, since not all of it gets used. */
const NEED: Record<About, [number, number]> = { story: [14, 5], acting: [14, 5], staging: [14, 5], camera: [14, 4], sound: [14, 4], ending: [12, 5], anecdote: [8, 3], opinion: [10, 5], influence: [0, 0] };
const SOURCES = 22, MAKERS = 10;

export class Notebook {
  readonly kept: Kept[] = [];
  readonly #texts: Texts;
  constructor(texts: Texts) { this.#texts = texts; }

  /** Takes a passage if it stands on the page, letter for letter. Gives why not otherwise. */
  keep({ source, passage, about }: Kept): string | null {
    const words = passage.trim().split(/\s+/).length, start = `“${passage.slice(0, 50)}…”`;
    if (!flat(this.#texts.read(source) ?? '').includes(flat(passage)) || !passage.trim()) return `${start} is not in the text of "${source}", letter for letter`;
    if (words > LONGEST) return `${start} has ${words} words, and ${LONGEST} is the most`;
    if (this.kept.some((k) => k.source === source && flat(k.passage) === flat(passage))) return `${start} is kept already`;
    this.kept.push({ source, passage, about });
    return null;
  }

  /** What is still too little to write a full pack from. */
  lacks(pack: Pack): string[] {
    const lacks: string[] = [], who = new Map(pack.sources.map((s) => [s.id, s.person])), used = pack.sources.filter((s) => this.kept.some((k) => k.source === s.id));
    if (used.length < SOURCES) lacks.push(`cited sources with passages: ${used.length} of ${SOURCES}`);
    const makers = used.filter((s) => s.role === 'filmmaker').length;
    if (makers < MAKERS) lacks.push(`of those, pages with people who made the film: ${makers} of ${MAKERS}`);
    for (const about of ABOUT) {
      const [many, people] = NEED[about], of = this.kept.filter((k) => k.about.includes(about) && who.has(k.source)), by = new Set(of.map((k) => who.get(k.source))).size;
      if (of.length < many || by < people) lacks.push(`${about}: ${of.length} of ${many} passages, from ${by} of ${people} people`);
    }
    return lacks;
  }

  /** The passages under their sources, for the author to read. Those of a page that was never cited are left out. */
  tell(pack: Pack): string {
    return pack.sources.map((s) => {
      const of = this.kept.filter((k) => k.source === s.id);
      return of.length ? `## ${s.id}: ${s.person}, ${s.role}${s.job ? `, ${s.job}` : ''}, ${s.outlet}, ${s.year}\n${of.map((k) => `- [${k.about.join(', ')}] ${k.passage.replace(/\s+/g, ' ')}`).join('\n')}` : '';
    }).filter(Boolean).join('\n\n');
  }
}
