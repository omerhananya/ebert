import { useEffect, useRef, useState } from 'preact/hooks';
import { addNote, useDraft } from './film.tsx';
import type { Film } from './library.ts';
import { pillarName, sourcesFor, type Pack } from './pack.ts';
import { By, filmPath, today, tint, useLook } from './parts.tsx';
import { edit } from './store.ts';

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
  return (
    <main class="watch-mode watch">
      <a class="close label" href={filmPath(film, 'finished')} onClick={leave}>Close</a>
      <div class="cues" tabIndex={0} aria-label="Things to notice. Swipe to move between them.">
        {pack.during.filter((cue) => sourcesFor(pack, cue).length).map((cue, i) => (
          <section class="cue-text" key={i}>
            <p class="label">{pillarName(cue.pillar)}{cue.timestamp && `, around ${cue.timestamp.at}`}</p>
            <h2 class="cue">{cue.trigger}</h2>
            <p class="notice">{cue.notice}</p>
            <By pack={pack} item={cue} />
          </section>
        ))}
      </div>
      <Jot film={film} />
    </main>
  );
}

/** Moves on without leaving this step behind the back button. */
const leave = (e: MouseEvent) => { e.preventDefault(); location.replace((e.currentTarget as HTMLAnchorElement).href); };

export function Finished({ film }: { film: Film }) {
  const yes = async () => {
    const saved = await edit((l) => {
      l.films.find((f) => f.id === film.id)!.markedWatched = today();
      if (l.pinned === film.id) l.pinned = null;
    });
    if (saved) location.replace(filmPath(film, 'stayed'));
  };
  return (
    <main class="dark-step" style={tint(useLook(film))}>
      <h1>Did you finish it?</h1>
      <div class="stack">
        <button class="btn primary label wide" onClick={yes}>Yes, I watched it</button>
        <a class="btn label wide" href="#/" onClick={leave}>Not yet</a>
      </div>
    </main>
  );
}

export function Stayed({ film }: { film: Film }) {
  const { text, write, save } = useDraft(film);
  const done = async () => { if (await save('after')) location.replace(filmPath(film)); };
  return (
    <main class="dark-step write" style={tint(useLook(film))}>
      <h1 class="display">What stayed with you?</h1>
      <label class="body soft" for="stayed">Before you read what anyone else thought.</label>
      <textarea id="stayed" class="field words" value={text} onInput={(e) => write(e.currentTarget.value)} />
      <div class="pair">
        <a class="btn label" href={filmPath(film)} onClick={leave}>Skip</a>
        <button class="btn primary label" disabled={!text.trim()} onClick={done}>Save</button>
      </div>
    </main>
  );
}

function Jot({ film }: { film: Film }) {
  const [text, setText] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => { if (text !== null) field.current?.focus(); }, [text === null]);

  if (text === null) return <button class="btn label" onClick={() => { setSaved(false); setText(''); }} aria-live="polite">{saved ? 'Saved. Jot another' : 'Jot a note'}</button>;
  const submit = async (e: Event) => {
    e.preventDefault();
    if (text.trim() && !(await edit((l) => addNote(l.notes, film.id, text, 'during')))) return;
    setSaved(!!text.trim());
    setText(null);
  };
  return (
    <form class="jot" onSubmit={submit}>
      <input ref={field} class="field reading" aria-label="Note" enterkeyhint="done" autocomplete="off" value={text} onInput={(e) => setText(e.currentTarget.value)} />
      <button class="btn label">{text.trim() ? 'Save' : 'Cancel'}</button>
    </form>
  );
}
