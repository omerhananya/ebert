import { useEffect, useState } from 'preact/hooks';
import { addToWatchlist, isWatched, listedAs, ratingOf, viewingsOf, type Film, type Note } from './library.ts';
import { PILLARS, pillarName, sourcesFor, type Pack, type PackNote } from './pack.ts';
import { Confirm, day, filmPath, Outside, Parts, Poster, SourcedNote, today } from './parts.tsx';
import { edit, requestPack, useStore } from './store.ts';

const letterboxd = (film: Film) =>
  film.filmLink ?? film.shortLink ?? (film.tmdbId ? `https://letterboxd.com/tmdb/${film.tmdbId}/` : null) ??
  `https://letterboxd.com/search/${encodeURIComponent([film.title, film.year].filter(Boolean).join(' '))}/`;

/** The film's own page, in one of the two forms the research workflow can read. */
const filmPage = (film: Film) => film.filmLink ?? (film.tmdbId ? `https://letterboxd.com/tmdb/${film.tmdbId}/` : null);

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
      <div class="row">
        <button class="btn label" disabled={said === 'Sending'} onClick={send}>Request a pack</button>
      </div>
      <p class="body soft" role="status">{said}</p>
    </div>
  );
}

// The part last open on each film, kept while the app is open.
const parts = new Map<string, string>();

export function FilmPage({ film }: { film: Film }) {
  const { library, packs, meta } = useStore();
  const pack = packs.get(film.id);
  const details = meta[film.id];
  const watched = isWatched(library, film);
  const rating = ratingOf(library, film);
  const lastSeen = viewingsOf(library, film.id)[0]?.date ?? film.markedWatched;
  const director = pack?.film.director ?? details?.crew.filter((c) => c.job === 'Director').map((c) => c.name).join(', ');
  const runtime = pack?.film.runtime ?? details?.runtime;
  const [chosen, choose] = useState(parts.get(film.id));
  const part = chosen ?? (watched ? 'After' : 'Before');
  const show = (name: string) => { parts.set(film.id, name); choose(name); };
  const pinned = library.pinned === film.id;
  const listed = listedAs(library, film);
  const status = [
    watched && [lastSeen ? `Watched ${day(lastSeen)}` : 'Watched', rating !== null && `rated ${rating}/5`].filter(Boolean).join(', '),
    listed && (listed === 'here' ? 'On your watchlist, not on Letterboxd yet' : 'On your watchlist'),
  ].filter(Boolean);

  useEffect(() => { void edit((l) => { l.opened[film.id] = new Date().toISOString(); }); }, [film.id]);

  const unlist = () => edit((l) => { l.watchlist = l.watchlist.filter((w) => w.filmId !== film.id); });
  const sent = () => edit((l) => { delete l.watchlist.find((w) => w.filmId === film.id)!.here; });
  const mark = (date: string | null) => edit((l) => { l.films.find((f) => f.id === film.id)!.markedWatched = date; });

  return (
    <>
      <section class="stack loose">
        <div class="hd">
          <Poster film={film} big />
          <div class="stack">
            <h1 class="title">{film.title}</h1>
            <p class="caption soft">{[director, film.year, runtime && `${runtime} min`].filter(Boolean).join(', ')}</p>
            {status.map((line) => <p class="caption soft" key={String(line)}>{line}</p>)}
          </div>
        </div>
        <div class="row">
          <button class={pinned ? 'btn chosen label' : 'btn label'} aria-pressed={pinned}
            onClick={() => edit((l) => { l.pinned = pinned ? null : film.id; })}>{pinned ? 'Pinned for tonight' : 'Pin for tonight'}</button>
          {/* A film watched today would leave the list at once. */}
          {!listed && (lastSeen ?? '') < today() && <button class="btn label" onClick={() => edit((l) => addToWatchlist(l, film.id, today()))}>Add to watchlist</button>}
          {!watched && <button class="btn label" onClick={() => mark(today())}>Mark as watched</button>}
          {film.markedWatched && <button class="btn quiet label" onClick={() => mark(null)}>Undo watched</button>}
          {listed !== 'here' && <Outside class="btn quiet label" href={letterboxd(film)}>Open in Letterboxd</Outside>}
        </div>
        {listed === 'here' && (
          <div class="card stack">
            <p class="body">To send this to Letterboxd, open its page there and add it to your watchlist.</p>
            <div class="row">
              <Outside class="btn label" href={letterboxd(film)}>Open in Letterboxd</Outside>
              <button class="btn label" onClick={sent}>I added it there</button>
              <button class="btn quiet label" onClick={unlist}>Remove from watchlist</button>
            </div>
          </div>
        )}
        {!pack && <NoPack film={film} />}
      </section>

      <section class="stack loose">
        {pack && <Parts names={['Before', 'After', 'Reading', 'Notes']} open={part} onOpen={show} />}

        {pack && part === 'Before' && (
          <>
            <Folds name="before" pack={pack} groups={PILLARS.map((p) => ({ label: pillarName(p), title: pack.pillars[p].title, notes: pack.pillars[p].notes }))} />
            <a class="btn primary label wide" href={`${filmPath(film)}/watch`}>Start watching</a>
          </>
        )}

        {pack && part === 'After' && (watched ? (
          <Folds name="after" pack={pack} groups={[
            ...PILLARS.flatMap((p) => pack.pillars[p].after ? [{ label: pillarName(p), title: pack.pillars[p].title, notes: [pack.pillars[p].after] }] : []),
            ...pack.reactions.map((r) => ({ title: r.question, notes: r.views })),
            { title: 'Stories from the set', notes: pack.anecdotes },
          ]} />
        ) : <p class="body soft">This opens once you have watched the film.</p>)}

        {pack && part === 'Reading' && (
          <div>
            {pack.reading.filter((r) => sourcesFor(pack, r).length).map((r, i) => (
              <details class="fold" name="reading" key={i}>
                <summary class="voice">{r.title}<span class="caption soft">{r.minutes} min</span></summary>
                <div class="stack">
                <span class="caption soft">{r.author}, {r.outlet}, {r.year}</span>
                <span class="caption soft">
                  {[r.kind[0].toUpperCase() + r.kind.slice(1), r.spoiler === 'none' ? 'no spoilers' : `${r.spoiler} spoilers`, r.paywalled && 'paywalled'].filter(Boolean).join(', ')}
                </span>
                <p class="body">{r.covers}</p>
                <div class="row"><Outside class="btn label" href={r.url}>Read it</Outside></div>
                </div>
              </details>
            ))}
          </div>
        )}

        {(!pack || part === 'Notes') && <Notes film={film} heading={!pack} />}
      </section>
    </>
  );
}

function Folds({ name, pack, groups }: { name: string; pack: Pack; groups: { label?: string; title: string; notes: PackNote[] }[] }) {
  return (
    <div>
      {groups.map((group, i) => (
        <details class="fold" name={name} key={i} open={i === 0}>
          <summary class="body">{group.title}{group.label && <span class="caption soft">{group.label}</span>}</summary>
          <div class="card pair">{group.notes.map((n, j) => <SourcedNote key={j} pack={pack} note={n} card={false} />)}</div>
        </details>
      ))}
    </div>
  );
}

function Notes({ film, heading }: { film: Film; heading: boolean }) {
  const { library } = useStore();
  const text = library.unsaved[film.id] ?? '';
  const notes = library.notes.filter((n) => n.filmId === film.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const add = () => edit((l) => { addNote(l.notes, film.id, text); delete l.unsaved[film.id]; });
  return (
    <section class="stack">
      {heading && <h2 class="heading">Notes</h2>}
      <textarea class="field voice" rows={4} aria-label={`New note on ${film.title}`} placeholder="Your thoughts" value={text}
        onInput={(e) => { const value = e.currentTarget.value; void edit((l) => { if (value) l.unsaved[film.id] = value; else delete l.unsaved[film.id]; }); }} />
      <div class="row"><button class="btn label" disabled={!text.trim()} onClick={add}>Save note</button></div>
      <div>{notes.map((n) => <OwnNote key={n.id} note={n} />)}</div>
    </section>
  );
}

export function addNote(notes: Note[], filmId: string, text: string) {
  const now = new Date().toISOString();
  notes.push({ id: crypto.randomUUID(), filmId, text: text.trim(), createdAt: now, updatedAt: now });
}

function OwnNote({ note }: { note: Note }) {
  const [draft, setDraft] = useState<string | null>(null);
  const saveEdit = async () => {
    const saved = await edit((l) => { Object.assign(l.notes.find((n) => n.id === note.id)!, { text: draft!.trim(), updatedAt: new Date().toISOString() }); });
    if (saved) setDraft(null);
  };
  return (
    <article class="read">
      {draft === null ? (
        <>
          <p class="voice own">{note.text}</p>
          <span class="caption soft">{day(note.createdAt)}</span>
          <div class="row nudge">
            <button class="btn quiet label" onClick={() => setDraft(note.text)}>Edit</button>
            <Confirm ask="Delete" sure="Delete this note" onYes={() => edit((l) => { l.notes = l.notes.filter((n) => n.id !== note.id); })} />
          </div>
        </>
      ) : (
        <div class="stack">
          <textarea class="field voice" rows={4} aria-label="Edit note" value={draft} onInput={(e) => setDraft(e.currentTarget.value)} />
          <div class="row">
            <button class="btn label" disabled={!draft.trim()} onClick={saveEdit}>Save</button>
            <button class="btn quiet label" onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </div>
      )}
    </article>
  );
}
