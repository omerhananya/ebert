// Checks a new pack against the source texts saved by read-source.ts.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fetchGuide, TERMS } from '../src/lessons.ts';
import { ACTING_WORDS, SOUND_WORDS, type Pack } from '../src/pack.ts';
import { parts } from './check-pack.ts';

await fetchGuide();

/** For each thing the pack says, the exact passages it rests on in each source it cites. */
export type Evidence = Record<string, Record<string, string | string[]>>;

export const flat = (text: string) => text.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();

const plainLink = (link: string) => link.replace(/#.*$/, '').replace(/\/$/, '');

/** A link in a pack leads readers somewhere, so it has to be one that was opened, and a source's own link the one its text came from. `opened` holds the links behind each saved text. */
export function checkLinks(pack: Pack, opened: Map<string, string[]>): string[] {
  const all = new Set([...opened.values()].flat().map(plainLink)), problems: string[] = [];
  for (const s of pack.sources) if (s.url && opened.has(s.id) && !opened.get(s.id)!.map(plainLink).includes(plainLink(s.url))) problems.push(`sources: the link of "${s.id}" is not the one its text was read from`);
  for (const [where, link] of [...pack.reading.map((r, i) => [`reading ${i + 1}`, r.url]), ...(pack.facts.frame ? [['facts, frame', pack.facts.frame.url]] : [])]) if (!all.has(plainLink(link))) problems.push(`${where}: ${link} was never opened`);
  return problems;
}

/** `read` gives a source's saved text, or null if it was never opened. */
export function checkSources(pack: Pack, evidence: Evidence, read: (id: string) => string | null): string[] {
  const texts = new Map(pack.sources.map((s) => [s.id, read(s.id)]));
  const { notes, cited: all } = parts(pack), guide = new Map(TERMS.map((t) => [t.term.toLowerCase(), t.text]));
  // A term the Guide has was checked against the book there. The book cannot be opened from here.
  const known = pack.terms.map((t) => guide.get(t.term.toLowerCase())), cited = all.filter(([where]) => !known.some((text, i) => text && where === `terms ${i + 1}`));
  const books = new Set(all.filter((c) => !cited.includes(c)).flatMap(([, ids]) => ids).filter((id) => !cited.some(([, ids]) => ids.includes(id))));
  const problems = pack.sources.filter((s) => !books.has(s.id) && (texts.get(s.id) ?? '').split(/\s+/).length < 100)
    .map((s) => `sources: "${s.id}" has no saved text of any length, so it was not read`);
  const says = (id: string, words: string[]) => words.some((w) => flat(texts.get(id) ?? '').includes(w.toLowerCase()));
  pack.terms.forEach((t, i) => { if (known[i] && known[i] !== t.definition) problems.push(`terms ${i + 1}: "${t.term}" is in the Guide, so its meaning has to be the one in content/guide.json`); });
  for (const [where, ids] of cited) if (!where.startsWith('reading')) for (const id of ids) {
    const passages = [evidence[where]?.[id] ?? []].flat().map(flat);
    if (!passages.length || passages.some((p) => p.split(' ').length < 4)) problems.push(`${where}: no passage of any length from "${id}" to show where this comes from`);
    for (const p of passages) if (!flat(texts.get(id) ?? '').includes(p)) problems.push(`${where}: “${p}” is not in the text of "${id}"`);
  }
  for (const quote of [...pack.lines ?? [], ...notes.map(([, n]) => n.quote)])
    if (quote && !flat(texts.get(quote.source) ?? '').includes(flat(quote.text))) problems.push(`"${quote.text}" is not in the text of "${quote.source}"`);
  for (const theme of pack.themes) for (const id of theme.links.flatMap((l) => l.sources))
    if (!says(id, theme.words)) problems.push(`theme "${theme.name}": none of its words are in the text of "${id}"`);
  const words: Record<string, string[]> = { ...SOUND_WORDS, ...ACTING_WORDS };
  for (const kind of ['sound', 'acting'] as const) for (const { word, sources } of pack.facts[kind] ?? []) for (const id of sources)
    if (!words[word].some((w) => flat([evidence[`facts, ${word}`]?.[id] ?? []].flat().join(' ')).includes(w))) problems.push(`${kind} "${word}": none of its words are in the passage from "${id}"`);
  return [...new Set(problems)];
}

if (import.meta.main) {
  const pack = JSON.parse(readFileSync(process.argv[2], 'utf8')) as Pack;
  const saved = '.pack/evidence.json';
  const evidence = existsSync(saved) ? JSON.parse(readFileSync(saved, 'utf8')) as Evidence : {};
  const problems = checkSources(pack, evidence, (id) => { const file = `.pack/sources/${id}.txt`; return existsSync(file) ? readFileSync(file, 'utf8') : null; });
  const links = existsSync('.pack/sources') ? readdirSync('.pack/sources').filter((name) => name.endsWith('.links')) : [];
  problems.push(...checkLinks(pack, new Map(links.map((name) => [name.slice(0, -6), readFileSync(`.pack/sources/${name}`, 'utf8').trim().split('\n')]))));
  console.log(problems.join('\n') || 'Every source was opened, every claim has its passage, every quote matches, every link was opened, and every source speaks to its themes.');
  process.exitCode = problems.length ? 1 : 0;
}
