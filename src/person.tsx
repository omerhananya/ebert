// The page of someone who made a film: the picture of their work with their photo in it, and their films in order.
import type { ComponentChildren, CSSProperties } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { drawPerson, mix, PERSON, PRINT } from './art.ts';
import { addFilm, findFilm, isWatched, listed, type Film } from './library.ts';
import type { Pillar } from './pack.ts';
import { around, calledOn, filmsOf, linked, makers, personPage, twoLines, type Work } from './people.ts';
import { directorOf, filmPath, Names, today, Top, useOpenTop } from './parts.tsx';
import { moving, Picture } from './picture.tsx';
import { edit, useStore, wantPerson, wantShades } from './store.ts';
import { posterUrl, type Meta } from './tmdb.ts';
import { go } from './way.ts';

/** A line that names people, each of them a way to their page. */
export function Credits({ film, text, work }: { film: Film; text: string; work: Work }) {
  const { meta } = useStore();
  const people = makers(meta[film.id], work);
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
    acting: meta?.cast?.length ? list(meta.cast, 3) : '',
    staging: line('Designed by', by('Production Design', 'Production Designer')) || line('Art direction by', by('Art Direction')) || line('Sets by', by('Set Decoration')),
    camera: line('Shot by', by('Director of Photography')),
    editing: line('Edited by', by('Editor')),
    sound: line('Music by', by('Original Music Composer')) || line('Sound design by', by('Sound Designer')) || line('Sound edited by', by('Supervising Sound Editor')) || line('Sound mixed by', by('Sound Re-Recording Mixer', 'Production Sound Mixer')),
  };
}

/** On a pillar's page, who made that part of the film. Someone who edited it belongs to no pillar, and is named with the camera. */
export function MadeBy({ film, pillar }: { film: Film; pillar: Pillar }) {
  const { meta } = useStore(), credits = creditsOf(film, meta[film.id]);
  const lines = (pillar === 'camera' ? ['camera', 'editing'] as const : [pillar]).filter((work) => credits[work]);
  if (!lines.length) return null;
  return <div class="made-by">{lines.map((work) => <p key={work} class="body soft"><Credits film={film} text={credits[work]} work={workOf(work, credits[work])} /></p>)}</div>;
}
/** Without a writer, the director stands for the story. */
export const workOf = (work: Pillar | 'editing', credit: string): Work => (work === 'story' && credit.startsWith('Directed') ? 'directing' : work);

const PINNED = 72, LARGEST = 78; // where what they are called stops under the clock, and the size of a short name
const GONE = 240; // how far the page moves while the photo leaves

/** The photo, once it can be drawn. */
function useFace(photo: string | null | undefined): HTMLImageElement | null {
  const [face, setFace] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    setFace(null);
    if (!photo) return;
    let current = true;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.src = posterUrl(photo, 780);
    image.decode().then(() => { if (current) setFace(image); }, () => {}); // without it the picture is simply whole
    return () => { current = false; };
  }, [photo]);
  return face;
}

export function PersonPage({ film, id, work }: { film: Film; id: number; work: Work }) {
  const { library, meta, looks, people, shades } = useStore();
  const person = people[id], details = meta[film.id];
  const name = person?.name ?? Object.entries(details?.ids ?? {}).find(([, n]) => n === id)?.[0] ?? '';
  const [reached, setReached] = useState<boolean | null>(null);
  useOpenTop();
  useEffect(() => { let current = true; void wantPerson(id).then((ok) => { if (current) setReached(ok); }); return () => { current = false; }; }, [id]);

  const films = useMemo(() => {
    const known = (f: { title: string; year: number | null; tmdbId: number }) => (f.tmdbId === film.tmdbId ? film : findFilm(library.films, f));
    return person ? filmsOf(person, work, today(), (f) => !!known(f)).map((credit) => ({ credit, known: known(credit) })) : [];
  }, [person, library, film, work]);
  const rows = films.map(({ credit, known }) => {
    const poster = (known && meta[known.id]?.poster) || credit.poster;
    return { credit, known, poster, colour: (known && looks[known.id]?.colours[0]) || (poster && shades[poster]) || null };
  });
  const unread = rows.filter((r) => !r.colour && r.poster).map((r) => r.poster!).join();
  useEffect(() => { if (unread) void wantShades(unread.split(',')); }, [unread]);

  const here = rows.findIndex((r) => r.known === film), shown = around(rows, Math.max(0, here));
  const colours = shown.length ? shown.map((r) => r.colour) : [looks[film.id]?.colours[0] ?? null];
  const face = useFace(person?.photo), called = calledOn(details, name, work);

  return (
    <>
      <article class="person">
        <Head name={name} called={called} work={work} colours={colours} face={face} wrote={called.endsWith('writer')} idea={rows.length ? 'The films, in order.' : ''} />
        {rows.length > 0 ? (
          <ol class="made">
            {rows.map(({ credit, known, poster, colour }) => <Made key={credit.tmdbId} title={known?.title ?? credit.title} year={credit.year} poster={poster} colour={colour ?? PRINT}
              seen={!!known && isWatched(library, known)} href={known && filmPath(known)} open={async () => {
                let added: Film | undefined;
                await edit((l) => { added = addFilm(l.films, credit); });
                go(filmPath(added!));
              }} />)}
          </ol>
        ) : <p class="body soft" role="status">{reached === null ? 'Looking for the films' : person ? 'TMDB lists no films for this.' : 'The films will show here once you are online.'}</p>}
      </article>
      <Top back={film.title} film={film} />
    </>
  );
}

function Made({ title, year, poster, colour, seen, href, open }: { title: string; year: number | null; poster: string | null; colour: string; seen: boolean; href?: string; open: () => void }) {
  const inside: ComponentChildren = <>
    <span class="poster">{poster && <img src={posterUrl(poster, 342)} alt="" crossOrigin="anonymous" loading="lazy" />}</span>
    <span class="called-it"><span class="voice">{title}</span><span class="caption soft">{year}{seen && <span class="unseen">, seen</span>}</span></span>
    <span class={seen ? 'reach full' : 'reach'} aria-hidden="true" />
  </>;
  const style = { '--own': colour } as CSSProperties;
  return <li style={style}>{href ? <a href={href}>{inside}</a> : <button onClick={open}>{inside}</button>}</li>;
}

/** The picture, what they are called and their name. It goes up with the page and stays under the clock, and by then the photo has left. */
function Head({ name, called, work, colours, face, wrote, idea }: { name: string; called: string; work: Work; colours: (string | null)[]; face: HTMLImageElement | null; wrote: boolean; idea: string }) {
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
      const long = Math.max(...[...h.querySelectorAll<HTMLElement>('.whole > span')].map((line) => line.offsetWidth));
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

  // What is shown now. It glides after the finger, and a photo or a colour that arrives late comes in softly.
  const now = useRef({ t: -1, at: 0, there: 0, known: [] as number[], tones: [] as string[] });
  const step = (t: number) => {
    const n = now.current, calm = !moving(), passed = n.t < 0 ? 0 : t - n.t;
    if (passed === 0 && !calm && n.t >= 0) return n;
    const ease = (from: number, to: number, pace: number) => (calm || Math.abs(to - from) < 0.0005 ? to : from + (to - from) * (1 - Math.exp(-passed / pace)));
    n.at = n.t < 0 ? scrollY : ease(n.at, scrollY, 0.08);
    n.there = ease(n.there, face ? 1 : 0, 0.45);
    colours.forEach((c, i) => { n.known[i] = ease(n.known[i] ?? (c && n.t < 0 ? 1 : 0), c ? 1 : 0, 0.4); n.tones[i] = c ? (n.known[i] === 1 ? c : mix(c, PRINT, n.known[i])) : PRINT; });
    n.t = t;
    return n;
  };
  const layer = (which: 'behind' | 'photo' | 'front') => (g: CanvasRenderingContext2D, w: number, _h: number, t: number) => {
    const n = step(t), left = Math.min(1, Math.max(0, n.at / (GONE * scale)));
    g.scale(w / PERSON.width, w / PERSON.width);
    drawPerson(g, which, { work, wrote, face, up: up / scale, colours: n.tones.slice(0, colours.length), gone: face ? 1 - (1 - left) * n.there : 1 }, t);
  };
  const deep = PERSON.foot * scale;
  return (
    <div class="banner" ref={banner} style={{ '--deep': `${deep}px`, top: `${PINNED - deep}px` } as CSSProperties}>
      <div class="picture"><Picture draw={layer('behind')} /><Picture draw={layer('photo')} /><Picture draw={layer('front')} /><div class="fade" /></div>
      <p class="label">{called}</p>
      <h1 class="woven" ref={title} aria-label={name}><span class="whole" data-here>{lines.map((line) => <span key={line}>{line}</span>)}</span></h1>
      {idea && <h2 class="idea">{idea}</h2>}
    </div>
  );
}
