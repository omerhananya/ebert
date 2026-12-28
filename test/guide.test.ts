import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkGuide } from '../scripts/check-pack.ts';
import { ACTS, effort, follower, newStage } from '../src/acts.ts';
import { drawIdea, IDEAS } from '../src/ideas.ts';
import { fetchGuide, asTerm, chapterOf, CHAPTERS, PARTS, partOf, passages, pieces, PLAIN_TERMS, TERMS, termsFor, withLines, type Chapter, type Guide, kindsOf } from '../src/lessons.ts';
import { emptyLibrary, type Film } from '../src/library.ts';
import type { Pack } from '../src/pack.ts';
import { COOL, PALE, WARM } from '../src/scene.ts';
import { drawScene, onScreen, SHOWN } from '../src/scenes.ts';
import { above, plan, up } from '../src/way.ts';

await fetchGuide();

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const guide = (): Guide => read('../content/guide.json');

test('guide: what is in the app passes, and a text without its book or not checked yet does not', () => {
  assert.deepEqual(checkGuide(guide()), []);
  const no = (change: (g: Guide) => void) => { const g = guide(); change(g); return checkGuide(g).length > 0; };
  assert.ok(no((g) => { g.chapters[0].source = 'no-such-book'; }));
  assert.ok(no((g) => { g.chapters[0].at = 'to be checked'; }));
  assert.ok(no((g) => { delete (g.chapters[0] as Partial<Chapter>).at; }));
  assert.ok(no((g) => { g.chapters[0].does = 'The guide says that this is good.'; }));
  assert.ok(no((g) => { g.chapters[0].is.push('Some {words|No such term}.'); }));
  assert.ok(no((g) => { g.chapters[0].is.push('One {cut|Cut} and another {cut|Cut}.'); }), 'a term twice');
  assert.ok(no((g) => { g.chapters[0].ask = 'What is a {cut|Cut}?'; }), 'a term where none can be');
  assert.ok(no((g) => { g.terms.push(g.terms[0]); }));
  assert.ok(no((g) => { g.parts[0].chapters = ['no-such-chapter']; }));
  assert.ok(no((g) => { g.parts[0].chapters.push(g.parts[1].chapters[0]); }), 'a chapter in two parts');
  assert.ok(no((g) => { g.parts[0].id = g.chapters[0].id; }), 'a part and a chapter with one address');
});

/** A pen that takes down what is drawn with it, and wants real numbers only. */
const pen = (seen: (name: string, ...args: unknown[]) => void = () => {}) => {
  const own = new Proxy({} as Record<string, unknown>, { get: (o, name: string) => o[name] ?? ((...args: unknown[]) => { seen(name, ...args); for (const a of args) if (typeof a === 'number') assert.ok(Number.isFinite(a), `${name} got ${a}`); }), set: (o, name: string, value) => { if (name === 'globalAlpha') seen(name, value); o[name] = value; return true; } });
  Object.assign(own, { createLinearGradient: () => ({ addColorStop() {} }), createImageData: () => ({ data: [] }) });
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => own }) } });
  return own as never;
};

test('terms: each is acted out in its own way, at any moment, and on the way from one to the next', () => {
  assert.deepEqual(Object.keys(ACTS).sort(), TERMS.map((t) => t.term).sort());
  const drawn = new Map<string, string>(), show = newStage();
  TERMS.forEach(({ term }, i) => {
    for (const t of [0, 0.3, 1.7, 3.1, 4.1]) show(pen(), term, i * 4.2 + t, false);
    let all = '';
    const fresh = newStage(), take = pen((name, ...args) => { if (name === 'lineTo' || name === 'globalAlpha') all += args.map((a) => (a as number).toFixed(1)).join(); });
    for (const t of [0, 1.2, 2.4, 3.6]) fresh(take, term, t, false);
    assert.equal(drawn.get(all), undefined, `${term} looks like ${drawn.get(all)}`);
    drawn.set(all, term);
  });
});

test('terms: one is followed by any of those it turns into most easily, and never soon by the same', () => {
  const names = TERMS.map((t) => t.term), past = ['Long shot'];
  for (let i = 0; i < 260; i++) { const to = follower(past.at(-1)!, names, past, ((i * 37) % 100) / 100)!; assert.ok(!past.slice(-90).includes(to), to); past.push(to); }
  assert.ok(new Set(past).size > 115, `only ${new Set(past).size} were shown`);
  // Far less has to move than in the order of the alphabet.
  const whole = (all: string[]) => all.slice(1).reduce((sum, to, i) => sum + effort(all[i], to), 0) / (all.length - 1);
  assert.ok(whole(past) < whole([...names].sort()) * 0.75, `${whole(past)} against ${whole([...names].sort())}`);
  assert.notEqual(follower('Long shot', names, [], 0), follower('Long shot', names, [], 0.99));
  assert.equal(follower('Long shot', ['Long shot']), undefined);
});

test('guide: every part and chapter has a scene, every chapter a drawing, and each draws at any moment, using real numbers only', () => {
  for (const { id } of [...PARTS, ...CHAPTERS]) assert.ok(SHOWN.includes(id), id);
  for (const { id, drawing } of CHAPTERS) assert.equal(IDEAS[id].says?.length ?? 0, drawing.says?.length ?? 0, id);
  const g = pen();
  for (const name of SHOWN) for (const t of [0, 3.3, 8.2, 17.4, 20, 4000]) for (const near of [false, true]) drawScene(name, g, t, near);
  for (const name of Object.keys(IDEAS)) for (const t of [0, 3.3, 8.2, 11.9, 17.4, 20, 4000]) drawIdea(name, g, t);
});

const pack = read('./fixtures/fixture-film.json') as Pack;
const film = (id: string, title = id): Film => ({ id, title, year: 2000, filmLink: null, tmdbId: null, shortLink: null, seen: false, markedWatched: null, rating: null }) as Film;
const saying = (...notes: [text: string, spoiler: 'none' | 'light' | 'full'][]): Pack => ({ ...pack, pillars: { ...pack.pillars, sound: { ...pack.pillars.sound, notes: notes.map(([text, spoiler]) => ({ text, spoiler, sources: [pack.sources[0].id] })) } } });

test('guide: a film is shown once, by the passage with most of the words, and at most two films are', () => {
  const library = { ...emptyLibrary(), films: ['a', 'b', 'c', 'd'].map((id) => film(id)) }, words = ['zither', 'gong'];
  const packs = new Map([['a', saying(['One zither.', 'none'], ['A gong and a zither.', 'none'])], ['b', saying(['No such thing.', 'none'])], ['c', saying(['A gong.', 'none'])], ['d', saying(['Two gongs.', 'none'])]]);
  assert.deepEqual(passages({ words }, library, packs).map((p) => [p.film.id, p.note.text]), [['a', 'A gong and a zither.'], ['c', 'A gong.']]);
});

test('guide: nothing with a spoiler is shown before the film has been watched', () => {
  const packs = new Map([['a', saying(['The gong at the end.', 'full'], ['A gong.', 'light'])]]), words = ['gong'];
  assert.equal(passages({ words }, { ...emptyLibrary(), films: [film('a')] }, packs).length, 0);
  assert.equal(passages({ words }, { ...emptyLibrary(), films: [{ ...film('a'), seen: true }] }, packs).length, 1);
});

test('guide: back from a chapter goes to the part it was opened from, and from there to the Guide, however many were read', () => {
  const path = ['', 'guide', 'guide/showing', 'guide/focus', 'guide/framing', 'guide/close-up'].reduce<string[]>((p, to) => plan(p, to).path, []);
  assert.deepEqual(path, ['guide', 'guide/showing', 'guide/close-up']);
  assert.equal(up(path), 'guide/showing');
  assert.equal(up(path.slice(0, 2)), 'guide');
  assert.deepEqual(plan(path, 'guide/joining').path, ['guide', 'guide/joining']);
  assert.equal(up(plan(path, 'guide/cut').path), 'guide/showing', 'a chapter of another part goes back to where the reading began');
  assert.deepEqual(above('guide/glossary'), ['guide']);
  assert.deepEqual(above('guide'), []);
});

test('guide: every chapter is in one part, and names a film no more than once in its list', () => {
  for (const { id, films = [] } of CHAPTERS) { assert.ok(partOf(id), id); assert.equal(new Set(films.map((f) => f.tmdbId)).size, films.length, id); }
});

test('guide: text is cut into films, terms, and the rest', () => {
  assert.deepEqual(pieces('In *Jaws* the {key light|Key light} is low.'), ['In ', { film: 'Jaws' }, ' the ', { said: 'key light', term: 'Key light' }, ' is low.']);
});

test('guide: every film named in a chapter\'s text is marked on both sides', () => {
  for (const c of CHAPTERS) for (const text of [...c.is, c.does, ...(c.more ?? []).flatMap((m) => m.text), ...(c.after?.text ?? [])]) assert.equal(text.split('*').length % 2, 1, text);
});

test('guide: what is said under a theme counts too, with the same care for spoilers', () => {
  const theme = (spoiler: 'none' | 'full') => ({ ...saying(['Nothing.', 'none']), themes: [{ name: 'Noise', words: [], links: [{ pillar: 'sound' as const, text: 'A gong.', spoiler, sources: [pack.sources[0].id] }] }] });
  const library = { ...emptyLibrary(), films: [film('a')] }, found = (spoiler: 'none' | 'full') => passages({ words: ['gong'] }, library, new Map([['a', theme(spoiler)]]));
  assert.deepEqual(found('none').map((p) => [p.pillar, p.note.text]), [['sound', 'A gong.']]);
  assert.equal(found('full').length, 0);
});

test('guide: a film opened from a chapter leads back to it, also after its own pages', () => {
  const start = ['guide', 'guide/movements', 'guide/expressionism'], film = plan(start, 'film/a');
  assert.deepEqual(film, { back: 0, add: true, path: [...start, 'film/a'] });
  assert.equal(up(film.path), 'guide/expressionism');
  const page = plan(film.path, 'film/a/camera');
  assert.deepEqual(page.path, [...start, 'film/a', 'film/a/camera']);
  assert.equal(up(page.path), 'film/a');
  assert.deepEqual(plan(page.path, 'film/a'), { back: 1, add: false, path: [...start, 'film/a'] });
  assert.deepEqual(plan(film.path, 'guide/expressionism'), { back: 1, add: false, path: start });
  assert.deepEqual(plan(start, 'film/a/camera').path, [...start, 'film/a/camera']);
  assert.equal(up(plan(plan(start, 'film/a/camera').path, 'film/a').path), 'guide/expressionism');
  assert.deepEqual(plan(page.path, 'films').path, ['films']);
});

test('guide: a chapter opened from a term on a film\'s page leads back to that page, and so does the next one', () => {
  const start = ['films', 'film/a%20b', 'film/a%20b/camera'], first = plan(start, 'guide/close-up/a%20b/camera');
  assert.ok(first.add);
  assert.equal(up(first.path), 'film/a%20b/camera');
  const next = plan(first.path, 'guide/focus/a%20b/camera');
  assert.equal(next.back, 0);
  assert.equal(up(next.path), 'film/a%20b/camera');
  assert.deepEqual(plan(next.path, 'guide').path, ['guide']);
});

test('guide: a term leads to the chapter that lists it, and every term of the Guide is told once', () => {
  assert.equal(chapterOf('close-up')?.id, 'close-up');
  // Several chapters list these. The one that is about it comes first.
  for (const [term, id] of [['Long take', 'long-takes'], ['Cut', 'cut'], ['Eyeline match', 'continuity'], ['Tracking shot', 'moving-camera'], ['Point-of-view shot', 'through-their-eyes'], ['Narration', 'narrators'], ['Plot', 'time'], ['Sound bridge', 'sound-off-screen'], ['Dialogue overlap', 'cut']]) assert.equal(chapterOf(term)?.id, id, term);
  assert.equal(chapterOf('No such term'), undefined);
  // Nothing in the Guide ends nowhere: each term has a chapter to read on in.
  assert.deepEqual(TERMS.filter((t) => !chapterOf(t.term)).map((t) => t.term), []);
  assert.equal(new Set(TERMS.map((t) => t.term)).size, TERMS.length);
});

test('guide: no chapter has the name of a pillar', () => {
  for (const { name } of [...PARTS, ...CHAPTERS]) assert.ok(!['Story', 'Acting', 'Staging', 'Camera', 'Sound'].includes(name), name);
});

test('guide: in Cut, the film goes to the other one before the words are over, or a while after them', () => {
  // In each round of 11 seconds the first speaks until 4.6, and the second begins at 6. The rounds take turns.
  assert.deepEqual([2, 4, 5].map(onScreen), [0, 1, 1]);
  assert.deepEqual([15, 16, 17].map(onScreen), [0, 0, 1]);
  assert.equal(onScreen(4 + 22 * 300), 1);
});

test('guide: its colours are those of the design system', () => {
  const colours = read('../design/project/tokens.json').color.tokens as { name: string; value: string }[];
  assert.deepEqual(['orange', 'sand', 'blue'].map((n) => colours.find((c) => c.name === `guide-${n}`)?.value), [WARM, PALE, COOL]);
});

test('terms: once on a page, two in a paragraph and four on a page at most', () => {
  const lines = (...texts: string[]) => withLines(texts, TERMS.map(asTerm)).map((parts) => parts.flatMap((p) => (typeof p === 'string' ? [] : [p.term.term])));
  assert.deepEqual(lines('A jump cut, a whip pan, and a close-up.', 'A jump cut and a close-up.', 'A long take, a crane shot.'), [['Jump cut', 'Whip pan'], ['Close-up'], ['Long take']]);
});
test('terms: those marked in every pack are in the Guide, and one a pack explains is not there twice', () => {
  assert.deepEqual(PLAIN_TERMS.filter((t) => !TERMS.some((m) => m.term === t)), []);
  const at = new URL('../packs/', import.meta.url);
  for (const file of readdirSync(at).filter((name) => name.endsWith('.json'))) { const pack = JSON.parse(readFileSync(new URL(file, at), 'utf8')); const names = termsFor(pack).map((t) => t.term); assert.equal(new Set(names).size, names.length); }
});

test('a film names all its kinds, each with its chapter, and first the one whose chapter shows the film', () => {
  const film = (title: string, year: number, tmdbId: number | null = null) => ({ id: title, title, year, tmdbId }) as Film;
  const line = (f: Film, ...genres: string[]) => kindsOf(f, genres).map((k) => `${k.name}>${k.chapter ?? ''}`).join(' ');
  const other = film('Not in the Guide', 2001);
  assert.equal(line(film('Se7en', 1995, 807), 'Crime', 'Mystery', 'Thriller'), 'Mystery>mystery crime>thrillers thriller>thrillers');
  assert.equal(line(film('Moulin Rouge!', 2001), 'Drama', 'Romance', 'Music'), 'Musical>musicals drama>drama romance>drama');
  assert.equal(line(film('Rocky', 1976), 'Drama'), 'Sport>sports-films drama>drama');
  assert.equal(line(other, 'Adventure', 'Science Fiction', 'TV Movie', 'Music'), 'Adventure> science fiction>science-fiction music>');
  assert.equal(line(other), '');
  // Whichever genre's chapter shows a film, the film leads back to it.
  for (const c of CHAPTERS) for (const f of c.films ?? []) if (['musicals', 'sports-films'].includes(c.id)) assert.ok(kindsOf(film(f.title, f.year, f.tmdbId)).some((k) => k.chapter === c.id), f.title);
  for (const g of ['Comedy', 'Action', 'Thriller', 'Crime', 'Mystery', 'Science Fiction', 'Fantasy', 'Western', 'War', 'Horror', 'Documentary', 'Animation', 'Romance', 'Drama']) assert.ok(CHAPTERS.some((c) => c.id === kindsOf(other, [g])[0].chapter), g);
});
