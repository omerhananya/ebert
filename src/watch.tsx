// An evening with one film: the primer before it, one ring to touch while it runs, and what was kept once it is over.
import type { CSSProperties } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { drawMarks, drawPrimer, legible, PRIMER } from './art.ts';
import { begin, canBeOver, clockOf, finish, keepMoment, momentsOf, type Film } from './library.ts';
import { addNote, Paper, useDraft } from './notes.tsx';
import { pillarName, primerOf, type Pack } from './pack.ts';
import { Backdrop, By, filmPath, runtimeOf, tint, today, Top, useLook, useScene } from './parts.tsx';
import { moving, Picture, useBeads } from './picture.tsx';
import { draft, edit, useStore } from './store.ts';
import { Told } from './terms.tsx';
import { go } from './way.ts';

/** The pages that belong to the evening. The app is never reloaded under them. */
export const EVENING = /^(before|watch|finished|moments|stayed)$/;
const ABOVE = 154, LOWEST = 0.57; // px of poster and ribbons left over the words, and how far down the page the words begin at most

/** What the pack says of each pillar that spoils nothing, one at a time. The ribbons bend from one pillar into the next under the finger. */
export function Primer({ film, pack }: { film: Film; pack: Pack }) {
  const scene = useScene(film, pack), box = useRef<HTMLElement>(null), row = useRef<HTMLDivElement>(null), parts = primerOf(pack), pillars = parts.map((p) => p.pillar);
  // Every page of words begins at one height: where the longest of them still ends on the screen.
  useLayoutEffect(() => {
    const fit = () => {
      if (!row.current || !box.current) return;
      const tall = row.current.clientHeight, longest = Math.max(...[...row.current.querySelectorAll<HTMLElement>('section > div')].map((words) => words.offsetHeight));
      box.current.style.setProperty('--words', `${Math.round(Math.max(120, Math.min(innerHeight * LOWEST, tall - longest - 8)))}px`);
    };
    let next = 0;
    const sized = new ResizeObserver(() => { cancelAnimationFrame(next); next = requestAnimationFrame(fit); });
    sized.observe(row.current!);
    for (const words of row.current!.querySelectorAll('section > div')) sized.observe(words);
    fit();
    return () => { cancelAnimationFrame(next); sized.disconnect(); };
  }, []);
  return (
    <main class="primer" tabIndex={-1} ref={box} style={{ ...tint(useLook(film)), '--above': `${ABOVE}px` } as CSSProperties}>
      <h1 class="unseen">{film.title}, before you watch</h1>
      <div class="opening"><Backdrop film={film} /><header /></div>
      <Picture draw={(g, w, h, t) => {
        const scale = h / PRIMER.height, at = (row.current?.scrollLeft ?? 0) / (row.current?.clientWidth || 1);
        g.scale(scale, scale);
        drawPrimer(g, w / scale, t, scene, pillars, moving() ? at : Math.round(at));
      }} />
      <div class="pages" ref={row} tabIndex={0} role="region" aria-label="Before you watch. Swipe for the next pillar.">
        {parts.map(({ pillar, note }) => (
          <section key={pillar}><div><h2>{pillarName(pillar)}</h2><p class="reading"><Told pack={pack} text={note.text} /></p><By pack={pack} item={note} /></div></section>
        ))}
      </div>
      <a class="btn primary label" href={filmPath(film, 'watch')}>The film has started</a>
      <Top back={film.title} />
    </main>
  );
}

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
      } catch { /* low power mode can refuse; the ring still works */ }
    };
    void ask();
    document.addEventListener('visibilitychange', ask);
    return () => { left = true; document.removeEventListener('visibilitychange', ask); void lock?.release(); };
  }, []);
}

const PATIENCE = 5000; // ms a word is waited for
/** While the film runs: one ring. A touch keeps the moment at once, and a word can go with it. Nothing here comes from anyone else. */
export function Watch({ film }: { film: Film }) {
  useAwake();
  const { library } = useStore(), [asked, setAsked] = useState<string | null>(null), asks = useRef<string | null>(null), wait = useRef(0), word = useRef('');
  const kept = momentsOf(library, film.id), now = kept.find((n) => n.id === asked), text = asked ? library.unsaved[asked] ?? '' : '';
  word.current = text;
  useLayoutEffect(() => { const at = new Date().toISOString(); void edit((l) => begin(l, film.id, at)); }, []);
  const ask = (id: string | null) => { clearTimeout(wait.current); asks.current = id; setAsked(id); };
  /** Puts the word with its moment, and shows the empty ring again. */
  const done = () => {
    const id = asks.current, said = word.current.trim(), at = new Date().toISOString();
    ask(null);
    if (id && said) void edit((l) => { const note = l.notes.find((n) => n.id === id); if (note) { note.text = said; note.updatedAt = at; } delete l.unsaved[id]; });
    else if (id) void draft((unsaved) => { delete unsaved[id]; });
  };
  useEffect(() => () => { if (asks.current) done(); }, []); // a word begun is not lost when the page is left
  const keep = () => {
    if (asks.current) return;
    const id = crypto.randomUUID(), at = new Date().toISOString();
    void edit((l) => keepMoment(l, film.id, id, at));
    ask(id);
    wait.current = window.setTimeout(done, PATIENCE);
  };
  const undo = () => { const id = asks.current; ask(null); void edit((l) => { l.notes = l.notes.filter((n) => n.id !== id); delete l.unsaved[id!]; }); };
  const over = async () => {
    const at = new Date().toISOString();
    if (!canBeOver(library, runtimeOf(film), at)) return go(filmPath(film, 'finished'));
    if (await edit((l) => finish(l, film.id, today()))) go(filmPath(film, kept.length ? 'moments' : 'stayed'));
  };
  const before = kept.filter((n) => n.id !== asked).slice(-8).reverse();
  return (
    <main class="watch-mode watch" tabIndex={-1}>
      <h1 class="unseen">{film.title}</h1>
      <button class="corner label" onClick={now ? undo : over}>{now ? 'Undo' : 'The film is over'}</button>
      <div class="ring-of">
        <div class="so-far" aria-hidden="true">{before.map((n) => <i key={n.id} />)}</div>
        <button class={now ? 'hoop full' : 'hoop'} aria-label="Keep this moment" aria-disabled={!!now} onClick={keep} />
      </div>
      <div class="says">
        <p role="status" class={now ? 'display' : 'idea'}>{now ? `Kept, ${clockOf(now.at)}` : !kept.length && !asked && 'Touch when something strikes you.'}</p>
        {now && (
          <form class="typed" onSubmit={(e) => { e.preventDefault(); done(); }}>
            <input class="field" aria-label="A word to remember it by" placeholder="A word, if you like" enterkeyhint="done" autocomplete="off" value={text} onFocus={() => clearTimeout(wait.current)}
              onInput={(e) => { const value = word.current = e.currentTarget.value, id = now.id; clearTimeout(wait.current); void draft((unsaved) => { unsaved[id] = value; }); }} />
            <button class="end" aria-label="Save" />
          </form>
        )}
      </div>
    </main>
  );
}

/** Asked only when the film cannot be over yet by its length, or its length is not known. */
export function Finished({ film }: { film: Film }) {
  const { library } = useStore(), some = momentsOf(library, film.id).length > 0;
  const yes = async () => { if (await edit((l) => finish(l, film.id, today()))) go(filmPath(film, some ? 'moments' : 'stayed')); };
  return (
    <main class="dark-step" tabIndex={-1} style={tint(useLook(film))}>
      <h1>Did you finish it?</h1>
      <div class="stack">
        <button class="btn primary label wide" onClick={yes}>Yes, I watched it</button>
        <a class="btn label wide" href={filmPath(film, 'watch')}>Not yet</a>
      </div>
    </main>
  );
}

/** The moments kept, in the order of the film. Each opens on paper, to say what it was. */
export function Moments({ film }: { film: Film }) {
  const { library } = useStore(), look = useLook(film), kept = momentsOf(library, film.id), { box, beads } = useBeads(), colour = look.colours[0];
  return (
    <main class="moments" tabIndex={-1} ref={box} style={tint(look)}>
      <Picture draw={(g, w, h, t) => drawMarks(g, w, h, t, colour, beads(g).map((bead) => ({ ...bead, colour })))} />
      <h1 class="display">What was it?</h1>
      <p class="body soft">Before you read what anyone else thought.</p>
      <ol>
        {kept.map((n) => (
          <li key={n.id}><a href={filmPath(film, `edit-${n.id}`)}>
            <i data-full={n.text ? 1 : 0} />
            <span class="caption" style={{ color: legible(colour) }}>{clockOf(n.at)}</span>
            <span class={n.text ? 'title' : 'title soft'}>{n.text || 'Say what it was'}</span>
          </a></li>
        ))}
      </ol>
      <a class="btn primary label" href={filmPath(film)}>Go to the film</a>
      <Top back={film.title} />
    </main>
  );
}

/** When nothing was kept, one question about the whole of it. */
export function Stayed({ film }: { film: Film }) {
  const { text, write, save } = useDraft(`${film.id} stayed`), home = filmPath(film);
  const done = async () => { if (await save((notes) => addNote(notes, film.id, text, { moment: 'after' }))) go(home); };
  return <Paper film={film} name="What stayed with you?" idea="Before you read what anyone else thought." text={text} write={write} onSave={done} under={<a class="btn quiet label" href={home}>Skip</a>} />;
}
