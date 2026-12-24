import { useEffect, useRef, useState } from 'preact/hooks';
import { addNote } from './film.tsx';
import type { Film } from './library.ts';
import { sourcesFor, type Pack } from './pack.ts';
import { Outside } from './parts.tsx';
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

export function Watch({ film, pack, onClose }: { film: Film; pack: Pack; onClose: () => void }) {
  useAwake();
  return (
    <main class="watch-mode watch">
      <button class="close label" onClick={onClose}>Close</button>
      <div class="cues" tabIndex={0} aria-label="Cues. Swipe to move between them.">
        {pack.during.filter((cue) => sourcesFor(pack, cue).length).map((cue, i) => (
          <section class="cue-text" key={i}>
            <h2 class="cue">{cue.trigger}</h2>
            <p class="voice">{cue.notice}</p>
            <p class="caption">
              {cue.lens[0].toUpperCase() + cue.lens.slice(1)}
              {cue.timestamp && `, around ${cue.timestamp.at}`}
              {sourcesFor(pack, cue).map((s) => <span key={s.id}><br /><Outside href={s.url}>{s.person}, {s.outlet}, {s.year}{s.quotedBy && `, quoted by ${s.quotedBy}`}</Outside></span>)}
            </p>
          </section>
        ))}
      </div>
      <Jot film={film} />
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
    if (text.trim() && !(await edit((l) => addNote(l.notes, film.id, text)))) return;
    setSaved(!!text.trim());
    setText(null);
  };
  return (
    <form class="jot" onSubmit={submit}>
      <input ref={field} class="field voice" aria-label="Note" enterkeyhint="done" autocomplete="off" value={text} onInput={(e) => setText(e.currentTarget.value)} />
      <button class="btn label">{text.trim() ? 'Save' : 'Cancel'}</button>
    </form>
  );
}
