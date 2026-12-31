// Films: every film a band as wide as the screen, under a curtain in their colours.
import type { CSSProperties } from 'preact';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { BEGINS, drawCurtain, drawFace, drawSeam, drawSoften, FOLDS, foldsOf, PRINT, UNKNOWN, type Look } from './art.ts';
import { lookUp, near } from './find.ts';
import { findFilm, listed, listedAs, orderOf, plain, sortWatched, sortWatchlist, standsAs, type Stands, WATCHED_SORTS, turnTo, WATCHLIST_SORTS, type Film } from './library.ts';
import { EACH, EASE_COMES } from './motion.ts';
import { essential, ownLine } from './essential.ts';
import { leadOn, sharedNotes } from './order.ts';
import { atOnce, Glass, filmPath, Poster, printed, shortDay, today, toTop, useOpenTop, wasSeen } from './parts.tsx';
import { allOf, rolesOf } from './people.ts';
import { moving, Picture } from './picture.tsx';
import { forHold, openNew, Stand, useFace } from './person.tsx';
import { Sort } from './sort.tsx';
import { shownWith } from './chosen.ts';
import { isRead, strangerLook, wantAll, wantChoices, wantLook, wantPerson, wantStrangers } from './details.ts';
import { setSort, state, useStore } from './store.ts';
import { posterUrl, searchFilms, type Found, type Someone } from './tmdb.ts';
import { AGAIN } from './way.ts';

// Kept while the app is open, so coming back from a film finds the same list.
let kept = { query: '', list: 'Watchlist', finding: false };
/** The next time Films opens, its search has this in it. */
export const lookFor = (query: string) => { kept = { ...kept, query, finding: true }; };

const WIDE = 390; // every length below is for a screen this wide, and grows with it
const ROW = 6.5; // a poster as wide as that is 585 high, and is measured in 90 rows
const HEADER = 318, STAYS = 184; // the curtain, and how much of it stays at the top

interface Band {
  key: string; title: string; note: string; look?: Look;
  /** The film, when it is on this phone. Otherwise `poster` is what TMDB has. */
  film?: Film; poster?: string | null; found?: Found; packed?: boolean;
  /** In a search, where the reader stands with it. The lists say so by themselves. */
  stands?: Stands;
  /** In a search, whether its own name is why it was found. */
  named?: boolean;
}
interface Placed extends Band { top: number; tall: number; size: number; text: number; bare: boolean }

/** Null when there is none or nothing can be found out, and undefined until that is known. */
const posterOf = ({ id }: Film) => (state.meta[id] ? state.meta[id].poster : state.lost.has(id) ? null : undefined);

/** How many lines a name takes at a size, by the average width of a letter. */
function linesOf(title: string, size: number, room = 318, letter = 0.47): number {
  let lines = 1, at = 0;
  for (const word of title.split(' ')) { const wide = (word.length + 1) * size * letter; if (at && at + wide > room) { lines++; at = 0; } at += wide; }
  return lines;
}
/** Without a poster the name is the picture: as large as its longest word and the `high` of the band allow. */
function cardOf(title: string, high: number, least: number): number {
  const longest = Math.max(...title.split(' ').map((word) => word.length));
  let size = Math.min(132, 350 / (longest * 0.54));
  while (size > least && linesOf(title, size, 366, 0.52) * size * 0.98 > high) size -= 2;
  return Math.max(least, size);
}
/** Where every band lies. A name is set as large as it can be on two lines, and one that is longer takes the lines it needs. */
function lay(bands: Band[], from = 0): Placed[] {
  let top = from;
  return bands.map((band) => {
    const sizes = band.packed ? [46, 40, 34, 28] : [36, 32, 28], size = sizes.find((s) => linesOf(band.title, s) <= 2) ?? sizes.at(-1)!;
    const text = linesOf(band.title, size) * size * 1.02, bare = band.poster === null, place = band.look?.place;
    const zoom = place ? 1 / (1 - place.left - place.right) : 1, tall = Math.round((bare ? 26 : place?.rows ?? 48) * ROW * zoom + 8 + text);
    const placed = { ...band, top, tall, size, text, bare };
    top += tall;
    return placed;
  });
}

const px = (n: number) => `calc(${n.toFixed(2)} * var(--u))`;

/** A ribbon from the end of a band's name to its bead. Only the page knows where the last line ends. */
function Reach({ stands, colour }: { stands: Stands; colour: string }) {
  const reach = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    let here = true;
    const fit = () => {
      const own = reach.current, name = own?.parentElement?.querySelector('.band-name > span');
      if (!here || !own || !name) return;
      const last = [...name.getClientRects()].at(-1)!, box = own.parentElement!.getBoundingClientRect();
      own.style.left = `${last.right - box.left + 12}px`; own.style.top = `${last.top - box.top + last.height / 2 - 10}px`;
    };
    fit();
    void document.fonts.ready.then(fit);
    addEventListener('resize', fit);
    return () => { here = false; removeEventListener('resize', fit); };
  });
  return <span ref={reach} class={`reach ${stands}`.trim()} style={{ '--own': colour } as CSSProperties} aria-hidden="true" />;
}

/** One film. Its poster is there only while the band is `near` the screen. The `topmost` one runs into nothing above it, so it begins in a straight line. */
function BandOf({ band, near, topmost, open }: { band: Placed; near: boolean; topmost: boolean; open: (found: Found) => void }) {
  const { title, note, look, film, poster, found, top, tall, size, text, bare, stands } = band;
  const place = look?.place, zoom = place ? 1 / (1 - place.left - place.right) : 1, from = (place?.from ?? 0) * ROW * zoom, high = 90 * ROW * zoom;
  // It waits a moment for where it is cut, and is then shown from its top.
  const read = bare || (film ? isRead(film) : !!look);
  const [late, setLate] = useState(false);
  useEffect(() => { if (read || !near || !poster) return; const wait = setTimeout(() => setLate(true), 4000); return () => clearTimeout(wait); }, [read, near, poster]);
  // Without a connection it is known almost at once that no poster comes. Then the name takes its place, until one does.
  const path = film ? state.meta[film.id]?.poster : poster;
  const [came, setCame] = useState<string | null>(null), here = !!path && (came === path || wasSeen(path)), [waited, setWaited] = useState(false);
  useEffect(() => { if (here || !near) return; const wait = setTimeout(() => setWaited(true), navigator.onLine ? 4000 : 400); return () => clearTimeout(wait); }, [here, near]);
  const unseen = near && !here && (bare || waited), arrived = () => setCame(path ?? null);
  const name = useRef<HTMLSpanElement>(null), was = useRef(unseen);
  useLayoutEffect(() => { if (was.current !== unseen && moving()) name.current!.animate({ opacity: [0, 1] }, { duration: EACH, easing: EASE_COMES }); was.current = unseen; }, [unseen]);
  // The picture is gone before its lettering begins, and before it ends.
  const ends = Math.min(place?.stop ?? 90, 90) * ROW * zoom - from + BEGINS, room = tall + BEGINS;
  const deep = Math.min(tall * 0.78, 138 + text), full = (text + 52) / deep;
  const shade = [
    `linear-gradient(to top, #0d090a ${px(BEGINS)}, #0d090ae0 ${px(BEGINS + Math.min(0.5, full * 0.55) * deep)}, #0d090a78 ${px(BEGINS + Math.min(0.8, full) * deep)}, transparent ${px(BEGINS + deep)})`,
    ...(ends < room ? [`linear-gradient(transparent ${px(ends - 46)}, #0d090a ${px(ends)})`] : []),
  ].join(', ');
  const box = useRef<HTMLDivElement>(null), extend = !from || !!place?.under;
  const seam = useCallback((g: CanvasRenderingContext2D, W: number, H: number, t: number) => {
    const image = extend ? [...box.current?.querySelectorAll('img') ?? []].filter((i) => i.complete && i.naturalWidth).at(-1) : undefined;
    // Above its first row nothing of the poster shows but that row, so lettering right above it never comes through.
    if (image) {
      const { naturalWidth: w, naturalHeight: h } = image, k = W / WIDE;
      g.drawImage(image, 0, Math.min(h - 3, Math.ceil(((place?.from ?? 0) / 90) * h) + 1), w, 2, -(place?.left ?? 0) * W * zoom, 0, W * zoom, BEGINS * k + 1);
    }
    if (image) drawSoften(g, W);
    drawSeam(g, W, H, t, top);
  }, [top, extend, place, zoom]);
  const inside = (
    <>
      {near && !bare && (
        <span class={(read || late) && !unseen ? 'shown' : 'shown waiting'} style={topmost ? { clipPath: `inset(${px(BEGINS)} 0 0)` } : undefined} ref={box}>
          <span class="put" style={{ left: px(-(place?.left ?? 0) * WIDE * zoom), top: px(BEGINS - from), width: px(WIDE * zoom), height: px(high) }}>
            {film ? <Poster film={film} size={780} onSeen={arrived} /> : <span class="poster">{poster && <img src={posterUrl(poster, 780)} alt="" crossOrigin="anonymous" onLoad={arrived} />}</span>}
          </span>
          <span class="dims" style={{ background: shade }} />
        </span>
      )}
      {near && !topmost && <Picture class="seam" draw={seam} />}
      <span class={unseen ? 'band-name as-card' : 'band-name'} ref={name} style={{ '--size': unseen ? cardOf(title, tall - (note ? 62 : 38) - 14, size) : size } as CSSProperties}><span>{printed(title)}</span>{note && <span class="caption">{note}</span>}{stands && <Stand of={stands} />}</span>
      {near && stands !== undefined && <Reach stands={stands} colour={look?.colours[0] ?? PRINT} />}
    </>
  );
  const how = { class: bare ? 'band bare' : read || late ? 'band' : 'band unread', // grey until something is known
     style: { top: px(top - BEGINS), height: px(room) } };
  return film
    ? <a {...how} data-film={film.id} href={filmPath(film)} onPointerDown={() => void wantLook(film)}>{inside}</a>
    : <button {...how} data-named={forHold({ ...found!, poster })} onClick={() => open(found!)}>{inside}</button>;
}

const FACE = 336, LOW = 14; // how much of a photo as wide as the screen is shown, and how much is left out above it
/** Someone whose whole name was typed or chosen: a band like a film's, with their photo, that leads to their page. */
function PersonBand({ id, name, topmost }: { id: number; name: string; topmost: boolean }) {
  const person = useStore().people[id], { face } = useFace(person?.photo), roles = useMemo(() => (person ? rolesOf(allOf(person, today(), () => false)).slice(0, 3) : []), [person]);
  const size = [46, 40, 34, 28].find((s) => linesOf(name, s) <= 1) ?? 34, text = linesOf(name, size) * size * 1.02 + 22, bare = person && !person.photo, tall = (bare ? 70 : FACE) + text;
  const deep = 84 + text; // the face stays in the light
  return (
    <a class={`band${bare ? ' bare' : ''} someone${topmost ? ' topmost' : ''}`} href={`#/person/${id}`} style={{ height: px(tall) }}>
      {!bare && <>
        <Picture class="face" draw={(g, w) => { if (face) drawFace(g, w, face, LOW); }} />
        <span class="dims" style={{ background: `linear-gradient(to top, var(--ground) ${px(BEGINS)}, #0d090ae0 ${px(BEGINS + 0.4 * deep)}, #0d090a78 ${px(BEGINS + 0.7 * deep)}, transparent ${px(BEGINS + deep)})` }} />
      </>}
      {!topmost && <Picture class="seam" draw={(g, w, h, t) => drawSeam(g, w, h, t, 0)} />}
      <span class="band-name" style={{ '--size': size } as CSSProperties}><span class="leads"><span>{name}</span><i class="reach" style={{ '--own': PRINT } as CSSProperties} /></span><span class="caption">{listed(roles.map((r, i) => (i ? r.toLowerCase() : r)))}{'\u00a0'}</span></span>
    </a>
  );
}

/** The part of the page that is on the screen or near it, in lengths of a screen 390 wide. */
function useNear(): [from: number, to: number] {
  const read = (): [number, number] => {
    const unit = Math.min(innerWidth, 560) / WIDE, step = 300; // it changes in steps, not with every pixel
    return [Math.floor((scrollY / unit - 700) / step) * step, Math.ceil(((scrollY + innerHeight) / unit + 700) / step) * step];
  };
  const [near, setNear] = useState(read);
  useLayoutEffect(() => {
    const follow = () => setNear((was) => { const now = read(); return was[0] === now[0] && was[1] === now[1] ? was : now; });
    addEventListener('scroll', follow, { passive: true }); addEventListener('resize', follow);
    return () => { removeEventListener('scroll', follow); removeEventListener('resize', follow); };
  }, []);
  return near;
}

function Bands({ bands, under, open }: { bands: Band[]; under?: boolean; open: (found: Found) => void }) {
  const placed = useMemo(() => lay(bands), [bands]), box = useRef<HTMLDivElement>(null), near = useNear(), [start, setStart] = useState(HEADER);
  const last = useRef<Placed[]>(placed);
  useLayoutEffect(() => {
    const unit = Math.min(innerWidth, 560) / WIDE, down = box.current!.offsetTop;
    if (Math.abs(down / unit - start) > 40) setStart(down / unit);
    // When a poster above has been read and its band changes, what is being looked at stays where it is.
    const was = last.current, top = (scrollY - down) / unit + STAYS, seen = was.find((b) => b.top + b.tall > top), now = seen && placed.find((b) => b.key === seen.key);
    last.current = placed;
    if (was !== placed && seen && now && scrollY > 0 && was.length === placed.length && was.every((b, i) => b.key === placed[i].key) && now.top !== seen.top) scrollBy(0, (now.top - seen.top) * unit);
  }, [placed]);
  const end = placed.at(-1);
  return (
    <div class={under ? 'bands' : 'bands topmost'} ref={box} style={{ height: px(end ? end.top + end.tall : 0) }}>
      {placed.map((band, i) => <BandOf key={band.key} band={band} topmost={!i && !under} open={open} near={start + band.top + band.tall > near[0] && start + band.top < near[1]} />)}
    </div>
  );
}

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** The curtain. It is drawn up while searching, and its folds go over slowly into the colours of the films now shown. */
function Curtain({ films, up }: { films: string[][]; up: boolean }) {
  const goal = foldsOf(films), at = useRef<{ dyes: number[][]; lift: number } | null>(null), key = goal.join();
  const draw = useCallback((g: CanvasRenderingContext2D, W: number, H: number, t: number) => {
    const now = (at.current ??= { dyes: goal.map(channels), lift: up ? 1 : 0 }), ease = moving() ? 0.08 : 1;
    now.lift += ((up ? 1 : 0) - now.lift) * ease;
    now.dyes = now.dyes.map((dye, i) => { const to = channels(goal[i]); return dye.map((v, c) => v + (to[c] - v) * ease); });
    drawCurtain(g, W, H, t, now.dyes.map((dye) => `rgb(${dye.map(Math.round)})`), now.lift);
  }, [key, up]);
  return <Picture class="curtain" draw={draw} />;
}

/** The order before anyone sorts. It is settled when the page is opened at its top, and again only when the list changes, so films never move under a finger. */
let settled: { films: string; known: string; order: Film[] } | undefined;
function useLeads(films: Film[], on: boolean): Film[] {
  const { packs } = useStore(), fresh = useRef(true);
  return useMemo(() => {
    if (!on) return [];
    const same = films.map((f) => f.id).join('\n'), known = () => films.map((f) => (state.meta[f.id] ? 1 : 0) + (state.looks[f.id] ? 1 : 0)).join('');
    const opened = fresh.current && !left;
    fresh.current = false;
    if (!settled || settled.films !== same || (opened && settled.known !== known())) settled = { films: same, known: known(), order: leadOn(films, state.meta, (f) => state.looks[f.id]?.colours, (f) => packs.has(f.id) && (f.id in state.requested || !!listedAs(state.library, f))) };
    const now = new Map(films.map((f) => [f.id, f]));
    return settled.order.map((f) => now.get(f.id)!);
  }, [films, on, packs]);
}
let left = 0; // how far down the page was when it was left

export function Library() {
  const { library, packs, sorted, meta, looks, lost, requested } = useStore();
  const [{ query, list, finding }, setView] = useState(kept);
  const view = (next: Partial<typeof kept>) => { kept = { ...kept, ...next }; setView(kept); };
  const field = useRef<HTMLInputElement>(null), stays = useRef<HTMLElement>(null);
  useOpenTop();
  const leave = () => view({ query: '', finding: false });
  // Touching Films in the bar while already here leaves the search.
  useEffect(() => { addEventListener(AGAIN, leave); return () => removeEventListener(AGAIN, leave); }, []);
  useEffect(() => { const keep = () => { if (stays.current?.isConnected) left = scrollY; }; addEventListener('scroll', keep, { passive: true }); return () => removeEventListener('scroll', keep); }, []);
  const open = useRef(true);
  useEffect(() => () => { open.current = false; }, []);
  useEffect(() => { const waiting = sortWatchlist(library, packs, '', requested), seen = sortWatched(library, sorted.Watched ?? '').map((s) => s.film); void wantAll([...waiting.slice(0, FOLDS), ...seen.slice(0, FOLDS), ...waiting, ...library.films], () => open.current); }, [library]);

  const watched = list === 'Watched', sorts = watched ? WATCHED_SORTS : WATCHLIST_SORTS, sort = sorted[list] ?? '', chosen = orderOf(sorts, sort), leads = !watched && !chosen.by;
  const order = watched && !chosen.by ? { by: Object.keys(sorts)[0], back: false } : chosen;
  const films = useMemo(() => (watched ? [] : sortWatchlist(library, packs, sort, requested)), [library, packs, sort, watched, requested]), led = useLeads(films, leads);
  const bandOf = (film: Film, notes: (string | number | null | undefined | false)[]): Band =>
    ({ key: film.id, title: film.title, film, look: looks[film.id], poster: posterOf(film), packed: packs.has(film.id), note: notes.filter(Boolean).join(', ') });
  const shown = useMemo(() => {
    // Who two neighbours share is said in every order, and as soon as it is known. A film that shares nobody has a line of its own.
    const seen = watched ? sortWatched(library, sort) : [], listed = watched ? seen.map((s) => s.film) : leads ? led : films, notes = sharedNotes(listed, meta).map((note, i) => note ?? ownLine(listed[i], meta[listed[i].id]));
    if (watched) return seen.map(({ film, date, rating }, i) => bandOf(film, [rating !== null && `${rating}/5`, date ? shortDay(date) : film.year, notes[i]]));
    return listed.map((film, i) => bandOf(film, [film.year, packs.has(film.id) && 'pack ready', notes[i]]));
  }, [library, packs, meta, looks, lost, sort, watched, films, led]);

  const searching = finding && !!plain(query);
  const { hits, people } = useMemo(() => (searching ? lookUp(library.films, meta, query, (film) => !!listedAs(library, film)) : { hits: [], people: [] }), [library, meta, query, searching]);
  const found = useMemo(() => hits.map(({ film, why }) => ({ ...bandOf(film, why ? [why] : [film.year, packs.has(film.id) && 'pack ready', ownLine(film, meta[film.id])]), stands: standsAs(library, film), named: !why })), [library, hits, packs, meta, looks, lost]);
  const now = searching && found.length ? found : shown, dyes = now.slice(0, FOLDS).map((b) => b.look?.colours ?? UNKNOWN.colours);

  /** Back up to where the row with the lists has just come to stand. */
  const settle = () => { const down = finding ? 0 : (HEADER - STAYS) * (stays.current!.offsetWidth / WIDE); if (scrollY > down) scrollTo(0, down); };
  // As in any app of the phone, the keyboard goes once the results are scrolled.
  const from = useRef(0), typing = () => document.activeElement === field.current;
  return (
    <div class={`library${finding ? ' finds' : ''}${moving() ? ' draws' : ''}`} onTouchStart={(e) => { from.current = e.touches[0].clientY; }} onTouchMove={(e) => { if (finding && typing() && Math.abs(e.touches[0].clientY - from.current) > 10) field.current!.blur(); }}>
      <header class="stays" ref={stays} onClick={toTop}>
        <Curtain films={dyes} up={finding} />
        <h1>Films</h1>
        {finding ? (
          <div class="two">
            <input ref={field} type="search" placeholder="A film, actor, or director" aria-label="Find a film, an actor, or a director" autocomplete="off" autocorrect="off" spellcheck={false}
              enterkeyhint="search" value={query} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} onInput={(e) => { view({ query: e.currentTarget.value }); settle(); }} />
            <button class="cross" aria-label="Leave the search" onClick={leave}><svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" /></svg></button>
          </div>
        ) : (
          <div class="two">
            {['Watchlist', 'Watched'].map((name) => <button key={name} aria-pressed={name === list} onClick={() => { view({ list: name }); settle(); }}>{name}</button>)}
            {shown.length > 1 && <Sort key={list} sorts={sorts} order={order} sorted={!!chosen.by && (order.back || order.by !== 'Date')} choose={(name) => { setSort(list, turnTo(sorts, order, name)); settle(); }} />}
            <button class="find" aria-label="Find a film, an actor, or a director" onClick={() => { atOnce(() => view({ finding: true })); field.current?.focus({ preventScroll: true }); scrollTo(0, 0); }}><Glass /></button>
          </div>
        )}
        {finding && <i class="rule" />}
      </header>
      {searching ? <Results key="results" query={query.trim()} here={found} people={people} open={openNew} /> : (
        <>
          <Bands key={list + sort} bands={shown} open={openNew} />
          {!shown.length && (watched
            ? <p class="body soft">Films you finish appear here.</p>
            : <p class="body soft">Find a film to start your watchlist, or <a href="#/settings">bring yours from Letterboxd</a>.</p>)}
        </>
      )}
    </div>
  );
}

// The last answer is kept, so coming back from a film shows the same results at once.
let answer: { query: string; films: Found[]; people: Someone[] } = { query: '', films: [], people: [] };

/** What was found on this phone, and under it what TMDB has. What is found on the phone is there at once, and nothing that comes later moves it. Someone's name brings all of their films. A film joins the library only when it is opened. */
function Results({ query, here, people, open }: { query: string; here: Band[]; people: string[]; open: (found: Found) => void }) {
  const { library, meta, looks, packs, people: known } = useStore();
  const [, redraw] = useState(0);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    setProblem('');
    if (answer.query === query) return;
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const more = await searchFilms(query);
        if (!current) return;
        answer = { query, ...more };
        redraw((n) => n + 1);
      } catch {
        if (current) setProblem('TMDB could not be reached, so only films on your phone are shown.');
      }
    }, 300);
    return () => { current = false; clearTimeout(timer); };
  }, [query]);

  // Someone in a film on this phone is known before TMDB has answered: by their whole name, or as the only one who fits when no film has such a name.
  const only = people.length === 1 && plain(query).length > 2 && !here.some((b) => b.named) ? people[0] : query;
  const ours = useMemo(() => { for (const about of Object.values(meta)) for (const [name, id] of Object.entries(about?.ids ?? {})) if (plain(name) === plain(only)) return { id, name }; return undefined; }, [meta, only]);
  const answered = answer.query === query, fits = (name: string) => plain(name) === plain(query) || ((!here.length || plain(query).includes(' ')) && near(query, name) === 0);
  const someone = ours ?? (answered ? answer.people.find((p) => plain(p.name) === plain(query)) ?? answer.people.find((p) => fits(p.name)) : undefined), person = someone && known[someone.id];
  useEffect(() => { if (someone) void wantPerson(someone.id); }, [someone?.id]);
  const more = useMemo((): Band[] => {
    if (!answered) return [];
    const theirs = person ? allOf(person, today(), (f) => !!findFilm(library.films, f)) : [];
    const all: (Found & { why?: string })[] = [...theirs.map((c) => ({ tmdbId: c.tmdbId, title: c.title, year: c.year, released: c.released, poster: shownWith(c), why: c.called?.join(', ') })), ...(person ? [] : answer.films.map((f) => ({ ...f, poster: shownWith(f) })))];
    const done = new Set(here.map((b) => b.key)), numbers = new Set<number>();
    return all.flatMap((found): Band[] => {
      const film = findFilm(library.films, found);
      if (numbers.has(found.tmdbId) || (film && done.has(film.id))) return [];
      numbers.add(found.tmdbId);
      const note = [found.year, found.why?.toLowerCase() ?? (film ? ownLine(film, meta[film.id]) : essential(found.tmdbId))].filter(Boolean).join(', ');
      return [film ? { key: film.id, title: film.title, film, look: looks[film.id], poster: posterOf(film), packed: packs.has(film.id), note, stands: standsAs(library, film) }
        : { key: `tmdb-${found.tmdbId}`, title: found.title, found: { tmdbId: found.tmdbId, title: found.title, year: found.year, released: found.released, poster: found.poster }, poster: found.poster, look: strangerLook(found.poster), note, stands: '' }];
    });
  }, [answered, person, here, library, looks, meta, packs, ...answer.films.map((f) => strangerLook(shownWith(f))), strangersRead(person?.films)]);
  // The best poster of each is chosen, from the top, once the typing has stopped.
  const strange = more.flatMap((b) => b.found ?? []), which = strange.map((f) => f.tmdbId).join();
  useEffect(() => {
    if (!which) return;
    let current = true;
    const wait = setTimeout(() => void wantChoices(strange, () => current), 400);
    return () => { current = false; clearTimeout(wait); };
  }, [which]);
  // Where their posters are cut is found out one after another, from the top.
  const unread = more.filter((b) => !b.film && b.poster && !b.look).map((b) => b.poster!).slice(0, 24).join();
  useEffect(() => {
    if (!unread) return;
    let current = true;
    void wantStrangers(unread.split(','), () => current);
    return () => { current = false; };
  }, [unread]);

  const theirs = someone && <PersonBand key={someone.id} id={someone.id} name={someone.name} topmost={!!ours || !here.length} />;
  return (
    <>
      {ours && theirs}
      <Bands key="here" under={!!ours} bands={here} open={open} />
      {!ours && theirs}
      {more.length > 0 && <>{here.length > 0 && <h2 class="heading beyond">More films</h2>}<Bands key="more" under={here.length > 0 || !!someone} bands={more} open={open} /></>}
      {problem ? <p class="body soft" role="status">{problem}</p> : !answered ? <p class="body soft" role="status">Searching all films</p>
        : !here.length && !more.length && !someone && <p class="body soft" role="status">Nothing by that name.</p>}
    </>
  );
}
/** Changes when the poster of one of these has been read. */
const strangersRead = (films: { tmdbId: number; poster: string | null }[] = []) => films.filter((f) => strangerLook(shownWith(f))).length;
