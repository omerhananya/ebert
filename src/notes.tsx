// His own words: on a film's pages, while writing, and all together in the Notebook.
import type { ComponentChildren, CSSProperties } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { drawNotes, drawPillar, drawRun, drawStem, drawStops, drawWords, FEET, GROUND, legible, lengthsOf, mix, sceneOf, SHEET, UNKNOWN } from './art.ts';
import { gapsOf, momentsOf, bare, begun, clockOf, isWatched, keptOf, listed, pillarsOf, plain, ratingOf, returning, scoredBefore, stars, watchedLatest, wordsOf, type Film, type Note, type Source, type Words, isImpression } from './library.ts';
import { QUESTIONS, questionsFor } from './ask.ts';
import { between, evenings, type Evening } from './next.ts';
import { PILLARS, pillarName, type Pack, type Pillar } from './pack.ts';
import { atOnce, Glass, Backdrop, Confirm, day, Facts, filmPath, Poster, tint, Top, toTop, useLook, useMissing, useOpenTop, useScene, useTitleCard, printed } from './parts.tsx';
import { moving, Picture, useBeads } from './picture.tsx';
import { Score } from './score.tsx';
import { BLANK, Sheets, type Asked } from './sheets.tsx';
import { Sort } from './sort.tsx';
import { Unfolding } from './pages.tsx';
import { COOL, PALE, WARM, WAVES } from './scene.ts';
import { draft, edit, useStore } from './store.ts';
import { AGAIN, go, wayUp } from './way.ts';

export function addNote(notes: Note[], filmId: string, text: string, { moment, review, from, pillars, question }: Pick<Note, 'moment' | 'review' | 'from' | 'pillars' | 'question'> = {}) {
  const now = new Date().toISOString();
  notes.push({ id: crypto.randomUUID(), filmId, text: text.trim(), createdAt: now, updatedAt: now, ...(moment && { moment }), ...(review && { review }), ...(from && { from }), ...(pillars?.length && { pillars }), ...(question && { question }) });
}

export const ABOUT = ' about', ASKED = ' asked'; // what a draft is about is kept beside it, and the question it answers: its id, or nothing once it was skipped
/** Words being written, kept safe under `key` before they are saved. What goes with them is kept `beside` them. */
export function useDraft(key: string, before = '', beside: (unsaved: Record<string, string>, value: string) => void = () => {}) {
  const { library } = useStore();
  return {
    text: library.unsaved[key] ?? before,
    write: (value: string) => { void draft((unsaved) => { if (value !== before) unsaved[key] = value; else delete unsaved[key]; beside(unsaved, value); }); },
    drop: () => { void draft((unsaved) => { for (const own of [key, key + ABOUT, key + ASKED]) delete unsaved[own]; }); },
    save: (change: (notes: Note[]) => void) => edit((l) => { change(l.notes); delete l.unsaved[key]; delete l.unsaved[key + ABOUT]; delete l.unsaved[key + ASKED]; }),
  };
}

const named = (pillars: Pillar[]) => listed(pillars.map(pillarName));
const about = (w: Words, pillars = named(w.pillars)) => [w.kind, w.at !== undefined && clockOf(w.at), pillars, w.date && day(w.date)].filter(Boolean).join(', ');
/** The words themselves, under the question they answer. A line he kept stands in quotation marks, over who wrote it. */
const Said = ({ words: { text, from, question } }: { words: Words }) => <>{question && <span class="caption soft">{question}</span>}<span class={size(text)}>{from ? `“${text}”` : text}</span>{from && <span class="caption soft">{from.author} ({from.outlet})</span>}</>;
const size = (text: string) => (text.length > 260 ? 'wrote long' : 'wrote');

/** The lines he kept from other films that share someone or a theme with this one, side by side under one written line. */
export function Returning({ film }: { film: Film }) {
  const { library, meta, packs } = useStore();
  const back = returning(library, film.id, meta, packs);
  if (!back.length) return null;
  const alone = back.length === 1 && back[0].lines.length === 1;
  return <section class={alone ? 'run alone' : 'run'} {...(!alone && { tabIndex: 0 })} aria-label="Lines you kept from other films">{back.map((b) => <From key={b.film.id} {...b} />)}</section>;
}
function From({ film, why, lines }: ReturnType<typeof returning>[number]) {
  const { colours } = useLook(film), pieces = [...new Set(lines.map((w) => w.from!.url))];
  return (
    <div>
      <p class="caption soft">Kept from {film.title}, {why}</p>
      <div class="lines-of">
        {lines.map((w) => {
          const lengths = lengthsOf(w.text), colour = colours[pieces.indexOf(w.from!.url) % colours.length];
          return <a key={w.id} href={filmPath(film, 'notes')}><Picture draw={(g, wide, h, t) => drawRun(g, wide, h, t, lengths, colour)} /><Said words={w} /></a>;
        })}
      </div>
    </div>
  );
}

/** What was written of one film: first of the whole of it, with its score, and then the notes. */
export function NotesPage({ film, pack }: { film: Film; pack?: Pack }) {
  const { library } = useStore(), watched = isWatched(library, film);
  const scene = useScene(film, pack), all = keptOf(library, film.id), own = all.filter((w) => !w.from && w.text), lines = own.length ? own.map((w) => lengthsOf(w.text)) : BLOBS;
  const ofWhole = (w: Words) => w.kind === 'Impressions' || w.kind === 'On Letterboxd', whole = all.filter(ofWhole), notes = all.filter((w) => !ofWhole(w));
  const list = (words: Words[]) => words.map((w, i) => {
    const inside = <><span class="caption soft">{!w.from && w.text && <i style={{ background: scene.colours[own.indexOf(w) % 3] }} />}{about(w)}</span>{w.text ? <Said words={w} /> : <span class="wrote soft">Say what it was</span>}</>;
    return <article key={w.id ?? `${w.date} ${i}`}>{w.id ? <a class="words-of" href={filmPath(film, `edit-${w.id}`)}>{inside}</a> : <div class="words-of">{inside}</div>}</article>;
  });
  return (
    <>
      <Unfolding name="Notes" draw={(g, _w, _h, t) => drawNotes(g, scene, lines, t)} near={(g, _w, _h, t) => drawNotes(g, scene, lines, t, true)}>
        {(watched || whole.length > 0) && (
          <div class="all-words">
            {watched && <Score film={film} />}
            {scoredBefore(library, film).map((v) => <p key={v.date} class="caption soft">{day(v.date)}: {stars(v.rating)}</p>)}
            {watched && !whole.some((w) => w.id) && <article><a class="words-of" href={filmPath(film, 'review')}><span class="caption soft">Impressions</span><span class="wrote soft">Say what you thought</span></a></article>}
            {list(whole)}
          </div>
        )}
        <a class="btn primary label" href={filmPath(film, 'write')}>Write a note</a>
        {notes.length > 0 && <div class="all-words">{list(notes)}</div>}
      </Unfolding>
      <Top film={film} />
    </>
  );
}

/** Writing, on paper. `sheets` is paper with a question on it, instead of the plain sheet, and `under` is what else can be done here. Impressions are written under the film's score. */
export function Paper({ film, name, sheets, idea, text, write, empty = !text.trim(), onSave, about, under, scored }: { scored?: boolean; film: Film; name: string; about?: ComponentChildren; sheets?: ComponentChildren; idea?: string; text: string; write: (text: string) => void; empty?: boolean; onSave: () => void; under?: ComponentChildren }) {
  return (
    <main class="writing" tabIndex={-1} style={tint(useLook(film))}>
      <Top film={film} />
      <h1>{name}</h1>
      {idea && <p class="body soft">{idea}</p>}
      {scored && <Score film={film} />}
      {sheets ?? <div class="sheet-of"><textarea class="words" aria-label={name} placeholder="Write here" value={text} onInput={(e) => write(e.currentTarget.value)} /></div>}
      {about}
      <button class="btn primary label" disabled={empty} onClick={onSave}>Save</button>
      {under && <div class="row">{under}</div>}
    </main>
  );
}

/** The pages of a film that are for writing: a note, impressions, a line from something in the pack, or one of them again. */
export const WRITES = /^(write(-(story|acting|staging|camera|sound))?|review|line-\d+|edit-.+)$/;
export function Write({ film, pack, page }: { film: Film; pack?: Pack; page: string }) {
  const { library } = useStore();
  const note = page.startsWith('edit-') ? library.notes.find((n) => n.id === page.slice(5)) : undefined;
  const moment = note?.at !== undefined, review = note ? isImpression(note) : page === 'review';
  const piece = page.startsWith('line-') ? pack?.reading[Number(page.slice(5))] : undefined;
  const from: Source | undefined = note?.from ?? (piece && { title: piece.title, author: piece.author, outlet: piece.outlet, url: piece.url });
  const key = note?.id ?? (from ? `${film.id} ${from.url}` : page === 'write' ? film.id : `${film.id} ${page}`), draftOf = useDraft(key, note?.text, (unsaved, value) => {
    // The question goes with the first letter, so it never changes over words already written. Words from before the film answer none.
    if (note || review || from) return;
    if (asks) unsaved[key + ASKED] ??= now!.id; else if (value) unsaved[key + ASKED] = ''; else delete unsaved[key + ASKED];
  }), { text, write, save } = draftOf;
  const chosen = library.unsaved[key + ABOUT]?.split(/\s+/) ?? (note ? pillarsOf(note) : [page.slice(6)]), pillars = PILLARS.filter((p) => chosen.includes(p));
  // A question stands on the paper of a new note once the film has been seen, and of the note that answered it.
  const asked = (of: Pillar[]) => questionsFor(film.id, of, library.notes.flatMap((n) => (n.filmId === film.id && n.question ? [n.question] : []))), all = asked(pillars);
  const kept = library.unsaved[key + ASKED] ?? (!note && text.trim() ? '' : undefined), asks = !review && !from && (note ? !!note.question : isWatched(library, film) && all.length > 0);
  const now = asks && !note ? QUESTIONS.find((q) => q.id === kept) ?? all[0] : undefined, question = asks && kept !== '' ? note?.question ?? now!.text : undefined;
  const ask = (id: string) => { void draft((unsaved) => { unsaved[key + ASKED] = id; }); };
  // The sheets go round: every question about it, and a blank one after the last.
  const last = useRef(''), sheets: Asked[] = [...all.map((q) => ({ id: q.id, text: q.text, from: q })), BLANK], at = sheets.findIndex((sheet) => sheet.id === (question === undefined ? '' : now?.id));
  if (now && question) last.current = now.id;
  const sheet: Asked = question === undefined ? BLANK : { id: now?.id ?? 'own', text: question, from: now ?? QUESTIONS.find((q) => q.text === question) }, beside = (by: number) => sheets[(at + by + sheets.length) % sheets.length];
  const back = () => go(wayUp()), words = from ? bare(text) : text.trim();
  const keep = async (change: (notes: Note[]) => void) => { if (await save(change)) back(); };
  return (
    <Paper film={film} name={from ? 'A line to keep' : review ? 'Impressions' : moment ? `At ${clockOf(note!.at!)}` : 'Your note'} idea={from ? `From “${from.title}” by ${from.author}. Copy it there and paste it here.` : undefined} text={text} write={write} scored={review} empty={!words && (!review || !!note || ratingOf(library, film) === null)}
      sheets={asks ? <Sheets now={sheet} before={beside(-1)} after={beside(1)} turn={note || text.trim() ? undefined : (to) => ask(to.id)} corner={() => ask(question !== undefined ? '' : note ? 'own' : all.find((q) => q.id === last.current)?.id ?? all[0].id)} text={text} write={write} /> : undefined}
      onSave={() => !words ? back() : keep((notes) => {
        const old = note && notes.find((n) => n.id === note.id);
        if (old) { old.text = words; old.updatedAt = new Date().toISOString(); delete old.pillar; if (pillars.length) old.pillars = pillars; else delete old.pillars; if (question) old.question = question; else delete old.question; } else addNote(notes, film.id, words, { review, from, pillars, question });
      })}
      about={!review && !from && (
        <div class="about">
          <p class="caption soft">What is it about?</p>
          <Stops on={pillars} film={film} pick={(p) => { void draft((unsaved) => {
            const next = PILLARS.filter((other) => pillars.includes(other) !== (other === p));
            unsaved[key + ABOUT] = next.join(' ');
            // The question stays while it is about one of them, and never changes over words already written.
            if (now && question) { if (text.trim() || asked(next).includes(now)) unsaved[key + ASKED] = now.id; else delete unsaved[key + ASKED]; }
          }); }} />
        </div>
      )}
      under={note && <>{moment && gapsOf(momentsOf(library, film.id)).some((most) => most > 0) && momentsOf(library, film.id).some((n) => n.id === note.id) && <a class="btn label wide" href={filmPath(film, 'moments')}>Forgot to pause?</a>}<Confirm ask="Delete" sure="Delete it for good" onYes={() => keep((notes) => { const i = notes.findIndex((n) => n.id === note.id); if (i >= 0) notes.splice(i, 1); })} /></>} />
  );
}

/** The five pillars as beads on a ribbon in the film's colour. The full ones are chosen. */
function Stops({ film, on, pick }: { film: Film; on: Pillar[]; pick: (pillar: Pillar) => void }) {
  const colour = useLook(film).colours[0], full = useRef<number[]>([]);
  return (
    <div class="stops">
      <Picture draw={(g, w, h, t) => {
        full.current = PILLARS.map((p, i) => { const goal = on.includes(p) ? 1 : 0, now = full.current[i] ?? goal; return moving() ? now + (goal - now) * 0.16 : goal; });
        drawStops(g, w, h, t, colour, full.current);
      }} />
      {PILLARS.map((p) => <button key={p} aria-pressed={on.includes(p)} onClick={() => pick(p)}>{pillarName(p)}</button>)}
    </div>
  );
}

/** Some words in the Notebook, `under` the name of a pillar or not. Under one, the others they are about are named. Touching them opens them for a change, or the film's notes where they cannot be changed here. */
const Entry = ({ film, words: w, under }: { film: Film; words: Words; under?: Pillar }) => <a class="words-of" href={filmPath(film, w.id ? `edit-${w.id}` : 'notes')}><Said words={w} /><span class="caption soft">{w.from ? w.date && day(w.date) : about(w, under && w.pillars.length > 1 ? `also ${named(w.pillars.filter((p) => p !== under))}` : '')}</span></a>;

/** Part of a pillar's picture, drawn for one film, with the pillar's name standing in it. */
function Strip({ pillar, film, tall }: { pillar: Pillar; film: Film; tall?: boolean }) {
  const { packs } = useStore(), scene = useScene(film, packs.get(film.id));
  const paint = (near: boolean) => (g: CanvasRenderingContext2D, w: number, h: number, t: number) => {
    const scale = w / SHEET.width;
    g.translate(0, h - 26 - FEET * scale); g.scale(scale, scale);
    drawPillar(pillar, g, scene, t, near);
  };
  const Name = tall ? 'h1' : 'h2';
  return <div class={tall ? 'strip tall' : 'strip'}><Picture draw={paint(false)} /><Name>{pillarName(pillar)}</Name><Picture class="nearer" draw={paint(true)} /></div>;
}

/** Words that belong to no pillar, under a written line of their own. */
function Rest({ name, film, words }: { name: string; film: Film; words: Words[] }) {
  const colour = useLook(film).colours[0], lengths = lengthsOf(words[0]?.text ?? '');
  if (!words.length) return null;
  return (
    <section class="rest">
      <Picture class="slabs" draw={(g, w, h, t) => drawWords(g, w, h, t, lengths, [[14, colour], [31, mix(colour, GROUND, 0.6)]], 11)} />
      <h2>{name}</h2>
      {words.map((w, i) => <Entry key={w.id ?? i} film={film} words={w} />)}
    </section>
  );
}

/** One film and some of his words about it, under its poster. */
function Chapter({ film, words, under }: { film: Film; words: Words[]; under?: Pillar }) {
  const colour = useLook(film).colours[0], lengths = lengthsOf((words.find((w) => !w.from) ?? words[0]).text);
  return (
    <section class="chapter">
      <a class="chapter-of" href={filmPath(film)}>
        <Picture class="slabs" draw={(g, w, h, t) => drawWords(g, w, h, t, lengths, [[14, colour], [31, mix(colour, GROUND, 0.6)]], 11)} />
        <Poster film={film} /><h2 class={film.title.length > 24 ? 'soft-long' : ''}>{printed(film.title)}</h2>
      </a>
      {words.map((w, i) => <Entry key={w.id ?? i} film={film} words={w} under={under} />)}
    </section>
  );
}

// How the Notebook was left, while the app is open.
type Way = 'Date' | 'Film' | 'Pillar';
const WAYS: Record<Way, null> = { Date: null, Film: null, Pillar: null };
let left: { way: Way; film?: string; pillar?: Pillar; query: string | null } = { way: 'Date', query: null };

export function Notebook() {
  const { library } = useStore();
  const [now, setNow] = useState(left), turn = (to: Partial<typeof left>) => { left = { ...left, ...to }; setNow(left); };
  useEffect(() => { const leave = () => turn({ query: null }); addEventListener(AGAIN, leave); return () => removeEventListener(AGAIN, leave); }, []);
  const all = wordsOf(library);
  if (!all.length) return <Waiting />;
  return now.query === null ? <Book all={all} now={now} turn={turn} /> : <Find all={all} query={now.query} turn={turn} />;
}
/** What the Notebook's own picture is written in: lines of words that say nothing, in the Guide's colours. The tour has the same. */
export const BLOBS = [[2, 5, 4, 7], [3, 6, 2, 8, 4], [5, 3, 9, 2, 6], [4, 7, 3, 5], [6, 2, 4, 10, 3], [3, 8, 5, 2]], BLOB_SCENE = sceneOf(null, { ...UNKNOWN, colours: [WARM, PALE, COOL] }, []);
/** Before anything is written. The last film seen is the one to begin with. */
const Waiting = () => {
  const { library } = useStore(), last = watchedLatest(library)[0], film = last?.film, about = film && `${printed(film.title)}${last.date ? ', the last one you saw' : ''}`;
  return <Unfolding name="Notebook" idea="Your notes go here." draw={(g, _w, _h, t) => drawNotes(g, BLOB_SCENE, BLOBS, t)} near={(g, _w, _h, t) => drawNotes(g, BLOB_SCENE, BLOBS, t, true)}>
    <div class="first-note">
      {film ? <><a class="btn primary label" href={filmPath(film, 'write')}>Write a note</a><Facts text={about!} /></> : <a class="btn primary label" href="#/films">Find a film</a>}
    </div>
  </Unfolding>;
};
interface Open { all: Words[]; turn: (to: Partial<typeof left>) => void }

function Find({ all, query, turn }: Open & { query: string }) {
  const { library } = useStore();
  const field = useRef<HTMLInputElement>(null), wanted = plain(query), films = new Map(library.films.map((f) => [f.id, f]));
  useLayoutEffect(() => { scrollTo(0, 0); field.current?.focus(); }, []);
  const found = all.filter((w) => plain(`${w.question ?? ''} ${w.text} ${w.from ? `${w.from.author} ${w.from.title}` : ''}`).includes(wanted) || plain(films.get(w.filmId)!.title).includes(wanted));
  return (
    <div class="plain films">
      <div class="search">
        <input ref={field} class="field" type="search" placeholder="Find in your notes" aria-label="Find in your notes" autocomplete="off" value={query} onInput={(e) => turn({ query: e.currentTarget.value })} />
        <button aria-label="Leave the search" onClick={() => turn({ query: null })}><svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" /></svg></button>
      </div>
      {[...new Set(found.map((w) => w.filmId))].map((id) => <Chapter key={id} film={films.get(id)!} words={found.filter((w) => w.filmId === id)} />)}
      {!found.length && <p class="body soft" role="status">Nothing you wrote has these words.</p>}
    </div>
  );
}

/** Three ways round the same words: evening after evening, one film and its pillars, or one pillar and its films. */
function Book({ all, now, turn }: Open & { now: typeof left }) {
  const { library } = useStore();
  const box = useRef<HTMLDivElement>(null), shade = useRef<HTMLDivElement>(null);
  const films = [...new Set(all.map((w) => w.filmId))].map((id) => library.films.find((f) => f.id === id)!);
  const film = films.find((f) => f.id === now.film) ?? films[0], pillar = now.pillar ?? all.find((w) => w.pillars.length)?.pillars[0] ?? PILLARS[0];
  useOpenTop();
  // The name and the icons at the top get a ground of their own once the large name has gone up behind them.
  useLayoutEffect(() => {
    const follow = () => {
      const name = box.current?.querySelector('h1'), sheet = shade.current;
      if (!name || !sheet) return;
      sheet.classList.toggle('still', !moving());
      sheet.classList.toggle('on', name.getBoundingClientRect().top < sheet.offsetHeight);
    };
    follow();
    addEventListener('scroll', follow, { passive: true });
    return () => removeEventListener('scroll', follow);
  }, [now.way, film.id]);
  return (
    <div class="book" ref={box}>
      <div class="shade" ref={shade} />
      <div class="turns" onClick={toTop}>
        <p>Notebook</p>
        <Sort sorts={WAYS} order={{ by: now.way, back: false }} sorted={now.way !== 'Date'} choose={(way) => { turn({ way: way as Way }); scrollTo(0, 0); }} />
        <button class="find" aria-label="Find in your notes" onClick={() => atOnce(() => turn({ query: '' }))}><Glass /></button>
      </div>
      {now.way === 'Date' ? <ByEvening /> : now.way === 'Film' ? <ByFilm films={films} film={film} words={all.filter((w) => w.filmId === film.id)} turn={turn} /> : <ByPillar films={films} pillar={pillar} words={all.filter((w) => w.pillars.includes(pillar))} turn={turn} />}
    </div>
  );
}

/** The last evening is large, with its poster. From its name one ribbon runs down the page: each evening in its film's colour, and between two of them what their films have in common, if anything. */
function ByEvening() {
  const { library, meta, packs } = useStore(), all = evenings(library);
  return <div class="evenings">{all.map((e, i) => <Night key={`${e.film.id} ${e.day}`} evening={e} before={all[i + 1]} tie={all[i + 1] ? between(all[i + 1].film, e.film, meta, packs) : null} first={!i} />)}</div>;
}
const POSTER = 66; // px from the top of an evening to the middle of its poster
function Night({ evening: { film, day: on, words }, before, tie, first }: { evening: Evening; before?: Evening; tie: ReturnType<typeof between>; first: boolean }) {
  const look = useLook(film), older = useLook(before?.film ?? film), { box, beads } = useBeads(), colour = look.colours[0];
  // The day of a note is said only when it is another one.
  const under = (w: Words) => [w.at !== undefined ? clockOf(w.at) : w.kind, named(w.pillars), w.date && day(w.date) !== (on && day(on)) && day(w.date)].filter(Boolean).join(', ');
  const head = useRef<HTMLElement>(null), when = on && <p class="caption" style={{ color: legible(colour) }}>{day(on)}</p>;
  useTitleCard(head, useMissing(film));
  return (
    <>
    {first && (
      <div class={look.fade ? 'opening pale' : 'opening'} style={tint(look)}>
        <Backdrop key={film.id} film={film} />
        <header ref={head}>{when}<h1 style={{ '--letters': film.title.length } as CSSProperties}><a href={filmPath(film)}>{printed(film.title)}</a></h1></header>
      </div>
    )}
    <section class={first ? 'evening latest' : 'evening'} ref={box} style={tint(look)}>
      <Picture draw={(g, _w, h, t) => drawStem(g, h, t, colour, older.colours[0], beads(g).map((b) => ({ ...b, colour: tie?.chapter ? WAVES[1] : colour, open: !!tie?.chapter })), first ? 4 : 0, before ? h : POSTER, box.current?.offsetTop ?? 0)} />
      {!first && <a class="small-poster" href={filmPath(film)} aria-label={film.title}><Poster film={film} /></a>}
      {!first && <div>{when}<h2><a href={filmPath(film)}>{printed(film.title)}</a></h2></div>}
      {words.map((w, i) => <a key={w.id ?? i} class="words-of" href={filmPath(film, w.id ? `edit-${w.id}` : 'notes')}><Said words={{ ...w, text: begun(w.text) }} /><span class="caption soft">{under(w)}</span></a>)}
      {tie && (tie.chapter ? <a class="tie" href={`#/guide/${tie.chapter.id}`}><i data-full={0} />{tie.says}</a> : <p class="tie caption soft"><i data-full={1} />{tie.says}</p>)}
    </section>
    </>
  );
}

function ByFilm({ films, film, words, turn }: { films: Film[]; film: Film; words: Words[]; turn: Open['turn'] }) {
  const look = useLook(film), row = useRef<HTMLDivElement>(null), head = useRef<HTMLElement>(null);
  useTitleCard(head, useMissing(film));
  // A film further along the row than the screen is wide is in view when the Notebook opens.
  useLayoutEffect(() => { const here = row.current!.querySelector<HTMLElement>('[aria-pressed=true]')!; row.current!.scrollLeft = here.offsetLeft + here.offsetWidth / 2 - row.current!.clientWidth / 2; }, []);
  return (
    <div style={tint(look)}>
      <div class={look.fade ? 'opening pale' : 'opening'}>
        <Backdrop key={film.id} film={film} />
        <header ref={head}><h1 style={{ '--letters': film.title.length } as CSSProperties}><a href={filmPath(film)}>{printed(film.title)}</a></h1></header>
      </div>
      <div class="row-of" ref={row}>{films.map((f) => <button key={f.id} data-hold={f.id} aria-label={f.title} aria-pressed={f.id === film.id} onClick={() => turn({ film: f.id })}><Poster film={f} /></button>)}</div>
      {PILLARS.map((p) => { const mine = words.filter((w) => w.pillars.includes(p)); return mine.length > 0 && <section key={p}><Strip pillar={p} film={film} />{mine.map((w) => <Entry key={w.id} film={film} words={w} under={p} />)}</section>; })}
      <Rest name="The whole film" film={film} words={words.filter((w) => !w.pillars.length && !w.from)} />
      <Rest name="Lines you kept" film={film} words={words.filter((w) => w.from)} />
    </div>
  );
}

function ByPillar({ films, pillar, words, turn }: { films: Film[]; pillar: Pillar; words: Words[]; turn: Open['turn'] }) {
  const mine = films.filter((f) => words.some((w) => w.filmId === f.id)), first = mine[0] ?? films[0];
  return (
    <>
      <Strip pillar={pillar} film={first} tall />
      <Stops film={first} on={[pillar]} pick={(p) => turn({ pillar: p })} />
      {mine.map((f) => <Chapter key={f.id} film={f} words={words.filter((w) => w.filmId === f.id)} under={pillar} />)}
      {!mine.length && <p class="body soft">Nothing here yet. Under the paper you can choose which pillars a note is about.</p>}
    </>
  );
}
