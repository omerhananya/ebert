// The only way into a pack. No agent writes the file: it hands in one part at a time, and this takes the part or says why not.
// So what a pack can hold is decided here, and an agent decides only which words to hand in.
import { readFileSync } from 'node:fs';
import { Ajv } from 'ajv';
import { fetchGuide, TERMS } from '../src/lessons.ts';
import { PILLARS, voices, type Pack, type Pillar } from '../src/pack.ts';
import { checkPack, problemsIn } from './check-pack.ts';
import { checkLinks, checkSources, flat, type Evidence } from './check-sources.ts';

await fetchGuide();

/** An exact passage from a saved text. */
export interface Passage { source: string; passage: string }
/** One stretch of a line, and the passage in which a person says it. */
export interface Claim extends Passage { says: string }
export interface Texts { read: (id: string) => string | null; opened: () => Map<string, string[]> }
/** A part of any kind. Its shape is checked against schemas/ before it goes in. */
interface Item {
  text?: string; quote?: { text: string; source: string }; spoiler?: string; sources?: string[]; source?: string; person?: string;
  trigger?: string; notice?: string; term?: string; definition?: string; title?: string; covers?: string; word?: string; value?: number;
  [other: string]: unknown;
}

export const FILM_ART = { id: 'film-art', person: 'David Bordwell, Kristin Thompson, and Jeff Smith', role: 'scholar', outlet: 'Film Art: An Introduction, 12th ed., glossary', year: 2020, url: 'https://search.worldcat.org/isbn/9781260056082', access: 'first-hand' } as const;

/** What can only be judged once the pack is whole. It is held against the pack when it is handed over, and not against a part. */
const LATER = /only one person (raises|answers)|notes bring two or more|cover at least three pillars|is not used, so remove it|^film: /;
const NO_TERM_YET = /^terms: .* is not (used )?in any/;

export const emptyPack = (film: Pack['film']): Pack => ({
  film, sources: [], lines: [], pillars: Object.fromEntries(PILLARS.map((p) => [p, { title: '', notes: [] }])) as unknown as Pack['pillars'],
  themes: [], during: [], reactions: [], anecdotes: [], facts: {}, reading: [], drewOn: [], terms: [], leftOut: [],
} as Pack);

/** Every part of a pack that says something, by the label a person can find it by, and the list or object it stands in. */
export function itemsOf(pack: Pack): { label: string; item: Item; from: Item; key: string | number }[] {
  const of = (label: (i: number) => string, list: unknown[]) => list.map((item, i) => ({ label: label(i), item: item as Item, from: list as unknown as Item, key: i }));
  return [
    ...of((i) => `line ${i + 1}`, pack.lines ?? []),
    ...PILLARS.flatMap((p) => [...of((i) => `${p}, note ${i + 1}`, pack.pillars[p].notes), ...(pack.pillars[p].after ? [{ label: `${p}, after`, item: pack.pillars[p].after as Item, from: pack.pillars[p] as Item, key: 'after' }] : [])]),
    ...pack.themes.flatMap((t) => of((i) => `theme ${t.name}, ${t.links[i].pillar}`, t.links)),
    ...of((i) => `during ${i + 1}`, pack.during),
    ...pack.reactions.flatMap((r, g) => of((i) => `reaction ${g + 1}, view ${i + 1}`, r.views)),
    ...of((i) => `anecdote ${i + 1}`, pack.anecdotes),
    ...(['shotSeconds', 'musicMinutes'] as const).flatMap((k) => pack.facts[k] ? [{ label: `facts, ${k}`, item: pack.facts[k] as Item, from: pack.facts as Item, key: k }] : []),
    ...(['sound', 'acting'] as const).flatMap((k) => of((i) => `facts, ${pack.facts[k]![i].word}`, pack.facts[k] ?? [])),
    ...of((i) => `reading ${i + 1}`, pack.reading), ...of((i) => `drewOn ${i + 1}`, pack.drewOn), ...of((i) => `terms ${i + 1}`, pack.terms),
  ];
}

/** The words a reader sees of a part. */
export const textOf = (label: string, item: Item): string =>
  label.startsWith('during') ? `${item.trigger}. ${item.notice}` : String(label.startsWith('reading') ? item.covers : label.startsWith('terms') ? item.definition : label.startsWith('drewOn') ? item.title : item.text ?? item.word ?? item.value);

const schema = JSON.parse(readFileSync(new URL('../schemas/pack.schema.json', import.meta.url), 'utf8')).properties;
const pillar = schema.pillars.properties.story.properties, ajv = new Ajv({ allErrors: true });
const SHAPES = Object.fromEntries(Object.entries({
  source: schema.sources.items, line: schema.lines.items, note: pillar.notes.items, after: pillar.after, title: pillar.title, link: schema.themes.items.properties.links.items,
  name: schema.themes.items.properties.name, words: schema.themes.items.properties.words, during: schema.during.items, question: schema.reactions.items.properties.question, view: schema.reactions.items.properties.views.items,
  anecdote: schema.anecdotes.items, reading: schema.reading.items, drewOn: schema.drewOn.items, term: schema.terms.items, leftOut: schema.leftOut.items, film: schema.film,
  ...schema.facts.properties, sound: schema.facts.properties.sound.items, acting: schema.facts.properties.acting.items,
}).map(([name, shape]) => [name, ajv.compile(shape as object)]));
/** How many of each a pack takes. */
const MOST: Record<string, number> = { line: 6, note: 3, link: 5, during: 6, view: 4, anecdote: 4, reading: 5, sound: 4, acting: 2, theme: 3, question: 3 };

const MACHINE = /\b(this|the) (article|page|post|story|summary|content|text|review|piece)\b[^.]{0,60}\b(generated|written|produced|created|drafted|summari[sz]ed) (by|with|using) (the (help|assistance|aid) of )?(an? )?(AI|artificial intelligence|large language model|ChatGPT|generative)|\bAI[- ](generated|written|assisted) (article|summary|content|text|review|post)|\bwith the (help|assistance) of (AI|artificial intelligence|ChatGPT)\b/i;
const surname = (person: string) => person.split(/,? and |, /).map((one) => one.trim().split(/\s+/).at(-1)!);

export class Draft {
  pack: Pack;
  readonly #texts: Texts;
  /** The passages behind each part, kept with the part itself, so that a cut before it moves nothing. */
  readonly #proof = new Map<object, Record<string, string[]>>();

  constructor(pack: Pack, evidence: Evidence, texts: Texts) {
    this.pack = pack;
    this.#texts = texts;
    for (const { label, item } of itemsOf(pack)) if (evidence[label]) this.#proof.set(item, Object.fromEntries(Object.entries(evidence[label]).map(([id, p]) => [id, [p].flat()])));
  }

  get evidence(): Evidence {
    return Object.fromEntries(itemsOf(this.pack).flatMap(({ label, item }) => this.#proof.has(item) ? [[label, this.#proof.get(item)!]] : []));
  }

  #problems(): string[] {
    return [...problemsIn(this.pack, this.pack.film.letterboxd.split('/').at(-2)!), ...checkSources(this.pack, this.evidence, this.#texts.read), ...checkLinks(this.pack, this.#texts.opened())];
  }

  /** What is wrong with the whole. An empty list means it can be handed over. */
  check(): string[] {
    const shape = checkPack(this.pack, this.pack.film.letterboxd.split('/').at(-2)!);
    return [...new Set([...shape, ...this.#problems()])];
  }

  /** Makes a change if it brings no new problem, and otherwise takes it back and gives the problems. */
  #attempt(change: () => () => void, terms = false): string[] {
    const before = new Set(this.#problems()), undo = change();
    const fresh = this.#problems().filter((p) => !before.has(p) && !LATER.test(p) && (terms || !NO_TERM_YET.test(p)));
    if (fresh.length) undo();
    return fresh;
  }

  /** Why passages cannot carry a part: not in the text, or from a source that was never cited. */
  passages(proof: Passage[]): string[] {
    return proof.flatMap(({ source, passage }) => {
      if (!this.pack.sources.some((s) => s.id === source)) return [`"${source}" is not one of the pack's sources yet`];
      if (flat(passage).split(' ').length < 4) return [`“${passage}” is too short to show anything; give at least four words in a row`];
      return flat(this.#texts.read(source) ?? '').includes(flat(passage)) ? [] : [`“${passage}” is not in the text of "${source}", letter for letter`];
    });
  }

  /** A source counts once its page was opened, and the page itself shows who speaks. `named` is that place, there or in another opened page. */
  cite(source: Pack['sources'][number], named: Passage): string[] {
    const text = this.#texts.read(source.id), link = this.#texts.opened().get(source.id)?.[0];
    if (!text || !link) return [`"${source.id}" was not opened`];
    if (this.pack.sources.some((s) => s.id === source.id)) return [`"${source.id}" is cited already`];
    const made = text.match(MACHINE);
    if (made) return [`the page says that a machine wrote or helped to write it: “${made[0]}”. It is no source`];
    const place = flat(this.#texts.read(named.source) ?? '');
    if (!named.passage.trim() || !place.includes(flat(named.passage))) return [`“${named.passage}” is not in the text of "${named.source}", letter for letter`];
    if (!/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(named.passage)) for (const name of surname(source.person)) if (!flat(named.passage).includes(flat(name))) return [`“${named.passage}” does not name ${name}`];
    const whole = { ...source, url: link };
    if (!SHAPES.source(whole)) return this.#shape('source');
    return this.#attempt(() => { this.pack.sources.push(whole); return () => { this.pack.sources.pop(); }; });
  }

  #shape(kind: string): string[] {
    return (SHAPES[kind].errors ?? []).map((e) => `${e.instancePath.slice(1) || 'it'} ${e.message}${e.params.allowedValues ? `: ${e.params.allowedValues.join(', ')}` : ''}`);
  }

  /** Puts a part in a list. `where` is the pillar, the theme's name, or the number of the question. Gives its label, or the problems. */
  add(kind: string, value: Item, proof: Passage[] = [], where: string | number = ''): { label: string } | { problems: string[] } {
    const lists: Record<string, () => unknown[] | undefined> = {
      line: () => this.pack.lines, note: () => this.pack.pillars[where as Pillar]?.notes, link: () => this.pack.themes.find((t) => t.name === where)?.links, during: () => this.pack.during,
      view: () => this.pack.reactions[Number(where) - 1]?.views, anecdote: () => this.pack.anecdotes, reading: () => this.pack.reading, drewOn: () => this.pack.drewOn, term: () => this.pack.terms,
      sound: () => this.pack.facts.sound ??= [], acting: () => this.pack.facts.acting ??= [], leftOut: () => (this.pack as unknown as { leftOut: unknown[] }).leftOut,
    };
    const list = lists[kind]?.();
    if (!list) return { problems: [`there is no place “${where}” for it`] };
    if (list.length >= (MOST[kind] ?? 99)) return { problems: [`there are ${list.length} already, and that is the most. Replace one, or cut one first`] };
    if (!SHAPES[kind](value)) return { problems: this.#shape(kind) };
    const wrong = this.passages(proof);
    if (wrong.length) return { problems: wrong };
    const problems = this.#attempt(() => { list.push(value); if (proof.length) this.#prove(value, proof); return () => { list.pop(); }; }, kind === 'term');
    return problems.length ? { problems } : { label: itemsOf(this.pack).find((i) => i.item === value)?.label ?? kind };
  }

  /** Sets what there is one of: the paragraph for after the film, a title, or a measured fact. */
  set(kind: 'after' | 'title' | 'frame' | 'shotSeconds' | 'musicMinutes', value: unknown, proof: Passage[] = [], where?: Pillar): { label: string } | { problems: string[] } {
    if (!SHAPES[kind](value)) return { problems: this.#shape(kind) };
    const wrong = this.passages(proof);
    if (wrong.length) return { problems: wrong };
    const on = (where ? this.pack.pillars[where] : this.pack.facts) as Record<string, unknown>, had = on[kind];
    const problems = this.#attempt(() => { on[kind] = value; if (proof.length) this.#prove(value as object, proof); return () => { if (had === undefined) delete on[kind]; else on[kind] = had; }; });
    return problems.length ? { problems } : { label: `${where ?? 'facts'}, ${kind}` };
  }

  theme(name: string, words: string[]): string[] {
    if (!SHAPES.name(name)) return this.#shape('name');
    if (!SHAPES.words(words)) return this.#shape('words');
    const had = this.pack.themes.find((t) => t.name === name);
    if (had) return this.#attempt(() => { const old = had.words; had.words = words; return () => { had.words = old; }; });
    if (this.pack.themes.length >= MOST.theme) return ['there are three already, and that is the most'];
    this.pack.themes.push({ name, words, links: [] });
    return [];
  }

  question(question: string): { label: string } | { problems: string[] } {
    if (!SHAPES.question(question)) return { problems: this.#shape('question') };
    if (this.pack.reactions.length >= MOST.question) return { problems: ['there are three already, and that is the most'] };
    this.pack.reactions.push({ question, views: [] });
    return { label: `reaction ${this.pack.reactions.length}` };
  }

  #prove(item: object, proof: Passage[]) {
    const by: Record<string, string[]> = {};
    for (const { source, passage } of proof) (by[source] ??= []).push(passage);
    this.#proof.set(item, by);
  }

  /** Puts another part in the place of one that is there. */
  replace(label: string, value: Item, proof: Passage[]): string[] {
    const at = itemsOf(this.pack).find((i) => i.label === label);
    if (!at) return [`there is no “${label}”`];
    const wrong = this.passages(proof);
    if (wrong.length) return wrong;
    const kind = kindOf(label);
    if (!SHAPES[kind](value)) return this.#shape(kind);
    return this.#attempt(() => { at.from[at.key] = value; this.#prove(value, proof); return () => { at.from[at.key] = at.item; }; });
  }

  /** Other words for a part that is there. Its sources become those of its passages, and a quote that no longer stands in it goes. */
  reword(label: string, text: string | undefined, claims: Claim[], heading?: string, spoiler?: string): string[] {
    const item = itemsOf(this.pack).find((i) => i.label === label)?.item;
    if (!item) return [`there is no “${label}”`];
    if (label.startsWith('line')) return ['a line is somebody’s exact words. It can only stay or go'];
    const now: Item = { ...item }, cue = label.startsWith('during');
    if (!cue && !('text' in item)) return ['this part can only stay or go'];
    if (cue) { now.notice = text ?? item.notice; now.trigger = heading ?? item.trigger; } else now.text = text ?? item.text;
    if (spoiler) now.spoiler = spoiler;
    if (now.quote && !flat(now.text ?? '').includes(flat(now.quote.text)) && flat(item.text ?? '').includes(flat(now.quote.text))) delete now.quote;
    now.sources = [...new Set(claims.map((c) => c.source))];
    const missing = this.passages(claims), open = missing.length ? missing : uncarried(textOf(label, now), claims);
    return open.length ? open : this.replace(label, now, claims);
  }

  /** Better passages for a part that stays as it is. They are held to the same rules as the first ones: a word about the sound, for one, has to be in them. */
  prove(label: string, proof: Passage[]): string[] {
    const at = itemsOf(this.pack).find((i) => i.label === label);
    if (!at) return [`there is no “${label}”`];
    return this.#attempt(() => { const had = this.#proof.get(at.item); this.#prove(at.item, proof); return () => { if (had) this.#proof.set(at.item, had); else this.#proof.delete(at.item); }; });
  }

  /** Takes parts out: all at once, so no label moves in between. Also a whole theme or question. */
  cut(labels: string[]) {
    const gone = new Set(itemsOf(this.pack).filter((i) => labels.includes(i.label)).map((i) => i.item));
    const stay = <T,>(list: T[]) => list.filter((one) => !gone.has(one as Item)), p = this.pack;
    if (p.lines) p.lines = stay(p.lines);
    for (const one of PILLARS) { p.pillars[one].notes = stay(p.pillars[one].notes); if (gone.has(p.pillars[one].after as Item)) delete p.pillars[one].after; }
    p.themes = p.themes.filter((t) => !labels.includes(`theme ${t.name}`));
    for (const t of p.themes) t.links = stay(t.links);
    p.reactions = p.reactions.filter((_, i) => !labels.includes(`reaction ${i + 1}`));
    for (const r of p.reactions) r.views = stay(r.views);
    p.during = stay(p.during); p.anecdotes = stay(p.anecdotes); p.reading = stay(p.reading); p.drewOn = stay(p.drewOn); p.terms = stay(p.terms);
    for (const key of ['shotSeconds', 'musicMinutes'] as const) if (gone.has(p.facts[key] as Item)) delete p.facts[key];
    if (p.facts.sound) p.facts.sound = stay(p.facts.sound);
    if (p.facts.acting) p.facts.acting = stay(p.facts.acting);
  }

  /** What falls with a cut: a theme in fewer than three pillars, a question with one answer, a term no line uses, and a source nothing rests on. */
  settle(): string[] {
    const fell: string[] = [], p = this.pack;
    const keep = <T,>(list: T[], name: (one: T) => string, holds: (one: T) => boolean) => list.filter((one) => holds(one) || !fell.push(name(one)));
    p.themes = keep(p.themes, (t) => `theme ${t.name}`, (t) => t.links.length >= 3 && voices(p, t.links.flatMap((l) => l.sources)) >= 2);
    p.reactions = keep(p.reactions, (r) => `question “${r.question}”`, (r) => r.views.length >= 2 && voices(p, r.views.flatMap((v) => v.sources)) >= 2);
    const lost = new Set(this.#problems().flatMap((x) => /^terms: "(.+?)" is not used in any/.exec(x)?.[1] ?? []));
    p.terms = keep(p.terms, (t) => `term ${t.term}`, (t) => !lost.has(t.term));
    const unused = new Set(this.#problems().flatMap((x) => /^sources: "(.+?)" is not used/.exec(x)?.[1] ?? []));
    p.sources = keep(p.sources, (s) => `source ${s.id}`, (s) => !unused.has(s.id));
    for (const one of PILLARS) if (p.pillars[one].notes.length === 0) fell.push(`the notes of ${one}`);
    return fell;
  }

  /** A term of the Guide brings its own meaning and its own source. */
  guideTerm(term: string, said?: string[]): { label: string } | { problems: string[] } {
    const known = TERMS.find((t) => t.term.toLowerCase() === term.toLowerCase());
    if (!known) return { problems: [`"${term}" is not in the Guide`] };
    const first = !this.pack.sources.some((s) => s.id === FILM_ART.id);
    if (first) this.pack.sources.push({ ...FILM_ART });
    const done = this.add('term', { term: known.term, ...(said?.length && { said }), definition: known.text, sources: [FILM_ART.id] });
    if ('problems' in done && first) this.pack.sources = this.pack.sources.filter((s) => s.id !== FILM_ART.id);
    return done;
  }
}

export const kindOf = (label: string): string =>
  /, note \d/.test(label) ? 'note' : /, after$/.test(label) ? 'after' : /^theme .*,/.test(label) ? 'link' : /, view \d/.test(label) ? 'view' : label.startsWith('terms') ? 'term'
    : label === 'facts, shotSeconds' || label === 'facts, musicMinutes' ? label.slice(7) : label.startsWith('facts') ? 'sound' : label.split(' ')[0];

/** Words that say nothing alone. "But", "so", and "because" are not among them: they claim that two things hang together. */
const SMALL = new Set('a an the and or of in on at to by as is are was were be been it its that this these those with from for he she they his her their him them who which where when there here into over also'.split(' '));

/** The words of a line that no claim covers. A reviewer has to find someone who says each of them. */
export function uncovered(text: string, says: string[]): { words: string[]; notIn: string[] } {
  const line = flat(text), covered = new Uint8Array(line.length), notIn: string[] = [];
  for (const one of says) {
    const part = flat(one), at = part ? line.indexOf(part) : -1;
    if (at < 0) notIn.push(one); else covered.fill(1, at, at + part.length);
  }
  const words = [...line.matchAll(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu)].filter((m) => !covered[m.index] && !SMALL.has(m[0])).map((m) => m[0]);
  return { words, notIn };
}

/** Why a line is not carried by what people said: each stretch of it needs its own passage, so nothing can slip in between. */
export function uncarried(text: string, claims: Claim[]): string[] {
  const long = claims.filter((c) => c.says.trim().split(/\s+/).length > 25);
  if (long.length) return long.map((c) => `“${c.says.slice(0, 50)}…” is too long a stretch for one passage. Divide it, 25 words at most`);
  const { words, notIn } = uncovered(text, claims.map((c) => c.says));
  if (notIn.length) return notIn.map((one) => `“${one}” is not in the line, word for word, so it cannot be a part of it`);
  return words.length ? [`nobody is shown to say: ${words.join(', ')}. Give the passage for each, or leave it out`] : [];
}

export const REASONS = ['nobody said it', 'inferred', 'said of something else', 'said more weakly', 'wrong person', 'two remarks made into one', 'too early', 'only the theme’s word', 'no person behind it', 'can be misread'] as const;
export interface Judged { where: string; verdict: 'keep' | 'correct' | 'cut'; before: string; after?: string; reason?: string; why?: string; passages: Passage[] }
export interface Question { id: string; where: string; ask: string; look: string }
export interface Verdict { verdict: Judged['verdict']; claims: Claim[]; text?: string; heading?: string; spoiler?: string; reason?: string; why?: string }

/** A reviewer's work: one verdict for each part, each held against the texts, and nothing done to the pack until all are in. */
export class Review {
  readonly draft: Draft;
  readonly due: Set<string>;
  readonly judged = new Map<string, Judged>();
  readonly questions: Question[] = [];

  /** `only` holds the labels to judge in a second review. */
  constructor(draft: Draft, only?: string[]) {
    this.draft = draft;
    const guide = new Set(TERMS.map((t) => t.term));
    const all = [...itemsOf(draft.pack).filter(({ label, item }) => !(label.startsWith('terms') && guide.has(item.term ?? ''))).map((i) => i.label), ...PILLARS.map((p) => `${p}, title`), ...draft.pack.themes.map((t) => `theme ${t.name}`), ...draft.pack.reactions.map((_, i) => `reaction ${i + 1}`)];
    this.due = new Set(only ? all.filter((label) => only.includes(label)) : all);
  }

  /** What there is to judge, without the author's passages: a reviewer looks for them first. */
  sheet() {
    const items = new Map(itemsOf(this.draft.pack).map((i) => [i.label, i.item])), p = this.draft.pack;
    return [...this.due].map((where) => {
      const item = items.get(where);
      if (item) return { where, text: textOf(where, item), ...(item.quote && { quote: item.quote }), ...(item.person && { person: item.person }), ...(item.spoiler && { spoiler: item.spoiler }), sources: item.sources ?? [item.source] };
      return { where, text: where.endsWith(', title') ? p.pillars[where.split(',')[0] as Pillar].title : where.startsWith('theme') ? where.slice(6) : p.reactions[Number(where.split(' ')[1]) - 1].question };
    });
  }

  judge(where: string, { verdict, claims, text, heading, spoiler, reason, why }: Verdict): string[] {
    if (!this.due.has(where)) return [`“${where}” is not one of the parts to judge`];
    const item = itemsOf(this.draft.pack).find((i) => i.label === where)?.item, sheet = this.sheet().find((s) => s.where === where)!;
    if (verdict !== 'keep' && (!why?.trim() || !reason)) return ['say which reason it is, and why in one sentence'];
    const done = (after?: string) => { this.judged.set(where, { where, verdict, before: sheet.text, after, reason, why, passages: claims.map(({ source, passage }) => ({ source, passage })) }); return []; };
    if (verdict === 'cut') return where.endsWith(', title') ? ['a page cannot do without a title. Correct it'] : done();
    if (!item) {
      if (verdict === 'keep') return done();
      if (!text) return ['give the corrected words'];
      if (where.endsWith(', title')) { const set = this.draft.set('title', text, [], where.split(',')[0] as Pillar); return 'problems' in set ? set.problems : done(text); }
      return ['only a title can be corrected here. Keep it, cut it, or raise a question'];
    }
    if (where.startsWith('reading') || where.startsWith('terms')) return verdict === 'keep' ? done() : ['keep it, or cut it'];
    if (verdict === 'correct') {
      if (!text && !spoiler && !heading) return ['give the corrected words, or another spoiler level'];
      const problems = this.draft.reword(where, text, claims, heading, spoiler);
      return problems.length ? problems : done(textOf(where, itemsOf(this.draft.pack).find((i) => i.label === where)!.item));
    }
    const missing = this.draft.passages(claims), ids = [...new Set(claims.map((c) => c.source))], had = item.sources ?? [item.source ?? ''];
    if (missing.length) return missing;
    const open = where.startsWith('facts') || where.startsWith('drewOn') ? [] : uncarried(textOf(where, item), claims);
    if (open.length) return open;
    const idle = had.filter((id) => !ids.includes(id)), other = ids.filter((id) => !had.includes(id));
    if (idle.length) return [`no passage from ${idle.join(', ')}. If the line owes them nothing, correct it so that it stands without them`];
    if (other.length) return [`${other.join(', ')} is not credited for this part`];
    const weak = this.draft.prove(where, claims);
    return weak.length ? weak : done();
  }

  raise(where: string, ask: string, look: string) {
    const id = `q${this.questions.length + 1}`;
    this.questions.push({ id, where, ask, look });
    return id;
  }

  /** Nothing is over while a part has no verdict. Then the cuts are made, with whatever cannot stand without them. */
  finish(): { open: string[] } | { fell: string[] } {
    const open = [...this.due].filter((where) => !this.judged.has(where));
    if (open.length) return { open };
    // The cuts move labels, and a question has to go on naming the part it is about.
    const about = this.questions.map((q) => itemsOf(this.draft.pack).find((i) => i.label === q.where)?.item);
    this.draft.cut([...this.judged.values()].filter((j) => j.verdict === 'cut').map((j) => j.where));
    const fell = this.draft.settle(), now = itemsOf(this.draft.pack);
    this.questions.forEach((q, i) => { if (about[i]) q.where = now.find((n) => n.item === about[i])?.label ?? `${q.where} (cut)`; });
    return { fell };
  }
}
