// Where a repair may write: only where something was cut, is asked about, or is missing.
import { PILLARS, type Pack } from '../src/pack.ts';
import { gapsOf } from './check-gaps.ts';

export interface Opening { kind: string; where?: string; why: string }

export function openingsIn(pack: Pack, cut: string[], asked: string[]): Opening[] {
  const open: Opening[] = [], gaps = gapsOf(pack), lost = (start: string) => cut.some((label) => label.startsWith(start));
  for (const p of PILLARS) {
    if (pack.pillars[p].notes.length < 3) open.push({ kind: 'note', where: p, why: `${pack.pillars[p].notes.length} of 3 notes` });
    if (!pack.pillars[p].after || asked.includes(`${p}, after`)) open.push({ kind: 'after', where: p, why: 'missing, or asked about' });
    if (asked.includes(`${p}, title`)) open.push({ kind: 'title', where: p, why: 'asked about' });
  }
  if (pack.lines!.length < 5) open.push({ kind: 'line', why: `${pack.lines!.length} of 5 lines` });
  for (const t of pack.themes) if (lost(`theme ${t.name},`)) open.push({ kind: 'link', where: t.name, why: 'a link was cut' });
  // A theme or a question that is written anew needs its own parts, whatever it will be called.
  if (cut.some((label) => /^theme [^,]+$/.test(label)) || pack.themes.length < 2) open.push({ kind: 'theme', why: 'a theme was cut' }, { kind: 'link', why: 'for the new theme' });
  if (cut.some((label) => /^question |^reaction \d+$/.test(label)) || !pack.reactions.length) open.push({ kind: 'question', why: 'a question was cut' }, { kind: 'view', why: 'for the new question' });
  else if (lost('reaction')) open.push({ kind: 'view', why: 'an answer was cut' });
  if (lost('during')) open.push({ kind: 'during', why: 'a cue was cut' });
  if (lost('anecdote')) open.push({ kind: 'anecdote', why: 'one was cut' });
  if (lost('drewOn')) open.push({ kind: 'drewOn', why: 'one was cut' });
  if (lost('reading') || pack.reading.length < 3) open.push({ kind: 'reading', why: 'one was cut' });
  for (const fact of ['frame', 'sound', 'acting']) if (gaps.includes(`facts, ${fact}`)) open.push({ kind: fact, why: 'missing' });
  open.push({ kind: 'term', why: 'for words in new lines' });
  return open;
}
