import type { ComponentChildren, CSSProperties } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { hasPrimer, ledTo } from './next.ts';
import { choose, evening, isOut, isRunning, watchlist, type Film } from './library.ts';
import { directorOf, Facts, filmPath, Poster, readyLarge, runtimeOf, time, tint, today, useLook, useMissing, useOpenTop, useTitleCard, printed } from './parts.tsx';
import { moving } from './picture.tsx';
import { wantAll } from './details.ts';
import { offer, edit, useStore } from './store.ts';
import { go } from './way.ts';

const START_STEP = 5 * 60 * 1000;
/** The next five-minute mark, kept current while the screen is open. */
function useStart(): Date {
  const next = () => Math.ceil(Date.now() / START_STEP) * START_STEP;
  const [at, set] = useState(next);
  useEffect(() => { const timer = setInterval(() => set(next()), 20_000); return () => clearInterval(timer); }, []);
  return new Date(at);
}

const RISE = 700; // how long one film takes to dissolve into the next, in ms
const PACE = 600; // and how long before the next may start
const STAYS = 25_000; // how long one is shown before the next takes its place by itself
const SOFT = 'cubic-bezier(.4, 0, .2, 1)';
const DRIFTS = 24; // how far a finger may stray, in px, and still have only touched
const NEARER = 0.05; // how much larger a film is when it begins to appear

type Layer = { key: number; film: Film; peek: boolean };
/** What was shown stays under what is shown now, until that has arrived. `peek` is a film that a finger is bringing in, over both. */
function useStack(film: Film, peek: Film | null): Layer[] {
  const stack = useRef<Layer[]>([{ key: 0, film, peek: false }]), keys = useRef(0);
  const [, redraw] = useState(0);
  let layers = stack.current.filter((l) => !l.peek || l.film.id === peek?.id || l.film.id === film.id);
  const brought = layers.find((l) => l.peek && l.film.id === film.id);
  if (brought) brought.peek = false;
  const top = layers.filter((l) => !l.peek).at(-1)!;
  if (top.film.id === film.id) top.film = film;
  else layers = [...(moving() ? layers.filter((l) => !l.peek) : []), { key: ++keys.current, film, peek: false }];
  if (peek && peek.id !== film.id && !layers.some((l) => l.peek)) layers.push({ key: ++keys.current, film: peek, peek: true });
  stack.current = layers;
  useEffect(() => {
    if (stack.current.length === 1) return;
    const timer = setTimeout(() => { stack.current = stack.current.filter((l, i, all) => l.peek || i === all.findLastIndex((o) => !o.peek)); redraw((n) => n + 1); }, RISE + 60);
    return () => clearTimeout(timer);
  }, [film.id]);
  return layers;
}

/** How a film that is `far` along, from 0 to 1, looks on its way in. */
const partly = (far: number) => ({ opacity: String(far), transform: `scale(${1 + NEARER * (1 - far)})` });

/** The large poster. It dissolves in over the last one, and settles towards the place on the shelf that the film stands in. */
function Sheet({ film, from, peek, first }: { film: Film; from: number; peek: boolean; first: boolean }) {
  const look = useLook(film), box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    if (peek) { Object.assign(el.style, partly(0)); return; }
    if (first || !moving()) return;
    // One that a finger brought in goes on from where it was let go.
    const begun = partly(el.style.opacity ? Number(el.style.opacity) : 0);
    Object.assign(el.style, { opacity: '', transform: '' });
    el.animate([begun, partly(1)], { duration: RISE, easing: SOFT });
  }, [peek]);
  // A poster that comes after its film's name has taken its place dissolves in, as one film does into the next.
  const missing = useMissing(film), was = useRef(missing);
  useLayoutEffect(() => { if (was.current && !missing && moving()) box.current!.animate([partly(0), partly(1)], { duration: RISE, easing: SOFT }); was.current = missing; }, [missing]);
  return <div class="cover" data-peek={peek ? '' : undefined} ref={box} style={{ ...tint(look), transformOrigin: `${from}px 100%` }}><Poster film={film} size={780} fade={look.fade ?? null} /></div>;
}

/** A film's name and what is said about it. The last film's words are gone before these are there, so that no two are read at once. */
function Words({ film, leaves, first, children }: { film: Film; leaves: boolean; first: boolean; children: ComponentChildren }) {
  const look = useLook(film), box = useRef<HTMLDivElement>(null);
  useTitleCard(box, useMissing(film));
  useLayoutEffect(() => {
    if (!moving() || (first && !leaves)) return;
    const el = box.current!, was = getComputedStyle(el).opacity;
    if (leaves) { for (const a of el.getAnimations()) a.cancel(); el.animate({ opacity: [was, 0] }, { duration: 200, easing: 'ease-in-out', fill: 'forwards' }); }
    else el.animate({ opacity: [0, 1] }, { duration: 380, delay: 170, easing: 'ease-out', fill: 'backwards' });
  }, [leaves]);
  return <div class="words-of" ref={box} style={tint(look)} aria-hidden={leaves ? 'true' : undefined} inert={leaves}>{children}</div>;
}

// How often each film has stood here since the app was opened.
const stood = new Map<string, number>();
/** One of the lines its makers said, another each time the film comes round. The first of a visit is not the first of the last one. */
function Said({ film }: { film: Film }) {
  const { packs, turns } = useStore(), lines = packs.get(film.id)?.lines ?? [];
  const [time] = useState(() => { const n = stood.get(film.id) ?? Math.max(0, ...Object.values(turns)); stood.set(film.id, n + 1); return n; });
  if (!lines.length) return null;
  const { text, person } = lines[time % lines.length];
  return <p class="line-of"><span>“{text[0].toUpperCase() + text.slice(1)}”</span> <span class="soft">{person}</span></p>;
}

/** The one button. It stays where it is from film to film, and only its colour goes over into the next one's: along the ribbon first, and then into the bead. */
function Act({ film }: { film: Film }) {
  const { library, packs, meta } = useStore(), look = useLook(film), says = useRef<HTMLSpanElement>(null);
  const chosen = library.pinned === film.id, running = chosen && isRunning(library, film.id, new Date().toISOString());
  const name = running ? 'Back to the film' : chosen ? 'Start watching' : 'Watch it tonight', was = useRef(name);
  useLayoutEffect(() => { if (was.current !== name && moving()) says.current!.animate({ opacity: [0, 1] }, { duration: 380, easing: 'ease-out' }); was.current = name; }, [name]);
  const inside = <><span ref={says}>{name}</span><i /></>;
  return (
    <div class={moving() ? 'act' : 'act at-once'} style={tint(look)}>
      {chosen
        ? <a class="btn primary label" href={filmPath(film, running || !hasPrimer(library, film, meta, packs.get(film.id)) ? 'watch' : 'before')}>{inside}</a>
        : <button class="btn primary label" onClick={() => { left = null; void edit((l) => choose(l, film.id, today())); }}>{inside}</button>}
    </div>
  );
}

/** One place on the shelf. It never moves or changes: the film that is shown only stands taller. */
function Place({ film, here, pick }: { film: Film; here: boolean; pick: () => void }) {
  useLook(film); // so its colours are ready when it is picked
  return <button data-hold={film.id} aria-label={film.title} aria-current={here ? 'true' : undefined} onClick={(e) => { if (e.detail === 0) pick(); }}><Poster film={film} /></button>;
}

// The film left on screen is found there again, until another is chosen for tonight.
let left: { film: string; pinned: string | null; visit: number } | null = null;

export function Tonight() {
  const { library, packs, meta, passed, requested, turns, visit } = useStore(), led = ledTo(library, meta, packs);
  // People have written about a film with a pack, so it is out.
  const day = today(), out = (film: Film) => packs.has(film.id) || isOut(film, meta[film.id]?.released, day);
  const films = evening(library, packs, (film) => ({ director: directorOf(film), runtime: runtimeOf(film), out: out(film) }), passed, requested, led, turns);
  // The order is settled once. Details that arrive later never move a film under his finger.
  const [order] = useState<string[]>(() => films.map((f) => f.id));
  const [shown, setShown] = useState<string | null>(() => (left && left.pinned === library.pinned && left.visit === visit ? left.film : null));
  const known = order.filter((id) => films.some((f) => f.id === id));
  const shelf = [...known, ...films.map((f) => f.id).filter((id) => !known.includes(id))].map((id) => films.find((f) => f.id === id)!);
  const at = Math.max(0, shelf.findIndex((f) => f.id === shown)), there = shelf.map((f) => f.id).join();
  useEffect(() => offer(shelf), [there]);
  // A film that waits only for its day to be known is asked about, one after another.
  const open = useRef(true);
  useEffect(() => { open.current = true; void wantAll(watchlist(library, packs, requested).filter((f) => !out(f)), () => open.current); return () => { open.current = false; }; }, [library]);
  return shelf.length ? <Evening films={shelf} at={at} show={(film) => { left = { film: film.id, pinned: library.pinned, visit }; setShown(film.id); }} /> : <Nothing />;
}

function Nothing() {
  return (
    <div class="plain films">
      <h1 class="display">What’s next?</h1>
      <a class="btn label wide" href="#/films">Find a film</a>
    </div>
  );
}

function Evening({ films, at, show }: { films: Film[]; at: number; show: (film: Film) => void }) {
  const { meta } = useStore();
  const [peek, setPeek] = useState<string | null>(null);
  const film = films[at], many = films.length;
  const start = useStart(), stack = useStack(film, films.find((f) => f.id === peek) ?? null);
  useOpenTop();
  const row = useRef<HTMLDivElement>(null), from = useRef(0), large = useRef<HTMLDivElement>(null);
  const touched = useRef(-1), began = useRef<{ x: number; y: number } | null>(null);

  // The shelf answers a touch at once. The large poster follows, one film at a time: while one is arriving, only the last touch waits.
  const [mark, setMark] = useState<string | null>(null), last = useRef({ at: 0, wait: 0 });
  const latest = useRef({ films, film });
  latest.current = { films, film };
  useEffect(() => () => clearTimeout(last.current.wait), []);
  const marked = films.some((f) => f.id === mark) ? films.findIndex((f) => f.id === mark) : at;
  const pick = (place: number) => {
    const { id } = films[place], early = moving() ? last.current.at + PACE - performance.now() : 0;
    clearTimeout(last.current.wait);
    setMark(id);
    if (early > 0) last.current.wait = window.setTimeout(() => rise(id), early);
    else rise(id);
  };
  const stands = (place: number) => { const one = row.current!.children[place] as HTMLElement; from.current = one.offsetLeft + one.offsetWidth / 2; };
  const rise = (id: string) => {
    const place = latest.current.films.findIndex((f) => f.id === id);
    if (place >= 0 && id !== latest.current.film.id) {
      stands(place);
      last.current.at = performance.now();
      show(latest.current.films[place]);
    }
    setMark(null);
  };
  // Left alone, it goes on to the next film. Any touch starts the wait again, and with the animations off it stays.
  const [touches, setTouches] = useState(0);
  const next = useRef(() => {});
  next.current = () => { if (moving() && !document.hidden && !began.current && !held.current && !document.querySelector('.tonight :focus-visible')) pick((marked + 1) % many); };
  useEffect(() => {
    if (many < 2) return;
    const timer = setInterval(() => next.current(), STAYS);
    return () => clearInterval(timer);
  }, [film.id, many, touches]);

  // Touching the film that stands up opens it, also while its large poster is still arriving.
  const held = useRef(false), opens = useRef(false), down = useRef(0);
  const open = () => {
    const one = films[marked];
    clearTimeout(last.current.wait);
    if (one.id !== film.id) rise(one.id);
    go(filmPath(one));
  };
  // A finger on the shelf shows the film under it, and goes on to the next as it slides.
  const over = (e: PointerEvent) => {
    const x = e.clientX - row.current!.getBoundingClientRect().left;
    const place = ([...row.current!.children] as HTMLElement[]).findIndex((c) => x >= c.offsetLeft - 2 && x < c.offsetLeft + c.offsetWidth + 2);
    if (place < 0 || place === touched.current || (touched.current >= 0 && Math.abs(e.clientX - down.current) < 8)) return;
    opens.current = touched.current < 0 && place === marked;
    touched.current = place;
    if (!opens.current) pick(place);
  };
  // A film beside this one dissolves in as far as the finger has gone, and goes back when the finger does.
  const drag = useRef<{ id: string; most: number } | null>(null);
  const bring = () => large.current?.querySelector<HTMLElement>('[data-peek]');
  const slide = (e: PointerEvent) => {
    const start = began.current;
    if (!start || many < 2 || !moving()) return;
    const x = e.clientX - start.x, y = e.clientY - start.y;
    if (!drag.current && (Math.abs(x) < 10 || Math.abs(x) < Math.abs(y) || marked !== at || performance.now() - last.current.at < PACE)) return;
    const place = (at + (x < 0 ? 1 : -1) + many) % many, { id } = films[place];
    if (drag.current?.id !== id) { stands(place); drag.current = { id, most: 0 }; setPeek(id); }
    drag.current!.most = Math.max(drag.current!.most, Math.abs(x));
    const far = Math.min(1, Math.max(0, Math.abs(x) - 10) / (large.current!.clientWidth * 0.7));
    requestAnimationFrame(() => { const el = bring(); if (el && drag.current?.id === id) Object.assign(el.style, partly(far)); });
  };
  const letGo = (x: number) => {
    const { id, most } = drag.current!, el = bring();
    drag.current = null;
    if (Math.abs(x) >= 30 && Math.abs(x) > most * 0.7) { setPeek(null); rise(id); return; }
    const gone = () => { if (!drag.current) setPeek(null); };
    if (!el) return gone();
    el.animate([{ opacity: el.style.opacity, transform: el.style.transform }, partly(0)], { duration: 260, easing: SOFT, fill: 'forwards' }).finished.then(gone, gone);
  };
  const swipe = (e: PointerEvent) => {
    const start = began.current;
    began.current = null;
    if (!start) return;
    const x = e.clientX - start.x, y = e.clientY - start.y;
    if (Math.hypot(x, y) < DRIFTS && (drag.current?.most ?? 0) < DRIFTS) { drag.current = null; setPeek(null); return go(filmPath(film)); }
    if (drag.current) return letGo(x);
    if (many < 2 || Math.abs(x) < 30 || Math.abs(x) < Math.abs(y)) return;
    pick((marked + (x < 0 ? 1 : -1) + many) % many);
  };

  // The large posters beside this one are fetched while it is looked at, so that they are sharp from the start.
  const beside = many > 1 ? [films[(at + 1) % many], films[(at - 1 + many) % many]].map((f) => meta[f.id]?.poster).filter(Boolean).join() : '';
  useEffect(() => {
    if (!beside) return;
    const timer = setTimeout(() => { for (const path of beside.split(',')) readyLarge(path); }, 900);
    return () => clearTimeout(timer);
  }, [beside]);

  const clock = (after: number) => time(new Date(start.getTime() + after * 60_000));
  const words = (film: Film) => {
    const minutes = runtimeOf(film);
    const line = [directorOf(film), minutes && `ends at ${clock(minutes)}`].filter(Boolean).join(', ');
    return (
      <>
        <h1 style={{ '--letters': film.title.length } as CSSProperties}><a href={filmPath(film)}>{printed(film.title)}</a></h1>
        {line && <Facts text={line[0].toUpperCase() + line.slice(1)} />}
        <Said film={film} />
      </>
    );
  };
  const shown = stack.filter((l) => !l.peek), now = shown.at(-1);
  return (
    <div class={many > 1 ? 'tonight' : 'tonight alone'} onPointerDown={() => setTouches((n) => n + 1)}>
      <div class="large" data-hold={film.id} ref={large} onPointerDown={(e) => { began.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={slide} onPointerUp={swipe} onPointerCancel={() => { began.current = null; if (drag.current) letGo(0); }}>
        {stack.map(({ key, film, peek }) => <Sheet key={key} film={film} from={from.current} peek={peek} first={!key} />)}
      </div>
      <section>
        {shown.map((l) => <Words key={l.key} film={l.film} leaves={l !== now} first={!l.key}>{words(l.film)}</Words>)}
        <Act film={film} />
      </section>
      {many > 1 && (
        <div class="shelf" role="group" aria-label="Films for tonight" ref={row}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); held.current = true; touched.current = -1; down.current = e.clientX; over(e); }}
          onPointerUp={() => { held.current = false; if (opens.current) { opens.current = false; open(); } }}
          onPointerCancel={() => { held.current = opens.current = false; }}
          onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) over(e); }}>
          {films.map((f, i) => <Place key={f.id} film={f} here={i === marked} pick={() => (i === marked ? open() : pick(i))} />)}
        </div>
      )}
    </div>
  );
}
