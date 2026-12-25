import type { CSSProperties } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { choose, evening, type Film } from './library.ts';
import { directorOf, Facts, filmPath, Poster, runtimeOf, time, tint, useLook, useOpenTop } from './parts.tsx';
import { moving } from './picture.tsx';
import { edit, useStore } from './store.ts';
import { go } from './way.ts';

const START_STEP = 5 * 60 * 1000;
/** The next five-minute mark, kept current while the screen is open. */
export function useStart(): Date {
  const next = () => Math.ceil(Date.now() / START_STEP) * START_STEP;
  const [at, set] = useState(next);
  useEffect(() => { const timer = setInterval(() => set(next()), 20_000); return () => clearInterval(timer); }, []);
  return new Date(at);
}

const RISE = 760; // how long a film takes to fill the screen, in ms
const PACE = 600; // and how long before the next may start
const STAYS = 25_000; // how long one is shown before the next takes its place by itself
const ease = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;

/** What was shown stays under what is shown now, until that has arrived. */
function useStack(film: Film): { key: number; film: Film }[] {
  const stack = useRef([{ key: 0, film }]);
  const [, redraw] = useState(0);
  const top = stack.current.at(-1)!;
  if (top.film.id !== film.id) stack.current = [...(moving() ? stack.current : []), { key: top.key + 1, film }];
  else top.film = film;
  useEffect(() => {
    if (stack.current.length === 1) return;
    const timer = setTimeout(() => { stack.current = stack.current.slice(-1); redraw((n) => n + 1); }, RISE + 60);
    return () => clearTimeout(timer);
  }, [film.id]);
  return stack.current;
}

/** The large poster. It grows out of the place on the shelf that the film was taken from: up first, then to both sides. */
function Sheet({ film, from }: { film: Film; from: [left: number, right: number] | null }) {
  const look = useLook(film), box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!from || !moving()) return;
    const steps = Array.from({ length: 32 }, (_, i) => {
      const up = 1 - ease(i / 31 / 0.6), aside = 1 - ease((i / 31 - 0.22) / 0.78);
      return { clipPath: `inset(${up * 100}% ${aside * from[1]}px 0 ${aside * from[0]}px)` };
    });
    box.current!.animate(steps, { duration: RISE });
  }, []);
  return <div class={look.fade ? 'cover pale' : 'cover'} ref={box} style={tint(look)}><Poster film={film} size={780} /></div>;
}

/** One place on the shelf. It never moves or changes: the film that is shown only stands taller. */
function Place({ film, here, pick }: { film: Film; here: boolean; pick: () => void }) {
  useLook(film); // so its colours are ready when it is picked
  return <button aria-label={film.title} aria-current={here ? 'true' : undefined} onClick={(e) => { if (e.detail === 0) pick(); }}><Poster film={film} /></button>;
}

// The film left on screen is found there again, until another is chosen for tonight.
let left: { film: string; pinned: string | null } | null = null;

export function Tonight() {
  const { library, packs, passed } = useStore();
  const films = evening(library, packs, (film) => ({ director: directorOf(film), runtime: runtimeOf(film) }), passed);
  // The order is settled once. Details that arrive later never move a film under his finger.
  const [order] = useState<string[]>(() => films.map((f) => f.id));
  const [shown, setShown] = useState<string | null>(() => (left && left.pinned === library.pinned ? left.film : null));
  const known = order.filter((id) => films.some((f) => f.id === id));
  const shelf = [...known, ...films.map((f) => f.id).filter((id) => !known.includes(id))].map((id) => films.find((f) => f.id === id)!);
  const at = Math.max(0, shelf.findIndex((f) => f.id === shown));
  return shelf.length ? <Evening films={shelf} at={at} show={(film) => { left = { film: film.id, pinned: library.pinned }; setShown(film.id); }} /> : <Nothing />;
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
  const { library, packs } = useStore();
  const film = films[at], many = films.length;
  const look = useLook(film), start = useStart(), minutes = runtimeOf(film), stack = useStack(film);
  useOpenTop();
  const row = useRef<HTMLDivElement>(null), from = useRef<[number, number] | null>(null);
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
  const rise = (id: string) => {
    const place = latest.current.films.findIndex((f) => f.id === id);
    if (place >= 0 && id !== latest.current.film.id) {
      const one = row.current!.children[place] as HTMLElement;
      from.current = [one.offsetLeft, row.current!.clientWidth - one.offsetLeft - one.offsetWidth];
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

  // Touching the film that is already shown opens it. One that is still arriving does not count, so a quick second touch does nothing.
  const held = useRef(false), opens = useRef(false);
  const settled = (place: number) => place === at && marked === at && performance.now() - last.current.at > PACE;
  // A finger on the shelf shows the film under it, and goes on to the next as it slides.
  const over = (e: PointerEvent) => {
    const x = e.clientX - row.current!.getBoundingClientRect().left;
    const place = ([...row.current!.children] as HTMLElement[]).findIndex((c) => x >= c.offsetLeft - 2 && x < c.offsetLeft + c.offsetWidth + 2);
    if (place < 0 || place === touched.current) return;
    opens.current = touched.current < 0 && settled(place);
    touched.current = place;
    if (!opens.current) pick(place);
  };
  const swipe = (e: PointerEvent) => {
    const start = began.current;
    began.current = null;
    if (!start) return;
    const x = e.clientX - start.x, y = e.clientY - start.y;
    if (Math.hypot(x, y) < 10) return go(filmPath(film));
    if (many < 2 || Math.abs(x) < 30 || Math.abs(x) < Math.abs(y)) return;
    pick((marked + (x < 0 ? 1 : -1) + many) % many);
  };

  const chosen = library.pinned === film.id, ready = packs.has(film.id);
  // Of two in a row, the first says what comes after it, and the second when it can begin.
  const second = library.films.find((f) => f.id === library.then), first = library.films.find((f) => f.id === library.pinned), before = second === film && first ? runtimeOf(first) : 0;
  const clock = (after: number) => time(new Date(start.getTime() + after * 60_000));
  const line = (second === film && first
    ? before ? [`starts at ${clock(before)}`, minutes && `ends at ${clock(before + minutes)}`] : [`after ${first.title}`]
    : [!(chosen && second) && directorOf(film), minutes && `ends at ${clock(minutes)}`, chosen && second && `then ${second.title}`]).filter(Boolean).join(', ');
  return (
    <div class={many > 1 ? 'tonight' : 'tonight alone'} style={tint(look)} onPointerDown={() => setTouches((n) => n + 1)}>
      <div class="large" onPointerDown={(e) => { began.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerUp={swipe} onPointerCancel={() => { began.current = null; }}>
        {stack.map(({ key, film }) => <Sheet key={key} film={film} from={key ? from.current : null} />)}
      </div>
      <section>
        <h1 style={{ '--letters': film.title.length } as CSSProperties}><a href={filmPath(film)}>{film.title}</a></h1>
        {line && <Facts text={line[0].toUpperCase() + line.slice(1)} />}
        {chosen
          ? <a class="btn primary label" href={filmPath(film, ready ? 'watch' : '')}>{ready ? 'Start watching' : 'Open film'}</a>
          : <button class="btn primary label" onClick={() => { left = null; void edit((l) => choose(l, film.id)); }}>Watch it tonight</button>}
      </section>
      {many > 1 && (
        <div class="shelf" role="group" aria-label="Films for tonight" ref={row}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); held.current = true; touched.current = -1; over(e); }}
          onPointerUp={() => { held.current = false; if (opens.current) { opens.current = false; go(filmPath(film)); } }}
          onPointerCancel={() => { held.current = opens.current = false; }}
          onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) over(e); }}>
          {films.map((f, i) => <Place key={f.id} film={f} here={i === marked} pick={() => (settled(i) ? go(filmPath(f)) : pick(i))} />)}
        </div>
      )}
    </div>
  );
}
