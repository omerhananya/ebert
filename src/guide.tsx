// The Guide: how films work, and what that does to someone watching. Each chapter has a picture that plays by itself.
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { contrast, drawVoice, GROUND, ON_DEEP, ON_LIGHT } from './art.ts';
import { BOOKS, chapterOf, CHAPTERS, passages, TERMS, type Chapter, type Cited, type Meaning, type Passage } from './lessons.ts';
import { pillarName, type Term } from './pack.ts';
import { By, filmPath, Outside, Poster, tint, Top, useLook, useOpenTop } from './parts.tsx';
import { Picture } from './picture.tsx';
import { drawScene, FRAME, WAVES } from './scene.ts';
import { useStore } from './store.ts';
import { Card, Marked } from './terms.tsx';

/** `from` is the page of a film whose term led here. The way back goes there, with that film's poster and colours. */
export function GuidePage({ page, from }: { page: string; from: string }) {
  useOpenTop();
  const { library } = useStore(), film = library.films.find((f) => f.id === decodeURIComponent(from.split('/')[0])), look = useLook(film);
  const chapter = CHAPTERS.find((c) => c.id === page), tail = film ? `/${from}` : '';
  return (
    <>
      <div class="manual">{chapter ? <Lesson key={page} chapter={chapter} tail={tail} /> : page === 'terms' ? <Terms /> : <Front />}</div>
      {page && <div class="manual-top" style={film && tint(look)}><Top back={film?.title ?? 'Guide'} film={film} /></div>}
    </>
  );
}

const scaled = (draw: (g: CanvasRenderingContext2D, t: number) => void, up = 0): Draw => (g, w, _h, t) => { g.scale(w / FRAME.width, w / FRAME.width); g.translate(0, -up); draw(g, t); };
type Draw = Parameters<typeof Picture>[0]['draw'];

/** The picture and the name, as large as the page is wide. They stay at the top. */
function Head({ name, scene, inside }: { name: string; scene: string; inside?: boolean }) {
  const word = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const fit = () => {
      const head = word.current!.parentElement!, wide = head.parentElement!.clientWidth, most = wide * 0.313;
      head.style.fontSize = `${most}px`;
      head.style.fontSize = `${Math.min(most, (most * (wide - 2 * head.offsetLeft)) / word.current!.offsetWidth)}px`;
    };
    fit();
    void document.fonts.ready.then(() => { if (word.current) fit(); });
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, []);
  return (
    <header class="pinned">
      <Picture draw={scaled((g, t) => drawScene(scene, g, t))} />
      <h1><span ref={word} {...(inside && { 'data-here': '' })}>{name}</span></h1>
      <Picture class="nearer" draw={scaled((g, t) => drawScene(scene, g, t, true))} />
    </header>
  );
}

/** Which part of its picture a chapter shows there: how much is left out at the top. */
const FROM: Record<string, number> = { framing: 66, score: 20, 'close-up': 20, cut: 12 };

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
      <Head name="Guide" scene="guide" />
      <p class="idea">How films work, and what that does to you.</p>
      {CHAPTERS.map(({ id, name, ask }) => (
        <a key={id} class="opens" href={`#/guide/${id}`}>
          <Picture draw={scaled((g, t) => drawScene(id, g, t), FROM[id])} />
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
/** Where to read more about a term. */
type Leads = (term: string) => string | undefined;
const meaning = (term: string) => TERMS.find((m) => m.term === term)!;

const LIFT = 40; // how far a wave starts above its own place, in pixels. app.css has the same.
/** Text from a book on a wave, with a line under each term that has a card. */
function Tells({ name, cited, wave, onto }: { name: string; cited?: Cited; wave: number; onto: Leads }) {
  if (!cited) return null;
  const tone = WAVES[wave];
  return (
    <section class="voice-of" style={{ color: contrast(tone, ON_LIGHT) > contrast(tone, ON_DEEP) ? ON_LIGHT : ON_DEEP }}>
      <Picture class="swell" draw={(g, w, h, t) => drawVoice(g, w, h, t, tone, wave, LIFT)} />
      <h2>{name}</h2>
      <p class="tells"><Marked text={cited.text} terms={TERMS.map(asTerm)} by={(t) => <From cited={meaning(t.term)} />} onto={(t) => onto(t.term)} /></p>
      <From cited={cited} />
    </section>
  );
}

function Lesson({ chapter, tail }: { chapter: Chapter; tail: string }) {
  const { id, name, ask, terms } = chapter, { library, packs } = useStore();
  const next = CHAPTERS[CHAPTERS.indexOf(chapter) + 1], found = passages(chapter, library, packs);
  const onto: Leads = (term) => { const to = chapterOf(term); return to && to !== chapter ? `#/guide/${to.id}${tail}` : undefined; };
  return (
    <>
      <Head name={name} scene={id} inside />
      <p class="idea">{ask}</p>
      <div class="waves">
        <Tells name="What it is" cited={chapter.is} wave={0} onto={onto} />
        <Tells name="What it does to you" cited={chapter.does} wave={1} onto={onto} />
        <div class="ebb"><Picture class="swell" draw={(g, w, h, t) => drawVoice(g, w, h, t, GROUND, 2, LIFT)} /></div>
      </div>
      <div class="lesson">
        {found.length > 0 && <section><h2>In your films</h2>{found.map((p) => <Shown key={p.film.id} {...p} />)}</section>}
        <section><h2>Terms</h2><Words terms={terms.map(meaning)} onto={onto} /></section>
      </div>
      {next ? <Onto to={next.id + tail} name={next.name} /> : <Onto to="terms" name="All terms" />}
    </>
  );
}

const Shown = ({ film, pack, pillar, note }: Passage) => (
  <article class="shown-in">
    <a href={filmPath(film, pillar)} aria-label={`${film.title}, ${pillarName(pillar)}`}><Poster film={film} /></a>
    <div><h3><a href={filmPath(film, pillar)}>{film.title}</a></h3><p class="shown-text">{note.text}</p><By pack={pack} item={note} /></div>
  </article>
);

function Words({ terms, by, all, onto }: { terms: Meaning[]; by?: (term: Meaning) => ComponentChildren; all?: boolean; onto: Leads }) {
  const [open, setOpen] = useState<Meaning | null>(null);
  return (
    <div class={all ? 'every-word' : 'some-words'}>
      {terms.map((m) => <button key={m.term} aria-haspopup="dialog" onClick={() => setOpen(m)}><span>{m.term}</span></button>)}
      {open && <Card term={asTerm(open)} by={by?.(open) ?? <From cited={open} />} onto={onto(open.term)} onClose={() => setOpen(null)} />}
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
      <Head name="All terms" scene="guide" inside />
      <Words all terms={all} onto={(term) => { const to = chapterOf(term); return to && `#/guide/${to.id}`; }} by={(m) => { const other = others.find(({ term }) => term.term === m.term); return other && <By pack={other.pack} item={other.term} />; }} />
    </>
  );
}
