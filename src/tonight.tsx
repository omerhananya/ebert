import type { CSSProperties } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { evening, swap, type Film } from './library.ts';
import { directorOf, filmPath, Poster, runtimeOf, time, tint, useEdge, useLook } from './parts.tsx';
import { moving } from './picture.tsx';
import { edit, useStore } from './store.ts';
import { go } from './way.ts';

const START_STEP = 5 * 60 * 1000;
/** The next five-minute mark, kept current while the screen is open. */
function useStart(): Date {
  const next = () => Math.ceil(Date.now() / START_STEP) * START_STEP;
  const [at, set] = useState(next);
  useEffect(() => { const timer = setInterval(() => set(next()), 20_000); return () => clearInterval(timer); }, []);
  return new Date(at);
}

const RISE = 620; // how long a film takes to fill the screen, in ms
const PACE = 300; // and how long before the next may start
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
  return <div class={look.pale ? 'cover pale' : 'cover'} ref={box} style={tint(look)}><Poster film={film} size={780} /></div>;
}

/** One place on the shelf. The film taken from it leaves upwards, and the one put back follows. */
function Place({ film, pick }: { film: Film; pick: () => void }) {
  useLook(film); // so its colours are ready when it is picked
  const stack = useStack(film), box = useRef<HTMLButtonElement>(null);
  const now = stack.at(-1)!.key;
  useLayoutEffect(() => {
    if (!now || !moving()) return;
    const timing = { duration: RISE * 0.7, easing: 'cubic-bezier(.22, .8, .25, 1)', fill: 'both' } as const;
    [...box.current!.children].forEach((poster, i, all) => {
      const last = i === all.length - 1;
      poster.animate({ transform: last ? ['translateY(102%)', 'none'] : ['none', 'translateY(-102%)'] }, timing);
    });
  }, [now]);
  return (
    <button ref={box} aria-label={film.title} onClick={(e) => { if (e.detail === 0) pick(); }}>
      {stack.map(({ key, film }) => <Poster key={key} film={film} />)}
    </button>
  );
}

// The film left on screen is found there again, until another is chosen for tonight.
let left: { film: string; pinned: string | null } | null = null;

export function Tonight() {
  const { library, packs, passed } = useStore();
  const films = evening(library, packs, (film) => ({ director: directorOf(film), runtime: runtimeOf(film) }), passed);
  // The order is settled once. Details that arrive later never move a film under his finger.
  const [order, setOrder] = useState<string[]>(() => {
    const ids = films.map((f) => f.id), at = left && left.pinned === library.pinned ? ids.indexOf(left.film) : -1;
    return at > 0 ? swap(ids, at) : ids;
  });
  const known = order.filter((id) => films.some((f) => f.id === id));
  const shown = [...known, ...films.map((f) => f.id).filter((id) => !known.includes(id))].map((id) => films.find((f) => f.id === id)!);
  return shown.length ? <Evening films={shown} show={(next) => { left = { film: next[0].id, pinned: library.pinned }; setOrder(next.map((f) => f.id)); }} /> : <Nothing />;
}

function Nothing() {
  return (
    <div class="plain films">
      <h1 class="display">What’s next?</h1>
      <a class="btn label wide" href="#/films">Find a film</a>
    </div>
  );
}

function Evening({ films, show }: { films: Film[]; show: (films: Film[]) => void }) {
  const { library, packs } = useStore();
  const film = films[0], shelf = films.slice(1), many = shelf.length;
  const look = useLook(film), start = useStart(), minutes = runtimeOf(film), stack = useStack(film);
  useEdge(look.top);
  const row = useRef<HTMLDivElement>(null), from = useRef<[number, number] | null>(null);
  const turned = useRef(0); // the place last picked, from which a swipe goes on
  const touch = useRef<{ films: Film[]; place: number } | null>(null), began = useRef<{ x: number; y: number } | null>(null);

  // The first touch is answered at once. Until that film is well on its way, the same place again does nothing, and of any others the last one waits.
  const latest = useRef(films), last = useRef({ at: 0, place: 0, wait: 0 });
  latest.current = films;
  useEffect(() => () => clearTimeout(last.current.wait), []);
  const pick = (place: number, among?: Film[]) => {
    const now = last.current, early = moving() ? now.at + PACE - performance.now() : 0;
    clearTimeout(now.wait);
    if (early <= 0) { last.current = { at: performance.now(), place, wait: 0 }; rise(place, among ?? latest.current); }
    else if (among || place !== now.place) now.wait = window.setTimeout(() => pick(place, among), early);
  };
  const rise = (place: number, among: Film[]) => {
    const all = row.current!.getBoundingClientRect(), one = row.current!.children[place - 1].getBoundingClientRect();
    from.current = [one.left - all.left, all.right - one.right];
    turned.current = place;
    show(swap(among, place));
  };
  // A finger on the shelf shows the film under it, and goes on to the next as it slides.
  const over = (e: PointerEvent) => {
    if (!touch.current) return;
    const place = [...row.current!.children].findIndex((c) => { const r = c.getBoundingClientRect(); return e.clientX >= r.left - 2 && e.clientX < r.right + 2; }) + 1;
    if (!place || place === touch.current.place) return;
    touch.current.place = place;
    pick(place, touch.current.films);
  };
  const swipe = (e: PointerEvent) => {
    const at = began.current;
    began.current = null;
    if (!at) return;
    const x = e.clientX - at.x, y = e.clientY - at.y;
    if (Math.hypot(x, y) < 10) return go(filmPath(film));
    if (!many || Math.abs(x) < 30 || Math.abs(x) < Math.abs(y)) return;
    const before = turned.current;
    if (performance.now() - last.current.at < PACE) return;
    if (x < 0) return pick((before % many) + 1);
    pick(before || many); // puts back what the last swipe took
    turned.current = before ? before - 1 : many - 1;
  };

  const chosen = library.pinned === film.id, ready = packs.has(film.id);
  const line = [directorOf(film), minutes && `ends at ${time(new Date(start.getTime() + minutes * 60_000))}`].filter(Boolean).join(', ');
  return (
    <div class={many ? 'tonight' : 'tonight alone'} style={tint(look)}>
      <div class="large" onPointerDown={(e) => { began.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerUp={swipe} onPointerCancel={() => { began.current = null; }}>
        {stack.map(({ key, film }) => <Sheet key={key} film={film} from={key ? from.current : null} />)}
      </div>
      <section>
        <h1 style={{ '--letters': film.title.length } as CSSProperties}><a href={filmPath(film)}>{film.title}</a></h1>
        {line && <p class="body soft">{line[0].toUpperCase() + line.slice(1)}</p>}
        {chosen
          ? <a class="btn primary label" href={filmPath(film, ready ? 'watch' : '')}>{ready ? 'Start watching' : 'Open film'}</a>
          : <button class="btn primary label" onClick={() => { left = null; void edit((l) => { l.pinned = film.id; }); }}>Watch it tonight</button>}
      </section>
      {many > 0 && (
        <div class="shelf" role="group" aria-label="Other films for tonight" ref={row}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); touch.current = { films, place: 0 }; over(e); }}
          onPointerMove={over} onPointerUp={() => { touch.current = null; }} onPointerCancel={() => { touch.current = null; }}>
          {shelf.map((f, i) => <Place key={i} film={f} pick={() => pick(i + 1)} />)}
        </div>
      )}
    </div>
  );
}
