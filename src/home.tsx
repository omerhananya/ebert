// Films: every film a band as wide as the screen, under a curtain in their colours.
import type { CSSProperties } from 'preact';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { BEGINS, drawCurtain, drawSeam, drawSoften, FOLDS, foldsOf, UNKNOWN, type Look } from './art.ts';
import { lookUp } from './find.ts';
import { findFilm, listedAs, orderOf, plain, sortWatched, sortWatchlist, WATCHED_SORTS, turnTo, WATCHLIST_SORTS, type Film, type Sorts } from './library.ts';
import { leadOn, sharedNotes } from './order.ts';
import { Glass, day, filmPath, Poster, today, useOpenTop } from './parts.tsx';
import { allOf } from './people.ts';
import { moving, Picture } from './picture.tsx';
import { openNew } from './person.tsx';
import { isRead, setSort, state, strangerLook, useStore, wantAll, wantLook, wantPerson, wantStrangers } from './store.ts';
import { posterUrl, searchFilms, type Found, type Someone } from './tmdb.ts';
import { AGAIN, go } from './way.ts';

// Kept while the app is open, so coming back from a film finds the same list.
let kept = { query: '', list: 'Watchlist', finding: false };
/** The next time Films opens, its search has this in it. */
export const lookFor = (query: string) => { kept = { ...kept, query, finding: true }; };

/** The order of the list. The other choices unfold under it, in the app's own style. */
function Sort({ sorts, order: { by, back }, sorted, choose }: { sorts: Sorts; order: { by: string; back: boolean }; /** Whether it is another order than the list's own. */ sorted: boolean; choose: (name: string) => void }) {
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
  // On a short screen the menu moves up as far as it must to end above the bar.
  const menu = useRef<HTMLDivElement>(null), beneath = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const foot = box.current!.getBoundingClientRect().top + 48 + menu.current!.offsetHeight, bar = document.querySelector('.tabs')?.getBoundingClientRect().top ?? innerHeight;
    menu.current!.style.marginTop = `${Math.min(0, bar - 8 - foot)}px`;
  }, [open]);
  // A finger can slide over the choices, or from the button straight into them. Lifting it chooses.
  const glide = useRef<HTMLSpanElement>(null), under = useRef<HTMLElement | null>(null), down = useRef([0, 0]); // where the finger came down: a slip of a few pixels chooses nothing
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
  // It stays open, so that a second touch can turn the order around.
  const pick = (name: string) => { choose(name); under.current = null; if (glide.current) glide.current.style.opacity = '0'; };
  const says = (name: string) => sorts[name]?.[back ? 1 : 0];
  const byKey = (e: MouseEvent) => e.detail === 0; // a touch has already been handled when its click arrives
  return (
    <div class="sort" ref={box} onPointerDown={(e) => { under.current = null; if (e.target === beneath.current) return; down.current = [e.clientX, e.clientY]; if (button.current!.contains(e.target as Node)) setOpen(!open); else over(e); }}
      onPointerMove={(e) => { if (open && e.target !== beneath.current && (under.current || Math.hypot(e.clientX - down.current[0], e.clientY - down.current[1]) > 10)) over(e); }}
      onPointerUp={() => { const name = under.current?.dataset.name; if (open && name) pick(name); }}
      onPointerCancel={() => { under.current = null; if (glide.current) glide.current.style.opacity = '0'; }}>
      <button ref={button} aria-haspopup="menu" aria-expanded={open} class={sorted ? 'sorted' : undefined} aria-label={by ? `Sort by: ${[by, says(by)].filter(Boolean).join(', ')}` : 'Sort'} onClick={(e) => { if (byKey(e)) setOpen(!open); }}>
        <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M3.5 7h10M3.5 12h7M3.5 17h4M17.5 6v12M14 14.5l3.5 3.5 3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
      {/* A touch beside the menu closes it, and opens nothing. */}
      {open && <i class="beneath" ref={beneath} onClick={() => setOpen(false)} onPointerCancel={() => setOpen(false)} />}
      {open && (
        <div class={moving() ? 'choices unfolds' : 'choices'} ref={menu} role="menu" aria-label="Sort by">
          <span class="glide" ref={glide} />
          {Object.keys(sorts).map((name) => (
            <button key={name} data-name={name} role="menuitemradio" aria-checked={name === by} aria-label={name === by && says(name) ? `${name}, ${says(name)}` : name} onClick={(e) => { if (byKey(e)) pick(name); }}>
              <small>{name === by && says(name)}</small>{name}
              <svg viewBox="0 0 12 16" width="12" height="16" aria-hidden="true">{name === by && sorts[name] && <path class={back ? 'upward' : undefined} d="M6 2v12M1.5 9.5L6 14l4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />}</svg>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const WIDE = 390; // every length below is for a screen this wide, and grows with it
const ROW = 6.5; // a poster as wide as that is 585 high, and is measured in 90 rows
const HEADER = 318, STAYS = 184; // the curtain, and how much of it stays at the top

interface Band {
  key: string; title: string; note: string; look?: Look;
  /** The film, when it is on this phone. Otherwise `poster` is what TMDB has. */
  film?: Film; poster?: string | null; found?: Found; packed?: boolean;
}
interface Placed extends Band { top: number; tall: number; size: number; text: number; bare: boolean }

/** Null when there is none or nothing can be found out, and undefined until that is known. */
const posterOf = ({ id }: Film) => (state.meta[id] ? state.meta[id].poster : state.lost.has(id) ? null : undefined);

/** How many lines a name takes at a size, by the average width of a letter. */
function linesOf(title: string, size: number): number {
  let lines = 1, at = 0;
  for (const word of title.split(' ')) { const wide = (word.length + 1) * size * 0.47; if (at && at + wide > 318) { lines++; at = 0; } at += wide; }
  return lines;
}
/** Where every band lies. A name is set as large as it can be on two lines, and one that is longer takes the lines it needs. */
function lay(bands: Band[], from = 0): Placed[] {
  let top = from;
  return bands.map((band) => {
    const sizes = band.packed ? [46, 40, 34, 28] : [36, 32, 28], size = sizes.find((s) => linesOf(band.title, s) <= 2) ?? sizes.at(-1)!;
    const text = linesOf(band.title, size) * size * 1.02, bare = band.poster === null, place = band.look?.place;
    const zoom = place ? 1 / (1 - place.left - place.right) : 1, tall = Math.round((bare ? 16 : place?.rows ?? 48) * ROW * zoom + 8 + text);
    const placed = { ...band, top, tall, size, text, bare };
    top += tall;
    return placed;
  });
}

const px = (n: number) => `calc(${n.toFixed(2)} * var(--u))`;

/** One film. Its poster is there only while the band is `near` the screen. */
function BandOf({ band, near, open }: { band: Placed; near: boolean; open: (found: Found) => void }) {
  const { title, note, look, film, poster, found, top, tall, size, text, bare } = band;
  const place = look?.place, zoom = place ? 1 / (1 - place.left - place.right) : 1, from = (place?.from ?? 0) * ROW * zoom, high = 90 * ROW * zoom;
  // It waits a moment for where it is cut, and is then shown from its top.
  const read = bare || (film ? isRead(film) : !!look);
  const [late, setLate] = useState(false);
  useEffect(() => { if (read || !near || !poster) return; const wait = setTimeout(() => setLate(true), 4000); return () => clearTimeout(wait); }, [read, near, poster]);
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
        <span class={read || late ? 'shown' : 'shown waiting'} ref={box}>
          <span class="put" style={{ left: px(-(place?.left ?? 0) * WIDE * zoom), top: px(BEGINS - from), width: px(WIDE * zoom), height: px(high) }}>
            {film ? <Poster film={film} size={780} /> : <span class="poster">{poster && <img src={posterUrl(poster, 780)} alt="" crossOrigin="anonymous" />}</span>}
          </span>
          <span class="dims" style={{ background: shade }} />
        </span>
      )}
      {near && <Picture class="seam" draw={seam} />}
      <span class="band-name" style={{ '--size': size } as CSSProperties}>{title}{note && <span class="caption">{note}</span>}</span>
    </>
  );
  const how = { class: bare ? 'band bare' : read || late ? 'band' : 'band unread', // grey until something is known
     style: { top: px(top - BEGINS), height: px(room) } };
  return film
    ? <a {...how} data-film={film.id} href={filmPath(film)} onPointerDown={() => void wantLook(film)}>{inside}</a>
    : <button {...how} onClick={() => open(found!)}>{inside}</button>;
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

function Bands({ bands, open }: { bands: Band[]; open: (found: Found) => void }) {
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
    <div class="bands" ref={box} style={{ height: px(end ? end.top + end.tall : 0) }}>
      {placed.map((band) => <BandOf key={band.key} band={band} open={open} near={start + band.top + band.tall > near[0] && start + band.top < near[1]} />)}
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
  useEffect(() => { void wantAll([...sortWatchlist(library, packs, '', requested), ...library.films], () => open.current); }, [library]);

  const watched = list === 'Watched', sorts = watched ? WATCHED_SORTS : WATCHLIST_SORTS, sort = sorted[list] ?? '', chosen = orderOf(sorts, sort), leads = !watched && !chosen.by;
  const order = watched && !chosen.by ? { by: Object.keys(sorts)[0], back: false } : chosen;
  const films = useMemo(() => (watched ? [] : sortWatchlist(library, packs, sort, requested)), [library, packs, sort, watched, requested]), led = useLeads(films, leads);
  const bandOf = (film: Film, notes: (string | number | null | undefined | false)[]): Band =>
    ({ key: film.id, title: film.title, film, look: looks[film.id], poster: posterOf(film), packed: packs.has(film.id), note: notes.filter(Boolean).join(', ') });
  const shown = useMemo(() => {
    // Who two neighbours share is said in every order, and as soon as it is known.
    const seen = watched ? sortWatched(library, sort) : [], listed = watched ? seen.map((s) => s.film) : leads ? led : films, notes = sharedNotes(listed, meta);
    if (watched) return seen.map(({ film, date, rating }, i) => bandOf(film, [date ? day(date) : film.year, rating !== null && `${rating}/5`, notes[i]]));
    return listed.map((film, i) => bandOf(film, [film.year, packs.has(film.id) && 'pack ready', notes[i]]));
  }, [library, packs, meta, looks, lost, sort, watched, films, led]);

  const searching = finding && !!plain(query);
  const { hits, people } = useMemo(() => (searching ? lookUp(library.films, meta, query) : { hits: [], people: [] }), [library, meta, query, searching]);
  const found = useMemo(() => hits.map(({ film, why }) => bandOf(film, why ? [why] : [film.year, packs.has(film.id) && 'pack ready'])), [hits, packs, meta, looks, lost]);
  const now = searching && found.length ? found : shown, dyes = now.slice(0, FOLDS).map((b) => b.look?.colours ?? UNKNOWN.colours);

  /** Back up to where the row with the lists has just come to stand. */
  const settle = () => { const down = (HEADER - STAYS) * (stays.current!.offsetWidth / WIDE); if (scrollY > down) scrollTo(0, down); };
  return (
    <div class="library">
      <header class="stays" ref={stays}>
        <Curtain films={dyes} up={finding} />
        <h1>Films</h1>
        {finding ? (
          <div class="two">
            <input ref={field} type="search" placeholder="A film, actor, or director" aria-label="Find a film, an actor, or a director" autocomplete="off" autocorrect="off" spellcheck={false}
              value={query} onInput={(e) => { view({ query: e.currentTarget.value }); settle(); }} />
            <button class="cross" aria-label="Leave the search" onClick={leave}><svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" /></svg></button>
            <i class="rule" />
          </div>
        ) : (
          <div class="two">
            {['Watchlist', 'Watched'].map((name) => <button key={name} aria-pressed={name === list} onClick={() => { view({ list: name }); settle(); }}>{name}</button>)}
            {shown.length > 1 && <Sort key={list} sorts={sorts} order={order} sorted={!!chosen.by && (order.back || order.by !== 'Date')} choose={(name) => { setSort(list, turnTo(sorts, order, name)); settle(); }} />}
            <button class="find" aria-label="Find a film, an actor, or a director" onClick={() => { view({ finding: true }); scrollTo(0, 0); requestAnimationFrame(() => field.current?.focus({ preventScroll: true })); }}><Glass /></button>
          </div>
        )}
      </header>
      {searching ? <Results key="results" query={query.trim()} here={found} people={people} open={openNew} choose={(name) => view({ query: name })} /> : (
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

/** What was found on this phone, and under it what TMDB has. Someone's whole name brings all of their films. A film joins the library only when it is opened. */
function Results({ query, here, people, open, choose }: { query: string; here: Band[]; people: string[]; open: (found: Found) => void; choose: (name: string) => void }) {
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

  const answered = answer.query === query, someone = answered ? answer.people.find((p) => plain(p.name) === plain(query)) : undefined, person = someone && known[someone.id];
  useEffect(() => { if (someone) void wantPerson(someone.id); }, [someone?.id]);
  const more = useMemo((): Band[] => {
    if (!answered) return [];
    const theirs = person ? allOf(person, today(), (f) => !!findFilm(library.films, f)) : [];
    const all: (Found & { why?: string })[] = [...theirs.map((c) => ({ tmdbId: c.tmdbId, title: c.title, year: c.year, poster: c.poster, why: c.called?.join(', ') })), ...(person ? [] : answer.films)];
    const done = new Set(here.map((b) => b.key)), numbers = new Set<number>();
    return all.flatMap((found): Band[] => {
      const film = findFilm(library.films, found);
      if (numbers.has(found.tmdbId) || (film && done.has(film.id))) return [];
      numbers.add(found.tmdbId);
      const note = [found.year, found.why?.toLowerCase()].filter(Boolean).join(', ');
      return [film ? { key: film.id, title: film.title, film, look: looks[film.id], poster: posterOf(film), packed: packs.has(film.id), note }
        : { key: `tmdb-${found.tmdbId}`, title: found.title, found: { tmdbId: found.tmdbId, title: found.title, year: found.year, poster: found.poster }, poster: found.poster, look: strangerLook(found.poster), note }];
    });
  }, [answered, person, here, library, looks, meta, packs, ...answer.films.map((f) => strangerLook(f.poster)), strangersRead(person?.films)]);
  // Where their posters are cut is found out one after another, from the top.
  const unread = more.filter((b) => !b.film && b.poster && !b.look).map((b) => b.poster!).slice(0, 24).join();
  useEffect(() => {
    if (!unread) return;
    let current = true;
    void wantStrangers(unread.split(','), () => current);
    return () => { current = false; };
  }, [unread]);

  const names = [...new Map([...people.map((name) => ({ name, known: [] as string[] })), ...(answered ? answer.people : [])].filter((p) => plain(p.name) !== plain(query)).reverse().map((p) => [plain(p.name), p])).values()].reverse().slice(0, 4);
  return (
    <>
      <div class="persons">
        {names.map((p) => (
          <button key={p.name} onClick={() => choose(p.name)}><span class="heading">{p.name}{p.known.length > 0 && <span class="caption soft">{p.known.join(', ')}</span>}</span><i class="reach-of" /><i class="ring" /></button>
        ))}
      </div>
      <Bands key="here" bands={here} open={open} />
      {more.length > 0 && <>{here.length > 0 && <h2 class="heading beyond">More films</h2>}<Bands key="more" bands={more} open={open} /></>}
      {problem ? <p class="body soft" role="status">{problem}</p> : !answered ? <p class="body soft" role="status">Searching all films</p>
        : !here.length && !more.length && !names.length && <p class="body soft" role="status">Nothing by that name.</p>}
    </>
  );
}
/** Changes when the poster of one of these has been read. */
const strangersRead = (films: { poster: string | null }[] = []) => films.filter((f) => strangerLook(f.poster)).length;
