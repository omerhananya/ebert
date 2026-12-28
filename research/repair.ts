// Finishes a pack after its review: fills what was cut, and settles what was left open. A step of its own in .github/workflows/pack.yml.
// What it changes is reviewed again. If either of the two fails, the workflow goes back to the pack as the first review left it.
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { changedIn } from '../scripts/check-review.ts';
import { ask, CHECKS, need, RESEARCH, root, step } from './claude.ts';

await step(async () => {
  const slug = need('SLUG'), read = () => JSON.parse(readFileSync(join(root, 'packs', `${slug}.json`), 'utf8')), before = read();
  const cost = await ask([
    'Follow docs/PACK_REPAIRER.md exactly.',
    `The pack: packs/${slug}.json`,
    'Write .pack/repair.md. Do not use git.',
  ], Number(process.env.PACK_REPAIR_USD) || 4, ['WebSearch', 'Read', 'Glob', 'Grep', 'Edit', 'Write', 'Bash'],
  [...RESEARCH, `Edit(packs/${slug}.json)`, 'Edit(.pack/**)', ...CHECKS], []);
  const after = read();
  if (JSON.stringify(after.film) !== JSON.stringify(before.film)) throw new Error('The repair changed the film itself.');
  execFileSync('node', ['scripts/check-sources.ts', `packs/${slug}.json`], { cwd: root, stdio: 'inherit' });
  execFileSync('npm', ['run', 'validate'], { cwd: root, stdio: 'inherit' });
  const notes = join(root, '.pack', 'repair.md');
  appendFileSync(notes, `${existsSync(notes) ? '' : 'Nothing was written about this repair.'}\n\nThe repair cost about $${cost.toFixed(2)}.\n`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changedIn(before, after).length ? 'yes' : ''}\n`);
});
