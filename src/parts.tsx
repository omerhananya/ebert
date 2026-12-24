import type { ComponentChildren, CSSProperties } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { PLAIN, sceneOf, split, type Look, type Scene } from './art.ts';
import type { Film } from './library.ts';
import { sourcesFor, type Pack } from './pack.ts';
import { state, useStore, wantLook, wantMeta } from './store.ts';
import { isStale, posterUrl } from './tmdb.ts';

export const day = (date: string) =>
  new Date(date.length === 10 ? `${date}T12:00` : date).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
export const time = (date: Date) => date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

export function today(): string {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

export const filmPath = (film: Film, page = '') => `#/film/${encodeURIComponent(film.id)}${page && `/${page}`}`;

export function Outside({ href, class: name, children }: { href: string; class?: string; children: ComponentChildren }) {
  return <a href={href} class={name} target="_blank" rel="noopener noreferrer">{children}</a>;
}

export const directorOf = (film: Film): string | undefined =>
  state.packs.get(film.id)?.film.director ?? (state.meta[film.id]?.crew.filter((c) => c.job === 'Director').map((c) => c.name).join(', ') || undefined);
export const runtimeOf = (film: Film): number | null =>
  state.packs.get(film.id)?.film.runtime ?? state.meta[film.id]?.runtime ?? null;

/** A film's colours and shapes, read from its poster once the poster is known. */
export function useLook(film: Film | undefined): Look {
  const { meta, looks } = useStore();
  const poster = film && meta[film.id]?.poster;
  useEffect(() => { if (film) { wantMeta(film); void wantLook(film); } }, [film?.id, poster]);
  return (film && looks[film.id]) || PLAIN;
}
/** The film's own colours, for everything inside the element that gets this style. */
export function tint(look: Look): CSSProperties {
  const { dim, rest } = split(look.colours);
  return { '--accent': look.colours[0], '--second': dim === look.colours[0] ? rest[0] : look.colours[1], '--dim': dim } as CSSProperties;
}
export function useScene(film: Film, pack: Pack): Scene {
  const look = useLook(film);
  const { meta } = useStore();
  return sceneOf(pack, look, meta[film.id]?.genres ?? []);
}

export function Poster({ film, size = 342 }: { film: Film; size?: 342 | 780 }) {
  const { meta } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const [broken, setBroken] = useState(false);
  const known = meta[film.id];
  const path = known?.poster;
  const enough = !!known && !isStale(known);

  // Ask only about films he has actually scrolled to.
  useEffect(() => {
    if (enough) return;
    const watcher = new IntersectionObserver(([seen]) => { if (seen.isIntersecting) { wantMeta(film); watcher.disconnect(); } });
    watcher.observe(box.current!);
    return () => watcher.disconnect();
  }, [film.id, enough]);

  return (
    <div class="poster" ref={box}>
      {path && !broken
        ? <img src={posterUrl(path, size)} alt="" crossOrigin="anonymous" loading="lazy" onError={() => setBroken(true)} />
        : <span class="voice" aria-hidden="true">{film.title}</span>}
    </div>
  );
}

export function FilmCard({ film, detail }: { film: Film; detail?: string }) {
  const { packs } = useStore();
  const ready = packs.has(film.id);
  const line = detail ?? (ready ? 'Pack ready' : film.year);
  return (
    <a class="film" href={filmPath(film)}>
      <Poster film={film} />
      <span class="voice">{film.title}</span>
      {line && <span class={ready && !detail ? 'caption hot' : 'caption soft'}>{line}</span>}
    </a>
  );
}

/** Nothing is ever shown without who said it and where. */
export function By({ pack, item }: { pack: Pack; item: { sources: string[] } }) {
  return (
    <p class="caption by">
      {sourcesFor(pack, item).map((s, i) => (
        <span key={s.id}>{i > 0 && ', '}<Outside href={s.url}>{s.person} ({s.outlet}{s.quotedBy && `, quoted by ${s.quotedBy}`})</Outside></span>
      ))}
    </p>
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

export function Switch({ label, on, onFlip }: { label: string; on: boolean; onFlip: () => void }) {
  return <button class="switch heading" role="switch" aria-checked={on} onClick={onFlip}>{label}<span class="track"><span /></span></button>;
}

/** The way back, kept at the top. */
export function Top({ back, to, here }: { back: string; to: string; here?: string }) {
  return <div class="top label"><a href={to}>{back}</a>{here && <span class="hot">{here}</span>}</div>;
}
