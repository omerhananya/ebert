import { useEffect, useRef, useState } from 'preact/hooks';
import { addNote, Paper, useDraft } from './notes.tsx';
import type { Film } from './library.ts';
import { pillarName, sourcesFor, type Pack, type Pillar } from './pack.ts';
import { By, filmPath, today, tint, useLook } from './parts.tsx';
import { edit } from './store.ts';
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
    <main class="watch-mode watch">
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
      l.films.find((f) => f.id === film.id)!.markedWatched = today();
      if (l.pinned === film.id) l.pinned = null;
    });
    if (saved) go(filmPath(film, 'stayed'));
  };
  return (
    <main class="dark-step" style={tint(useLook(film))}>
      <h1>Did you finish it?</h1>
      <div class="stack">
        <button class="btn primary label wide" onClick={yes}>Yes, I watched it</button>
        <a class="btn label wide" href="#/">Not yet</a>
      </div>
    </main>
  );
}

export function Stayed({ film }: { film: Film }) {
  const { text, write, save } = useDraft(film.id), home = filmPath(film);
  const done = async () => { if (await save((notes) => addNote(notes, film.id, text, { moment: 'after' }))) go(home); };
  return <Paper film={film} name="What stayed with you?" idea="Before you read what anyone else thought." text={text} write={write} onSave={done} under={<a class="btn quiet label" href={home}>Skip</a>} />;
}

/** A note from the dark. It is about the pillar of the cue it was started on, and says so. */
function Jot({ film, about }: { film: Film; about: () => Pillar | undefined }) {
  const [pillar, setPillar] = useState<Pillar>();
  const [text, setText] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => { if (text !== null) field.current?.focus(); }, [text === null]);

  if (text === null) return <button class="btn label" onClick={() => { setSaved(false); setPillar(about()); setText(''); }} aria-live="polite">{saved ? 'Saved. Jot another' : 'Jot a note'}</button>;
  const submit = async (e: Event) => {
    e.preventDefault();
    if (text.trim() && !(await edit((l) => addNote(l.notes, film.id, text, { moment: 'during', pillar })))) return;
    setSaved(!!text.trim());
    setText(null);
  };
  return (
    <form class="jot" onSubmit={submit}>
      <input ref={field} class="field reading" aria-label={pillar ? `Note on ${pillar}` : 'Note'} placeholder={pillar && `On ${pillar}`} enterkeyhint="done" autocomplete="off" value={text} onInput={(e) => setText(e.currentTarget.value)} />
      <button class="btn label">{text.trim() ? 'Save' : 'Cancel'}</button>
    </form>
  );
}
