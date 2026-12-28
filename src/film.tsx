import { Fragment, type CSSProperties, type RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { BAND, bandOf, drawFoot, drawWeave, sceneOf, WEAVE_END, WEAVE_ROWS, widthOf } from './art.ts';
import { addToWatchlist, choose, isOut, isWatched, lastSeen, listedAs, moveOn, viewingsOf, wordsOf, type Film } from './library.ts';
import { PILLARS, pillarName, type Pack } from './pack.ts';
import imdbMark from './assets/imdb.svg?raw';
import letterboxdMark from './assets/letterboxd.svg?raw';
import tmdbMark from './assets/tmdb-mark.svg?raw';
import tomatoesMark from './assets/rottentomatoes.svg?raw';
import youtubeMark from './assets/youtube.svg?raw';
import { Debate, PillarPage, Reading, Stories, ThemePage, type PageProps } from './pages.tsx';
import { Backdrop, clear, day, directorOf, filmPath, Facts, letterboxd, useOpenTop, ribbonsOf, runtimeOf, tint, today, Top, useLook, useMissing, useScene, useTitleCard, printed } from './parts.tsx';
import { Lineage } from './lineage.tsx';
import { NotesPage, Returning } from './notes.tsx';
import { readPersonPage } from './people.ts';
import { creditedFor, Credits, creditsOf, PersonPage, useHasLineage, workOf } from './person.tsx';
import { moving, Picture, useBeads } from './picture.tsx';
import { kindsOf } from './lessons.ts';
import { Score } from './score.tsx';
import { edit, requestPack, useStore, passOver } from './store.ts';
import type { Meta } from './tmdb.ts';

/** The film's own page, in one of the two forms the research workflow can read. */
const filmPage = (film: Film) => film.filmLink ?? (film.tmdbId ? `https://letterboxd.com/tmdb/${film.tmdbId}/` : null);

/** The day a film was marked before the bead was emptied, so that a slip can be put right. */
const before = new Map<string, Pick<Film, 'markedWatched' | 'markedAt'>>();
export const markWatched = (film: Film, on: boolean) => edit((l) => {
  const said = on ? before.get(film.id) ?? { markedWatched: today(), markedAt: new Date().toISOString() } : { markedWatched: null, markedAt: undefined };
  if (!on && film.markedWatched) before.set(film.id, { markedWatched: film.markedWatched, markedAt: film.markedAt });
  Object.assign(l.films.find((f) => f.id === film.id)!, said);
  if (on) moveOn(l, film.id);
});

export function FilmPage({ film, page }: { film: Film; page: string }) {
  const { library, packs } = useStore();
  const pack = packs.get(film.id);
  const look = useLook(film), who = readPersonPage(page);
  return <div class="tinted" style={tint(look)}>{who ? <PersonPage key={page} film={film} {...who} /> : page === 'lineage' ? <Lineage film={film} pack={pack} /> : page === 'notes' ? <NotesPage film={film} pack={pack} /> : pack ? <PackPage film={film} pack={pack} page={page} watched={isWatched(library, film)} /> : <Bare film={film} watched={isWatched(library, film)} />}</div>;
}

function PackPage({ page, ...rest }: Omit<PageProps, 'scene'> & { page: string }) {
  const props = { ...rest, scene: useScene(rest.film, rest.pack) };
  const pillar = PILLARS.find((p) => p === page), theme = Number(/^theme-(\d)$/.exec(page)?.[1]) - 1;
  if (pillar) return <PillarPage key={pillar} {...props} pillar={pillar} />;
  if (props.pack.themes[theme]) return <ThemePage {...props} index={theme} />;
  if (page === 'reading') return <Reading {...props} />;
  if (props.watched && page === 'debate') return <Debate {...props} />;
  if (props.watched && page === 'stories') return <Stories {...props} />;
  return <Whole {...props} />;
}

// Films whose waiting beads have already been seen filling up, until the app closes.
const opened = new Set<string>();

/** The other pages of a film: what each is called, and its sign. */
const MARKS = {
  debate: ['Debate', 'M4 5h11v8H9l-3 3v-3H4zM18 9h2v8h-2v3l-3-3h-4'],
  stories: ['Anecdotes', 'M5.500 7h8A1.500 1.500 0 0 1 15 8.500v10a1.500 1.500 0 0 1-1.500 1.500h-8A1.500 1.500 0 0 1 4 18.500v-10A1.500 1.500 0 0 1 5.500 7zM8 4h10.500A1.500 1.500 0 0 1 20 5.500V17M7 11.500h5M7 15h3'],
  lineage: ['Lineage', 'M8 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM20 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM14 19a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM6 7c0 5 6 4 6 10M18 7c0 5-6 4-6 10'],
  reading: ['Reading', 'M10 14.500a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0zM21 14.500a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0zM10 14c1-1 3-1 4 0M3 14l2-8M21 14l-2-8'],
  notes: ['Notes', 'M5 19l1-4L16.500 4.500l3 3L9 18zM14 7l3 3'],
} as const;

/** Where each pillar has come to lie, and where the weave ends. The credits decide how much room each one takes, and the ribbons follow. */
function useRows() {
  const weave = useRef<HTMLDivElement>(null), [at, setAt] = useState({ rows: WEAVE_ROWS, end: WEAVE_END });
  useLayoutEffect(() => {
    const here = weave.current!, names = [...here.querySelectorAll<HTMLElement>('.part')];
    const measure = () => {
      const rows = names.map((name) => name.offsetTop + 26), end = here.offsetHeight;
      setAt((was) => (was.end === end && rows.every((y, i) => y === was.rows[i]) ? was : { rows, end }));
    };
    measure();
    // The ribbons may not change their size while the browser is still telling of one, so they do it in the next frame.
    let next = 0;
    const sized = new ResizeObserver(() => { cancelAnimationFrame(next); next = requestAnimationFrame(measure); });
    for (const box of [here, ...names]) sized.observe(box);
    return () => { sized.disconnect(); cancelAnimationFrame(next); };
  }, []);
  return { weave, ...at };
}

/** Every film's page, the same whether it has a pack or not, before the film and after. */
function Whole({ film, pack, scene, watched }: Omit<PageProps, 'pack'> & { pack?: Pack }) {
  const { library, meta } = useStore();
  const started = useRef<number | null>(null);
  const [fresh] = useState(() => watched && moving() && !opened.has(film.id));
  useEffect(() => { if (watched) opened.add(film.id); }, [watched]);
  const ribbons = pack ? ribbonsOf(pack, scene) : [], { box, beads } = useBeads();
  const foot = pack ? ribbons.map(({ colour, people }) => ({ colour, width: widthOf(people) })) : [scene.dim, ...scene.rest].map((colour) => ({ colour, width: 6.6 }));
  useLook(film); // asks for its colours, which the parts of the page then take
  const head = useRef<HTMLElement>(null), { weave, rows, end } = useRows();
  useTitleCard(head, useMissing(film));
  // What is known from the start is in its place at once. Later the name glides there.
  useEffect(() => { const box = head.current!.parentElement!, wait = setTimeout(() => box.classList.toggle('glides', moving()), 120); return () => clearTimeout(wait); }, [film.id]);
  const pinned = library.pinned === film.id, credits = creditsOf(film, meta[film.id]);
  const runtime = runtimeOf(film), seen = lastSeen(library, film);
  const facts = [directorOf(film), film.year, runtime && `${runtime} min`].filter(Boolean).join(', ');
  // Until its kinds are known, their line is kept free, so nothing below it moves.
  const known = meta[film.id], kinds = kindsOf(film, known?.genres), line = kinds.map((k) => k.name).join(', '), letters = Math.max(facts.length, line.length);
  const notes = watched || wordsOf(library, film.id).length > 0, kin = useHasLineage(film, pack);
  const pages = [pack && watched && 'debate', pack && watched && 'stories', kin && 'lineage', pack && 'reading', notes && 'notes'].filter((p): p is keyof typeof MARKS => !!p);
  return (
    <>
      <Leave film={film} />
      <div class="opening closes">
        <Backdrop film={film} />
        <header ref={head}>
          <h1 style={{ '--letters': film.title.length } as CSSProperties}>{printed(film.title).split(' ').map((word, i) => [i > 0 && ' ', <span key={i}>{word}</span>])}</h1>
          <div class="two-facts">
            <Facts text={facts} letters={letters}><Credits film={film} text={facts} work="directing" /></Facts>
            {(line || !known) && <Facts text={line} letters={letters}>{kinds.map(({ name, chapter }, i) => <Fragment key={name}>{i > 0 && ', '}{chapter ? <a class="who" href={`#/guide/${chapter}/${film.id}`}>{name}</a> : name}</Fragment>)}</Facts>}
          </div>
          {watched && <p class="label hot">{seen ? `Watched ${day(seen)}` : 'Watched'}</p>}
          {watched && <Score film={film} />}
          {!watched && pack && <a class="btn primary label wide" href="#/" onClick={() => { if (!pinned) void edit((l) => choose(l, film.id, today())); }}>{pinned ? 'Go to tonight' : 'Watch it tonight'}</a>}
          {!pack && <NoPack film={film} />}
        </header>
      </div>
      <div class="earlier">
        <Returning film={film} />
      </div>
      <div class="hung">
      {/* With a pack this begins at the bead of the first theme. */}
      <Picture class="own-ribbons" style={pack && { top: `${end + BAND / 2}px`, height: `calc(100% - ${end + BAND / 2}px)` }} draw={(g, w, h, t) => drawFoot(g, w, h, t, foot, beads(g), pack ? pack.themes.map((_, i) => i * BAND) : null)} />
      <div class="weave" ref={weave}>
        {pack && <Picture class="threads" style={{ height: `${end + pack.themes.length * BAND}px` }} draw={(g, w, h, t) => {
          // The waiting beads fill once the first pillar has been scrolled into view.
          if (started.current === null && g.canvas.getBoundingClientRect().top + WEAVE_ROWS[0] < innerHeight * 0.75) started.current = t;
          const since = started.current === null ? 0 : t - started.current;
          drawWeave(g, w, h, t, ribbons, !watched ? 0 : !fresh || !moving() ? 1 : Math.min(1, Math.max(0, (since - 0.4) / 2.4)), rows, end);
        }} />}
        {PILLARS.map((p) => {
          return (
            <div class="part" key={p}>
              {pack ? <a class="word" data-part={p} href={filmPath(film, p)}>{pillarName(p)}</a> : <span class="word">{pillarName(p)}</span>}
              {creditedFor(p, credits).map((work) => <span key={work} class="caption soft"><Credits film={film} text={credits[work]} work={workOf(work, credits[work])} /></span>)}
            </div>
          );
        })}
      </div>
      {pack && (
        <nav class="bands-of" aria-label="Themes">
          {pack.themes.map((theme, i) => (
            <a key={theme.name} href={filmPath(film, `theme-${i + 1}`)} style={{ height: `${BAND}px`, fontSize: `min(36px, 9.2vw, ${116 / theme.name.length}vw)`, '--ground': bandOf(ribbons[i].colour) } as CSSProperties}>
              <span data-part={`theme-${i + 1}`}>{theme.name}</span>
            </a>
          ))}
        </nav>
      )}
      <div class="under">
        {pages.length > 0 && (
          <nav class="marks-of" aria-label="More on this film">
            {pages.map((page) => <a key={page} href={filmPath(film, page)} aria-label={MARKS[page][0]}><span data-part={page}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={MARKS[page][1]} /></svg></span></a>)}
          </nav>
        )}
        <Actions film={film} box={box} />
      </div>
      </div>
    </>
  );
}

/** The way back from the film's own page. The poster drops into it once the large one has scrolled away. */
function Leave({ film }: { film: Film }) {
  const bar = useRef<HTMLDivElement>(null);
  useOpenTop();
  useLayoutEffect(() => {
    const follow = () => {
      const large = document.querySelector('.opening h1'), here = bar.current;
      if (!large || !here) return; // on the way to another page
      here.classList.toggle('still', !moving());
      here.classList.toggle('on', large.getBoundingClientRect().top < here.offsetHeight);
      // The words of the title go line by line, and a pillar and its credit one after the other, each only just before it would reach the film's name, so no empty place is left below that.
      const end = here.offsetHeight - 44;
      clear(document.querySelectorAll<HTMLElement>('.opening h1 > span, .opening header > :not(h1), .earlier > *, .part > *, .bands-of a > span, .marks-of a'), end, 30);
    };
    follow();
    addEventListener('scroll', follow, { passive: true });
    addEventListener('resize', follow);
    return () => { removeEventListener('scroll', follow); removeEventListener('resize', follow); };
  }); // every time, because what arrives late moves the words without a scroll
  return <Top film={film} name={film.title} bar={bar} />;
}

function Bare({ film, watched }: { film: Film; watched: boolean }) {
  const { meta } = useStore();
  return <Whole film={film} watched={watched} scene={sceneOf(null, useLook(film), meta[film.id]?.genres ?? [])} />;
}

/** The film's own page on each site, or that site's search when its page is not known. */
function sites(film: Film, meta: Meta | undefined): [says: string, href: string, mark: string][] {
  const title = encodeURIComponent(film.title), id = meta?.tmdbId || film.tmdbId;
  return [
    ['Open in Letterboxd', letterboxd(film), letterboxdMark],
    ['Open in Rotten Tomatoes', `https://www.rottentomatoes.com/${meta?.tomatoes ?? `search?search=${title}`}`, tomatoesMark],
    ['Open in IMDb', `https://www.imdb.com/${meta?.imdb ? `title/${meta.imdb}/` : `find/?s=tt&q=${title}`}`, imdbMark],
    ['Watch the trailer on YouTube', `https://www.youtube.com/${meta?.trailer ? `watch?v=${meta.trailer}` : `results?search_query=${encodeURIComponent([film.title, film.year, 'trailer'].filter(Boolean).join(' '))}`}`, youtubeMark],
    ['See where to watch it, on TMDB', `https://www.themoviedb.org/${id ? `movie/${id}/watch` : `search/movie?query=${title}`}`, tmdbMark],
  ];
}

/** What is true of this film for the person using the app, and the film on other sites. */
function Actions({ film, box }: { film: Film; box: RefObject<HTMLElement | null> }) {
  const { library, meta } = useStore();
  const watched = isWatched(library, film), onList = listedAs(library, film);
  const seen = viewingsOf(library, film.id);
  const pinned = library.pinned === film.id;
  // Watched here can be undone here. A viewing from Letterboxd cannot.
  const fixed = watched && (!film.markedWatched || seen.length > 0);
  return (
    <>
    <section class="own-beads" ref={box}>
      <Toggle on={pinned} onFlip={() => (pinned ? passOver(film) : edit((l) => choose(l, film.id, today())))}>Tonight</Toggle>
      {/* A film watched today would leave the list at once. */}
      {(onList || (lastSeen(library, film) ?? '') < today()) && (
        <Toggle on={!!onList} onFlip={() => edit((l) => { if (onList) l.watchlist = l.watchlist.filter((w) => w.filmId !== film.id); else addToWatchlist(l, film.id, today()); })}>Watchlist</Toggle>
      )}
      <Toggle on={watched} fixed={fixed} onFlip={() => markWatched(film, !watched)}
        >Watched</Toggle>
    </section>
    <nav class="sites" aria-label="This film elsewhere">
      {sites(film, meta[film.id]).map(([says, href, mark]) => (
        <a key={says} href={href} target="_blank" rel="noopener noreferrer" aria-label={says} dangerouslySetInnerHTML={{ __html: mark }} />
      ))}
    </nav>
    </>
  );
}

/** A word at which a ribbon ends in a bead, filled when it is true of the film. */
function Toggle({ on, fixed, onFlip, children }: { on: boolean; fixed?: boolean; onFlip: () => void; children: string }) {
  return (
    <button class="own-bead" aria-pressed={on} disabled={fixed} onClick={onFlip}>
      <span><span class="big" data-full={on ? 1 : 0}>{children}</span></span>
    </button>
  );
}

/** Asking for a pack. It can be asked for once anyone could have seen the film: before that there is nothing to collect. `released` is for a film whose details are not on this phone. */
export function useRequest(film: Film, released?: string | null) {
  const { member, requested, meta } = useStore(), [sending, setSending] = useState(false), [failed, setFailed] = useState('');
  const link = filmPage(film), done = !!requested[film.id], out = isOut(film, meta[film.id]?.released ?? released, today());
  const send = async (): Promise<boolean> => {
    if (sending || done || !link) return false;
    setSending(true); setFailed('');
    try { await requestPack(film, link, member || null); return true; } catch (error) {
      setFailed(error instanceof TypeError ? 'The request could not be sent. Try again when you are online.' : (error as Error).message);
      return false;
    } finally { setSending(false); }
  };
  return { done, out, can: out && !!link && !!film.year, sending, failed, send };
}

/** One line that never moves: its ribbon fills while the request is sent, and its bead is full once it has been. Only a failure needs words of its own. */
function NoPack({ film }: { film: Film }) {
  const { done, out, can, sending, failed, send } = useRequest(film), released = useStore().meta[film.id]?.released;
  if (!done && !out) return <p class="body soft">{released ? `Out ${day(released)}` : released === null ? 'Not out yet' : 'No pack yet'}</p>;
  if (!done && !can) return <p class="body soft">No pack yet</p>;
  return (
    <div class="requesting">
      <button class={moving() ? 'btn label request' : 'btn label request at-once'} data-sent={done ? 'yes' : sending ? 'going' : 'no'} aria-disabled={sending || done} onClick={send}>
        <span><span aria-hidden={done}>Request a pack</span><span aria-hidden={!done}>Pack requested</span></span><i class="fills" />
      </button>
      <p class="body soft" role="alert">{failed}</p>
    </div>
  );
}
