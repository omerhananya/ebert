import { options, type ComponentChildren, type CSSProperties, type Ref } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { drawSink, sinksAt, SOFTENS, sunk, mix, sceneOf, UNKNOWN, split, type Bead, type Look, type Ribbon, type Scene } from './art.ts';
import { faceOf, keepFace } from './faces.ts';
import type { Film } from './library.ts';
import { CHAPTERS, PARTS } from './lessons.ts';
import { PILLARS, pillarName, sourcesFor, voices, type Pack, type Pillar } from './pack.ts';
import { isRead, readAt, wantLook, wantLooks, wantMeta } from './details.ts';
import { state, useStore } from './store.ts';
import { EACH, EASE, EASE_COMES } from './motion.ts';
import { moving } from './picture.tsx';
import { isStale, posterUrl } from './tmdb.ts';
import { partsOf, wayUp } from './way.ts';

export const day = (date: string) =>
  new Date(date.length === 10 ? `${date}T12:00` : date).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
/** The day where there is little room: 27 Dec, with the year only when it is another one. */
export const shortDay = (date: string) =>
  new Date(`${date}T12:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(date.startsWith(today().slice(0, 4)) ? {} : { year: 'numeric' }) });
export const time = (date: Date) => date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

export function today(): string {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

export const filmPath = (film: Film, page = '') => `#/film/${encodeURIComponent(film.id)}${page && `/${page}`}`;

/** Shows a change before the touch that made it is over. The iPhone brings its keyboard only for a box that gets the cursor by then. */
export function atOnce(change: () => void) {
  const before = options.debounceRendering;
  options.debounceRendering = (render) => render();
  try { change(); } finally { options.debounceRendering = before; }
}

/** The mark of a search, on every page that has one. */
export const Glass = () => (
  <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
);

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
  useEffect(() => { if (since < 1) { const next = setTimeout(() => redraw((n) => n + 1), 33); return () => clearTimeout(next); } return undefined; });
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
export const wasShown = (poster: string) => { small.add(poster); };
export const wasSeen = (poster: string) => small.has(poster) || largeSeen.has(poster);

/** Whether a large poster came, for each one that was tried. */
const came = new Map<string, boolean>(), waiting = new Set<() => void>();
const tell = (path: string, here: boolean) => { if (came.get(path) !== here) { came.set(path, here); for (const say of [...waiting]) say(); } };
const PATIENCE = 4000; // ms a film's place stays dark before its name takes it

/** Whether this film has no poster to show: there is none, it cannot be reached, or it is taking very long. */
export function useMissing(film: Film): boolean {
  const { meta, lost } = useStore(), known = meta[film.id], path = known?.poster;
  const [late, setLate] = useState(false), [, redraw] = useState(0);
  useEffect(() => {
    const again = () => redraw((n) => n + 1), timer = setTimeout(() => setLate(true), PATIENCE);
    waiting.add(again); addEventListener('online', again); addEventListener('offline', again);
    return () => { clearTimeout(timer); waiting.delete(again); removeEventListener('online', again); removeEventListener('offline', again); };
  }, [film.id]);
  if (path) return came.get(path) === undefined ? late : !came.get(path);
  return late || lost.has(film.id) || !navigator.onLine || (!!known && !isStale(known));
}

/** While there is no poster, the film's name takes its place, like a title card: as large as the room above it allows, and never smaller than usual. `box` holds the name. */
export function useTitleCard(box: Ref<HTMLElement> & { current: HTMLElement | null }, missing: boolean) {
  const was = useRef(missing);
  useLayoutEffect(() => {
    const name = box.current?.querySelector('h1'), frame = name?.closest('.tonight, .opening');
    if (!name || !frame) return;
    const fit = () => {
      name.classList.remove('title-card'); name.style.fontSize = '';
      const line = document.createRange(), wide = frame.clientWidth - 2 * (name.getBoundingClientRect().left - frame.getBoundingClientRect().left), usual = parseFloat(getComputedStyle(name).fontSize);
      line.selectNodeContents(name);
      const least = Math.min(usual, Math.floor((usual * wide) / line.getBoundingClientRect().width)); // one very long word is set smaller, so that it is never cut
      let low = least, high = Math.min(200, frame.clientWidth * 0.46);
      if (missing) name.classList.add('title-card');
      const room = name.getBoundingClientRect().bottom - frame.getBoundingClientRect().top - parseFloat(getComputedStyle(name).scrollMarginTop);
      const fits = (size: number) => { name.style.fontSize = `${size}px`; return name.offsetHeight <= room && line.getBoundingClientRect().width <= wide; };
      if (!missing || high <= low || !fits(low)) { name.classList.remove('title-card'); name.style.fontSize = least < usual ? `${least}px` : ''; return; }
      while (high - low > 1) { const size = (low + high) / 2; if (fits(size)) low = size; else high = size; }
      name.style.fontSize = `${low}px`;
    };
    fit();
    let here = true;
    void document.fonts.ready.then(() => { if (here) fit(); });
    addEventListener('resize', fit);
    if (was.current !== missing && moving()) name.animate({ opacity: [0, 1] }, { duration: EACH, easing: EASE_COMES });
    was.current = missing;
    return () => { here = false; removeEventListener('resize', fit); };
  });
}

/** The row at which a large poster has to be gone, because its title begins. One that was not found on a film's own poster is taken to stand low. A title in the middle cannot be hidden without most of the picture. */
const titleOn = (stop: number | null | undefined, own: boolean) => (stop == null ? (own ? 76 : null) : stop < 50 ? null : stop);
/** How much dark is left between a poster that ends sooner and the film's name, in px. */
const CLOSE_BY = 14;
/** On Tonight the words stay where they are. A poster whose title begins far above them is shown larger, from its top, until the title lies in the dark behind them. */
function larger(poster: HTMLElement, cover: HTMLElement, fade: string | null, empty: number, stop: number | null) {
  const wide = cover.clientWidth, page = cover.clientHeight;
  const by = stop ? Math.max(1, (page - sunk('tonight', fade, page)) / (((stop - empty) / 90) * wide * 1.5)) : 1;
  Object.assign(poster.style, by > 1 ? { width: `${by * 100}%`, left: `${(1 - by) * 50}%` } : { width: '', left: '' });
}
/** The fade over a large poster, drawn into a copy of the poster's lower part. It lies on the poster and goes wherever that goes. */
function Sink({ path, fade, loads, empty, stop }: { path: string; fade: string | null; loads: number; empty: number; stop: number | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = canvas.current!, cover = c.closest<HTMLElement>('.cover'), over = c.closest<HTMLElement>('.over'), header = c.closest('.opening')?.querySelector('header'), closes = c.closest<HTMLElement>('.closes');
    const spare = document.createElement('canvas');
    const began = performance.now();
    let again = 0, tries = 0;
    const draw = () => {
      if (cover) larger(c.parentElement!, cover, fade, empty, stop);
      const W = c.clientWidth, H = c.clientHeight, image = faceOf(path), scale = Math.min(2, devicePixelRatio);
      if (!W || !H || !image) return;
      // Where the name would stand under a whole poster. It is measured without the glide.
      const less = closes?.style.getPropertyValue('--less') ?? '';
      if (closes && less) { closes.style.transition = 'none'; closes.style.removeProperty('--less'); }
      const page = cover ? cover.clientHeight : header && over ? header.offsetTop - over.offsetTop : H;
      // Empty sky at its top goes up behind the edge of the screen, as far as the poster still reaches down to the dark behind the name.
      const up = c.closest('.book') ? 0 : Math.round(Math.max(0, Math.min((empty / 90) * H, H - page * (cover ? 0.88 : 1))));
      c.parentElement!.style.top = up ? `${-up}px` : '';
      const low = up && cover ? Math.min(page + up, H + 50) : page + up;
      // A title that the poster has low down is gone in the dark, so the fade ends sooner over one that stands higher.
      const end = stop ? Math.min(low, (stop / 90) * H + sunk(cover ? 'tonight' : 'film', fade, low)) : low;
      if (closes) {
        if (less) { closes.style.setProperty('--less', less); void closes.offsetHeight; closes.style.transition = ''; }
        closes.style.setProperty('--less', `${Math.max(0, Math.round(low - end - CLOSE_BY))}px`);
      }
      spare.width = Math.round(W * scale); spare.height = Math.round(H * scale);
      const g = spare.getContext('2d')!;
      g.scale(scale, scale);
      // A phone can say a picture is there and still draw nothing. Until it has, the fade that was there stays, or the poster would end in a sharp line.
      cancelAnimationFrame(again);
      if (!drawSink(g, W, H, image, cover ? 'tonight' : 'film', end, fade) && tries++ < 60) { again = requestAnimationFrame(draw); return; }
      c.width = spare.width; c.height = spare.height;
      c.getContext('2d')!.drawImage(spare, 0, 0);
      // One that is drawn late comes up by itself. Otherwise it comes with all that changes around it.
      if (cover && !('drawn' in c.dataset) && moving() && performance.now() - began > 100) c.parentElement!.animate({ opacity: [0, 1] }, { duration: EACH, easing: EASE });
      c.dataset.drawn = '';
      if (cover) c.parentElement!.style.setProperty('--covered', `${Math.max(0, H - sinksAt('tonight', fade, end) - SOFTENS - 8)}px`);
    };
    draw();
    const sized = new ResizeObserver(draw);
    sized.observe(c);
    if (cover ?? header) sized.observe((cover ?? header)!);
    return () => { sized.disconnect(); cancelAnimationFrame(again); };
  }, [path, fade, loads, empty, stop]);
  return <canvas class="sink-of" ref={canvas} aria-hidden="true" />;
}

/** Large posters that have been loaded once, and so are there at once the next time. */
const largeSeen = new Set<string>();
/** Fetches a large poster before it is shown. */
export function readyLarge(path: string) {
  if (largeSeen.has(path)) return;
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.onload = () => { largeSeen.add(path); keepFace(image); };
  image.src = posterUrl(path, 780);
}

/** `fade` is given for a large poster that sinks into its page: the colour it sinks through, or null when it is dark. */
export function Poster({ film, size = 342, onSeen, fade }: { film: Film; size?: 342 | 780; onSeen?: () => void; fade?: string | null }) {
  const { meta, looks } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const [loads, setLoads] = useState(0);
  const loaded = (e: Event) => { if (fade === undefined) return; const image = e.currentTarget as HTMLImageElement; keepFace(image); setLoads((n) => n + 1); if (path) tell(path, true); };
  const [arrived, setArrived] = useState<string | null>(null); // the large copy that has arrived
  const [failed, setFailed] = useState(0); // the last size that would not load
  const known = meta[film.id];
  const path = known?.poster;
  // Offline, the small poster from the lists is often there when the large one is not.
  const use = failed ? (failed > 342 ? 342 : null) : size;
  const enough = !!known && !isStale(known);

  // Once the phone is online again, what would not load is tried again.
  useEffect(() => { if (!failed) return; const again = () => setFailed(0); addEventListener('online', again); return () => removeEventListener('online', again); }, [failed]);

  // Ask only about films he has actually scrolled to.
  useEffect(() => {
    if (enough && (!path || isRead(film))) return;
    const watcher = new IntersectionObserver(([seen]) => { if (seen.isIntersecting) { wantMeta(film); wantLooks(film); watcher.disconnect(); } });
    watcher.observe(box.current!);
    return () => watcher.disconnect();
  }, [film.id, enough]);

  return (
    <div class="poster" ref={box}>
      {/* The small copy is often there already, and stands in until the large one is. */}
      {path && use === 780 && <img src={posterUrl(path, 342)} alt="" crossOrigin="anonymous" decoding="sync" onLoad={(e) => { loaded(e); small.add(path); onSeen?.(); }} />}
      {path && use && fade !== undefined && <Sink path={path} fade={fade} loads={loads} empty={isRead(film) ? looks[film.id].place?.empty ?? 0 : 0} stop={isRead(film) ? titleOn(looks[film.id].place?.stop, !known?.own) : null} />}
      {path && use
        ? <img src={posterUrl(path, use)} alt="" class={use === 780 ? (arrived === path || largeSeen.has(path) ? 'large-copy' : 'large-copy coming') : undefined} crossOrigin="anonymous" loading={use === 780 ? 'eager' : 'lazy'} onLoad={(e) => { loaded(e); if (use === 780) { largeSeen.add(path); setArrived(path); } if (use === 342) small.add(path); onSeen?.(); }} onError={() => { setFailed(use); if (use === 342 && fade !== undefined && !came.get(path)) tell(path, false); }} />
        : <span class="voice" aria-hidden="true" style={{ '--longest': Math.max(...film.title.split(/\s+/).map((word) => word.length)) } as CSSProperties}>{printed(film.title)}</span>}
    </div>
  );
}

/** A film's name as it is printed. Letterboxd and TMDB write a straight apostrophe. */
export const printed = (title: string) => title.replaceAll("'", '’');

/** A list of names. One that is too long for its line breaks before the "and". */
export function Names({ text }: { text: string }) {
  const at = text.lastIndexOf(' and ');
  return at < 0 ? <>{text}</> : <>{text.slice(0, at)} <span class="last">{text.slice(at + 1)}</span></>;
}

/** One line about a film, never cut and never wrapped: it gets smaller with its `letters`, which two lines can share. */
export const Facts = ({ text, letters = text.length, children }: { text: string; letters?: number; children?: ComponentChildren }) => <p class="body facts" style={{ '--letters': letters } as CSSProperties}>{children ?? text}</p>;

/** The poster across the top of a film's page, fading into it. */
export function Backdrop({ film }: { film: Film }) {
  const { meta, looks } = useStore();
  const poster = meta[film.id]?.poster, read = looks[film.id]?.poster === poster;
  const [seen, setSeen] = useState(() => !!poster && small.has(poster)), [late, setLate] = useState(seen);
  // Its colours can fail to be read, and then it is shown without them.
  useEffect(() => { const wait = setTimeout(() => setLate(true), 2500); return () => clearTimeout(wait); }, [poster]);
  return poster ? <div data-hold={film.id} class={(seen && read) || late ? 'over' : 'over waiting'}><Poster film={film} size={780} fade={looks[film.id]?.fade ?? null} onSeen={() => setSeen(true)} /></div> : <div class="no-poster" />;
}

/**
 * Large words go before they would reach `end`, and come back the same way: how strong each one is follows from where it is, never from a clock. So none is left standing half hidden, and none appears all at once.
 * One that never comes as high as `end`, even at the very foot of the page, stays whole. `over` is how far before it they begin to go, in px.
 */
export function clear(words: Iterable<HTMLElement>, end: number, over = 48) {
  const more = Math.max(0, document.documentElement.scrollHeight - innerHeight - scrollY);
  const all = [...words], tops = all.map((word) => word.getBoundingClientRect().top), left = tops.map((top) => (top - more >= end ? 1 : Math.max(0, Math.min(1, (top - end) / over))));
  all.forEach((word, i) => { word.style.opacity = left[i] < 1 ? left[i].toFixed(3) : ''; word.classList.toggle('stays-whole', tops[i] - more >= end); });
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

/** A second tap confirms, in place. One that comes at once was meant for the first button, and does nothing. */
export function Confirm({ ask, sure, wide, onYes }: { ask: string; sure: string; wide?: boolean; onYes: () => void }) {
  const [asking, setAsking] = useState(false), since = useRef(0), first = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (asking) { since.current = performance.now(); first.current?.focus({ preventScroll: true }); } }, [asking]);
  if (!asking) return <button class={wide ? 'btn label wide' : 'btn quiet label'} onClick={() => setAsking(true)}>{ask}</button>;
  return (
    <>
      <button class={wide ? 'btn primary label wide' : 'btn label'} ref={first} onClick={() => { if (performance.now() - since.current < 600) return; setAsking(false); onYes(); }}>{sure}</button>
      <button class="btn quiet label" onClick={() => setAsking(false)}>Cancel</button>
    </>
  );
}

const PAGES: Record<string, string> = { '': 'Tonight', films: 'Films', guide: 'Guide', notebook: 'Notebook', settings: 'Settings', glossary: 'Glossary', debate: 'Debate', stories: 'Anecdotes', lineage: 'Lineage', reading: 'Reading', notes: 'Notes' };
/** What a page is called. */
function nameOf(to: string): string {
  const [page, id, part = ''] = partsOf(to), who = page === 'person' ? Number(id) : Number(/^person-(\d+)/.exec(part)?.[1]);
  if (who) return state.people[who]?.name ?? 'the person';
  if (part.startsWith('theme-')) return 'the theme';
  if (page === 'film') return (part in PAGES && part) ? PAGES[part] : PILLARS.includes(part as Pillar) ? pillarName(part as Pillar) : state.library.films.find((f) => f.id === id)?.title ?? 'the film';
  return (page === 'guide' && id && (CHAPTERS.find((c) => c.id === id) ?? PARTS.find((p) => p.id === id))?.name) || PAGES[id ?? page] || PAGES[page] || 'Tonight';
}
/**
 * The way back, at the top of every page under a tab. A ribbon runs in from the edge to an arrow, and to the film's poster once `film` is given
 * and shows, with `name` beside it. It goes to the page this one was opened from, and says so to a screen reader.
 */
/** A touch on what stays at the top of a page that has been moved leads back to its beginning, as at the top of any app. A button, a link, or a field that stands there keeps its own touch. */
export const toTop = (e: { target: EventTarget | null }) => (e.target as Element).closest('a, button, input') || scrollTo({ top: 0, behavior: moving() ? 'smooth' : 'auto' });

export function Top({ film, name, bar }: { film?: Film; name?: string; bar?: Ref<HTMLDivElement> }) {
  const { meta } = useStore(), poster = film && meta[film.id]?.poster;
  return (
    <div class={bar ? 'top clear' : film ? 'top on' : 'top'} ref={bar}>
      <i aria-hidden="true" onClick={toTop} />
      <a class="back" href={`#/${wayUp()}`} aria-label={`Back to ${nameOf(wayUp())}`}>
        <svg viewBox="0 0 11 18" width="11" height="18" aria-hidden="true"><path d="M9 2 2 9l7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
        {poster && <span class="tile"><img src={posterUrl(poster, 342)} alt="" crossOrigin="anonymous" /></span>}
      </a>
      {name && <span class={name.length > 34 ? 'called long longest' : name.length > 13 ? 'called long' : 'called'} aria-hidden="true"><span>{printed(name)}</span></span>}
    </div>
  );
}
