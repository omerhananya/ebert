import { readFileSync } from 'node:fs';
import { Ajv } from 'ajv';
import { themeSources, voices, type Pack, type PackNote } from '../src/pack.ts';

const ajv = new Ajv({ allErrors: true });
const load = (name: string) => ajv.compile(JSON.parse(readFileSync(new URL(`../schemas/${name}.schema.json`, import.meta.url), 'utf8')));
const packSchema = load('pack');
const questionsSchema = load('questions');

const schemaErrors = (check: typeof packSchema) => (check.errors ?? []).map((e) => `${e.instancePath || '/'} ${e.message}${e.params.allowedValues ? `: ${e.params.allowedValues.join(', ')}` : ''}`);
const words = (text: string) => text.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const repeated = (items: string[]) => [...new Set(items.filter((x, i) => items.indexOf(x) !== i))];

const NOBODY = /^(the )?(guide|app|staff|editors?|anonymous|anon|unknown|various|no ?one|n\/?a|none)\.?$/i;
const VOICELESS = /\b(according to (the|this) (guide|app)|(the|this) (guide|app) (says|notes|suggests|argues|believes|thinks|recommends))\b/i;

/** Every problem with a pack, in plain words. An empty list means it passes. */
export function checkPack(pack: Pack, slug: string): string[] {
  if (!packSchema(pack)) return schemaErrors(packSchema);
  const problems: string[] = [];
  const known = new Set(pack.sources.map((s) => s.id));

  if (pack.film.letterboxd !== `https://letterboxd.com/film/${slug}/`) problems.push(`film: the file should be named after its Letterboxd link, ${pack.film.letterboxd}`);
  for (const id of repeated(pack.sources.map((s) => s.id))) problems.push(`sources: "${id}" is listed twice`);
  for (const s of pack.sources) if (NOBODY.test(s.person.trim())) problems.push(`sources: "${s.id}" needs a named person, not "${s.person}"`);
  for (const [i, r] of pack.reading.entries()) if (NOBODY.test(r.author.trim())) problems.push(`reading ${i + 1}: needs a named author, not "${r.author}"`);

  const cited: [string, string[]][] = [];
  for (const part of ['before', 'during', 'reading', 'drewOn', 'terms'] as const) pack[part].forEach((item, i) => cited.push([`${part} ${i + 1}`, item.sources]));
  pack.after.forEach((group, g) => group.notes.forEach((n, i) => cited.push([`after ${g + 1}, note ${i + 1}`, n.sources])));
  for (const [where, ids] of cited) for (const id of ids) if (!known.has(id)) problems.push(`${where}: no source called "${id}"`);

  const notes: [string, PackNote][] = [
    ...pack.before.map((n, i): [string, PackNote] => [`before ${i + 1}`, n]),
    ...pack.after.flatMap((group, g) => group.notes.map((n, i): [string, PackNote] => [`after ${g + 1}, note ${i + 1}`, n])),
  ];
  for (const [where, n] of notes) {
    if (n.quote && words(n.quote.text) >= 15) problems.push(`${where}: a quote must be under 15 words`);
    if (n.quote && !n.sources.includes(n.quote.source)) problems.push(`${where}: the quote's source is not one of the note's sources`);
    if (/["“][^"”]*["”]/.test(n.text)) problems.push(`${where}: quoted words belong in "quote", not in the text`);
  }
  for (const id of repeated(notes.flatMap(([, n]) => (n.quote ? [n.quote.source] : [])))) problems.push(`sources: "${id}" is quoted more than once`);

  const names = pack.themes.map((t) => t.name);
  for (const name of repeated(names)) problems.push(`themes: "${name}" is listed twice`);
  for (const [where, item] of [...notes, ...pack.during.map((c, i) => [`during ${i + 1}`, c] as const)])
    if (!names.includes(item.theme)) problems.push(`${where}: no theme called "${item.theme}"`);
  for (const name of names) if (voices(pack, themeSources(pack, name)) < 2) problems.push(`themes: only one person speaks to "${name}", so drop it and its notes`);
  for (const [where, n] of notes) if (words(n.text) > 32) problems.push(`${where}: ${words(n.text)} words, and 32 is the most`);
  pack.during.forEach((c, i) => { if (words(c.notice) > 22) problems.push(`during ${i + 1}: ${words(c.notice)} words to notice, and 22 is the most`); });
  pack.after.forEach((group, g) => { if (voices(pack, group.notes.flatMap((n) => n.sources)) < 2) problems.push(`after ${g + 1}: only one person speaks to this question, so drop it`); });
  const shared = notes.filter(([, n]) => voices(pack, n.sources) > 1).length;
  if (shared * 2 < notes.length) problems.push(`notes: ${shared} of ${notes.length} bring two or more people together, and at least half should`);
  const used = new Set(cited.flatMap(([, ids]) => ids));
  for (const id of known) if (!used.has(id)) problems.push(`sources: "${id}" is not used, so remove it`);

  pack.during.forEach((cue, i) => {
    if (cue.timestamp && !cue.sources.includes(cue.timestamp.source)) problems.push(`during ${i + 1}: the timestamp's source is not one of the cue's sources`);
  });

  const scan = (value: unknown, path: string): void => {
    if (typeof value === 'string') { if (VOICELESS.test(value)) problems.push(`${path}: text may not speak for the guide or the app`); }
    else if (value && typeof value === 'object') for (const [key, inner] of Object.entries(value)) scan(inner, path ? `${path}/${key}` : key);
  };
  scan(pack, '');
  return problems;
}

export function checkQuestions(bank: { id: string }[]): string[] {
  if (!questionsSchema(bank)) return schemaErrors(questionsSchema);
  return repeated(bank.map((q) => q.id)).map((id) => `"${id}" is used twice`);
}
