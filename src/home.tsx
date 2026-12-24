import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { moving } from './picture.tsx';
import { addFilm, findFilm, picks, search, sortWatched, sortWatchlist, tonight, WATCHED_SORTS, watchedLatest, watchlist, WATCHLIST_SORTS, type Film } from './library.ts';
import { split } from './art.ts';
import { day, directorOf, FilmCard, filmPath, Poster, runtimeOf, SettingsLink, time, tint, useLook } from './parts.tsx';
import { edit, passOver, setSort, useStore } from './store.ts';
import { go } from './way.ts';
import { posterUrl, searchFilms, type Found } from './tmdb.ts';

const START_STEP = 5 * 60 * 1000;
/** The next five-minute mark, kept current while the screen is open. */
function useStart(): Date {
  const next = () => Math.ceil(Date.now() / START_STEP) * START_STEP;
  const [at, set] = useState(next);
  useEffect(() => { const timer = setInterval(() => set(next()), 20_000); return () => clearInterval(timer); }, []);
  return new Date(at);
}
const ends = (start: Date, minutes: number) => time(new Date(start.getTime() + minutes * 60_000));

export function Tonight() {
  const { library } = useStore();
  const film = tonight(library);
  return film ? <Chosen key={film.id} film={film} /> : <Next />;
}

function Chosen({ film }: { film: Film }) {
  const { packs, meta } = useStore();
  const look = useLook(film), start = useStart(), minutes = runtimeOf(film);
  const { dim, rest } = split(look.colours);
  return (
    <div class="tonight" style={tint(look)}>
      {meta[film.id]?.poster && <div class="backdrop"><Poster film={film} size={780} /></div>}
      <section>
        <h1><a href={filmPath(film)}>{film.title}</a></h1>
        {minutes && (
          <div class="times">
            <p class="caption soft">Start<span class="clock">{time(start)}</span></p>
            <svg viewBox="0 0 150 30" preserveAspectRatio="none" aria-hidden="true" fill="none">
              <path d="M0 8 C50 8 60 24 150 20" stroke={dim} stroke-width="4" /><path d="M0 16 C60 14 80 4 150 10" stroke={rest[0]} stroke-width="6" /><path d="M0 24 C50 26 90 14 150 16" stroke={rest[1]} stroke-width="5" />
            </svg>
            <p class="caption soft">End<span class="clock">{ends(start, minutes)}</span></p>
          </div>
        )}
        <a class="btn primary label wide" href={filmPath(film, packs.has(film.id) ? 'watch' : '')}>{packs.has(film.id) ? 'Start watching' : 'Open film'}</a>
        <button class="btn wide" onClick={() => passOver(film)}>Something else</button>
      </section>
    </div>
  );
}

/** Nothing is chosen yet: up to three films, each with the reason it is here. */
function Next() {
  const { library, packs, passed } = useStore();
  const start = useStart();
  const next = picks(library, packs, (film) => ({ director: directorOf(film), runtime: runtimeOf(film) }), passed);
  return (
    <div class="plain films next">
      <h1 class="display">What’s next?</h1>
      {next.map(({ film, why }) => {
        const minutes = runtimeOf(film);
        return (
          <a class="pick-film" data-film={film.id} key={film.id} href={filmPath(film)}>
            <Poster film={film} />
            <span><span class="caption hot">{why}</span><span class="title">{film.title}</span>{minutes && <span class="body soft">Ends at {ends(start, minutes)}</span>}</span>
          </a>
        );
      })}
      <a class="btn label wide" href="#/films">Find another film</a>
    </div>
  );
}

// Kept while the app is open, so coming back from a film finds the same list.
let kept = { query: '', list: 'Watchlist' };

const month = (date: string) => new Date(`${date.slice(0, 10)}T12:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

function Group({ name, children }: { name: string; children: ComponentChildren }) {
  return <section class="group"><h2 class="heading">{name}</h2>{children}</section>;
}

/** The order of the list. The other choices unfold under it, in the app's own style. */
function Sort({ sorts, sort, choose }: { sorts: string[]; sort: string; choose: (name: string) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); button.current?.focus(); }
      if (e.key === 'Tab') setOpen(false);
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const choices = [...box.current!.querySelectorAll<HTMLElement>('[role=menuitemradio]')], at = choices.indexOf(document.activeElement as HTMLElement);
      choices[at < 0 ? 0 : (at + step + choices.length) % choices.length].focus();
    };
    addEventListener('pointerdown', outside);
    addEventListener('keydown', key);
    return () => { removeEventListener('pointerdown', outside); removeEventListener('keydown', key); };
  }, [open]);
  // A finger can slide over the choices, or from the button straight into them. Lifting it chooses.
  const glide = useRef<HTMLSpanElement>(null), under = useRef<HTMLElement | null>(null);
  const over = (e: PointerEvent) => {
    const choice = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[role=menuitemradio]') ?? null, mark = glide.current;
    if (choice === under.current || !mark) return;
    if (choice) {
      mark.style.transitionProperty = under.current && moving() ? '' : 'opacity'; // it appears in place, then glides
      mark.style.height = `${choice.offsetHeight}px`;
      mark.style.transform = `translateY(${choice.offsetTop}px)`;
    }
    mark.style.opacity = choice ? '1' : '0';
    under.current = choice;
  };
  const pick = (name: string) => { choose(name); setOpen(false); button.current?.focus({ preventScroll: true }); };
  const byKey = (e: MouseEvent) => e.detail === 0; // a touch has already been handled when its click arrives
  return (
    <div class="sort" ref={box} onPointerDown={(e) => { under.current = null; if (button.current!.contains(e.target as Node)) setOpen(!open); else over(e); }}
      onPointerMove={(e) => { if (open) over(e); }}
      onPointerUp={() => { const name = under.current?.dataset.name; if (open && name) pick(name); }}
      onPointerCancel={() => { under.current = null; if (glide.current) glide.current.style.opacity = '0'; }}>
      <button class="label" ref={button} aria-haspopup="menu" aria-expanded={open} aria-label={`Sort by: ${sort}`} onClick={(e) => { if (byKey(e)) setOpen(!open); }}>
        {sort}<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
      {open && (
        <div class={moving() ? 'choices unfolds' : 'choices'} role="menu" aria-label="Sort by">
          <span class="glide" ref={glide} />
          {sorts.map((name) => <button key={name} data-name={name} class="heading" role="menuitemradio" aria-checked={name === sort} onClick={(e) => { if (byKey(e)) pick(name); }}>{name}</button>)}
        </div>
      )}
    </div>
  );
}

export function Library() {
  const { library, packs, sorted } = useStore();
  const [{ query, list }, setView] = useState(kept);
  const view = (next: Partial<typeof kept>) => { kept = { ...kept, ...next }; setView(kept); };
  const found = search(library, query);
  const watched = list === 'Watched';
  const sorts = watched ? WATCHED_SORTS : WATCHLIST_SORTS;
  const sort = sorts.find((s) => s === sorted[list]) ?? sorts[0];
  const shelves = watched ? sortWatched(library, sort, month) : sortWatchlist(library, packs, sort);
  const seen = new Map(watched ? watchedLatest(library).map((s) => [s.film.id, s]) : []);

  return (
    <div class="plain films">
      <div class="head"><h1 class="display">Films</h1><SettingsLink /></div>
      <section class="stack">
        <input class="field body" type="search" placeholder="Search films" aria-label="Search films" autocomplete="off"
          value={query} onInput={(e) => view({ query: e.currentTarget.value })} />
        {query.trim() ? (
          <>
            {found.length > 0 && <Films films={found} />}
            <Elsewhere key="elsewhere" query={query.trim()} here={found} />
          </>
        ) : (
          <>
            <div class="lists label">
              {['Watchlist', 'Watched'].map((name) => <button key={name} class="label" aria-pressed={name === list} onClick={() => view({ list: name })}>{name}</button>)}
              {shelves.length > 0 && <Sort key={list} sorts={sorts} sort={sort} choose={(name) => setSort(list, name)} />}
            </div>
            {shelves.map(({ name, films }) => (
              <Group key={name} name={name}>
                <div class="grid">{films.map((film) => {
                  const last = seen.get(film.id);
                  return <FilmCard key={film.id} film={film} detail={last && [last.date && day(last.date), last.rating !== null && `${last.rating}/5`].filter(Boolean).join(', ')} />;
                })}</div>
              </Group>
            ))}
            {!shelves.length && (watched
              ? <p class="body soft">Films you finish appear here.</p>
              : <p class="body soft">Search for a film to start your watchlist, or <a href="#/settings">bring yours from Letterboxd</a>.</p>)}
          </>
        )}
      </section>
    </div>
  );
}

// The last answer is kept, so coming back from a film shows the same results at once.
let answer: { query: string; films: Found[] } = { query: '', films: [] };

/** Films from TMDB that the search on this phone did not show. One joins the library only when he opens it. */
function Elsewhere({ query, here }: { query: string; here: Film[] }) {
  const { library } = useStore();
  const [, redraw] = useState(0);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    setProblem('');
    if (answer.query === query) return;
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const films = await searchFilms(query);
        if (!current) return;
        answer = { query, films };
        redraw((n) => n + 1);
      } catch {
        if (current) setProblem('TMDB could not be reached, so only films on your phone are shown.');
      }
    }, 300);
    return () => { current = false; clearTimeout(timer); };
  }, [query]);

  if (problem) return <p class="body soft" role="status">{problem}</p>;
  if (answer.query !== query) return <p class="body soft" role="status">Searching all films</p>;

  const rows = answer.films.map((found) => ({ found, known: findFilm(library.films, found) })).filter(({ known }) => !known || !here.includes(known));
  if (!rows.length) return here.length ? null : <p class="body soft" role="status">No film by that name.</p>;
  const open = async (found: Found) => {
    let film: Film | undefined;
    await edit((l) => { film = addFilm(l.films, found); });
    go(filmPath(film!));
  };
  return (
    <>
      <h2 class="heading">More films</h2>
      <div class="grid">
        {rows.map(({ found, known }) => known ? <FilmCard key={found.tmdbId} film={known} /> : (
          <button class="film found" key={found.tmdbId} onClick={() => open(found)}>
            <div class="poster">{found.poster ? <img src={posterUrl(found.poster, 342)} alt="" crossOrigin="anonymous" loading="lazy" /> : <span class="voice" aria-hidden="true">{found.title}</span>}</div>
            <span class="voice">{found.title}</span>
            {found.year && <span class="caption soft">{found.year}</span>}
          </button>
        ))}
      </div>
    </>
  );
}

function Films({ films }: { films: Film[] }) {
  return <div class="grid">{films.map((f) => <FilmCard key={f.id} film={f} />)}</div>;
}
