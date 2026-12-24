import { useState } from 'preact/hooks';
import { recent, search, tonight, watchlist, type Film } from './library.ts';
import { day, filmPath, FilmRow, Poster } from './parts.tsx';
import { useStore } from './store.ts';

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
        <h2 class="heading">Watchlist</h2>
        <input class="field body" type="search" placeholder="Search films" aria-label="Search films" autocomplete="off"
          value={query} onInput={(e) => view({ query: e.currentTarget.value })} />
        {query.trim() ? (
          found.length ? <Films films={found} /> : <p class="body soft">No film by that name here.</p>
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

function Films({ films }: { films: Film[] }) {
  return <div>{films.map((f) => <FilmRow key={f.id} film={f} />)}</div>;
}
