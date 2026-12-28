// Stage 1. Researches one film and hands over a pack, part by part, through its tools. Runs only in .github/workflows/pack.yml.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Gaps } from '../scripts/check-gaps.ts';
import { Draft, emptyPack } from '../scripts/draft.ts';
import { TERMS } from '../src/lessons.ts';
import { ask, need, packFile, roleOf, root, save, step } from './claude.ts';
import { authorTools, desk, texts, type AuthorNotes } from './tools.ts';

await step(async () => {
  const slug = need('SLUG'), tmdbId = Number(process.env.TMDB_ID) || 0, at = desk(), gaps: Gaps = {}, notes: AuthorNotes = { near: [] };
  mkdirSync(join(root, '.pack'), { recursive: true });
  const draft = new Draft(emptyPack({ title: need('TITLE'), year: Number(need('YEAR')), director: '', runtime: 0, letterboxd: `https://letterboxd.com/film/${slug}/`, tmdbId }), {}, texts);
  const { pillars, themes, during, reactions } = JSON.parse(readFileSync(packFile('there-will-be-blood'), 'utf8'));
  at.holds = () => draft.check().length === 0;
  const cost = await ask({
    role: roleOf('PACK_AUTHOR'), web: true, stage: 'author', at, tools: authorTools(draft, at, gaps, notes, tmdbId > 0),
    input: [
      `The film: ${need('TITLE')} (${need('YEAR')}).`,
      `Terms of the Guide: ${TERMS.map((t) => t.term).join(', ')}.`,
      `Parts of a finished, approved pack about another film. Match its tone, not its content:\n${JSON.stringify({ pillars, themes, during, reactions })}`,
    ].join('\n\n'),
  });
  if (notes.stopped) return writeFileSync(join(root, '.pack', 'stopped.md'), `There are too few good sources for a pack.\n\n- **Found:** ${notes.stopped.found}\n- **Missing:** ${notes.stopped.missing}\n- **Worth reading by hand:** ${notes.stopped.byHand}\n`);
  writeFileSync(packFile(slug), JSON.stringify(draft.pack, null, 2) + '\n');
  save('evidence.json', draft.evidence);
  save('gaps.json', gaps);
  save('author.json', { near: notes.near, cost });
});
