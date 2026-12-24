import { useEffect, useState } from 'preact/hooks';
import { addFilm, findFilm, recent, search, tonight, watchlist, type Film } from './library.ts';
import { day, filmPath, FilmRow, Poster } from './parts.tsx';
import { edit, useStore } from './store.ts';
import { BadKey, searchFilms, type Found } from './tmdb.ts';

const FIRST = 8;
// Kept while the app is open, so coming back from a film finds Home as he left it.
let kept = { query: '', all: false };

export function Home() {
  const { library, packs, meta } = useStore();
  const [{ query, all }, setView] = useState(kept);
  const view = (next: Partial<typeof kept>) => { kept = { ...kept, ...next }; setView(kept); };

  const film = tonight(library, packs);
  const queue = watchlist(library, packs);
  const found = search(library, query);
  const shown = all ? queue : queue.slice(0, FIRST);
  const director = film && (packs.get(film.id)?.film.director ?? meta[film.id]?.crew.filter((c) => c.job === 'Director').map((c) => c.name).join(', '));

  return (
    <>
      {film ? (
        <section class="card tonight">
          <div class="hd">
            <Poster film={film} big />
            <div class="stack">
              <p class="caption soft">Tonight</p>
              <h1 class="title">{film.title}</h1>
              <p class="caption soft">{[director, film.year].filter(Boolean).join(', ')}</p>
            </div>
          </div>
          <a class="btn primary label wide" href={filmPath(film)}>Open film</a>
        </section>
      ) : (
        <section class="stack">
          <h1 class="title">Tonight</h1>
          <p class="body soft">Pick a film and pin it.</p>
        </section>
      )}

      <section class="stack">
        <h2 class="heading">{query.trim() ? 'Search' : 'Watchlist'}</h2>
        <input class="field body" type="search" placeholder="Search films" aria-label="Search films" autocomplete="off"
          value={query} onInput={(e) => view({ query: e.currentTarget.value })} />
        {query.trim() ? (
          <>
            {found.length > 0 && <Films films={found} />}
            <Elsewhere query={query.trim()} here={found} />
          </>
        ) : (
          <>
            {!queue.length && <p class="body soft">Your watchlist comes from your Letterboxd export. <a href="#/settings">Import it</a></p>}
            <Films films={shown} />
            {queue.length > shown.length && <button class="btn label wide" onClick={() => view({ all: true })}>Show the whole watchlist</button>}
          </>
        )}
      </section>

      {library.viewings.length > 0 && !query.trim() && (
        <section class="stack">
          <h2 class="heading">Recently watched</h2>
          <div>
            {recent(library).map((v, i) => {
              const watched = library.films.find((f) => f.id === v.filmId);
              return watched && <FilmRow key={v.feedId ?? v.exportLink ?? i} film={watched} detail={`watched ${day(v.date!)}`} end={v.rating === null ? '' : `${v.rating}/5`} />;
            })}
          </div>
        </section>
      )}
      <a class="btn label wide" href="#/settings">Settings</a>
    </>
  );
}

// The last answer is kept, so coming back from a film shows the same results at once.
let answer: { query: string; films: Found[] } = { query: '', films: [] };

/** Films from TMDB that the search on this phone did not show. One joins the library only when he opens it. */
function Elsewhere({ query, here }: { query: string; here: Film[] }) {
  const { library, tmdbKey } = useStore();
  const [, redraw] = useState(0);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    setProblem('');
    if (!tmdbKey || answer.query === query) return;
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const films = await searchFilms(query, tmdbKey);
        if (!current) return;
        answer = { query, films };
        redraw((n) => n + 1);
      } catch (error) {
        if (current) setProblem(error instanceof BadKey ? 'TMDB did not accept your key. Check it in Settings.' : 'TMDB could not be reached, so only films on your phone are shown.');
      }
    }, 300);
    return () => { current = false; clearTimeout(timer); };
  }, [query, tmdbKey]);

  if (!tmdbKey) return <p class="body soft">To search every film, <a href="#/settings">add your TMDB key</a>.</p>;
  if (problem) return <p class="body soft" role="status">{problem}</p>;
  if (answer.query !== query) return <p class="body soft" role="status">Searching all films</p>;

  const rows = answer.films.map((found) => ({ found, known: findFilm(library.films, found) })).filter(({ known }) => !known || !here.includes(known));
  if (!rows.length) return here.length ? null : <p class="body soft" role="status">No film by that name.</p>;
  const open = async (found: Found) => {
    let film: Film | undefined;
    await edit((l) => { film = addFilm(l.films, found); });
    location.hash = filmPath(film!);
  };
  return (
    <>
      <h3 class="label">More films</h3>
      <div>
        {rows.map(({ found, known }) => known ? <FilmRow key={found.tmdbId} film={known} /> : (
          <button class="film found" key={found.tmdbId} onClick={() => open(found)}>
            <div class="poster">{found.poster && <img src={`https://image.tmdb.org/t/p/w154${found.poster}`} alt="" crossOrigin="anonymous" loading="lazy" />}</div>
            <div>
              <span class="body">{found.title}</span>
              {found.year && <span class="caption soft">{found.year}</span>}
            </div>
          </button>
        ))}
      </div>
    </>
  );
}

function Films({ films }: { films: Film[] }) {
  return <div>{films.map((f) => <FilmRow key={f.id} film={f} />)}</div>;
}
