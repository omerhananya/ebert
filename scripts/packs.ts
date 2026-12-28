// Checks every pack and the question bank, then writes public/packs/ for the app.
// With --check it only checks. With --fixture it adds the test fixture, for local development.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import type { Pack } from '../src/pack.ts';
import { checkGuide, checkPack, checkQuestions } from './check-pack.ts';

const root = new URL('../', import.meta.url);
const read = (path: string) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
let failed = false;
const report = (file: string, problems: string[]) => {
  console.log(problems.length ? `FAIL ${file}\n${problems.map((p) => `  ${p}`).join('\n')}` : `ok   ${file}`);
  if (problems.length) failed = true;
};
const check = <T,>(file: string, run: (data: T) => string[]): T | undefined => {
  try { const data = read(file) as T; report(file, run(data)); return data; }
  catch (error) { report(file, [(error as Error).message]); return undefined; }
};

check('content/questions.json', checkQuestions);
check('content/guide.json', checkGuide);
const packs = readdirSync(new URL('packs/', root)).filter((f) => f.endsWith('.json')).sort().map((f) => {
  const slug = f.slice(0, -5);
  return { slug, pack: check(`packs/${f}`, (data: Pack) => checkPack(data, slug)) };
});
if (failed) process.exit(1);

if (!process.argv.includes('--check')) {
  if (process.argv.includes('--fixture')) packs.push({ slug: 'fixture-film', pack: read('test/fixtures/fixture-film.json') });
  // The number goes up when the format changes, so an app that has not updated yet never reads a pack it cannot show.
  const out = new URL('public/packs/2/', root);
  rmSync(new URL('public/packs/', root), { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const index = packs.map(({ slug, pack }) => {
    const shown: Partial<Pack> & { leftOut?: unknown } = { ...pack! };
    delete shown.leftOut; // for the pull request, not the app
    const body = JSON.stringify(shown);
    writeFileSync(new URL(`${slug}.json`, out), body);
    return { slug, hash: createHash('sha256').update(body).digest('hex').slice(0, 12) };
  });
  writeFileSync(new URL('index.json', out), JSON.stringify(index));
}
