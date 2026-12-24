import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { isWatched, listedAs, ratingOf, type Film } from './library.ts';
import { sourcesFor, type Pack, type PackNote } from './pack.ts';
import { useStore, wantMeta } from './store.ts';
import { isStale, posterUrl } from './tmdb.ts';

export const day = (date: string) =>
  new Date(date.length === 10 ? `${date}T12:00` : date).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

export function today(): string {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

export const filmPath = (film: Film) => `#/film/${encodeURIComponent(film.id)}`;

export function Outside({ href, class: name, children }: { href: string; class?: string; children: ComponentChildren }) {
  return <a href={href} class={name} target="_blank" rel="noopener noreferrer">{children}</a>;
}

export function Poster({ film, big }: { film: Film; big?: boolean }) {
  const { meta } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const [broken, setBroken] = useState(false);
  const known = meta[film.id];
  const path = known?.poster;
  const enough = !!known && !isStale(known);

  // Ask TMDB only about films he has actually scrolled to.
  useEffect(() => {
    if (enough) return;
    const watcher = new IntersectionObserver(([seen]) => { if (seen.isIntersecting) { wantMeta(film); watcher.disconnect(); } });
    watcher.observe(box.current!);
    return () => watcher.disconnect();
  }, [film.id, enough]);

  return (
    <div class={big ? 'poster big' : 'poster'} ref={box}>
      {path && !broken && <img src={posterUrl(path, 342)} alt="" crossOrigin="anonymous" loading="lazy" onError={() => setBroken(true)} />}
    </div>
  );
}

export function FilmRow({ film, detail, end }: { film: Film; detail?: string; end?: string }) {
  const { library, packs } = useStore();
  const rating = isWatched(library, film) ? ratingOf(library, film) : null;
  const more = detail ?? (listedAs(library, film) === 'here' ? 'not on Letterboxd yet' : null);
  const last = end ?? (packs.has(film.id) ? 'Pack' : rating !== null ? `${rating}/5` : null);
  return (
    <a class="film" href={filmPath(film)}>
      <Poster film={film} />
      <div>
        <span class="body">{film.title}</span>
        {(film.year || more) && <span class="caption soft">{[film.year, more].filter(Boolean).join(', ')}</span>}
      </div>
      {last && <span class="caption soft">{last}</span>}
    </a>
  );
}

/** A note is never shown without who said it and where. */
export function SourcedNote({ pack, note, card = true }: { pack: Pack; note: PackNote; card?: boolean }) {
  const sources = sourcesFor(pack, note);
  if (!sources.length) return null;
  return (
    <article class={card ? 'card note' : 'note'}>
      <p class="voice">{note.text}</p>
      {note.quote && !note.text.includes(note.quote.text) && <blockquote class="voice">“{note.quote.text}”</blockquote>}
      {sources.map((s) => (
        <div class="by" key={s.id}>
          <span class="label">{s.person}</span>
          <Outside class="caption" href={s.url}>
            {[s.job ?? s.role[0].toUpperCase() + s.role.slice(1), s.outlet, s.year].join(', ')}
            {s.quotedBy && `, quoted by ${s.quotedBy}`}
          </Outside>
        </div>
      ))}
    </article>
  );
}

/** A second tap confirms, in place. */
export function Confirm({ ask, sure, onYes }: { ask: string; sure: string; onYes: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button class="btn quiet label" onClick={() => setAsking(true)}>{ask}</button>;
  return (
    <>
      <button class="btn label" onClick={() => { setAsking(false); onYes(); }}>{sure}</button>
      <button class="btn quiet label" onClick={() => setAsking(false)}>Cancel</button>
    </>
  );
}

/** Shows one part of a screen at a time. It stays at the top while that part scrolls, and a new part starts at its beginning. */
export function Parts({ names, open, onOpen }: { names: string[]; open: string; onOpen: (name: string) => void }) {
  const top = useRef<HTMLDivElement>(null);
  const change = (name: string) => {
    onOpen(name);
    if (top.current!.getBoundingClientRect().top < 0) top.current!.scrollIntoView();
  };
  return (
    <>
      <div ref={top} />
      <div class="pinned">
        <div class="parts" role="group">
          {names.map((name) => <button key={name} class="label" aria-pressed={name === open} onClick={() => change(name)}>{name}</button>)}
        </div>
      </div>
    </>
  );
}
