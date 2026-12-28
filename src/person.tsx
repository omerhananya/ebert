// The page of someone who made a film: the picture of their work with their photo in it, and their films in order.
import { Fragment, type ComponentChildren, type CSSProperties } from 'preact';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { drawPerson, mix, PERSON, PRINT, UNKNOWN } from './art.ts';
import { addFilm, findFilm, listed, standsAs, type Film, type Stands } from './library.ts';
import { sourcesFor, type Pack, type Pillar } from './pack.ts';
import { type Credit, allOf, around, calledOn, lineageOf, linked, mainWork, makers, personPage, relatives, seriesOf, rolesOf, twoLines, writesToo, type Work } from './people.ts';
import { directorOf, filmPath, Names, tint, today, Top, useOpenTop, toTop } from './parts.tsx';
import { moving, Picture } from './picture.tsx';
import { loadPhoto, readyPhoto, wantChoices, wantPeople, wantPerson, wantShades, shownAs } from './details.ts';
import { edit, state, useStore } from './store.ts';
import { shownWith } from './chosen.ts';
import { posterUrl, type Meta } from './tmdb.ts';
import { go } from './way.ts';

const AHEAD = 6;
const bestKnown = (films: Credit[]) => [...films].sort((a, b) => b.votes - a.votes);

/** A line that names people, each of them a way to their page. */
export function Credits({ film, text, work }: { film: Film; text: string; work: Work }) {
  const { meta } = useStore();
  const people = makers(meta[film.id], work), named = people.filter((p) => text.includes(p.name)).map((p) => p.id).join();
  // Their pages are made ready once this one has settled.
  useEffect(() => {
    if (!named) return;
    let here = true;
    const ids = named.split(',').map(Number);
    // So are the posters of what each of them is best known for, which are the likeliest to be opened next.
    const wait = setTimeout(() => void wantPeople(ids, () => here).then(() => wantChoices(ids.flatMap((id) => bestKnown(state.people[id] ? allOf(state.people[id], today(), () => false) : []).slice(0, AHEAD)), () => here)), 700);
    return () => { here = false; clearTimeout(wait); };
  }, [named]);
  if (!people.length) return <Names text={text} />;
  const show = (line: string) => linked(line, people).map((part) => typeof part === 'string' ? part
    : <a class="who" key={part.id} data-part={personPage(part.id, work)} href={filmPath(film, personPage(part.id, work))}>{part.name}</a>);
  // As in Names, a line that is too long breaks before the "and".
  const at = text.lastIndexOf(' and ');
  return at < 0 ? <>{show(text)}</> : <>{show(text.slice(0, at))} <span class="last">{show(text.slice(at + 1))}</span></>;
}

const list = (names: string[], most = 2) => listed([...new Set(names)].slice(0, most));

/** Who made each part of the film, as far as TMDB says. */
export function creditsOf(film: Film, meta: Meta | undefined): Record<Pillar | 'editing', string> {
  const by = (...jobs: string[]) => { const found = meta?.crew.filter((c) => jobs.includes(c.job)).map((c) => c.name) ?? []; return found.length ? list(found) : ''; };
  const line = (words: string, names: string) => (names ? `${words} ${names}` : '');
  return {
    story: line('Written by', by('Screenplay', 'Writer')) || line('Directed by', by('Director') || (directorOf(film) ?? '')),
    acting: line('Starring', meta?.cast?.length ? list(meta.cast, 3) : ''),
    staging: line('Designed by', by('Production Design', 'Production Designer')) || line('Art direction by', by('Art Direction')) || line('Sets by', by('Set Decoration')),
    camera: line('Shot by', by('Director of Photography')),
    editing: line('Edited by', by('Editor')),
    sound: line('Scored by', by('Original Music Composer')) || line('Sound design by', by('Sound Designer')) || line('Sound edited by', by('Supervising Sound Editor')) || line('Sound mixed by', by('Sound Re-Recording Mixer', 'Production Sound Mixer')),
  };
}

/** The credits of one pillar, those there are. Whoever edited the film stands with the camera, since cutting is part of that pillar. */
export const creditedFor = (pillar: Pillar, credits: Record<Pillar | 'editing', string>) => (pillar === 'camera' ? ['camera', 'editing'] as const : [pillar]).filter((work) => credits[work]);

/** On a pillar's page, who made that part of the film. */
export function MadeBy({ film, pillar }: { film: Film; pillar: Pillar }) {
  const { meta } = useStore(), credits = creditsOf(film, meta[film.id]);
  const lines = creditedFor(pillar, credits);
  if (!lines.length) return null;
  return <div class="made-by">{lines.map((work) => <p key={work} class="body soft"><Credits film={film} text={credits[work]} work={workOf(work, credits[work])} /></p>)}</div>;
}
/** Without a writer, the director stands for the story. */
export const workOf = (work: Pillar | 'editing', credit: string): Work => (work === 'story' && credit.startsWith('Directed') ? 'directing' : work);

const PINNED = 72, LARGEST = 78; // where the name stops under the clock, and the size of a short name
const ONE_LINE = 0.75; // how small a name may get, against a short one, to stay on one line
const GONE = 240; // how far the page moves while the photo leaves

/** The photo, once it can be drawn. */
export function useFace(photo: string | null | undefined): { face: HTMLImageElement | null; failed: boolean } {
  const [face, setFace] = useState<HTMLImageElement | null>(() => (photo && readyPhoto(photo)) || null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
    setFace((photo && readyPhoto(photo)) || null);
    if (!photo) return;
    let current = true;
    const show = (image: HTMLImageElement) => { if (current) setFace(image); };
    // The small copy is there first, and the sharp one takes its place. Without either the picture is simply whole.
    const small = readyPhoto(photo) ? Promise.resolve() : loadPhoto(photo, 342).then(show, () => {});
    void small.then(() => (current ? loadPhoto(photo, 780).then(show) : undefined)).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [photo]);
  return { face, failed };
}

/** `film` is the one whose credits led here. Without it, someone was found in the search. */
export function PersonPage({ film, id, work }: { film?: Film; id: number; work: Work }) {
  const { meta, people } = useStore();
  const person = people[id], details = film && meta[film.id];
  const name = person?.name ?? Object.entries(details?.ids ?? {}).find(([, n]) => n === id)?.[0] ?? '';
  const [reached, setReached] = useState<boolean | null>(null);
  useOpenTop();
  useEffect(() => { let current = true; void wantPerson(id).then((ok) => { if (current) setReached(ok); }); return () => { current = false; }; }, [id]);

  const onPhone = useOnPhone(film);
  const films = useMemo(() => (person ? allOf(person, today(), (f) => !!onPhone(f)) : []), [person, onPhone]);
  const rows = useRows(films, onPhone);
  useEffect(() => { let here = true; void wantChoices(bestKnown(films), () => here); return () => { here = false; }; }, [films]);

  const here = film ? rows.findIndex((r) => r.known === film) : rows.reduce((best, r, i) => (r.credit.votes > (rows[best]?.credit.votes ?? -1) ? i : best), 0), shown = around(rows, Math.max(0, here));
  const colours = shown.length ? shown.map((r) => r.colour) : [null];
  const { face, failed } = useFace(person?.photo), onThis = film ? calledOn(details, name, work) : '', roles = useMemo(() => rolesOf(films), [films]);
  // The picture is theirs, not the credit's. It waits for what they are known for, so that it never changes to another one.
  const settled = person?.known !== undefined || reached !== null, main = settled ? (person && mainWork(person)) ?? work : null;
  const said = (all: string[]) => listed(all.map((role, i) => (i ? role.toLowerCase() : role)));

  const page = (
    <>
      <article class="person">
        <Head name={name} called={roles.length ? said(roles.slice(0, 3)) : onThis} work={main} colours={colours} face={face} coming={!!person?.photo && !failed} wrote={person ? writesToo(films) : onThis.endsWith('writer')} />
        {rows.length > 0 ? (
          <ol class="made">
            {rows.map((row) => <Made key={row.credit.tmdbId} {...row} note={roles.length > 1 ? said(roles.filter((role) => row.credit.called!.includes(role))).toLowerCase() : undefined} />)}
          </ol>
        ) : <p class="body soft" role="status">{reached === null ? 'Looking for the films' : person ? 'TMDB lists no films for them.' : 'The films will show here once you are online.'}</p>}
      </article>
      <Top film={film} />
    </>
  );
  // Without a film the page has the colours of the best known ones.
  const own = [...new Set(shown.flatMap((r) => r.colour ?? []))];
  return film ? page : <div class="tinted" style={tint({ ...UNKNOWN, colours: [...own, ...UNKNOWN.colours].slice(0, 3) })}>{page}</div>;
}

/** Whether there is anything to show on Lineage. Until its people have been looked up, it is taken that there is. */
export function useHasLineage(film: Film, pack?: Pack): boolean {
  const { meta, people } = useStore(), onPhone = useOnPhone(film), details = meta[film.id];
  return useMemo(() => !!pack?.drewOn.some((d) => sourcesFor(pack, d).length) || relatives(details).some(({ who }) => who.some((p) => !people[p.id]))
    || seriesOf(details, today(), (f) => onPhone(f) === film).length > 0 || lineageOf(details, people, today(), (f) => !!onPhone(f), (f) => onPhone(f) === film).length > 0, [pack, details, people, onPhone]);
}

export interface Ref { title: string; year: number | null; tmdbId?: number | null; poster?: string | null; released?: string | null }
/** Finds a film among those on this phone. The one the reader came from is known even when its number is not. */
export function useOnPhone(film?: Film): (f: Ref) => Film | undefined {
  const { library } = useStore();
  return useCallback((f) => (film && f.tmdbId && f.tmdbId === film.tmdbId ? film : findFilm(library.films, f)), [library, film]);
}
/** Films with what this phone has on them, and the colour of each poster once it has been read. */
export function useRows<T extends Ref>(films: T[], onPhone: (f: Ref) => Film | undefined) {
  const { meta, looks, shades } = useStore();
  const rows = films.map((credit) => {
    const known = onPhone(credit), poster = (known && meta[known.id]?.poster) || shownWith(credit);
    return { credit, known, poster, colour: (known && looks[known.id]?.colours[0]) || (poster && shades[poster]) || null };
  });
  const unread = [...new Set(rows.filter((r) => !r.colour && r.poster).map((r) => r.poster!))].join();
  useEffect(() => { if (unread) void wantShades(unread.split(',')); }, [unread]);
  return rows;
}

/** What a long press has to know of a film that is not on this phone yet. */
export const forHold = ({ title, year, tmdbId, poster, released }: Ref) => JSON.stringify({ title, year, tmdbId, poster, released: released || undefined });
/** Opens a film that is not on this phone yet. */
export async function openNew({ title, year, tmdbId = null, ...ref }: Ref) {
  const poster = shownWith({ tmdbId, poster: ref.poster });
  let added: Film | undefined;
  await edit((l) => { added = addFilm(l.films, { title, year, tmdbId }); });
  shownAs(added!, poster);
  go(filmPath(added!));
}
/** The same as a film's bead, for a screen reader. */
export const Stand = ({ of }: { of: Stands }) => (of ? <span class="unseen">{of === 'full' ? ', seen' : ', on the watchlist'}</span> : null);
/** One film in a list: a touch opens it, and its bead is full once it has been seen, and half full on the watchlist. `here` is the film the page is about. */
export function Made({ credit, known, poster, colour, note, here, children }: { credit: Ref; known?: Film; poster: string | null; colour: string | null; note?: string; here?: boolean; children?: ComponentChildren }) {
  const stands = standsAs(useStore().library, known), place = useRef<HTMLSpanElement>(null), held = useRef(poster);
  // A better poster that arrives late takes its place only where nobody is looking.
  const box = place.current?.getBoundingClientRect();
  if (!held.current || !box || box.bottom < 0 || box.top > innerHeight) held.current = poster;
  poster = held.current;
  const inside = <>
    <span class="poster" ref={place}>{poster && <img src={posterUrl(poster, 342)} alt="" crossOrigin="anonymous" loading="lazy" />}</span>
    <span class="called-it"><span class="voice">{known?.title ?? credit.title}</span><span class="caption soft">{[credit.year, note].filter(Boolean).join(', ')}<Stand of={stands} /></span></span>
    <span class={`reach ${stands}`.trim()} aria-hidden="true" />
  </>;
  return (
    <li class={here ? 'this' : undefined} style={{ '--own': colour ?? PRINT } as CSSProperties}>
      {here ? <div>{inside}</div> : known ? <a href={filmPath(known)}>{inside}</a> : <button data-named={forHold({ ...credit, poster })} onClick={() => openNew(credit)}>{inside}</button>}
      {children}
    </li>
  );
}

/** Colours that come in softly from grey as they become known. */
export interface Tones { known: number[]; tones: string[] }
export function tone(n: Tones, colours: (string | null)[], first: boolean, ease: (from: number, to: number, pace: number) => number) {
  colours.forEach((c, i) => { n.known[i] = ease(n.known[i] ?? (c && first ? 1 : 0), c ? 1 : 0, 0.4); n.tones[i] = c ? (n.known[i] === 1 ? c : mix(c, PRINT, n.known[i])) : PRINT; });
  return n.tones.slice(0, colours.length);
}
/** From one value towards another, the same at any frame rate. */
export const easing = (passed: number, calm: boolean) => (from: number, to: number, pace: number) => (calm || Math.abs(to - from) < 0.0005 ? to : from + (to - from) * (1 - Math.exp(-passed / pace)));

/** The picture, their name and what they are called. It goes up with the page and stays under the clock, and by then the photo has left. */
function Head({ name, called, work, colours, face, coming, wrote }: { name: string; called: string; work: Work | null; colours: (string | null)[]; face: HTMLImageElement | null; coming: boolean; wrote: boolean }) {
  const banner = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null);
  const [{ scale, up }, setPlace] = useState({ scale: 1, up: 0 });
  const [, redraw] = useState(0);
  const lines = twoLines(name);

  useLayoutEffect(() => {
    const fit = () => {
      const h = title.current, box = banner.current;
      if (!h || !box) return;
      const wide = box.clientWidth / PERSON.width;
      h.style.fontSize = `${LARGEST}px`;
      // One line, unless that would make the name much smaller than a short one is.
      h.classList.add('one');
      const whole = h.querySelector<HTMLElement>('.whole')!.offsetWidth;
      const one = (LARGEST * (box.clientWidth - 40)) / whole >= LARGEST * ONE_LINE;
      h.classList.toggle('one', one);
      const long = one ? whole : Math.max(...[...h.querySelectorAll<HTMLElement>('.whole > span')].map((line) => line.offsetWidth));
      h.style.fontSize = `${Math.min(LARGEST * Math.min(1.2, wide), (LARGEST * (box.clientWidth - 40)) / long)}px`;
      setPlace({ scale: wide, up: parseFloat(getComputedStyle(box).scrollMarginTop) || 0 });
    };
    fit();
    void document.fonts.ready.then(fit);
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, [name]);
  // With animations off nothing else asks for the picture to be drawn again.
  useEffect(() => {
    const follow = () => { if (!moving()) redraw((n) => n + 1); };
    addEventListener('scroll', follow, { passive: true });
    return () => removeEventListener('scroll', follow);
  }, []);

  // What is shown now. It glides after the finger, and a colour that arrives late comes in softly. A photo is simply there, and its place is kept for it.
  const now = useRef({ t: -1, at: 0, known: [] as number[], tones: [] as string[] });
  const step = (t: number) => {
    const n = now.current, calm = !moving(), passed = n.t < 0 ? 0 : t - n.t;
    if (passed === 0 && !calm && n.t >= 0) return n;
    const ease = easing(passed, calm);
    n.at = n.t < 0 ? scrollY : ease(n.at, scrollY, 0.16);
    tone(n, colours, n.t < 0, ease);
    n.t = t;
    return n;
  };
  const layer = (which: 'behind' | 'photo' | 'front') => (g: CanvasRenderingContext2D, w: number, _h: number, t: number) => {
    if (!work) return;
    const n = step(t), left = Math.min(1, Math.max(0, n.at / (GONE * scale)));
    g.scale(w / PERSON.width, w / PERSON.width);
    drawPerson(g, which, { work, wrote, face, up: up / scale, colours: n.tones.slice(0, colours.length), gone: face || coming ? left : 1 }, t);
  };
  const deep = PERSON.foot * scale;
  return (
    <div class="banner" onClick={toTop} ref={banner} style={{ '--deep': `${deep}px`, top: `${PINNED - deep}px` } as CSSProperties}>
      <div class="picture"><Picture draw={layer('behind')} /><Picture draw={layer('photo')} /><Picture draw={layer('front')} /><div class="fade" /></div>
      <h1 class="woven" ref={title} aria-label={name}><span class="whole" data-here>{lines.map((line, i) => <Fragment key={line}>{i > 0 && ' '}<span>{line}</span></Fragment>)}</span></h1>
      <p class="label">{called}</p>
    </div>
  );
}
