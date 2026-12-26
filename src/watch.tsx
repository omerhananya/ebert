import { useEffect, useRef, useState } from 'preact/hooks';
import { ABOUT, addNote, Paper, useDraft } from './notes.tsx';
import { moveOn, type Film } from './library.ts';
import { PILLARS, pillarName, sourcesFor, type Pack, type Pillar } from './pack.ts';
import { By, filmPath, today, tint, useLook } from './parts.tsx';
import { draft, edit, useStore } from './store.ts';
import { Told } from './terms.tsx';
import { go } from './way.ts';

/** Keeps the screen on, and asks again when he returns to the app. */
function useAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let left = false;
    const ask = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock?.request('screen');
        if (left) void next?.release();
        else lock = next;
      } catch { /* low power mode can refuse; the cues still work */ }
    };
    void ask();
    document.addEventListener('visibilitychange', ask);
    return () => { left = true; document.removeEventListener('visibilitychange', ask); void lock?.release(); };
  }, []);
}

export function Watch({ film, pack }: { film: Film; pack: Pack }) {
  useAwake();
  const row = useRef<HTMLDivElement>(null), cues = pack.during.filter((cue) => sourcesFor(pack, cue).length);
  /** The pillar of the cue on the screen. */
  const about = () => cues[Math.round(row.current!.scrollLeft / row.current!.clientWidth)]?.pillar;
  return (
    <main class="watch-mode watch" tabIndex={-1}>
      <h1 class="unseen">{film.title}</h1>
      <a class="close label" href={filmPath(film, 'finished')}>Close</a>
      <div class="cues" ref={row} tabIndex={0} aria-label="Things to notice. Swipe to move between them.">
        {cues.map((cue, i) => (
          <section class="cue-text" key={i}>
            <p class="label">{pillarName(cue.pillar)}{cue.timestamp && `, around ${cue.timestamp.at}`}</p>
            <h2 class="cue"><Told pack={pack} text={cue.trigger} dark /></h2>
            <p class="notice"><Told pack={pack} text={cue.notice} dark /></p>
            <By pack={pack} item={cue} />
          </section>
        ))}
      </div>
      <Jot film={film} about={about} />
    </main>
  );
}

export function Finished({ film }: { film: Film }) {
  const yes = async () => {
    const saved = await edit((l) => {
      const seen = l.films.find((f) => f.id === film.id)!, before = seen.markedWatched;
      // The day he saw it before is kept as a viewing.
      if (before && before !== today()) l.viewings.push({ filmId: film.id, date: before, rating: null, liked: false, rewatch: false, review: null, feedId: null, entryLink: null, exportLink: null });
      seen.markedWatched = today();
      moveOn(l, film.id);
    });
    if (saved) go(filmPath(film, 'stayed'));
  };
  return (
    <main class="dark-step" tabIndex={-1} style={tint(useLook(film))}>
      <h1>Did you finish it?</h1>
      <div class="stack">
        <button class="btn primary label wide" onClick={yes}>Yes, I watched it</button>
        <a class="btn label wide" href="#/">Not yet</a>
      </div>
    </main>
  );
}

export function Stayed({ film }: { film: Film }) {
  const { text, write, save } = useDraft(`${film.id} stayed`), home = filmPath(film);
  const done = async () => { if (await save((notes) => addNote(notes, film.id, text, { moment: 'after' }))) go(home); };
  return <Paper film={film} name="What stayed with you?" idea="Before you read what anyone else thought." text={text} write={write} onSave={done} under={<a class="btn quiet label" href={home}>Skip</a>} />;
}

/** A note from the dark. It is about the pillar of the cue it was started on, and says so. What is typed is kept from the first letter, also when the page is left. */
function Jot({ film, about }: { film: Film; about: () => Pillar | undefined }) {
  const key = `${film.id} jot`, { text, write, save, drop } = useDraft(key), { library } = useStore(), pillar = PILLARS.find((p) => p === library.unsaved[key + ABOUT]);
  const [open, setOpen] = useState(!!text);
  const [saved, setSaved] = useState(false);
  const field = useRef<HTMLInputElement>(null), busy = useRef(false);
  useEffect(() => { if (open) field.current?.focus(); }, [open]);

  if (!open) return <button class="btn label" onClick={() => { const on = about(); setSaved(false); setOpen(true); void draft((unsaved) => { if (on) unsaved[key + ABOUT] = on; else delete unsaved[key + ABOUT]; }); }} aria-live="polite">{saved ? 'Saved. Jot another' : 'Jot a note'}</button>;
  const submit = async (e: Event) => {
    e.preventDefault();
    if (busy.current) return; // two quick taps are one
    busy.current = true;
    const words = !!text.trim(), done = !words || await save((notes) => addNote(notes, film.id, text, { moment: 'during', pillar }));
    busy.current = false;
    if (!done) return;
    if (!words) drop();
    setSaved(words);
    setOpen(false);
  };
  return (
    <form class="jot typed" onSubmit={submit}>
      <input ref={field} class="field" aria-label={pillar ? `Note on ${pillar}` : 'Note'} placeholder={pillar && `On ${pillar}`} enterkeyhint="done" autocomplete="off" value={text} onInput={(e) => write(e.currentTarget.value)} />
      {text.trim() ? <button class="end" aria-label="Save" /> : <button class="btn label">Cancel</button>}
    </form>
  );
}
