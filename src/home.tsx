import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { addFilm, findFilm, search, tonight, watchedLatest, watchlist, type Film } from './library.ts';
import { day, filmPath, FilmRow, Parts, Poster } from './parts.tsx';
import { edit, useStore } from './store.ts';
import { BadKey, searchFilms, type Found } from './tmdb.ts';

export function Tonight() {
  const { library, packs, meta } = useStore();
  const film = tonight(library, packs);
  const next = watchlist(library, packs).filter((f) => f !== film).slice(0, 3);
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
          <div class="row"><a class="btn label" href="#/films">Find a film</a></div>
        </section>
      )}
      {next.length > 0 && (
        <section class="stack">
          <h2 class="heading">Next on your watchlist</h2>
          <Films films={next} />
        </section>
      )}
    </>
  );
}

// Kept while the app is open, so coming back from a film finds the same list.
let kept = { query: '', list: 'Watchlist' };

const month = (date: string | null) =>
  date ? new Date(`${date.slice(0, 10)}T12:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : 'No date';

function Group({ name, children }: { name: string; children: ComponentChildren }) {
  return <section class="group"><h2 class="heading">{name}</h2>{children}</section>;
}

export function Library() {
  const { library, packs } = useStore();
  const [{ query, list }, setView] = useState(kept);
  const view = (next: Partial<typeof kept>) => { kept = { ...kept, ...next }; setView(kept); };
  const found = search(library, query);
  const queue = watchlist(library, packs);
  const [ready, rest] = [queue.filter((f) => packs.has(f.id)), queue.filter((f) => !packs.has(f.id))];
  const seen = watchedLatest(library);
  const months = [...new Set(seen.map((s) => month(s.date)))];

  return (
    <>
      <h1 class="title">Films</h1>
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
            <Parts names={['Watchlist', 'Watched']} open={list} onOpen={(name) => view({ list: name })} />
            {list === 'Watchlist' ? (
              <>
                {ready.length > 0 && <Group name="With a pack"><Films films={ready} /></Group>}
                {rest.length > 0 && <Group name={ready.length ? 'Everything else' : 'Newest first'}><Films films={rest} /></Group>}
                {!queue.length && <p class="body soft">Your watchlist comes from your Letterboxd export. <a href="#/settings">Import it</a></p>}
              </>
            ) : (
              <>
                {months.map((name) => (
                  <Group key={name} name={name}>
                    <div>{seen.filter((s) => month(s.date) === name).map(({ film, date, rating }) =>
                      <FilmRow key={film.id} film={film} detail={date ? `watched ${day(date)}` : ''} end={rating === null ? '' : `${rating}/5`} />)}</div>
                  </Group>
                ))}
                {!seen.length && <p class="body soft">Films you log on Letterboxd appear here. <a href="#/settings">Follow your diary</a></p>}
              </>
            )}
          </>
        )}
      </section>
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
