// Another poster for a film, chosen by eye. Which one fits is not something a rule can tell.
import type { CSSProperties } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Film } from './library.ts';
import { filmPath, tint, Top, useLook } from './parts.tsx';
import { Shelf, type Item } from './shelf.tsx';
import { choosePoster, posterOf, useStore } from './store.ts';
import { otherPosters } from './tmdb.ts';
import { go } from './way.ts';

const MOST = 7; // one large, and six on the shelf

export function PosterPage({ film }: { film: Film }) {
  const { meta } = useStore();
  const id = meta[film.id]?.tmdbId ?? film.tmdbId, first = meta[film.id]?.poster, now = posterOf(film);
  const [others, setOthers] = useState<string[] | null>(null), [failed, setFailed] = useState(false);
  const [order, setOrder] = useState<string[]>([]);
  useEffect(() => {
    if (id) otherPosters(id).then(setOthers, () => setFailed(true)); else setFailed(true);
  }, [id]);

  // The one it has comes first, then the one TMDB shows first.
  const all = [...new Set([now, first, ...(others ?? [])])].filter((p): p is string => !!p).slice(0, MOST);
  const paths = [...order.filter((p) => all.includes(p)), ...all.filter((p) => !order.includes(p))], shown = paths[0];
  const waiting = !others && !failed, look = useLook(film, shown);
  const items: (Item & { poster: string })[] = paths.map((poster, i) => ({ id: poster, film, poster, name: `Poster ${i + 1}` }));
  const line = waiting ? 'Looking for its other posters.' : failed ? 'Its other posters could not be read. Try again when you are online.'
    : all.length < 2 ? 'TMDB has no poster of it without lettering.' : shown === first ? 'The poster TMDB shows first.' : 'Without lettering, from TMDB.';
  return (
    <div style={tint(look)}>
      {shown ? (
        <Shelf items={items} show={(next) => setOrder(next.map((i) => i.poster))} label="Its other posters" waiting={waiting}>
          <h1 style={{ '--letters': film.title.length } as CSSProperties}>{film.title}</h1>
          <p class="body soft" role="status">{line}</p>
          <button class="btn primary label" onClick={async () => { if (shown === now || await choosePoster(film, shown)) go(filmPath(film)); }}>{shown === now ? 'Keep this poster' : 'Use this poster'}</button>
        </Shelf>
      ) : <div class="plain"><h1 class="display">{film.title}</h1><p class="body soft">{line}</p></div>}
      <Top back={film.title} />
    </div>
  );
}
