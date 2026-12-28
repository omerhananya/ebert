// The Guide: how films work, and what that does to someone watching. It has parts, and each part has chapters. Everything drawn in it explains something, and plays by itself.
import { isBack, partsOf, wayUp } from './way.ts';
import { Fragment, type ComponentChildren, type Ref, type RefObject } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { contrast, drawKnots, drawVoice, GROUND, ON_DEEP, ON_LIGHT } from './art.ts';
import { drawIdea, drawScene, follower, ideaOf, stage, weigh } from './drawings.ts';
import { asTerm, BOOKS, chapterOf, CHAPTERS, partOf, PARTS, passages, pieces, TERMS, TOPICS, type Chapter, type Meaning, type Named, type Part, type Passage, type Passing, type Told } from './lessons.ts';
import { clockOf, findFilm, isWatched } from './library.ts';
import { momentsAbout } from './next.ts';
import type { Pillar } from './pack.ts';
import { Beads } from './pages.tsx';
import { By, clear, filmPath, Poster, tint, Top, useLook, useOpenTop, wasShown, printed, toTop } from './parts.tsx';
import { forHold, openNew } from './person.tsx';
import { moving, Picture, useBeads } from './picture.tsx';
import { chosenFor, isSettled } from './chosen.ts';
import { isRead, namedAs, shownAs, wantLarge, wantNamed, wantStrangers } from './details.ts';
import { between, COOL, FRAME, PALE, WARM, WAVES } from './scene.ts';
import { useStore } from './store.ts';
import { Sort } from './sort.tsx';
import { Card, From, Lead } from './terms.tsx';
import { posterUrl } from './tmdb.ts';

/** `from` is the page of a film whose term led here. The way back goes there, with that film's poster and colours. */
export function GuidePage({ page, from }: { page: string; from: string }) {
  useOpenTop();
  const { library } = useStore(), film = library.films.find((f) => f.id === partsOf(from)[0]), look = useLook(film);
  const chapter = CHAPTERS.find((c) => c.id === page), part = PARTS.find((p) => p.id === page), tail = film ? `/${from}` : '';
  return (
    <>
      <div class="manual">{chapter ? <Lesson key={page} chapter={chapter} tail={tail} /> : part ? <Chapters key={page} part={part} /> : page === 'glossary' ? <Glossary /> : <Front />}</div>
      {page && <div class="manual-top" style={film && tint(look)}><Top film={wayUp().startsWith('film/') ? film : undefined} /></div>}
    </>
  );
}

export const onSheet = (g: CanvasRenderingContext2D, w: number, up = 0) => { g.scale(w / FRAME.width, w / FRAME.width); g.translate(0, -up); };
const READING = 0.5, READS = 90; // how fast the picture at the top of a chapter goes while the text is read, and how far down, in pixels, that begins

/** Keeps names on one line and as large as they can be: `most` of the page's width, or less for a long one. */
export function fitted(names: () => HTMLElement[], most: number) {
  const fit = () => {
    for (const name of names()) {
      const line = name.parentElement!, wide = line.closest<HTMLElement>('.manual')!.clientWidth;
      line.style.fontSize = `${wide * most}px`;
      line.style.fontSize = `${Math.min(wide * most, (wide * most * (wide - 34)) / name.offsetWidth)}px`;
    }
  };
  fit();
  void document.fonts.ready.then(fit);
  addEventListener('resize', fit);
  return () => removeEventListener('resize', fit);
}

/** The picture and the name, as large as the page is wide. They stay at the top. With `calms` the picture goes slower while the text is read. */
function Head({ name, scene, inside, calms }: { name: string; scene: string; inside?: boolean; calms?: boolean }) {
  const word = useRef<HTMLSpanElement>(null), own = useRef({ last: -1, at: 0, pace: 1 });
  const time = (t: number) => {
    const o = own.current, passed = o.last < 0 ? 0 : t - o.last;
    if (o.last < 0) o.at = t;
    o.last = t;
    if (!calms) return t;
    o.pace += ((scrollY > READS ? READING : 1) - o.pace) * (1 - Math.exp(-passed * 3));
    return (o.at += passed * o.pace);
  };
  useLayoutEffect(() => fitted(() => (word.current ? [word.current] : []), 0.313), []);
  return (
    <header class="pinned" onClick={toTop}>
      <Picture draw={(g, w, _h, t) => { onSheet(g, w); drawScene(scene, g, time(t)); }} />
      <h1><span ref={word} {...(inside && { 'data-here': '' })}>{name}</span></h1>
      <Picture class="nearer" draw={(g, w, _h, t) => { onSheet(g, w); drawScene(scene, g, time(t), true); }} />
    </header>
  );
}

/** Which part of its picture a page shows on the way to it: how much is left out at the top. */
const FROM: Record<string, number> = { framing: 66, score: 20, 'close-up': 20, cut: 12, movements: 50, joining: 30, telling: 30, looking: 30, meaning: 10, making: 24, 'whole-films': 40, showing: 20 };

/** A large name is gone before it would pass under the name at the top. */
function useClears(box: RefObject<HTMLElement | null>, names: string) {
  useLayoutEffect(() => {
    const follow = () => {
      const end = box.current!.parentElement!.querySelector('.pinned')!.getBoundingClientRect().bottom;
      clear(box.current!.querySelectorAll<HTMLElement>(names), end - 4, 30);
    };
    follow();
    addEventListener('scroll', follow, { passive: true });
    return () => removeEventListener('scroll', follow);
  }, []);
}

/** Ways into other pages, each with its picture, its large name, and a line about it. */
function Ways({ to }: { to: { id: string; name: string; says: string }[] }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => fitted(() => [...box.current?.querySelectorAll<HTMLElement>('.named-so > span') ?? []], 0.19), []);
  useClears(box, '.named-so');
  return (
    <div ref={box} class="ways-in">
      {to.map(({ id, name, says }) => (
        <a key={id} class="opens" href={`#/guide/${id}`}>
          <Picture draw={(g, w, _h, t) => { onSheet(g, w, FROM[id]); drawScene(id, g, t); }} />
          <span class="named-so"><span data-part={id}>{name}</span></span>
          <span class="asks">{says}</span>
        </a>
      ))}
    </div>
  );
}

/** A longer name on two lines, as even as they can be, so that it does not make all the others small. */
const onLines = (name: string) => {
  const words = name.split(' '), ways = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]), long = (lines: string[]) => Math.max(...lines.map((l) => l.length));
  return name.length < 12 || !ways.length ? [name] : ways.reduce((best, way) => (long(way) < long(best) ? way : best));
};

/** Names on three ribbons, as the pillars are on a film's page: the chapters of a part. All are as large as the longest allows. */
function Knots({ to }: { to: { id: string; name: string; says: string }[] }) {
  const { box, beads } = useBeads(), longest = Math.max(...to.flatMap((o) => onLines(o.name).map((l) => l.length)));
  useClears(box, '.word > span, .caption'); // line by line, as on a film's page
  return (
    <div class="knots" ref={box as Ref<HTMLDivElement>}>
      <Picture class="threads" draw={(g, w, h, t) => drawKnots(g, w, h, t, [WARM, PALE, COOL], beads(g).map((b) => b.y))} />
      {to.map(({ id, name, says }) => <a key={id} href={`#/guide/${id}`}><span class="word" data-part={id} data-full="1" style={{ fontSize: `min(54px, calc((100vw - 142px) * ${2.02 / longest}))` }}>{onLines(name).map((l, i) => <Fragment key={l}>{i > 0 && ' '}<span>{l}</span></Fragment>)}</span><span class="caption soft">{says}</span></a>)}
    </div>
  );
}

const named = (chapter: string) => CHAPTERS.find((c) => c.id === chapter)!;

const Front = () => {
  const sorted = [...TERMS].sort((a, b) => a.term.localeCompare(b.term, 'en'));
  return <>
    <Head name="Guide" scene="guide" />
    <Ways to={[...PARTS.map(({ id, name, chapters }) => ({ id, name, says: chapters.map((c) => named(c).name).join(', ') })), { id: 'glossary', name: 'Glossary', says: `From ${sorted[0].term} to ${sorted.at(-1)!.term}` }]} />
  </>;
};

const Chapters = ({ part }: { part: Part }) => (
  <>
    <Head name={part.name} scene={part.id} inside />
    <p class="idea">{part.idea}</p>
    <Knots to={part.chapters.map(named).map(({ id, name, when, ask }) => ({ id, name, says: when ?? ask }))} />
  </>
);

/** The chapters of a part, as beads on the bar. `tail` is the page of a film that led here, which each of them keeps. */
export function ChapterRail({ chapter, tail }: { chapter: string; tail: string }) {
  const part = partOf(chapter)!;
  return <Beads key={part.id} path={(to) => `#/guide/${to}${tail}`} stops={part.chapters.map((c) => ({ page: c, name: named(c).name }))} page={chapter} quiet />;
}

/** Where to read more about a term. */
type Leads = (term: string) => string | undefined;
const meaning = (term: string) => TERMS.find((m) => m.term === term)!;

const LIFT = 40; // how far a wave starts above its own place, in pixels. app.css has the same.
/** Opens the card of a term. */
type Tell = (term: string) => void;
/** A piece of text with the names of films, and with a line under what leads to a term. */
const Line = ({ text, tell }: { text: string; tell: Tell }) => <>{pieces(text).map((p, i) => (typeof p === 'string' ? p : p.film ? <em key={i}>{p.film}</em> : <Lead key={i} said={p.said!} open={() => tell(p.term!)} />))}</>;
const Prose = ({ text, tell }: { text: string[]; tell: Tell }) => <>{text.map((p) => <p key={p} class="prose"><Line text={p} tell={tell} /></p>)}</>;
const Section = ({ name, text, tell }: Told & { tell: Tell }) => <><h2>{name}</h2><Prose text={text} tell={tell} /></>;

/** The drawing that shows a chapter's idea, with what its parts are. */
function Idea({ id, says = [] }: { id: string; says?: string[] }) {
  const drawn = ideaOf(id);
  if (!drawn) return null;
  const { high, says: places } = drawn;
  // Words end before the next words on their line begin.
  const wide = (i: number) => { const [x, y] = places![i], next = places![i + 1]; return `${(((next?.[1] === y ? next[0] - 8 : FRAME.width - 12) - x) / FRAME.width) * 100}%`; };
  return (
    <div class="shows" style={{ aspectRatio: `${FRAME.width} / ${high}` }}>
      <Picture draw={(g, w, _h, t) => { onSheet(g, w); drawIdea(id, g, t); }} />
      {says.map((words, i) => <p key={words} class="caption" style={{ left: `${(places![i][0] / FRAME.width) * 100}%`, top: `${(places![i][1] / high) * 100}%`, maxWidth: wide(i) }}>{words}</p>)}
    </div>
  );
}

const HIDDEN = 0.45; // how far a large poster can move up, as a part of the page's width: its foot is then still in the dark under the film's name
/** Films with their posters, and what to look for in them. A touch opens one. The first of them is large. */
function Films({ films, pillar }: { films: (Named & { text?: string })[]; pillar?: Pillar }) {
  const { library, meta, looks, named } = useStore();
  const rows = films.map((film, i) => {
    const known = findFilm(library.films, film), own = known && meta[known.id]?.poster, other = named[namedAs(film)], set = chosenFor(film.tmdbId);
    // The large one is the poster of the film's own page. Until that is chosen its place is dark, so that no other one shows first.
    return { film, known, poster: own || set?.poster || (i ? other?.poster : other?.large?.poster) || null, waits: !own && !set && !!other?.poster, empty: set?.empty ?? (own ? isRead(known) ? looks[known.id].place?.empty ?? 0 : 0 : other?.large?.empty ?? 0) };
  });
  const which = films.map(namedAs).join(), unread = rows.filter((r) => r.poster && !(r.known && meta[r.known.id])).map((r) => r.poster!).join();
  useEffect(() => { void wantNamed(films).then(() => { if (!isSettled(films[0].tmdbId)) void wantLarge(films[0]); }); }, [which]);
  // Their colours are read ahead, so that their pages open with them.
  useEffect(() => { let here = true; if (unread) void wantStrangers(unread.split(','), () => here); return () => { here = false; }; }, [unread]);
  return (
    <>
      {rows.map(({ film, known, poster, waits, empty }, i) => {
        const large = !i, title = known?.title ?? film.title, open = known && { href: filmPath(known), onClick: () => shownAs(known, poster) };
        const picture = poster && <img src={posterUrl(poster, large ? 780 : 342)} alt="" style={large && empty ? { objectPosition: `50% calc(var(--page) * ${-Math.min(HIDDEN, (empty / 90) * 1.5)})` } : undefined} crossOrigin="anonymous" onLoad={() => wasShown(poster)} />;
        const inside = <>
          {large ? picture : <span class="poster">{picture}</span>}
          <span class="said-of"><span class="film-name">{title}</span><span class="caption">{film.year}{known && isWatched(library, known) && '. Seen'}</span>{film.text && <span class="prose">{film.text}</span>}</span>
        </>;
        const look = large ? (poster || waits ? 'star' : 'star bare') : 'told-of';
        // What the reader kept there stays on the film's page. Here is only the way to it.
        const kept = known && pillar && isWatched(library, known) ? momentsAbout(library, known.id, pillar)[0] : undefined;
        return open ? <Fragment key={film.tmdbId}><a class={kept ? `${look} with-moment` : look} {...open}>{inside}</a>{kept && <a class={large ? 'your-moment' : 'your-moment beside'} href={filmPath(known!, `edit-${kept.id}`)}><i />Your moment, {clockOf(kept.at)}</a>}</Fragment> : <button key={film.tmdbId} class={look} data-named={forHold({ ...film, poster })} onClick={() => openNew({ ...film, poster })}>{inside}</button>;
      })}
    </>
  );
}

/** What was opened although it gives away a film that has not been seen, until the app is closed. */
const opened = new Set<string>();
const Warning = ({ open }: { open: () => void }) => <div class="warned"><p class="body soft">This has spoilers.</p><button class="btn primary label" onClick={open}>Read it anyway</button></div>;
/** Whether something that gives this film away has to wait, and how to open it all the same. */
function useSealed(id: string, film: Named | undefined): [boolean, () => void] {
  const { library } = useStore(), [, look] = useState(0), known = film && findFilm(library.films, film);
  return [!!film && !opened.has(id) && !(known && isWatched(library, known)), () => { opened.add(id); look((n) => n + 1); }];
}
/** A section of a chapter. The text of one that gives a film away waits until that has been seen. */
function Passed({ of, passing: { name, text, spoils }, tell, children }: { of: string; passing: Passing; tell: Tell; children?: ComponentChildren }) {
  const [sealed, open] = useSealed(`${of}/${name}`, spoils);
  return <section><h2>{name}</h2>{children}{sealed ? <Warning open={open} /> : <Prose text={text} tell={tell} />}</section>;
}

function Lesson({ chapter, tail }: { chapter: Chapter; tail: string }) {
  const { id, name, when, ask, is, does, drawing, ways, more = [], films, after, at, source } = chapter, { library, packs } = useStore();
  const book = BOOKS.find((b) => b.id === source)!, found = passages(chapter, library, packs), tone = WAVES[1];
  // The bar goes on within the part. After its last chapter the next part follows, or on the way from a film the first chapter there.
  const part = partOf(id)!, then = part.chapters.at(-1) === id ? PARTS[PARTS.indexOf(part) + 1] : undefined, next = then && tail ? named(then.chapters[0]) : then;
  const onto: Leads = (term) => { const to = chapterOf(term); return to && to !== chapter ? `#/guide/${to.id}${tail}` : undefined; };
  const idea = (by: Chapter['drawing']['by']) => drawing.by === by && <Idea id={id} says={drawing.says} />;
  // A chapter on a whole film gives the film away, so it waits until that has been seen.
  const whole = part.id === 'whole-films' ? films![0] : undefined, [sealed, open] = useSealed(id, whole);
  const onward = next && <a class="onward label hot" href={`#/guide/${next.id + tail}`}>Next: {next.name}</a>;
  const last = at.lastIndexOf(' '), [told, setTold] = useState<Meaning | null>(null), tell: Tell = (term) => setTold(meaning(term));
  if (sealed) return (
    <>
      <Head name={name} scene={id} inside calms />
      <div class="idea"><p>{ask}</p></div>
      <section class="lesson sealed">
        <Warning open={open} />
        <Films films={[{ ...whole!, text: undefined }]} />
      </section>
      {onward}
    </>
  );
  return (
    <>
      <Head name={name} scene={id} inside calms />
      <div class="idea">{when && <p class="caption">{when}</p>}<p>{ask}</p></div>
      <section class="lesson"><Prose text={is} tell={tell} />{idea('is')}
        {ways && <>{ways.film && <Films films={[ways.film]} pillar={chapter.pillar} />}<dl>{ways.each.map((w) => <div key={w.name}><dt>{w.name}</dt><dd class="prose"><Line text={w.text} tell={tell} /></dd></div>)}</dl></>}
      </section>
      <section class="voice-of" style={{ color: contrast(tone, ON_LIGHT) > contrast(tone, ON_DEEP) ? ON_LIGHT : ON_DEEP }}>
        <Picture class="swell" draw={(g, w, h, t) => drawVoice(g, w, h, t, tone, 1, LIFT)} />
        <h2>What it does to you</h2><Prose text={[does]} tell={tell} />
      </section>
      <div class="lesson after-wave">
        <Picture class="swell" draw={(g, w, h, t) => drawVoice(g, w, h, t, GROUND, 2, LIFT)} />
        {idea('does')}
        {more.map((m, i) => <Passed key={m.name} of={id} passing={m} tell={tell}>{!i && idea('more')}</Passed>)}
        {films && <section><h2>What to look for</h2><Films films={films} pillar={chapter.pillar} /></section>}
        {after && <section><Section {...after} tell={tell} /></section>}
        <p class="caption all-from">{book.title}, {at.slice(0, last)}{'\u00a0'}{at.slice(last + 1)}</p>
        {found.length > 0 && <section><h2>In your films</h2>{found.map((p) => <Shown key={p.film.id} {...p} />)}</section>}
      </div>
      {told && <Card term={asTerm(told)} by={<From cited={told} />} onto={onto(told.term)} onClose={() => setTold(null)} />}
      {onward}
    </>
  );
}

const Shown = ({ film, pack, note }: Passage) => (
  <article class="shown-in">
    <a href={filmPath(film)} aria-label={film.title}><Poster film={film} /></a>
    <div><h3><a href={filmPath(film)}>{printed(film.title)}</a></h3><p class="prose">{note.text}</p><By pack={pack} item={note} /></div>
  </article>
);

/** For the banner: the term that a swipe brings, and what has to be forgotten after going back to one. */
interface Step { peek: (ahead: boolean) => string; back: (to: string) => void }
const LASTS = 4.2; // how long a term stays on the stage, in seconds
/** The name of the page, over a stage on which the terms are acted out, each followed by one that it turns into easily. Further down only those that can be seen in the list. */
function Stage({ list, now, rests, turnTo, step }: { list: Meaning[]; now: string; rests: boolean; turnTo: (term: string) => void; step: { current: Step } }) {
  const word = useRef<HTMLSpanElement>(null), own = useRef({ act: stage(), term: '', since: 0, asked: '', past: [] as string[] });
  useLayoutEffect(() => fitted(() => (word.current ? [word.current] : []), 0.313), []);
  const names = list.map((m) => m.term), next = () => {
    const follow = (names: string[]) => follower(now, names, own.current.past) ?? now;
    if (scrollY < 60) return follow(names);
    const top = document.querySelector('.acted')!.getBoundingClientRect().bottom;
    return follow([...document.querySelectorAll<HTMLElement>('.every-word button')].filter((b) => { const r = b.getBoundingClientRect(); return r.top > top && r.bottom < innerHeight - 80; }).map((b) => b.dataset.term!));
  };
  step.current = {
    // Back to what was on before, as far as it is still in the list.
    peek: (ahead) => (!ahead && [...own.current.past].reverse().find((term) => term !== now && names.includes(term))) || next(),
    back: (to) => { const { past } = own.current; past.length = Math.max(0, past.lastIndexOf(to)); },
  };
  return (
    <header class="pinned stage" onClick={toTop}>
      <Picture draw={(g, w, _h, t) => {
        const o = own.current;
        if (!word.current) return; // the page has just been left
        if (o.term !== now) { o.term = now; o.since = t; o.asked = ''; o.past.push(now); }
        if (t - o.since > 1.1) weigh(now, names); // once the lines have arrived
        if (rests) o.since = Math.max(o.since, t - 2); // its card is being read
        // Asked for only once, because the page answers a moment later.
        if (t - o.since > LASTS && o.asked !== now) { const to = next(); if (to === now) o.since = t; else { o.asked = now; turnTo(to); } }
        // The further the list has been moved, the smaller it is, so that all of it stays in what is left above the name.
        const up = -g.canvas.getBoundingClientRect().top, top = word.current!.offsetTop + word.current!.parentElement!.offsetTop, k = Math.min(1, Math.max(0, up / 200)), full = w / FRAME.width, size = between(full, Math.min(full * 0.55, (top - up) / 235), k), y = between(150 * full, (up + top) / 2 + 6, k);
        g.translate(w * (0.5 + 0.06 * k), y); g.scale(size, size); g.translate(-195, -150);
        o.act?.(g, now, t, !moving());
        if (k > 0) softSides(g, k);
      }} />
      <h1><span ref={word} data-here="">Glossary</span></h1>
    </header>
  );
}
/** Takes away the ends of the lines on both sides of a small stage. */
function softSides(g: CanvasRenderingContext2D, much: number) {
  g.globalCompositeOperation = 'destination-out';
  for (const [edge, inside] of [[-12, 62], [402, 328]]) { const fade = g.createLinearGradient(edge, 0, inside, 0); fade.addColorStop(0, `rgba(0,0,0,${much})`); fade.addColorStop(1, 'transparent'); g.fillStyle = fade; g.fillRect(Math.min(edge, inside) - (edge < 0 ? 30 : 0), -200, Math.abs(edge - inside) + 30, 800); }
  g.globalCompositeOperation = 'source-over';
}

const GONE = '-115vw'; // where a slip lies that was taken away
/** The term on the stage, on a slip of paper that lies on a pile, as the first row of a list that never moves itself. When the stage goes on, the slip is taken away and the next one lies under it. A finger can do the same, or bring back the one before. A touch unfolds it into the card of its term. */
function Live({ term, away, open, step, turnTo, hold }: { term: string; away: boolean; open: (term: string, slip: HTMLElement) => void; step: { current: Step }; turnTo: (term: string) => void; hold: (held: boolean) => void }) {
  // Of two slips only one moves, from `from` to its place or away from it.
  const [shown, setShown] = useState({ now: term, was: '', moves: '', from: '0px', flung: false }), [drag, setDrag] = useState<{ to: string; ahead: boolean } | null>(null);
  const box = useRef<HTMLButtonElement>(null), touch = useRef({ x: 0, at: 0, meant: '', slides: false, down: false, to: {} as Record<string, string> });
  if (shown.now !== term) setShown({ now: term, was: moving() ? shown.now : '', moves: shown.now, from: '0px', flung: false });
  const lift = (e: PointerEvent, given: boolean) => {
    const f = touch.current, by = e.clientX - f.x;
    if (!f.down) return;
    f.down = false; hold(false);
    if (!f.slides || !drag) return;
    const { to, ahead } = drag, goes = given && to !== term && by > 0 !== ahead && (Math.abs(by) > 70 || Math.abs(by) / Math.max(1, e.timeStamp - f.at) > 0.35); // far enough, or a quick flick
    setDrag(null);
    setShown({ now: goes ? to : term, was: moving() ? (goes ? term : to) : '', moves: ahead ? term : to, from: ahead ? `${Math.min(0, by)}px` : `calc(${Math.max(0, by)}px + ${GONE})`, flung: true });
    if (goes) { if (!ahead) step.current.back(to); turnTo(to); }
  };
  const other = drag?.to ?? shown.was, moves = drag ? (drag.ahead ? term : drag.to) : shown.was && shown.moves;
  const slip = (name: string) => <span key={name} class={`slip${name === moves ? (drag ? ' held' : name === term ? ' comes' : ' goes') : ''}`} style={{ '--fit': Math.min(1, 21 / name.length) }} aria-hidden={name !== term}><span>{name}</span></span>;
  return (
    <button ref={box} class={`acted${shown.flung ? ' flung' : ''}${away ? ' away' : ''}`} style={{ '--from': shown.from }} aria-haspopup="dialog" aria-label={term}
      /* What is there when the finger comes down is what it means, even if the next one comes before it is lifted. */
      onPointerDown={(e) => { if (!e.isPrimary) return; touch.current = { x: e.clientX, at: e.timeStamp, meant: term, slides: false, down: true, to: {} }; hold(true); }}
      onPointerMove={(e) => {
        const f = touch.current, by = e.clientX - f.x, ahead = by < 0;
        if (!f.down || (!f.slides && Math.abs(by) < 8)) return;
        if (!f.slides) { f.slides = true; e.currentTarget.setPointerCapture(e.pointerId); }
        box.current!.style.setProperty('--by', ahead ? `${by}px` : `calc(${by}px + ${GONE})`);
        if (drag?.ahead !== ahead) setDrag({ to: (f.to[String(ahead)] ??= step.current.peek(ahead)), ahead });
      }}
      onPointerUp={(e) => lift(e, true)} onPointerCancel={(e) => lift(e, false)}
      onClick={() => { const { slides, meant } = touch.current; touch.current.slides = false; touch.current.meant = ''; if (!slides) open(meant || term, box.current!); }}>
      {[term, ...(other && other !== term ? [other] : [])].map(slip)}
    </button>
  );
}

/** Every term the Guide knows, and those that only a pack explains, with a menu in the corner to choose what they are about. */
const ABOUT = Object.fromEntries(['All', ...TOPICS].map((name) => [name, null]));
/** How the Glossary was left, for whoever comes back to it from a chapter. */
let left: { topic: Meaning['topic'] | null; now: string } | undefined;

function Glossary() {
  const [was] = useState(() => (isBack() ? left : undefined));
  const { packs } = useStore(), [topic, setTopic] = useState<Meaning['topic'] | null>(was?.topic ?? null), [open, setOpen] = useState<Meaning | null>(null), [now, setNow] = useState(() => was?.now ?? (moving() ? TERMS[Math.floor(Math.random() * TERMS.length)].term : '')), [held, setHeld] = useState(false), [slip, setSlip] = useState<HTMLElement>(), step = useRef<Step>({ peek: () => '', back: () => {} });
  const all = useMemo(() => {
    const known = new Set(TERMS.map((m) => m.term.toLowerCase()));
    const others = [...packs.values()].flatMap((pack) => pack.terms.map((term) => ({ term, pack }))).filter(({ term }) => !known.has(term.term.toLowerCase()) && known.add(term.term.toLowerCase()));
    return [...TERMS.map((m) => ({ ...m, other: undefined })), ...others.map((other) => ({ term: other.term.term, text: other.term.definition, source: '', at: '', topic: 'Ideas' as const, other }))].sort((a, b) => a.term.localeCompare(b.term, 'en'));
  }, [packs]);
  const list = topic ? all.filter((m) => m.topic === topic) : all, on = list.some((m) => m.term === now) ? now : list[0].term;
  const chosen = all.find((m) => m === open), chapter = open && chapterOf(open.term);
  left = { topic, now: on };
  return (
    <>
      <div class="narrower">
        {topic && <span aria-hidden="true">{topic}</span>}
        <Sort narrows sorts={ABOUT} order={{ by: topic ?? 'All', back: false }} sorted={!!topic} choose={(name) => {
          const to = TOPICS.find((one) => one === name) ?? null;
          setTopic(to); scrollTo({ top: 0 });
          if (to && !all.some((m) => m.term === on && m.topic === to)) setNow(follower(on, all.filter((m) => m.topic === to).map((m) => m.term)) ?? '');
        }} />
      </div>
      <Stage list={list} now={on} rests={!!open || held} turnTo={setNow} step={step} />
      <Live term={on} away={!!open && !!slip && moving()} open={(term, from) => { setNow(term); setSlip(from); setOpen(all.find((m) => m.term === term)!); }} step={step} turnTo={setNow} hold={setHeld} />
      <div class="every-word">
        {list.map((m) => <button key={m.term} data-term={m.term} class={m.term === on ? 'on' : undefined} aria-haspopup="dialog" onClick={() => { setNow(m.term); setSlip(undefined); setOpen(m); }}><span>{m.term}</span></button>)}
      </div>
      {open && <Card term={asTerm(open)} by={chosen?.other ? <By pack={chosen.other.pack} item={chosen.other.term} /> : <From cited={open} />} onto={chapter ? `#/guide/${chapter.id}` : undefined} slip={slip} onClose={() => setOpen(null)} />}
    </>
  );
}
