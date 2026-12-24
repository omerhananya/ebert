import type { CSSProperties } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { BAND, drawWeave, GROUND, mix, sceneOf, WEAVE_END, WEAVE_ROWS, type Ribbon } from './art.ts';
import { addToWatchlist, isWatched, listedAs, ratingOf, viewingsOf, type Film, type Note, hasNotes } from './library.ts';
import { PILLARS, pillarName, type Pack, type Pillar } from './pack.ts';
import imdbMark from './assets/imdb.svg?raw';
import letterboxdMark from './assets/letterboxd.svg?raw';
import tomatoesMark from './assets/rottentomatoes.svg?raw';
import { Plain, PillarPage, Reading, Split, Stories, ThemePage, type PageProps } from './pages.tsx';
import { Backdrop, Confirm, day, directorOf, filmPath, Outside, ribbonsOf, runtimeOf, setEdge, tint, today, Top, useLook, useScene } from './parts.tsx';
import { moving, Picture } from './picture.tsx';
import { edit, requestPack, useStore, passOver } from './store.ts';
import type { Meta } from './tmdb.ts';
import { wayUp } from './way.ts';

const letterboxd = (film: Film) =>
  film.filmLink ?? film.shortLink ?? (film.tmdbId ? `https://letterboxd.com/tmdb/${film.tmdbId}/` : null) ??
  `https://letterboxd.com/search/${encodeURIComponent([film.title, film.year].filter(Boolean).join(' '))}/`;

/** The film's own page, in one of the two forms the research workflow can read. */
const filmPage = (film: Film) => film.filmLink ?? (film.tmdbId ? `https://letterboxd.com/tmdb/${film.tmdbId}/` : null);

export const markWatched = (film: Film, date: string | null) => edit((l) => { l.films.find((f) => f.id === film.id)!.markedWatched = date; });

export function FilmPage({ film, page }: { film: Film; page: string }) {
  const { library, packs } = useStore();
  const pack = packs.get(film.id);
  const look = useLook(film);
  return <div class="tinted" style={tint(look)}>{pack ? <PackPage film={film} pack={pack} page={page} watched={isWatched(library, film)} /> : <Bare film={film} watched={isWatched(library, film)} />}</div>;
}

function PackPage({ page, ...rest }: Omit<PageProps, 'scene'> & { page: string }) {
  const props = { ...rest, scene: useScene(rest.film, rest.pack) };
  const pillar = PILLARS.find((p) => p === page), theme = Number(/^theme-(\d)$/.exec(page)?.[1]) - 1;
  if (pillar) return <PillarPage key={pillar} {...props} pillar={pillar} />;
  if (props.pack.themes[theme]) return <ThemePage {...props} index={theme} />;
  if (page === 'reading') return <Reading {...props} />;
  if (page === 'notes') return <Plain title="Your notes" page="notes" {...props}><Notes film={props.film} /></Plain>;
  if (props.watched && page === 'split') return <Split {...props} />;
  if (props.watched && page === 'stories') return <Stories {...props} />;
  return <Whole {...props} />;
}

// Films whose waiting beads have already been seen filling up, until the app closes.
const opened = new Set<string>();

const LOOSE: Ribbon['beads'] = [];
const list = (names: string[], most = 2) => new Intl.ListFormat('en-GB').format([...new Set(names)].slice(0, most));

/** Who made each part of the film, as far as TMDB says. */
function creditsOf(film: Film, meta: Meta | undefined): Record<Pillar, string> {
  const by = (...jobs: string[]) => { const found = meta?.crew.filter((c) => jobs.includes(c.job)).map((c) => c.name) ?? []; return found.length ? list(found) : ''; };
  const line = (words: string, names: string) => (names ? `${words} ${names}` : '');
  return {
    story: line('Written by', by('Screenplay', 'Writer')) || line('Directed by', directorOf(film) ?? ''),
    acting: meta?.cast?.length ? list(meta.cast, 3) : '',
    staging: line('Designed by', by('Production Design', 'Production Designer')) || line('Art direction by', by('Art Direction')) || line('Sets by', by('Set Decoration')),
    camera: line('Shot by', by('Director of Photography')),
    sound: line('Music by', by('Original Music Composer')) || line('Sound design by', by('Sound Designer')) || line('Sound edited by', by('Supervising Sound Editor')) || line('Sound mixed by', by('Sound Re-Recording Mixer', 'Production Sound Mixer')),
  };
}

/** Every film's page, the same whether it has a pack or not, before the film and after. */
function Whole({ film, pack, scene, watched }: Omit<PageProps, 'pack'> & { pack?: Pack }) {
  const { library, meta } = useStore();
  const started = useRef<number | null>(null);
  const [fresh] = useState(() => watched && moving() && !opened.has(film.id));
  useEffect(() => { if (watched) opened.add(film.id); }, [watched]);
  const ribbons = pack ? ribbonsOf(pack, scene) : [scene.dim, ...scene.rest].map((colour) => ({ colour, people: 3, beads: LOOSE }));
  const look = useLook(film);
  const pinned = library.pinned === film.id, credits = creditsOf(film, meta[film.id]);
  const runtime = runtimeOf(film), rating = ratingOf(library, film), seen = viewingsOf(library, film.id)[0]?.date ?? film.markedWatched;
  const notes = library.notes.filter((n) => n.filmId === film.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const words = watched && (notes.find((n) => n.moment === 'after') ?? notes[0]);
  return (
    <>
      <Leave film={film} />
      <div class={look.pale ? 'opening pale' : 'opening'}>
        <Backdrop film={film} />
        <header>
          <h1 style={{ '--letters': film.title.length } as CSSProperties}>{film.title}</h1>
          <p class="body soft">{[directorOf(film), film.year, runtime && `${runtime} minutes`].filter(Boolean).join(', ')}</p>
          {watched && <p class="label hot">{[seen ? `Watched ${day(seen)}` : 'Watched', rating !== null && `${rating}/5`].filter(Boolean).join(', ')}</p>}
          {words && <a class="stayed" href={pack ? filmPath(film, 'notes') : undefined}>{words.text}</a>}
          {!watched && pack && <a class="btn primary label wide" href="#/" onClick={() => { if (!pinned) void edit((l) => { l.pinned = film.id; }); }}>{pinned ? 'Go to tonight' : 'Watch it tonight'}</a>}
          {!pack && <NoPack film={film} />}
        </header>
      </div>
      <div class={pack ? 'weave' : 'weave loose'}>
        <Picture class="threads" style={{ height: `${WEAVE_END + (pack ? pack.themes.length * BAND : 0)}px` }} draw={(g, w, h, t) => {
          // The waiting beads fill once the first pillar has been scrolled into view.
          if (started.current === null && g.canvas.getBoundingClientRect().top + WEAVE_ROWS[0] < innerHeight * 0.75) started.current = t;
          const since = started.current === null ? 0 : t - started.current;
          drawWeave(g, w, h, t, ribbons, !watched ? 0 : !fresh || !moving() ? 1 : Math.min(1, Math.max(0, (since - 0.4) / 2.4)));
        }} />
        {PILLARS.map((p, i) => {
          const inside = <><span class="word" data-part={p}>{pillarName(p)}</span>{credits[p] && <span class="caption soft">{credits[p]}</span>}</>;
          return pack ? <a class="part" key={p} style={{ top: `${WEAVE_ROWS[i] - 34}px` }} href={filmPath(film, p)}>{inside}</a> : <div class="part" key={p} style={{ top: `${WEAVE_ROWS[i] - 34}px` }}>{inside}</div>;
        })}
      </div>
      {pack && (
        <nav class="bands-of" aria-label="Themes">
          {pack.themes.map((theme, i) => (
            <a key={theme.name} href={filmPath(film, `theme-${i + 1}`)} style={{ height: `${BAND}px`, fontSize: `min(60px, 13.4vw, ${116 / theme.name.length}vw)`, background: mix(ribbons[i].colour, GROUND, 0.27) }}>
              <span data-part={`theme-${i + 1}`}>{theme.name}</span>
            </a>
          ))}
        </nav>
      )}
      <div class="under">
        {pack && (
          <nav class="lines" aria-label="More on this film">
            {watched && <><a href={filmPath(film, 'split')}>Where they split</a><a href={filmPath(film, 'stories')}>Anecdotes</a></>}
            <a href={filmPath(film, 'reading')}>Reading</a>
            {hasNotes(library, film) && <a href={filmPath(film, 'notes')}>Your notes</a>}
          </nav>
        )}
        <Actions film={film} />
        {!pack && hasNotes(library, film) && <section class="stack"><h2 class="big">Your notes</h2><Notes film={film} /></section>}
      </div>
    </>
  );
}

/** The way back from the film's own page. The poster drops into it once the large one has scrolled away. */
function Leave({ film }: { film: Film }) {
  const bar = useRef<HTMLDivElement>(null), { top } = useLook(film);
  useLayoutEffect(() => {
    const follow = () => {
      const large = document.querySelector('.opening h1'), here = bar.current;
      if (!large || !here) return; // on the way to another page
      here.classList.toggle('still', !moving());
      const on = large.getBoundingClientRect().top < here.offsetHeight;
      here.classList.toggle('on', on);
      setEdge(on || !top ? GROUND : top);
    };
    follow();
    addEventListener('scroll', follow, { passive: true });
    addEventListener('resize', follow);
    return () => { removeEventListener('scroll', follow); removeEventListener('resize', follow); setEdge(GROUND); };
  }, [film.id, top]);
  return <Top back={wayUp() ? 'Films' : 'Tonight'} film={film} name={film.title} bar={bar} />;
}

function Bare({ film, watched }: { film: Film; watched: boolean }) {
  const { meta } = useStore();
  return <Whole film={film} watched={watched} scene={sceneOf(null, useLook(film), meta[film.id]?.genres ?? [])} />;
}

/** The film's own page on each site, or that site's search when its page is not known. */
function sites(film: Film, meta: Meta | undefined): [name: string, href: string, mark: string][] {
  const title = encodeURIComponent(film.title);
  return [
    ['Letterboxd', letterboxd(film), letterboxdMark],
    ['Rotten Tomatoes', `https://www.rottentomatoes.com/${meta?.tomatoes ?? `search?search=${title}`}`, tomatoesMark],
    ['IMDb', `https://www.imdb.com/${meta?.imdb ? `title/${meta.imdb}/` : `find/?s=tt&q=${title}`}`, imdbMark],
  ];
}

function Actions({ film }: { film: Film }) {
  const { library, meta } = useStore();
  const watched = isWatched(library, film), rating = ratingOf(library, film), listed = listedAs(library, film);
  const seen = viewingsOf(library, film.id), lastSeen = seen[0]?.date ?? film.markedWatched;
  const pinned = library.pinned === film.id;
  // Watched here can be undone here. A viewing from Letterboxd cannot.
  const fixed = watched && (!film.markedWatched || seen.length > 0);
  return (
    <section class="own-beads">
      <Toggle on={pinned} onFlip={() => (pinned ? passOver(film) : edit((l) => { l.pinned = film.id; }))}>Tonight</Toggle>
      {/* A film watched today would leave the list at once. */}
      {(listed || (lastSeen ?? '') < today()) && (
        <Toggle on={!!listed} onFlip={() => edit((l) => { if (listed) l.watchlist = l.watchlist.filter((w) => w.filmId !== film.id); else addToWatchlist(l, film.id, today()); })}>Watchlist</Toggle>
      )}
      <Toggle on={watched} fixed={fixed} onFlip={() => markWatched(film, watched ? null : today())}
        detail={[lastSeen && day(lastSeen), rating !== null && `${rating}/5`].filter(Boolean).join(', ')}>Watched</Toggle>
      <nav class="sites" aria-label="This film elsewhere">
        {sites(film, meta[film.id]).map(([name, href, mark]) => (
          <a key={name} href={href} target="_blank" rel="noopener noreferrer" aria-label={`Open in ${name}`} dangerouslySetInnerHTML={{ __html: mark }} />
        ))}
      </nav>
    </section>
  );
}

/** A word and a bead on a ribbon, filled when it is true of the film. */
function Toggle({ on, fixed, detail, onFlip, children }: { on: boolean; fixed?: boolean; detail?: string; onFlip: () => void; children: string }) {
  return (
    <button class="own-bead" aria-pressed={on} disabled={fixed} onClick={onFlip}>
      <span><span class="big">{children}</span>{detail && <span class="caption soft">{detail}</span>}</span>
      <span class="bead" />
    </button>
  );
}

function NoPack({ film }: { film: Film }) {
  const { member, requested } = useStore();
  const [said, setSaid] = useState('');
  const link = filmPage(film);
  if (requested[film.id]) return <p class="body soft" role="status">Pack requested. <Outside href={requested[film.id]}>See the request</Outside></p>;
  if (!link || !film.year) return <p class="body soft">No pack yet.</p>;
  const send = async () => {
    setSaid('Sending');
    try { await requestPack(film, link, member || null); } catch (error) {
      setSaid(error instanceof TypeError ? 'The request could not be sent. Try again when you are online.' : (error as Error).message);
    }
  };
  return (
    <div class="stack">
      <p class="body soft">No pack yet. Requests are public{member && `, and yours will show your Letterboxd name, ${member}`}.</p>
      <button class="btn primary label wide" disabled={said === 'Sending'} onClick={send}>Request a pack</button>
      <p class="body soft" role="status">{said}</p>
    </div>
  );
}

export function addNote(notes: Note[], filmId: string, text: string, moment?: Note['moment']) {
  const now = new Date().toISOString();
  notes.push({ id: crypto.randomUUID(), filmId, text: text.trim(), createdAt: now, updatedAt: now, ...(moment && { moment }) });
}

/** The words being written, kept safe before they are saved. */
export function useDraft(film: Film) {
  const { library } = useStore();
  const text = library.unsaved[film.id] ?? '';
  return {
    text,
    write: (value: string) => { void edit((l) => { if (value) l.unsaved[film.id] = value; else delete l.unsaved[film.id]; }); },
    save: (moment?: Note['moment']) => edit((l) => { addNote(l.notes, film.id, text, moment); delete l.unsaved[film.id]; }),
  };
}

function Notes({ film }: { film: Film }) {
  const { library } = useStore();
  const { text, write, save } = useDraft(film);
  const notes = library.notes.filter((n) => n.filmId === film.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <div>
      {notes.map((n) => <OwnNote key={n.id} note={n} />)}
      <div class="stack">
        <textarea class="field reading" rows={4} aria-label={`New note on ${film.title}`} placeholder="Your thoughts" value={text} onInput={(e) => write(e.currentTarget.value)} />
        <button class="btn primary label wide" disabled={!text.trim()} onClick={() => save()}>Save note</button>
      </div>
    </div>
  );
}

const MOMENTS = { during: 'Jotted during the film', after: 'After the film' };

function OwnNote({ note }: { note: Note }) {
  const [draft, setDraft] = useState<string | null>(null);
  const saveEdit = async () => {
    const saved = await edit((l) => { Object.assign(l.notes.find((n) => n.id === note.id)!, { text: draft!.trim(), updatedAt: new Date().toISOString() }); });
    if (saved) setDraft(null);
  };
  return (
    <article class="own">
      {draft === null ? (
        <>
          <p class="caption hot">{[note.moment && MOMENTS[note.moment], day(note.createdAt)].filter(Boolean).join(', ')}</p>
          <p class="words">{note.text}</p>
          <div class="row">
            <button class="btn quiet label" onClick={() => setDraft(note.text)}>Edit</button>
            <Confirm ask="Delete" sure="Delete this note" onYes={() => edit((l) => { l.notes = l.notes.filter((n) => n.id !== note.id); })} />
          </div>
        </>
      ) : (
        <div class="stack">
          <textarea class="field reading" rows={4} aria-label="Edit note" value={draft} onInput={(e) => setDraft(e.currentTarget.value)} />
          <div class="row">
            <button class="btn label" disabled={!draft.trim()} onClick={saveEdit}>Save</button>
            <button class="btn quiet label" onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </div>
      )}
    </article>
  );
}
