import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { drawPillar, drawWeave, sceneOf, SHEET, WEAVE_END, WEAVE_ROWS } from './art.ts';
import { addToWatchlist, isWatched, listedAs, ratingOf, viewingsOf, type Film, type Note } from './library.ts';
import { PILLARS, pillarName, type Pack } from './pack.ts';
import { Plain, PillarPage, Reading, Split, Stories, ThemePage, type PageProps } from './pages.tsx';
import { Backdrop, Confirm, day, directorOf, filmPath, Outside, ribbonsOf, runtimeOf, tint, today, useLook, useScene } from './parts.tsx';
import { moving, Picture } from './picture.tsx';
import { edit, requestPack, useStore } from './store.ts';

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
  useEffect(() => { void edit((l) => { l.opened[film.id] = new Date().toISOString(); }); }, [film.id]);
  return <div class="tinted" style={tint(look)}>{pack ? <PackPage film={film} pack={pack} page={page} watched={isWatched(library, film)} /> : <Bare film={film} />}</div>;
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
  return <Weave {...props} />;
}

// Films whose waiting beads have already been seen filling up, until the app closes.
const opened = new Set<string>();

function Weave({ film, pack, scene, watched }: PageProps) {
  const { library } = useStore();
  const started = useRef<number | null>(null);
  const [fresh] = useState(() => watched && moving() && !opened.has(film.id));
  useEffect(() => { if (watched) opened.add(film.id); }, [watched]);
  const ribbons = ribbonsOf(pack, scene);
  const pinned = library.pinned === film.id;
  return (
    <>
      <Backdrop film={film} />
      <div class="weave">
        <Picture class="threads" draw={(g, w, h, t) => {
          // The waiting beads fill once the first pillar has been scrolled into view.
          if (started.current === null && g.canvas.getBoundingClientRect().bottom - WEAVE_END + WEAVE_ROWS[0] < innerHeight * 0.75) started.current = t;
          const since = started.current === null ? 0 : t - started.current;
          drawWeave(g, w, h, t, ribbons, !watched ? 0 : !fresh || !moving() ? 1 : Math.min(1, Math.max(0, (since - 0.4) / 2.4)));
        }} />
        <Head film={film}>
          {!watched && <a class="btn primary label" href="#/" onClick={() => { if (!pinned) void edit((l) => { l.pinned = film.id; }); }}>{pinned ? 'Go to tonight' : 'Watch it tonight'}</a>}
        </Head>
        {PILLARS.map((p, i) => <a class="word" key={p} style={{ bottom: `${WEAVE_END - WEAVE_ROWS[i] - 32}px` }} href={filmPath(film, p)}>{pillarName(p)}</a>)}
      </div>
      <nav class="themes" aria-label="Themes">{pack.themes.map((t, i) => <a key={t.name} class="heading" style={{ color: ribbons[i].colour }} href={filmPath(film, `theme-${i + 1}`)}>{t.name}</a>)}</nav>
      <div class="under">
        {!watched && <p class="body soft">Filled beads are open now. The rest wait for the film.</p>}
        <nav class="cells" aria-label="More on this film">
          {watched && <><a class="heading" href={filmPath(film, 'split')}>Where they split</a><a class="heading" href={filmPath(film, 'stories')}>From the set</a></>}
          <a class="heading" href={filmPath(film, 'reading')}>Reading</a>
          <a class="heading" href={filmPath(film, 'notes')}>Your notes</a>
        </nav>
        <Actions film={film} />
      </div>
    </>
  );
}

function Head({ film, children }: { film: Film; children?: ComponentChildren }) {
  const runtime = runtimeOf(film);
  return (
    <header>
      <h1>{film.title}</h1>
      <p class="body soft">{[directorOf(film), film.year, runtime && `${runtime} minutes`].filter(Boolean).join(', ')}</p>
      {children}
    </header>
  );
}

/** A film with no pack yet: the same page, with a picture traced from its poster where the weave would be. */
function Bare({ film }: { film: Film }) {
  const { looks } = useStore();
  const look = useLook(film);
  const whole = sceneOf(null, look, []), scene = { ...whole, hills: whole.hills.map((row) => row.map((v) => v * 0.42)) }; // low enough for a wide band
  return (
    <>
      <Backdrop film={film} />
      <div class="bare">
        <Head film={film}><NoPack film={film} /></Head>
        {looks[film.id] && <Picture class="traced" draw={(g, w, h, t) => { const scale = w / SHEET.width; g.scale(scale, scale); g.translate(0, h / scale - SHEET.height); drawPillar('staging', g, scene, t); }} />}
        <Actions film={film} />
        <section class="stack"><h2 class="heading">Your notes</h2><Notes film={film} /></section>
      </div>
    </>
  );
}

function Actions({ film }: { film: Film }) {
  const { library, packs } = useStore();
  const watched = isWatched(library, film), rating = ratingOf(library, film), listed = listedAs(library, film);
  const seen = viewingsOf(library, film.id), lastSeen = seen[0]?.date ?? film.markedWatched;
  const pinned = library.pinned === film.id;
  // Watched here can be undone here. A viewing from Letterboxd cannot.
  const fixed = watched && (!film.markedWatched || seen.length > 0);
  return (
    <section class="own-beads">
      <Toggle on={pinned} onFlip={() => edit((l) => { l.pinned = pinned ? null : film.id; })}>Tonight</Toggle>
      {/* A film watched today would leave the list at once. */}
      {(listed || (lastSeen ?? '') < today()) && (
        <Toggle on={!!listed} onFlip={() => edit((l) => { if (listed) l.watchlist = l.watchlist.filter((w) => w.filmId !== film.id); else addToWatchlist(l, film.id, today()); })}>Watchlist</Toggle>
      )}
      <Toggle on={watched} fixed={fixed} onFlip={() => markWatched(film, watched ? null : today())}
        detail={[lastSeen && day(lastSeen), rating !== null && `${rating}/5`].filter(Boolean).join(', ')}>Watched</Toggle>
      <Outside class="label hot" href={letterboxd(film)}>Open in Letterboxd</Outside>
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
          <div class="row nudge">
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
