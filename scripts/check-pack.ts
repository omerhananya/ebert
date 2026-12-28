import { readFileSync } from 'node:fs';
import { Ajv } from 'ajv';
import { termsOf, type Guide } from '../src/lessons.ts';
import { PILLARS, voices, type Pack, type PackNote, withTerms } from '../src/pack.ts';

const ajv = new Ajv({ allErrors: true });
const load = (name: string) => ajv.compile(JSON.parse(readFileSync(new URL(`../schemas/${name}.schema.json`, import.meta.url), 'utf8')));
const packSchema = load('pack');
const questionsSchema = load('questions');
const guideSchema = load('guide');

const schemaErrors = (check: typeof packSchema) => (check.errors ?? []).map((e) => `${e.instancePath || '/'} ${e.message}${e.params.allowedValues ? `: ${e.params.allowedValues.join(', ')}` : ''}`);
const words = (text: string) => text.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const repeated = (items: string[]) => [...new Set(items.filter((x, i) => items.indexOf(x) !== i))];

const NOBODY = /^(the )?(guide|app|staff|editors?|anonymous|anon|unknown|various|no ?one|n\/?a|none)\.?$/i;
const AMERICAN = /(?<!\p{L})(?:mustache|marvelous|jewelry|gray|center|theater|humor|color|favorite|behavior|neighbor|flavor|honor|rumor|labor|traveled|traveling|\p{Ll}{3,}(?:[lntsm]iz|yz)(?:e|es|ed|ing))(?:s|ed|ful|less|hood)?(?!\p{L})/gu;
// Someone who is spoken of without a name: "one critic", "another scholar", "in one review", "to another it is".
const JUDGE = '( [\\w-]+)? (critic|reviewer|scholar|essayist|psychologist|historian|academic)s?\\b', SAID = '(says?|writes?|notes?|finds?|sees|hears|calls|asks|argues|thinks|describes|counts|likens|compares|reads)';
export const UNNAMED = new RegExp(`\\b(one|two|three|some|many|most|several|another|other)${JUDGE}|\\b(to|for|as|${SAID}) (an?|the)${JUDGE}|\\ban?${JUDGE} ${SAID}\\b|\\b${SAID} another\\b|\\b(one|another) (review|essay)\\b|\\b(the|this|that) (review|essay|critic|reviewer|scholar)s? ${SAID}\\b|\\b(to|for) (one|another)(?=,| it\\b)`, 'i');
const VOICELESS = /\b(according to (the|this) (guide|app)|(the|this) (guide|app) (says|notes|suggests|argues|believes|thinks|recommends))\b/i;

/** Parts of a pack that no reader sees as text, or that have to match something elsewhere. */
const UNSHOWN = new Set(['film', 'url', 'letterboxd', 'id', 'words', 'leftOut']);

/** Everything a pack says, each under a label a person can find it by, and all it cites. */
export function parts(pack: Pack) {
  const pillarNotes: [string, PackNote][] = PILLARS.flatMap((p) => [
    ...pack.pillars[p].notes.map((n, i): [string, PackNote] => [`${p}, note ${i + 1}`, n]),
    ...(pack.pillars[p].after ? [[`${p}, after`, pack.pillars[p].after] as [string, PackNote]] : []),
  ]);
  const views = pack.reactions.flatMap((r, g) => r.views.map((n, i): [string, PackNote] => [`reaction ${g + 1}, view ${i + 1}`, n]));
  const notes = [...pillarNotes, ...views, ...pack.anecdotes.map((n, i): [string, PackNote] => [`anecdote ${i + 1}`, n])];
  const links = pack.themes.flatMap((t) => t.links.map((l) => [`theme ${t.name}, ${l.pillar}`, l] as const));
  const cited: [string, string[]][] = [...notes, ...links].map(([where, n]) => [where, n.sources]);
  for (const part of ['during', 'reading', 'drewOn', 'terms'] as const) pack[part].forEach((item, i) => cited.push([`${part} ${i + 1}`, item.sources]));
  pack.lines?.forEach((l, i) => cited.push([`line ${i + 1}`, [l.source]]));
  for (const key of ['shotSeconds', 'musicMinutes'] as const) if (pack.facts[key]) cited.push([`facts, ${key}`, pack.facts[key].sources]);
  for (const s of [...pack.facts.sound ?? [], ...pack.facts.acting ?? []]) cited.push([`facts, ${s.word}`, s.sources]);
  return { pillarNotes, views, notes, links, cited };
}

/** Every problem with a pack, in plain words. An empty list means it passes. */
export function checkPack(pack: Pack, slug: string): string[] {
  if (!packSchema(pack)) return schemaErrors(packSchema);
  return problemsIn(pack, slug);
}

/** What the shape alone cannot tell. It also works on a pack that is only half written, as long as every list is there. */
export function problemsIn(pack: Pack, slug: string): string[] {
  const problems: string[] = [];
  const known = new Set(pack.sources.map((s) => s.id));

  if (pack.film.letterboxd !== `https://letterboxd.com/film/${slug}/`) problems.push(`film: the file should be named after its Letterboxd link, ${pack.film.letterboxd}`);
  for (const id of repeated(pack.sources.map((s) => s.id))) problems.push(`sources: "${id}" is listed twice`);
  for (const s of pack.sources) if (NOBODY.test(s.person.trim())) problems.push(`sources: "${s.id}" needs a named person, not "${s.person}"`);
  for (const [i, r] of pack.reading.entries()) if (NOBODY.test(r.author.trim())) problems.push(`reading ${i + 1}: needs a named author, not "${r.author}"`);

  const { pillarNotes, views, notes, links, cited } = parts(pack);
  const shown = [...[...pillarNotes, ...views, ...links].map(([, n]) => n.text), ...pack.during.flatMap((cue) => [cue.trigger, cue.notice])];
  for (const t of pack.terms) if (!shown.some((text) => withTerms(text, [t]).some((part) => typeof part !== 'string'))) problems.push(`terms: "${t.term}" is not used in any paragraph, answer or cue`);
  for (const t of pack.terms) for (const said of t.said ?? []) if (!shown.some((text) => withTerms(text, [{ ...t, said: [said] }]).length > 1 || text === said)) problems.push(`terms: “${said}”, said for "${t.term}", is not in any paragraph, answer or cue`);
  for (const [where, ids] of cited) for (const id of ids) if (!known.has(id)) problems.push(`${where}: no source called "${id}"`);

  for (const [where, n] of notes) {
    if (n.quote && words(n.quote.text) >= 15) problems.push(`${where}: a quote must be under 15 words`);
    if (n.quote && !n.sources.includes(n.quote.source)) problems.push(`${where}: the quote's source is not one of the note's sources`);
    for (const [, said] of n.text.matchAll(/["“]([^"”]*)["”]/g)) if (said !== n.quote?.text) problems.push(`${where}: “${said}” is in the text but is not the note's "quote"`);
  }
  for (const [where, item] of [...links, ...pack.during.map((c, i) => [`during ${i + 1}`, { text: `${c.trigger} ${c.notice}` }] as const)])
    if (/["“”]/.test(item.text)) problems.push(`${where}: quoted words belong in a note's "quote"`);
  for (const id of repeated(notes.flatMap(([, n]) => (n.quote ? [n.quote.source] : [])))) problems.push(`sources: "${id}" is quoted more than once`);

  for (const [i, line] of pack.lines!.entries()) {
    const where = `line ${i + 1}`, by = pack.sources.find((s) => s.id === line.source);
    if (words(line.text) >= 15) problems.push(`${where}: it must be under 15 words`);
    if (/["“”]/.test(line.text)) problems.push(`${where}: leave out the quotation marks, the app adds them`);
    if (by && (by.role !== 'filmmaker' || !by.person.includes(line.person))) problems.push(`${where}: "${line.person}" has to be someone who made the film, and speak in "${by.id}"`);
    if (notes.some(([, n]) => n.quote?.source === line.source && n.quote.text !== line.text)) problems.push(`${where}: "${line.source}" is quoted already, so use the same words or another source`);
  }
  for (const id of repeated(pack.lines!.map((l) => l.source))) problems.push(`lines: "${id}" has more than one`);

  for (const [p, page] of Object.entries(pack.pillars)) if (/[^.]\.$/.test(page.title) && !/\b\w\.\w\.$/.test(page.title)) problems.push(`${p}: a title has no full stop`);
  // Everything the app says is spelled the British way. Words that are quoted stay as they were printed.
  for (const text of [...shown, ...pack.anecdotes.map((n) => n.text), ...links.map(([, l]) => l.text), ...Object.values(pack.pillars).map((p) => p.title)])
    for (const [word] of text.replace(/“[^”]*”/g, '').matchAll(AMERICAN)) problems.push(`spelling: "${word}" is American, in “${text.slice(0, 40)}…”`);

  // The film's makers are named in the text. Critics and scholars are credited underneath it.
  const said: [string, string, string[]][] = [
    ...notes.map(([where, n]): [string, string, string[]] => [where, n.text, n.sources]), ...links.map(([where, l]): [string, string, string[]] => [where, l.text, l.sources]),
    ...pack.during.map((c, i): [string, string, string[]] => [`during ${i + 1}`, `${c.trigger} ${c.notice}`, c.sources]),
  ];
  const names = (text: string, name: string) => new RegExp(`(?<!\\p{L})${name.replace(/[^\p{L}\s-]/gu, '.')}(?!\\p{L})`, 'u').test(text);
  const makers = pack.sources.filter((s) => s.role === 'filmmaker').map((s) => s.person).join(' ');
  for (const s of pack.sources) if (s.role !== 'filmmaker') for (const person of s.person.split(/, | and /)) {
    const last = person.split(' ').at(-1)!;
    // A surname used where this critic is not cited belongs to someone in the film.
    const shared = names(makers, last) || said.some(([, text, ids]) => !ids.includes(s.id) && names(text, last));
    for (const [where, text, ids] of said) if (names(text, person) || (!shared && ids.includes(s.id) && names(text, last))) problems.push(`${where}: names ${person} in the text; credit critics and scholars only in "sources"`);
  }

  // The credit under a line says who thought it, so the line itself never mentions a critic or a scholar.
  for (const [where, text] of [...said, ...views.map(([where, n]): [string, string, string[]] => [where, n.text, n.sources])]) {
    const who = text.match(UNNAMED);
    if (who) problems.push(`${where}: “${who[0]}” belongs in the credit; write what was said as a sentence of its own`);
  }

  const tooLong = (where: string, text: string, most: number) => { if (words(text) > most) problems.push(`${where}: ${words(text)} words, and ${most} is the most`); };
  for (const [where, n] of pillarNotes) tooLong(where, n.text, 50);
  for (const [where, n] of views) tooLong(where, n.text, 32);
  pack.anecdotes.forEach((n, i) => tooLong(`anecdote ${i + 1}`, n.text, 40));
  for (const [where, l] of links) tooLong(where, l.text, 25);
  pack.during.forEach((c, i) => tooLong(`during ${i + 1}`, c.notice, 22));

  for (const name of repeated(pack.themes.map((t) => t.name))) problems.push(`themes: "${name}" is listed twice`);
  for (const t of pack.themes) {
    for (const p of repeated(t.links.map((l) => l.pillar))) problems.push(`theme "${t.name}": ${p} is linked twice`);
    if (voices(pack, t.links.flatMap((l) => l.sources)) < 2) problems.push(`theme "${t.name}": only one person raises it, so drop it`);
  }
  pack.reactions.forEach((r, i) => { if (voices(pack, r.views.flatMap((n) => n.sources)) < 2) problems.push(`reaction ${i + 1}: only one person answers it, so drop it`); });
  for (const kind of ['sound', 'acting'] as const) {
    const said = pack.facts[kind] ?? [];
    for (const s of said) if (voices(pack, s.sources) < 2) problems.push(`facts, ${kind} "${s.word}": only one person says it, so drop it`);
    for (const w of repeated(said.map((s) => s.word))) problems.push(`facts, ${kind} "${w}" is listed twice`);
  }
  const shared = pillarNotes.filter(([, n]) => voices(pack, n.sources) > 1).length;
  if (shared * 2 < pillarNotes.length) problems.push(`pillars: ${shared} of ${pillarNotes.length} notes bring two or more people together, and at least half should`);
  if (new Set(pack.during.map((c) => c.pillar)).size < 3) problems.push('during: the cues should cover at least three pillars');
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
  // The film's own title stays as TMDB has it, and the app prints that well by itself.
  const straight = (value: unknown, path: string): void => {
    if (typeof value === 'string') { if (/['"]/.test(value)) problems.push(`${path}: use curly quotation marks and apostrophes, in “${value.slice(0, 40)}…”`); }
    else if (value && typeof value === 'object') for (const [key, inner] of Object.entries(value)) if (!UNSHOWN.has(key)) straight(inner, path ? `${path}/${key}` : key);
  };
  straight(pack, '');
  return problems;
}

export function checkQuestions(bank: { id: string }[]): string[] {
  if (!questionsSchema(bank)) return schemaErrors(questionsSchema);
  return repeated(bank.map((q) => q.id)).map((id) => `"${id}" is used twice`);
}

/** The Guide: every text names a book it has listed and the place in it, and every term marked in a chapter has a meaning. */
export function checkGuide(guide: Guide): string[] {
  if (!guideSchema(guide)) return schemaErrors(guideSchema);
  const problems: string[] = [], books = new Set(guide.sources.map((s) => s.id)), terms = new Set(guide.terms.map((t) => t.term));
  const said = [...guide.terms.map((t) => [t.term, t] as const), ...guide.chapters.map((c) => [c.id, { source: c.source, at: c.at, text: JSON.stringify(c) }] as const)];
  for (const [where, { source, at, text }] of said) {
    if (!books.has(source)) problems.push(`${where}: "${source}" is not one of the books`);
    if (/check/i.test(at)) problems.push(`${where}: not checked against the book yet`);
    if (VOICELESS.test(text)) problems.push(`${where}: says that the guide or the app says it`);
  }
  for (const s of guide.sources) if (NOBODY.test(s.person)) problems.push(`${s.id}: names no one`);
  for (const c of guide.chapters) {
    const marked = termsOf(c);
    for (const t of marked) if (!terms.has(t)) problems.push(`${c.id}: "${t}" has no meaning in terms`);
    for (const t of repeated(marked)) problems.push(`${c.id}: "${t}" is marked twice`);
    if (JSON.stringify(c).split('|').length - 1 !== marked.length) problems.push(`${c.id}: a term is not marked as {what is said|Term}, or stands where none can`);
  }
  for (const c of guide.chapters) if (guide.parts.filter((p) => p.chapters.includes(c.id)).length !== 1) problems.push(`${c.id}: has to be in one part`);
  for (const p of guide.parts) for (const c of p.chapters) if (!guide.chapters.some((o) => o.id === c)) problems.push(`${p.id}: there is no chapter "${c}"`);
  for (const [what, all] of [['term', guide.terms.map((t) => t.term)], ['page', [...guide.parts, ...guide.chapters].map((c) => c.id)], ['book', guide.sources.map((s) => s.id)]] as const) for (const twice of repeated(all)) problems.push(`the ${what} "${twice}" is there twice`);
  return problems;
}
