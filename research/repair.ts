// Stage 3. Fills what the review cut, and closes the questions it left, only where the work list has an opening. Its changes are reviewed again.
import { readFileSync, writeFileSync } from 'node:fs';
import { gapsOf, type Gaps } from '../scripts/check-gaps.ts';
import { changedIn } from '../scripts/check-review.ts';
import type { Evidence } from '../scripts/check-sources.ts';
import { Draft, kindOf, type Judged, type Question } from '../scripts/draft.ts';
import { openingsIn } from '../scripts/openings.ts';
import type { Pack } from '../src/pack.ts';
import { ask, load, need, packFile, roleOf, save, step, tell } from './claude.ts';
import { desk, repairerTools, texts, type RepairNotes } from './tools.ts';

await step(async () => {
  const slug = need('SLUG'), read = () => JSON.parse(readFileSync(packFile(slug), 'utf8')) as Pack, before = read(), at = desk();
  const { judged, questions, fell, wrong } = load<{ judged: Judged[]; questions: Question[]; fell: string[]; wrong: string[] }>('review.json', { judged: [], questions: [], fell: [], wrong: [] });
  const gaps = load<Gaps>('gaps.json', {}), notes: RepairNotes = { settled: [], decide: [] }, draft = new Draft(read(), load<Evidence>('evidence.json', {}), texts);
  const cuts = judged.filter((j) => j.verdict === 'cut'), openings = openingsIn(before, [...cuts.map((c) => c.where), ...fell], questions.map((q) => q.where));
  const cost = await ask({
    role: roleOf('PACK_AUTHOR', 'PACK_REPAIRER'), web: true, most: Number(process.env.PACK_REPAIR_USD) || 6, at,
    tools: repairerTools(draft, at, gaps, notes, questions, (kind, where) => openings.some((o) => o.kind === kind && (o.where === undefined || o.where === String(where ?? '')))),
    input: [
      `The film: ${before.film.title} (${before.film.year}).`,
      `The work list.\nWhere you may write: ${JSON.stringify(openings)}\nQuestions to settle: ${JSON.stringify(questions)}\nWhat was cut, and why: ${JSON.stringify(cuts.map(({ where, before: was, reason, why }) => ({ where, kind: kindOf(where), was, reason, why })))}\nWhat fell with it: ${JSON.stringify(fell)}\nWhat the pack now lacks: ${JSON.stringify(wrong)}\nGaps, and the searches made for them so far: ${JSON.stringify(gapsOf(before).map((gap) => ({ gap, ...gaps[gap] })))}`,
      `The pack:\n${JSON.stringify(before)}`,
    ].join('\n\n'),
  });
  if (JSON.stringify(draft.pack.film) !== JSON.stringify(before.film)) throw new Error('The repair changed the film itself.');
  writeFileSync(packFile(slug), JSON.stringify(draft.pack, null, 2) + '\n');
  save('evidence.json', draft.evidence);
  save('gaps.json', gaps);
  save('repair.json', { ...notes, changed: changedIn(before, draft.pack), questions, cost });
  tell('changed', changedIn(before, draft.pack).length ? 'yes' : '');
});
