import type { ComponentChildren, CSSProperties, Ref } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { mix, sceneOf, UNKNOWN, split, type Bead, type Look, type Ribbon, type Scene } from './art.ts';
import type { Film } from './library.ts';
import { PILLARS, sourcesFor, voices, type Pack } from './pack.ts';
import { readAt, state, useStore, wantLook, wantLooks, wantMeta } from './store.ts';
import { moving } from './picture.tsx';
import { isStale, posterUrl } from './tmdb.ts';
import { wayUp } from './way.ts';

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

/** The film at Letterboxd, or a search for it there. */
export const letterboxd = (film: Film) =>
  film.filmLink ?? film.shortLink ?? (film.tmdbId ? `https://letterboxd.com/tmdb/${film.tmdbId}/` : null) ??
  `https://letterboxd.com/search/${encodeURIComponent([film.title, film.year].filter(Boolean).join(' '))}/`;

export const directorOf = (film: Film): string | undefined =>
  state.packs.get(film.id)?.film.director ?? (state.meta[film.id]?.crew.filter((c) => c.job === 'Director').map((c) => c.name).join(', ') || undefined);
export const runtimeOf = (film: Film): number | null =>
  state.packs.get(film.id)?.film.runtime ?? state.meta[film.id]?.runtime ?? null;

/** A film's colours and shapes, read from its poster once the poster is known. */
export function useLook(film: Film | undefined): Look {
  const { meta, looks } = useStore();
  const poster = film && meta[film.id]?.poster;
  useEffect(() => { if (film) { wantMeta(film); void wantLook(film); } }, [film?.id, poster]);
  // Colours that are found while the page is open come up out of the grey.
  const [, redraw] = useState(0), look = film && looks[film.id], since = film && look && moving() ? (performance.now() - (readAt.get(film.id) ?? -Infinity)) / COMES : 1;
  useEffect(() => { if (since < 1) { const next = setTimeout(() => redraw((n) => n + 1), 33); return () => clearTimeout(next); } });
  if (!look) return UNKNOWN;
  return since < 1 ? { ...look, colours: look.colours.map((c, i) => mix(c, UNKNOWN.colours[i], Math.max(0, since))) } : look;
}
const COMES = 400; // ms
/** The film's own colours, for everything inside the element that gets this style. */
export function tint(look: Look): CSSProperties {
  const { dim, rest } = split(look.colours);
  return { '--accent': look.colours[0], '--second': dim === look.colours[0] ? rest[0] : look.colours[1], '--dim': dim, '--fade': look.fade ?? look.colours[0] } as CSSProperties;
}
/** Lets a poster or a picture run on up behind the phone's clock, or not. See #edge in app.css. */
export const openTop = (open: boolean) => document.documentElement.classList.toggle('to-the-top', open);
export function useOpenTop() {
  useLayoutEffect(() => { openTop(true); return () => { openTop(false); }; }, []);
}
/** One ribbon for each theme, with a bead where someone ties it to a pillar. */
export function ribbonsOf(pack: Pack, scene: Scene): Ribbon[] {
  const colours = [scene.dim, ...scene.rest];
  return pack.themes.map((theme, k) => ({
    colour: colours[k], people: voices(pack, theme.links.flatMap((l) => l.sources)),
    beads: PILLARS.map((p): Bead => { const link = theme.links.find((l) => l.pillar === p); return !link ? 'none' : link.spoiler === 'full' ? 'waiting' : 'open'; }),
  }));
}
export function useScene(film: Film, pack?: Pack): Scene {
  const look = useLook(film);
  const { meta } = useStore();
  return sceneOf(pack ?? null, look, meta[film.id]?.genres ?? []);
}

/** Posters whose small copy has been on screen. On a film's page they are shown at once, and nothing is waited for. */
const small = new Set<string>();

export function Poster({ film, size = 342, onSeen }: { film: Film; size?: 342 | 780; onSeen?: () => void }) {
  const { meta } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(0); // the last size that would not load
  const known = meta[film.id];
  const path = known?.poster;
  // Offline, the small poster from the lists is often there when the large one is not.
  const use = failed ? (failed > 342 ? 342 : null) : size;
  const enough = !!known && !isStale(known);

  // Ask only about films he has actually scrolled to.
  useEffect(() => {
    if (enough && (size !== 342 || state.looks[film.id]?.poster === path)) return;
    const watcher = new IntersectionObserver(([seen]) => { if (seen.isIntersecting) { wantMeta(film); wantLooks(film); watcher.disconnect(); } });
    watcher.observe(box.current!);
    return () => watcher.disconnect();
  }, [film.id, enough]);

  return (
    <div class="poster" ref={box}>
      {/* The small copy is often there already, and stands in until the large one is. */}
      {path && use === 780 && <img src={posterUrl(path, 342)} alt="" crossOrigin="anonymous" decoding="sync" onLoad={() => { small.add(path); onSeen?.(); }} />}
      {path && use
        ? <img src={posterUrl(path, use)} alt="" crossOrigin="anonymous" loading="lazy" onLoad={() => { if (use === 342) small.add(path); onSeen?.(); }} onError={() => setFailed(use)} />
        : <span class="voice" aria-hidden="true">{film.title}</span>}
    </div>
  );
}

/** A list of names. One that is too long for its line breaks before the "and". */
export function Names({ text }: { text: string }) {
  const at = text.lastIndexOf(' and ');
  return at < 0 ? <>{text}</> : <>{text.slice(0, at)} <span class="last">{text.slice(at + 1)}</span></>;
}

/** The one line under a film's name. */
export const Facts = ({ text, children }: { text: string; children?: ComponentChildren }) => <p class="body facts" style={{ '--letters': text.length } as CSSProperties}>{children ?? text}</p>;

/** The poster across the top of a film's page, fading into it. */
export function Backdrop({ film }: { film: Film }) {
  const { meta, looks } = useStore();
  const poster = meta[film.id]?.poster, read = looks[film.id]?.poster === poster;
  const [seen, setSeen] = useState(() => !!poster && small.has(poster)), [late, setLate] = useState(seen);
  // Its colours can fail to be read, and then it is shown without them.
  useEffect(() => { const wait = setTimeout(() => setLate(true), 2500); return () => clearTimeout(wait); }, [poster]);
  return poster ? <div class={(seen && read) || late ? 'over' : 'over waiting'}><Poster film={film} size={780} onSeen={() => setSeen(true)} /></div> : <div class="no-poster" />;
}

export function SettingsLink() {
  return (
    <a class="gear" href="#/settings" aria-label="Settings">
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="6.5" /><circle cx="12" cy="12" r="2.4" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M12 5.2V2.6" transform={`rotate(${a} 12 12)`} stroke-width="3" />)}
      </svg>
    </a>
  );
}

export function FilmCard({ film, detail }: { film: Film; detail?: string }) {
  const { packs } = useStore();
  const ready = packs.has(film.id);
  const line = detail ?? (ready ? 'Pack ready' : film.year);
  return (
    <a class="film" data-film={film.id} href={filmPath(film)} onPointerDown={() => void wantLook(film)}>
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

/**
 * The way back, at the top of every page under a tab. A ribbon runs in from the edge to an arrow, and to the film's poster once `film` is given
 * and shows, with `name` beside it. It goes up one level, never merely to the last page seen.
 */
export function Top({ back, film, name, bar }: { back: string; film?: Film; name?: string; bar?: Ref<HTMLDivElement> }) {
  const { meta } = useStore();
  const poster = film && meta[film.id]?.poster;
  return (
    <div class={bar ? 'top clear' : film ? 'top on' : 'top'} ref={bar}>
      <a class="back" href={`#/${wayUp()}`} aria-label={`Back to ${back}`}>
        <svg viewBox="0 0 11 18" width="11" height="18" aria-hidden="true"><path d="M9 2 2 9l7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
        {poster && <span class="tile"><img src={posterUrl(poster, 342)} alt="" crossOrigin="anonymous" /></span>}
      </a>
      {name && <span class={name.length > 34 ? 'called long longest' : name.length > 13 ? 'called long' : 'called'} aria-hidden="true"><span>{name}</span></span>}
    </div>
  );
}
