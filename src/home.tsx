import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { moving } from './picture.tsx';
import { addFilm, findFilm, search, sortWatched, sortWatchlist, WATCHED_SORTS, watchedLatest, watchlist, WATCHLIST_SORTS, type Film } from './library.ts';
import { day, FilmCard, filmPath, SettingsLink } from './parts.tsx';
import { edit, setSort, useStore } from './store.ts';
import { go } from './way.ts';
import { posterUrl, searchFilms, type Found } from './tmdb.ts';

/** Sent when the tab he is on is touched again. */
export const AGAIN = 'again';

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
  // Touching Films in the bar while already here leaves the search.
  useEffect(() => { const leave = () => view({ query: '' }); addEventListener(AGAIN, leave); return () => removeEventListener(AGAIN, leave); }, []);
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
        <div class="search">
          <input class="field body" type="search" placeholder="Search films" aria-label="Search films" autocomplete="off"
            value={query} onInput={(e) => view({ query: e.currentTarget.value })} />
          {query && <button aria-label="Clear the search" onClick={() => view({ query: '' })}><svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" /></svg></button>}
        </div>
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
