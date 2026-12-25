// The Guide: a book on paper about how films work, and what that does to someone watching.
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { BOOKS, CHAPTERS, passages, TERMS, type Chapter, type Cited, type Meaning, type Passage } from './lessons.ts';
import { pillarName, type Term } from './pack.ts';
import { By, filmPath, Outside, Poster, Top, useOpenTop } from './parts.tsx';
import { moving, Picture, timeNow } from './picture.tsx';
import { drawScene, type Stand } from './scene.ts';
import { useStore } from './store.ts';
import { Card, Marked } from './terms.tsx';
import { hush, sound } from './tones.ts';

const PICKS: Record<string, string[]> = { suspense: ['You don’t know', 'You know'], faces: ['Soup', 'A coffin', 'A woman'], sound: ['Nothing', 'A music box', 'A low note'] };
const SLIDES: Record<string, [string, string]> = { focus: ['All of it is sharp', 'Only one is'], framing: ['The start', 'The end'] };

export function GuidePage({ page }: { page: string }) {
  useOpenTop();
  // The page behind the paper is paper too, so that nothing dark shows through while one page of the book gives way to the next.
  useLayoutEffect(() => { document.documentElement.classList.add('on-paper'); return () => document.documentElement.classList.remove('on-paper'); }, []);
  const chapter = CHAPTERS.find((c) => c.id === page);
  return (
    <>
      <div class="manual">{chapter ? <Lesson key={page} chapter={chapter} /> : page === 'terms' ? <Terms /> : <Front />}</div>
      {page && <Top back="Guide" />}
    </>
  );
}

/** The picture and the name. They stay at the top, so that the phone's clock always has the picture behind it. */
const Head = ({ name, inside, long, draw }: { name: string; inside?: boolean; long?: boolean; draw: Parameters<typeof Picture>[0]['draw'] }) => (
  <header class="pinned"><Picture draw={draw} /><h1 class={long ? 'long' : undefined}><span {...(inside && { 'data-here': '' })}>{name}</span></h1></header>
);
const STILL: Stand = { much: 0, pick: 0, since: 0 };
const opening: Parameters<typeof Picture>[0]['draw'] = (g, w, h, t) => drawScene('guide', g, w, h, t, STILL);

/** Each scene does by itself on the first page what a finger does in its chapter. */
const byItself = (id: string, t: number): Stand => ({
  much: id === 'sound' ? 1 : 0.5 + 0.5 * Math.sin(t * 0.45), since: 0,
  pick: id === 'sound' ? 1 : id === 'editing' ? Math.floor(t / 3) % 2 : id === 'faces' ? Math.floor(t / 6.4) % 3 : 0,
});

function Front() {
  const box = useRef<HTMLDivElement>(null);
  // A chapter's large name goes as a whole just before it would pass under the name at the top.
  useLayoutEffect(() => {
    const follow = () => {
      const end = box.current!.querySelector('.pinned')!.getBoundingClientRect().bottom;
      for (const name of box.current!.querySelectorAll('.named-so')) name.classList.toggle('gone', name.getBoundingClientRect().top < end - 4);
    };
    follow();
    addEventListener('scroll', follow, { passive: true });
    return () => removeEventListener('scroll', follow);
  }, []);
  return (
    <div ref={box}>
      <Head name="Guide" draw={opening} />
      <p class="leads">How films work, and what that does to you.</p>
      {CHAPTERS.map(({ id, name, ask }, i) => (
        <a key={id} class={i % 2 ? 'opens right' : 'opens'} href={`#/guide/${id}`}>
          <Picture draw={(g, w, h, t) => drawScene(id, g, w, h, t, byItself(id, t))} />
          <span class="named-so"><span data-part={id}>{name}</span></span>
          <span class="asks">{ask}</span>
        </a>
      ))}
      <Onto to="terms" name="All terms" />
    </div>
  );
}

const Onto = ({ to, name }: { to: string; name: string }) => <a class="onto" href={`#/guide/${to}`}><span>{name}</span><span class="reach full" /></a>;

/** Who said it, and in which book. */
function From({ cited }: { cited: Cited }) {
  const book = BOOKS.find((b) => b.id === cited.source)!, by = `${book.person} (${book.title})`;
  return <p class="caption by">{book.url ? <Outside href={book.url}>{by}</Outside> : by}</p>;
}
const asTerm = (m: Meaning): Term => ({ term: m.term, definition: m.text, sources: [m.source] });
const meaning = (term: string) => TERMS.find((m) => m.term === term)!;

/** Text from a book, with a line under each term that has a card. */
function Tells({ name, cited, plain }: { name: string; cited?: Cited; plain?: boolean }) {
  if (!cited) return null;
  return <section class={plain ? 'plainly' : undefined}><h2>{name}</h2><p class="tells"><Marked text={cited.text} terms={TERMS.map(asTerm)} by={(t) => <From cited={meaning(t.term)} />} /></p><From cited={cited} /></section>;
}

function Lesson({ chapter }: { chapter: Chapter }) {
  const { id, name, ask, terms } = chapter, { library, packs } = useStore();
  const [pick, setPick] = useState(0), [much, setMuch] = useState(0), since = useRef(timeNow() - 3.2), now = useRef(0), heard = useRef(0);
  const goal = id === 'sound' ? Number(pick > 0) : PICKS[id] ? pick : much;
  const choose = (k: number) => {
    since.current = timeNow(); setPick(k);
    if (k) heard.current = k; // the lines of a sound that is over are still seen going
    if (id === 'sound') { if (k) sound(k === 1 ? 'box' : 'low', () => setPick(0)); else hush(); }
  };
  useEffect(() => {
    const away = () => { if (document.hidden) { hush(); if (id === 'sound') setPick(0); } };
    document.addEventListener('visibilitychange', away);
    return () => { document.removeEventListener('visibilitychange', away); hush(); };
  }, []);
  const at = CHAPTERS.indexOf(chapter), next = CHAPTERS[at + 1], found = passages(chapter, library, packs);
  return (
    <>
      <Head name={name} inside draw={(g, w, h, t) => {
        now.current = moving() && Math.abs(goal - now.current) > 0.002 ? now.current + (goal - now.current) * 0.14 : goal;
        drawScene(id, g, w, h, t, { much: now.current, pick: id === 'sound' ? heard.current : pick, since: since.current });
      }} />
      <div class="lesson">
        <p class="idea">{ask}</p>
        {PICKS[id] ? <div class="picks" role="group" aria-label="Try it">{PICKS[id].map((p, k) => <button key={p} aria-pressed={k === pick} onClick={() => choose(k)}>{p}</button>)}</div>
          : SLIDES[id] ? <Slide ends={SLIDES[id]} at={much} onSlide={setMuch} />
          : <button class="onto" onClick={() => choose(pick ? 0 : 1)}><span>Cut</span><span class="reach full" /></button>}
        <Tells name="What it is" cited={chapter.is} />
        <Tells name="What it does to you" cited={chapter.does} />
        <Tells name="Not everyone agrees" cited={chapter.but} plain />
        {found.length > 0 && <section><h2>In your films</h2>{found.map((p) => <Shown key={p.film.id} {...p} />)}</section>}
        <section><h2>Terms</h2><Words terms={terms.map(meaning)} /></section>
      </div>
      {next ? <Onto to={next.id} name={next.name} /> : <Onto to="terms" name="All terms" />}
    </>
  );
}

const Shown = ({ film, pack, pillar, note }: Passage) => (
  <article class="shown-in">
    <a href={filmPath(film, pillar)} aria-label={`${film.title}, ${pillarName(pillar)}`}><Poster film={film} /></a>
    <div><h3><a href={filmPath(film, pillar)}>{film.title}</a></h3><p class="shown-text">{note.text}</p><By pack={pack} item={note} /></div>
  </article>
);

/** A bead on a ribbon. It follows a finger that moves sideways, and leaves one that scrolls alone. */
function Slide({ ends, at, onSlide }: { ends: [string, string]; at: number; onSlide: (at: number) => void }) {
  const from = useRef<{ x: number; y: number } | null>(null), sliding = useRef(false);
  const put = (e: PointerEvent) => { const box = (e.currentTarget as HTMLElement).getBoundingClientRect(); onSlide(Math.min(1, Math.max(0, (e.clientX - box.left - 14) / (box.width - 28)))); };
  return (
    <div class="slides" style={{ '--at': at }}>
      <div class="rail-of" onPointerDown={(e) => { from.current = { x: e.clientX, y: e.clientY }; sliding.current = e.pointerType === 'mouse'; e.currentTarget.setPointerCapture(e.pointerId); if (sliding.current) put(e); }}
        onPointerMove={(e) => { if (!from.current) return; if (!sliding.current) { const x = Math.abs(e.clientX - from.current.x); if (x < 4 || x < Math.abs(e.clientY - from.current.y)) return; sliding.current = true; } put(e); }}
        onPointerUp={(e) => { if (from.current) put(e); from.current = null; }} onPointerCancel={() => { from.current = null; }}>
        <span class="ribbon-of" /><span class="bead-of" />
      </div>
      <input type="range" min="0" max="100" value={Math.round(at * 100)} aria-label={`From “${ends[0]}” to “${ends[1]}”`} onInput={(e) => onSlide(Number(e.currentTarget.value) / 100)} />
      <div class="ends-of caption" aria-hidden="true"><span>{ends[0]}</span><span>{ends[1]}</span></div>
    </div>
  );
}

function Words({ terms, by, all }: { terms: Meaning[]; by?: (term: Meaning) => ComponentChildren; all?: boolean }) {
  const [open, setOpen] = useState<Meaning | null>(null);
  return (
    <div class={all ? 'every-word' : 'some-words'}>
      {terms.map((m) => <button key={m.term} aria-haspopup="dialog" onClick={() => setOpen(m)}><span>{m.term}</span></button>)}
      {open && <Card term={asTerm(open)} by={by?.(open) ?? <From cited={open} />} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** Every term the Guide knows, and those that only a pack explains. */
function Terms() {
  const { packs } = useStore(), known = new Set(TERMS.map((m) => m.term.toLowerCase()));
  const others = [...packs.values()].flatMap((pack) => pack.terms.map((term) => ({ term, pack }))).filter(({ term }) => !known.has(term.term.toLowerCase()) && known.add(term.term.toLowerCase()));
  const all = [...TERMS, ...others.map(({ term }) => ({ term: term.term, text: term.definition, source: '', at: '' }))].sort((a, b) => a.term.localeCompare(b.term, 'en'));
  return (
    <>
      <Head name="All terms" inside long draw={opening} />
      <Words all terms={all} by={(m) => { const other = others.find(({ term }) => term.term === m.term); return other && <By pack={other.pack} item={other.term} />; }} />
    </>
  );
}
