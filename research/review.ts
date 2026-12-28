// Someone who did not write a pack reads every line of it beside its sources, and corrects or cuts what they do not say.
// A step of its own in .github/workflows/pack.yml, which first takes away what the author wrote about the work.
// With REVIEWED, the pack as an earlier review left it, only what a repair has changed since is read.
// If this fails in any way, the workflow puts the pack back as it was and says so in the pull request.
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { addedBy, changedIn } from '../scripts/check-review.ts';
import { ask, CHECKS, need, root, step } from './claude.ts';

await step(async () => {
  const slug = need('SLUG'), read = () => JSON.parse(readFileSync(join(root, 'packs', `${slug}.json`), 'utf8')), before = read();
  const again = process.env.REVIEWED && changedIn(JSON.parse(readFileSync(process.env.REVIEWED, 'utf8')), before);
  const cost = await ask([
    'Follow docs/PACK_REVIEWER.md exactly.',
    `The pack: packs/${slug}.json`,
    ...again ? [`This is a second review. Only these parts are new or changed, so read only these: ${again.join('; ')}.`] : [],
    'Write .pack/review.md. Do not use git.',
  ], Number(process.env.PACK_REVIEW_USD) || 4, ['Read', 'Glob', 'Grep', 'Edit', 'Write', 'Bash'],
  [`Edit(packs/${slug}.json)`, 'Edit(.pack/evidence.json)', 'Edit(.pack/review.md)', 'Edit(.pack/decide.md)', ...CHECKS], []);
  const added = addedBy(before, read());
  if (added.length) throw new Error(`The review added something: ${added.join('; ')}.`);
  execFileSync('node', ['scripts/check-sources.ts', `packs/${slug}.json`], { cwd: root, stdio: 'inherit' });
  execFileSync('npm', ['run', 'validate'], { cwd: root, stdio: 'inherit' });
  appendFileSync(join(root, '.pack', 'review.md'), `\n\nThe review cost about $${cost.toFixed(2)}.\n`);
});
