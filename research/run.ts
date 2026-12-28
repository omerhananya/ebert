// Researches one film pack with the Claude Agent SDK. Runs only in .github/workflows/pack.yml.
import { appendFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ask, CHECKS, need, root, step } from './claude.ts';

await step(async () => {
  const slug = need('SLUG');
  const cost = await ask([
    'Follow docs/PACK_AUTHOR.md exactly.',
    `Film: ${need('TITLE')}`,
    `Year: ${need('YEAR')}`,
    `Letterboxd link: https://letterboxd.com/film/${slug}/`,
    `TMDB id: ${process.env.TMDB_ID ?? ''}`,
    `Write packs/${slug}.json and .pack/pr.md, or only .pack/stopped.md.`,
    'Do not use git or open a pull request. A later job does that.',
  ], Number(process.env.PACK_BUDGET_USD) || 10, ['WebSearch', 'Read', 'Glob', 'Grep', 'Edit', 'Write', 'Bash'],
  ['WebSearch', 'Edit(packs/**)', 'Edit(.pack/**)', 'Bash(node scripts/read-source.ts *)', 'Bash(node scripts/check-gaps.ts *)', ...CHECKS], []);
  if (!existsSync(join(root, '.pack', 'stopped.md'))) appendFileSync(join(root, '.pack', 'pr.md'), `\n\nThe research cost about $${cost.toFixed(2)}.\n`);
});
