// Checks a new pack against the source texts saved by read-source.ts.
import { existsSync, readFileSync } from 'node:fs';
import type { Pack } from '../src/pack.ts';

const flat = (text: string) => text.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();

/** `read` gives a source's saved text, or null if it was never opened. */
export function checkSources(pack: Pack, read: (id: string) => string | null): string[] {
  const texts = new Map(pack.sources.map((s) => [s.id, read(s.id)]));
  const problems = pack.sources.filter((s) => (texts.get(s.id) ?? '').split(/\s+/).length < 100)
    .map((s) => `sources: "${s.id}" has no saved text of any length, so it was not read`);
  for (const { quote } of [...pack.before, ...pack.after.flatMap((group) => group.notes)])
    if (quote && !flat(texts.get(quote.source) ?? '').includes(flat(quote.text))) problems.push(`"${quote.text}" is not in the text of "${quote.source}"`);
  for (const item of [...pack.before, ...pack.during, ...pack.after.flatMap((group) => group.notes)]) {
    const theme = pack.themes.find((t) => t.name === item.theme);
    for (const id of item.sources) if (theme && !theme.words.some((w) => flat(texts.get(id) ?? '').includes(flat(w)))) problems.push(`theme "${theme.name}": none of its words are in the text of "${id}"`);
  }
  return [...new Set(problems)];
}

if (import.meta.main) {
  const pack = JSON.parse(readFileSync(process.argv[2], 'utf8')) as Pack;
  const problems = checkSources(pack, (id) => { const file = `.pack/sources/${id}.txt`; return existsSync(file) ? readFileSync(file, 'utf8') : null; });
  console.log(problems.join('\n') || 'Every source was opened, every quote matches, and every source speaks to its themes.');
  process.exitCode = problems.length ? 1 : 0;
}
