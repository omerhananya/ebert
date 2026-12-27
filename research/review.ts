// Someone who did not write a pack reads every line of it beside its sources, and corrects or cuts what they do not say.
// A step of its own in .github/workflows/pack.yml, which first takes away what the author wrote about the work.
// If this fails in any way, the workflow puts the author's pack back and says in the pull request that nobody reviewed it.
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { addedBy } from '../scripts/check-review.ts';
import { ask, CHECKS, need, root, step } from './claude.ts';

await step(async () => {
  const slug = need('SLUG'), read = () => JSON.parse(readFileSync(join(root, 'packs', `${slug}.json`), 'utf8')), before = read();
  const cost = await ask([
    'Follow docs/PACK_REVIEWER.md exactly.',
    `The pack: packs/${slug}.json`,
    'Write .pack/review.md. Do not use git.',
  ], Number(process.env.PACK_REVIEW_USD) || 4, ['Read', 'Glob', 'Grep', 'Edit', 'Write', 'Bash'],
  [`Edit(packs/${slug}.json)`, 'Edit(.pack/evidence.json)', 'Edit(.pack/review.md)', ...CHECKS], []);
  const added = addedBy(before, read());
  if (added.length) throw new Error(`The review added something: ${added.join('; ')}.`);
  execFileSync('node', ['scripts/check-sources.ts', `packs/${slug}.json`], { cwd: root, stdio: 'inherit' });
  execFileSync('npm', ['run', 'validate'], { cwd: root, stdio: 'inherit' });
  appendFileSync(join(root, '.pack', 'review.md'), `\n\nThe review cost about $${cost.toFixed(2)}.\n`);
});
