// His own words: on a film's pages, while writing, and all together in the Notebook.
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { drawNotes, drawWords, lengthsOf, mix, GROUND } from './art.ts';
import { bare, isWatched, lastTime, markdownOf, plain, wordsOf, type Film, type Note, type Source, type Words } from './library.ts';
import type { Pack } from './pack.ts';
import { Confirm, day, filmPath, letterboxd, Poster, tint, today, Top, useLook, useScene } from './parts.tsx';
import { Picture } from './picture.tsx';
import { Unfolding } from './pages.tsx';
import { send } from './send.ts';
import { edit, useStore } from './store.ts';
import { AGAIN, go } from './way.ts';

export function addNote(notes: Note[], filmId: string, text: string, { moment, review, from }: Pick<Note, 'moment' | 'review' | 'from'> = {}) {
  const now = new Date().toISOString();
  notes.push({ id: crypto.randomUUID(), filmId, text: text.trim(), createdAt: now, updatedAt: now, ...(moment && { moment }), ...(review && { review }), ...(from && { from }) });
}

/** Words being written, kept safe under `key` before they are saved. */
export function useDraft(key: string, before = '') {
  const { library } = useStore();
  return {
    text: library.unsaved[key] ?? before,
    write: (value: string) => { void edit((l) => { if (value !== before) l.unsaved[key] = value; else delete l.unsaved[key]; }); },
    save: (change: (notes: Note[]) => void) => edit((l) => { change(l.notes); delete l.unsaved[key]; }),
  };
}

const about = (w: Words) => [w.kind, w.date && day(w.date)].filter(Boolean).join(', ');
/** The words themselves. A line he kept stands in quotation marks, over who wrote it. */
const Said = ({ words: { text, from } }: { words: Words }) => <><span class={size(text)}>{from ? `“${text}”` : text}</span>{from && <span class="caption soft">{from.author} ({from.outlet})</span>}</>;
const size = (text: string) => (text.length > 260 ? 'wrote long' : 'wrote');

/** What he wrote about the film before, right under its title. It opens his notes. */
export function LastTime({ film }: { film: Film }) {
  const { library } = useStore();
  const { colours } = useLook(film), words = isWatched(library, film) && lastTime(wordsOf(library, film.id));
  if (!words) return null;
  const lengths = lengthsOf(words.text), date = words.date && day(words.date);
  return (
    <a class="last-time" href={filmPath(film, 'notes')}>
      <Picture class="slabs" draw={(g, w, h, t) => drawWords(g, w, h, t, lengths, [[3, colours[0]]], 9)} />
      <p class="caption soft">{date === day(today()) ? 'Today' : ['Last time', date].filter(Boolean).join(', ')}</p>
      <p class="wrote">{words.text}</p>
    </a>
  );
}

/** Copies the review and opens the film at Letterboxd, where he pastes it himself. */
function HandOff({ film, text }: { film: Film; text: string }) {
  const [said, setSaid] = useState('');
  const copy = () => { navigator.clipboard?.writeText(text).then(() => setSaid('Copied. Paste it on Letterboxd.'), () => setSaid('It could not be copied.')) ?? setSaid('It could not be copied.'); };
  return <div><a class="btn label" href={letterboxd(film)} target="_blank" rel="noopener noreferrer" onClick={copy}>Copy and open Letterboxd</a><p class="caption soft" role="status">{said}</p></div>;
}

export function NotesPage({ film, pack }: { film: Film; pack?: Pack }) {
  const { library } = useStore();
  const scene = useScene(film, pack), all = wordsOf(library, film.id), own = all.filter((w) => !w.from), lines = own.map((w) => lengthsOf(w.text));
  return (
    <>
      <Unfolding name="Notes" idea={all.length ? `What you wrote${own.length < all.length ? ' and kept' : ''}, newest first.` : 'Nothing written yet.'} draw={(g, _w, _h, t) => drawNotes(g, scene, lines, t)} near={(g, _w, _h, t) => drawNotes(g, scene, lines, t, true)}>
        <div>
          <a class="btn primary label" href={filmPath(film, 'write')}>Write a note</a>
          <a class="btn wide label" href={filmPath(film, 'review')}>Write a review</a>
        </div>
        {all.length > 0 && (
          <div class="all-words">
            {all.map((w, i) => {
              const inside = <><span class="caption soft">{!w.from && <i style={{ background: scene.colours[own.indexOf(w) % 3] }} />}{about(w)}</span><Said words={w} /></>;
              return (
                <article key={w.id ?? `${w.date} ${i}`}>
                  {w.id ? <a class="words-of" href={filmPath(film, `edit-${w.id}`)}>{inside}</a> : <div class="words-of">{inside}</div>}
                  {w.kind === 'Review' && <HandOff film={film} text={w.text} />}
                </article>
              );
            })}
          </div>
        )}
      </Unfolding>
      <Top back={film.title} film={film} />
    </>
  );
}

/** Writing, on paper. `under` is what else can be done here. */
export function Paper({ film, name, idea, text, write, empty = !text.trim(), onSave, under }: { film: Film; name: string; idea?: string; text: string; write: (text: string) => void; empty?: boolean; onSave: () => void; under?: ComponentChildren }) {
  return (
    <main class="writing" style={tint(useLook(film))}>
      <Top back={film.title} film={film} />
      <h1>{name}</h1>
      {idea && <p class="body soft">{idea}</p>}
      <div class="sheet-of"><textarea class="words" aria-label={name} placeholder="Write here" value={text} onInput={(e) => write(e.currentTarget.value)} /></div>
      <button class="btn primary label" disabled={empty} onClick={onSave}>Save</button>
      {under && <div class="row">{under}</div>}
    </main>
  );
}

/** The pages of a film that are for writing: a note, a review, a line from something in the pack, or one of them again. */
export const WRITES = /^(write|review|line-\d+|edit-.+)$/;
export function Write({ film, pack, page }: { film: Film; pack?: Pack; page: string }) {
  const { library } = useStore();
  const note = page.startsWith('edit-') ? library.notes.find((n) => n.id === page.slice(5)) : undefined;
  const review = note ? !!note.review : page === 'review';
  const piece = page.startsWith('line-') ? pack?.reading[Number(page.slice(5))] : undefined;
  const from: Source | undefined = note?.from ?? (piece && { title: piece.title, author: piece.author, outlet: piece.outlet, url: piece.url });
  const { text, write, save } = useDraft(note?.id ?? (from ? `${film.id} ${from.url}` : review ? `${film.id} review` : film.id), note?.text);
  const back = () => go(filmPath(film, piece ? 'reading' : 'notes')), words = from ? bare(text) : text.trim();
  const keep = async (change: (notes: Note[]) => void) => { if (await save(change)) back(); };
  return (
    <Paper film={film} name={from ? 'A line to keep' : review ? 'Your review' : 'Your note'} idea={from ? `From “${from.title}” by ${from.author}. Copy it there and paste it here.` : review ? 'It stays on this phone. You can copy it to Letterboxd from your notes.' : undefined} text={text} write={write} empty={!words}
      onSave={() => keep((notes) => {
        const old = note && notes.find((n) => n.id === note.id);
        if (old) { old.text = words; old.updatedAt = new Date().toISOString(); } else addNote(notes, film.id, words, { review, from });
      })}
      under={note && <Confirm ask="Delete" sure="Delete it for good" onYes={() => keep((notes) => { notes.splice(notes.findIndex((n) => n.id === note.id), 1); })} />} />
  );
}

/** One film in the Notebook, and everything he wrote about it. */
function Chapter({ film, words }: { film: Film; words: Words[] }) {
  const colour = useLook(film).colours[0], lengths = lengthsOf((words.find((w) => !w.from) ?? words[0]).text);
  return (
    <section class="chapter">
      <a class="chapter-of" href={filmPath(film, 'notes')}>
        <Picture class="slabs" draw={(g, w, h, t) => drawWords(g, w, h, t, lengths, [[19, colour], [36, mix(colour, GROUND, 0.6)]], 11)} />
        <Poster film={film} /><h2 class={film.title.length > 24 ? 'heading soft-long' : 'heading'}>{film.title}</h2>
      </a>
      {words.map((w, i) => <a class="words-of" key={w.id ?? i} href={filmPath(film, w.id ? `edit-${w.id}` : 'notes')}><span class="caption soft">{about(w)}</span><Said words={w} /></a>)}
    </section>
  );
}

let kept = ''; // the search, while the app is open
export function Notebook() {
  const { library } = useStore();
  const [query, setQuery] = useState(kept), [said, setSaid] = useState('');
  const save = () => send(markdownOf(library, day), `ebert-notebook-${today()}.md`, 'text/markdown').then(() => setSaid(''), () => setSaid('The file could not be shared.'));
  const find = (text: string) => { kept = text; setQuery(text); };
  useEffect(() => { const leave = () => find(''); addEventListener(AGAIN, leave); return () => removeEventListener(AGAIN, leave); }, []);
  const all = wordsOf(library), wanted = plain(query), films = new Map(library.films.map((f) => [f.id, f]));
  const found = all.filter((w) => plain(`${w.text} ${w.from ? `${w.from.author} ${w.from.title}` : ''}`).includes(wanted) || plain(films.get(w.filmId)!.title).includes(wanted));
  return (
    <div class="plain films">
      <div class="head"><h1 class="display">Notebook</h1></div>
      {all.length > 0 && (
        <div class="search">
          <input class="field body" type="search" placeholder="Find in your notes" aria-label="Find in your notes" autocomplete="off" value={query} onInput={(e) => find(e.currentTarget.value)} />
          {query && <button aria-label="Clear the search" onClick={() => find('')}><svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" /></svg></button>}
        </div>
      )}
      {[...new Set(found.map((w) => w.filmId))].map((id) => <Chapter key={id} film={films.get(id)!} words={found.filter((w) => w.filmId === id)} />)}
      {!found.length && <p class="body soft" role="status">{all.length ? 'Nothing you wrote has these words.' : 'What you write about a film is kept here. Notes is at the end of its page once you have seen it.'}</p>}
      {all.length > 0 && !wanted && <div><button class="btn label" onClick={save}>Save it all as text</button><p class="caption soft" role="status">{said}</p></div>}
    </div>
  );
}
