// An evening with one film: the primer before it, one ring to touch while it runs, and what was kept once it is over.
import type { CSSProperties } from 'preact';
import { Fragment } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { drawMarks, drawPrimer, legible, PRIMER } from './art.ts';
import { begin, canBeOver, clockOf, finish, gapsOf, isImpression, keepMoment, momentsOf, pause, pausedBefore, playedOf, ratingOf, type Film } from './library.ts';
import { addNote, Paper, useDraft } from './notes.tsx';
import { knownFrom, leadsOn, whereNext } from './next.ts';
import { EACH, QUICK } from './motion.ts';
import { pillarName, primerOf, type Pack, type Pillar } from './pack.ts';
import { Backdrop, By, filmPath, Poster, runtimeOf, tint, today, Top, useLook, useScene, printed } from './parts.tsx';
import { moving, Picture, useBeads } from './picture.tsx';
import { WAVES } from './scene.ts';
import { draft, edit, useStore } from './store.ts';
import { Told } from './terms.tsx';
import { go } from './way.ts';

/** The pages that belong to the evening. The app is never reloaded under them. */
export const EVENING = /^(before|watch|finished|moments|stayed|noticed|next)$/;
const ABOVE = 154, LOWEST = 0.57; // px of poster and ribbons left over the words, and how far down the page the words begin at most

/** What the pack says of each pillar that spoils nothing, one at a time. Without that, whom the reader knows from films they have seen. */
export function Primer({ film, pack }: { film: Film; pack?: Pack }) {
  const { library, meta } = useStore(), told = pack ? primerOf(pack) : [];
  return <Swiped film={film} pack={pack} name="Before you watch" on={['The film has started', 'watch']}
    parts={told.length ? told.map(({ pillar, note }) => ({ pillar, head: pillarName(pillar), text: note.text, sources: note.sources }))
      : knownFrom(library, film, meta).map(({ pillar, text, film: from }) => ({ pillar, head: pillarName(pillar), text, sources: [], from }))} />;
}

/** Its twin, for after the film and after the reader's own moments: what other people noticed, and where. */
export function Noticed({ film, pack }: { film: Film; pack: Pack }) {
  const { library, meta, packs } = useStore(), more = leadsOn(whereNext(library, film, meta, packs));
  return <Swiped film={film} pack={pack} name="Others noticed" on={more ? ['Where next', 'next'] : ['Done for tonight', '']}
    parts={pack.during.map(({ pillar, trigger, notice, sources }) => ({ pillar, head: trigger, text: notice, sources, long: true }))} />;
}
/** The page after the reader's own words: what others noticed, or else where the film leads, or else its own page. */
function useAfter(film: Film): string {
  const { library, meta, packs } = useStore();
  if (packs.get(film.id)?.during.length) return filmPath(film, 'noticed');
  return leadsOn(whereNext(library, film, meta, packs)) ? filmPath(film, 'next') : filmPath(film);
}

interface Part { pillar: Pillar; head: string; text: string; sources: string[]; long?: boolean; /** The film that the words are about. */ from?: Film }
/** Pages side by side, under the poster. The ribbons bend from one pillar into the next under the finger. */
function Swiped({ film, pack, name, parts, on }: { film: Film; pack?: Pack; name: string; parts: Part[]; on: [name: string, page: string] }) {
  const scene = useScene(film, pack), box = useRef<HTMLElement>(null), row = useRef<HTMLDivElement>(null), pillars = parts.map((p) => p.pillar);
  const [, turned] = useState(0); // with the animations off, the drawing changes with the page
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
      <h1 class="unseen">{film.title}, {name.toLowerCase()}</h1>
      <div class="opening"><Backdrop film={film} /><header /></div>
      <Picture draw={(g, w, h, t) => {
        const scale = h / PRIMER.height, at = (row.current?.scrollLeft ?? 0) / (row.current?.clientWidth || 1);
        g.scale(scale, scale);
        drawPrimer(g, w / scale, t, scene, pillars, moving() ? at : Math.round(at));
      }} />
      <div class="pages" ref={row} onScroll={(e) => { if (!moving()) turned(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth)); }} tabIndex={0} role="region" aria-label={`${name}. Swipe for the next page.`}>
        {parts.map((part) => (
          <section key={part.head}><div><h2 class={part.long ? 'long' : undefined}>{part.head}</h2>{part.from ? <div class="known"><Poster film={part.from} /><p>{part.text}</p></div> : pack && <><p class="reading"><Told pack={pack} text={part.text} page={parts.filter((p) => !p.from).map((p) => p.text)} /></p><By pack={pack} item={part} /></>}</div></section>
        ))}
      </div>
      <a class="btn primary label" href={filmPath(film, on[1] || undefined)}>{on[0]}</a>
      <Top />
    </main>
  );
}

/** Keeps the screen on while the film runs, and asks again when he returns to the app. */
function useAwake(on: boolean) {
  useEffect(() => {
    if (!on) return;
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
  }, [on]);
}

const PATIENCE = 5000; // ms a word is waited for
const HELD = QUICK + EACH; // ms a finger rests on the ring until the film is paused; app.css opens the ring in the same time
/** While the film runs: one ring. A touch keeps the moment at once, and a word can go with it. Holding it pauses the film, or lets it go on. Nothing here comes from anyone else. */
export function Watch({ film }: { film: Film }) {
  const { library } = useStore(), sitting = library.sitting?.filmId === film.id ? library.sitting : null, paused = !!sitting?.paused, [asked, setAsked] = useState<string | null>(null), asks = useRef<string | null>(null), wait = useRef(0), word = useRef('');
  const kept = momentsOf(library, film.id), now = kept.find((n) => n.id === asked), text = asked ? library.unsaved[asked] ?? '' : '';
  const [goal, setGoal] = useState<boolean | null>(null), rest = useRef(0), turned = useRef(false);
  useAwake(!paused);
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
  const letGo = () => { clearTimeout(rest.current); if (!turned.current) setGoal(null); };
  const hold = (e: PointerEvent) => {
    turned.current = false;
    if (!e.isPrimary || e.button) return;
    setGoal(!paused); // the ring opens or closes under the finger, and goes back if that is lifted too soon
    clearTimeout(rest.current);
    rest.current = window.setTimeout(() => { turned.current = true; const at = new Date().toISOString(); void edit((l) => pause(l, film.id, at)).then(() => setGoal(null)); }, HELD);
  };
  useEffect(() => () => clearTimeout(rest.current), []);
  const keep = () => {
    if (turned.current) { turned.current = false; return; } // the finger that held it has only been lifted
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
      <h1 class="unseen">{printed(film.title)}</h1>
      <button class="corner label" onClick={now ? undo : over}>{now ? 'Undo' : 'The film is over'}</button>
      <div class="ring-of">
        <div class="so-far" aria-hidden="true">{before.map((n) => <i key={n.id} />)}</div>
        <button class={`hoop${now ? ' full' : ''}${moving() ? '' : ' still'}`} data-open={goal ?? paused ? 1 : undefined} aria-label="Keep this moment" aria-disabled={!!now} onClick={keep} onPointerDown={hold} onPointerUp={letGo} onPointerCancel={letGo} onPointerLeave={letGo} />
      </div>
      <div class="says">
        <p role="status" class={now || paused ? 'display' : 'idea'}>{now ? `Kept, ${clockOf(now.at)}` : paused ? `Paused at ${clockOf(playedOf(sitting!, ''))}` : !kept.length && !asked && <>Touch when something strikes you.<br />Hold to pause.</>}</p>
        {paused && !now && <p class="idea">Hold to go on.</p>}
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
      <h1>Finished?</h1>
      <div class="stack">
        <button class="btn primary label wide" onClick={yes}>Yes, I watched it</button>
        <a class="btn label wide" href={filmPath(film, 'watch')}>Not yet</a>
      </div>
    </main>
  );
}

/** A place between two moments where the film may have been paused: a touch, and for how many minutes. */
function PausedHere({ most, onSay }: { most: number; onSay: (minutes: number) => void }) {
  const [open, setOpen] = useState(false), [text, setText] = useState(''), minutes = Number(text), fits = Number.isInteger(minutes) && minutes > 0 && minutes <= most;
  if (!open) return <li><button onClick={() => setOpen(true)}><i data-full={0} /><span class="title soft">I paused here</span></button></li>;
  return (
    <li><form class="typed" onSubmit={(e) => { e.preventDefault(); if (fits) onSay(minutes); }}>
      <i data-full={0.5} />
      <input class="field" ref={(field) => { if (field && !text) field.focus(); }} aria-label="For how many minutes" placeholder={`Minutes, ${most} at most`} inputMode="numeric" enterkeyhint="done" autocomplete="off" value={text} onInput={(e) => setText(e.currentTarget.value)} />
      <button class="end" aria-label="Save" disabled={!fits} />
    </form></li>
  );
}

/** The moments kept, in the order of the film. Each opens on paper, to say what it was. The times after a pause that was forgotten can be put right. */
export function Moments({ film }: { film: Film }) {
  const { library } = useStore(), look = useLook(film), kept = momentsOf(library, film.id), { box, beads } = useBeads(), colour = look.colours[0];
  const [looks, setLooks] = useState(false), [told, setTold] = useState<Record<string, number>>({});
  const gaps = gapsOf(kept);
  const move = (id: string, minutes: number) => { void edit((l) => pausedBefore(l, film.id, id, minutes * 60)); };
  const paused = (id: string, minutes: number) => { move(id, minutes); setTold({ ...told, [id]: minutes }); setLooks(false); };
  const undo = (id: string) => { move(id, -told[id]); const { [id]: _, ...others } = told; setTold(others); };
  return (
    <main class="moments" tabIndex={-1} ref={box} style={tint(look)}>
      <Picture draw={(g, w, h, t) => drawMarks(g, w, h, t, colour, beads(g).map((bead) => ({ ...bead, colour })))} />
      <h1 class="display">What was it?</h1>
      <ol>
        {kept.map((n, i) => <Fragment key={n.id}>
          {told[n.id] ? <li><button onClick={() => undo(n.id)}><i data-full={1} /><span class="title">Paused, {told[n.id]} min</span><span class="caption soft">Touch to undo</span></button></li>
            : looks && gaps[i] > 0 && <PausedHere most={gaps[i]} onSay={(minutes) => paused(n.id, minutes)} />}
          <li><a href={filmPath(film, `edit-${n.id}`)}>
            <i data-full={n.text ? 1 : 0} />
            <span class="caption" style={{ color: legible(colour) }}>{clockOf(n.at)}</span>
            <span class={n.text ? 'title' : 'title soft'}>{n.text || 'Say what it was'}</span>
          </a></li>
        </Fragment>)}
        {!looks && gaps.some((most, i) => most > 0 && !told[kept[i].id]) && <li><button onClick={() => setLooks(true)}><i data-full={0} /><span class="title soft">Forgot to pause?</span></button></li>}
      </ol>
      <a class="btn primary label" href={filmPath(film, 'stayed')}>Impressions</a>
      <Top />
    </main>
  );
}

/** The whole of it: the score and the reader's impressions. Those written tonight are opened again. Words not saved yet are the ones on the film's Notes. */
export function Stayed({ film }: { film: Film }) {
  const { library } = useStore(), to = useAfter(film), scored = ratingOf(library, film) !== null;
  const mine = library.notes.find((n) => n.filmId === film.id && isImpression(n) && Date.now() - Date.parse(n.createdAt) < 12 * 3600e3);
  const { text, write, save } = useDraft(mine?.id ?? `${film.id} review`, mine?.text);
  const done = async () => {
    if (!text.trim() || await save((notes) => {
      const old = mine && notes.find((n) => n.id === mine.id);
      if (old) { old.text = text.trim(); old.updatedAt = new Date().toISOString(); } else addNote(notes, film.id, text, { moment: 'after', review: true });
    })) go(to);
  };
  return <Paper film={film} name="Impressions" scored text={text} write={write} empty={!text.trim() && (!scored || !!mine)} onSave={done} under={<a class="btn quiet label" href={to}>Skip</a>} />;
}

/** Where the film leads: a chapter of the Guide that names it, and a film that is tied to it. A line runs only between things that belong together. */
export function WhereNext({ film }: { film: Film }) {
  const { library, meta, packs } = useStore(), { moment, chapter, film: other } = whereNext(library, film, meta, packs), look = useLook(film), theirs = useLook(other?.film ?? film), { box, beads } = useBeads();
  const tones = [look.colours[0], ...(chapter ? [WAVES[1]] : []), ...(other ? [theirs.colours[0]] : [])];
  const why = other && (other.inChapter ? 'In the same chapter, and on your watchlist' : `${other.says[0].toUpperCase()}${other.says.slice(1)}${other.listed ? ', and on your watchlist' : ''}`);
  return (
    <main class="moments next" tabIndex={-1} ref={box} style={tint(look)}>
      <Picture draw={(g, w, h, t) => drawMarks(g, w, h, t, null, beads(g).map((bead, i) => ({ ...bead, colour: tones[i] })))} />
      <h1 class="display">Where next</h1>
      <ol>
        <li><div><i data-full={1} /><span class="caption" style={{ color: legible(tones[0]) }}>{moment ? clockOf(moment.at) : 'You watched'}</span><span class="title">{moment ? moment.text : film.title}</span></div></li>
        {chapter && <li><a href={`#/guide/${chapter.id}/${film.id}/next`}><i data-full={0} /><span class="title">{chapter.name}</span><span class="caption" style={{ color: legible(WAVES[1]) }}>{chapter.ask}</span></a></li>}
        {other && <li><a class="to-film" href={filmPath(other.film)}><i data-full={0} /><span class="small-poster"><Poster film={other.film} /></span><span><span class="title">{other.film.title}</span><span class="caption soft">{why}</span></span></a></li>}
      </ol>
      <a class="btn primary label" href={filmPath(film)}>Done for tonight</a>
      <Top />
    </main>
  );
}
