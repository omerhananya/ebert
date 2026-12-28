// Stages 2 and 4. Someone who did not write a pack gives a verdict on every part of it, held against its sources. The code carries the verdicts out.
// A step of its own in .github/workflows/pack.yml, which first takes away what earlier stages wrote about the work.
// With REVIEWED, the pack as an earlier review left it, only what a repair has changed since is judged.
import { readFileSync, writeFileSync } from 'node:fs';
import { addedBy, changedIn } from '../scripts/check-review.ts';
import type { Evidence } from '../scripts/check-sources.ts';
import { Draft, Review } from '../scripts/draft.ts';
import type { Pack } from '../src/pack.ts';
import { ask, load, need, packFile, roleOf, save, step, tell } from './claude.ts';
import { desk, reviewerTools, texts } from './tools.ts';

await step(async () => {
  const slug = need('SLUG'), read = () => JSON.parse(readFileSync(packFile(slug), 'utf8')) as Pack, before = read(), at = desk();
  const again = process.env.REVIEWED ? changedIn(JSON.parse(readFileSync(process.env.REVIEWED, 'utf8')) as Pack, before) : undefined;
  const draft = new Draft(read(), load<Evidence>('evidence.json', {}), texts), review = new Review(draft, again), decide: { where: string; point: string }[] = [];
  let fell: string[] = [];
  const cost = await ask({
    role: roleOf('PACK_REVIEWER'), web: false, most: Number(process.env.PACK_REVIEW_USD) || 8, at, tools: reviewerTools(review, at, again ? decide : null, (f) => { fell = f; }),
    input: [
      `The film: ${before.film.title} (${before.film.year}), directed by ${before.film.director}.`,
      ...again ? ['This is a second review, of what was changed after the first. Nobody works on the pack after you.'] : [],
      `Who is credited:\n${JSON.stringify(before.sources.map(({ id, person, role, job, outlet, access, quotedBy }) => ({ id, person, role, job, outlet, access, quotedBy })))}`,
      `The parts to judge, each by its label:\n${JSON.stringify(review.sheet(), null, 1)}`,
    ].join('\n\n'),
  });
  const added = addedBy(before, draft.pack);
  if (added.length) throw new Error(`The review added something: ${added.join('; ')}.`);
  const wrong = draft.check();
  if (again && wrong.length) throw new Error(`The second review left too little: ${wrong.slice(0, 3).join('; ')}`);
  writeFileSync(packFile(slug), JSON.stringify(draft.pack, null, 2) + '\n');
  save('evidence.json', draft.evidence);
  save('review.json', { judged: [...review.judged.values()], questions: review.questions, fell, wrong, decide, cost });
  tell('whole', wrong.length ? '' : 'yes');
});
