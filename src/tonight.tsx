import type { CSSProperties } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { evening, swap, type Film } from './library.ts';
import { directorOf, filmPath, runtimeOf, time } from './parts.tsx';
import { Shelf } from './shelf.tsx';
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
  const film = films[0], start = useStart(), minutes = runtimeOf(film);
  const chosen = library.pinned === film.id, ready = packs.has(film.id);
  const line = [directorOf(film), minutes && `ends at ${time(new Date(start.getTime() + minutes * 60_000))}`].filter(Boolean).join(', ');
  return (
    <Shelf items={films.map((film) => ({ id: film.id, film }))} show={(items) => show(items.map((i) => i.film))} open={() => go(filmPath(film))} label="Other films for tonight">
      <h1 style={{ '--letters': film.title.length } as CSSProperties}><a href={filmPath(film)}>{film.title}</a></h1>
      {line && <p class="body soft">{line[0].toUpperCase() + line.slice(1)}</p>}
      {chosen
        ? <a class="btn primary label" href={filmPath(film, ready ? 'watch' : '')}>{ready ? 'Start watching' : 'Open film'}</a>
        : <button class="btn primary label" onClick={() => { left = null; void edit((l) => { l.pinned = film.id; }); }}>Watch it tonight</button>}
    </Shelf>
  );
}
