// What a long press on a film, or on something the reader wrote, brings up: the few things to do with it, without leaving the page.
import type { ComponentChildren, CSSProperties } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { UNKNOWN } from './art.ts';
import { shownAs, strangerLook, wantShades } from './details.ts';
import { markWatched, useRequest } from './film.tsx';
import { addFilm, addToWatchlist, begun, choose, clockOf, findFilm, isWatched, lastSeen, listed, listedAs, pillarsOf, viewingsOf, type Film, type Library, type Note } from './library.ts';
import { pillarName } from './pack.ts';
import { GOES } from './motion.ts';
import { day, directorOf, filmPath, Poster, printed, today, useLook } from './parts.tsx';
import type { Ref as Named } from './person.tsx';
import { hush, moving } from './picture.tsx';
import { Score } from './score.tsx';
import { edit, passOver, state, useStore } from './store.ts';
import { posterUrl } from './tmdb.ts';
import { go, partsOf } from './way.ts';

const LONG = 450; // ms a finger has to rest before it counts as a long press
const SLIPS = 9; // px it may move in the meantime
const FAR = 56, FAST = 0.4; // px after which the menu is swiped away, and px per ms with which a shorter swipe does it too
const SEEN = 520; // ms for which a bead that was just filled can be seen, before it all goes away

/** What lies under the finger: a film on this phone, one that is not on it yet, or a note. */
type Held = { film: string } | { named: Named } | { note: string };
interface Hold { held: Held; from: DOMRect | null; y: number }

function heldAt(target: Element): { held: Held; box: HTMLElement } | null {
  const box = target.closest<HTMLElement>('[data-hold], [data-named], a[href^="#/film/"]');
  if (!box || box.closest('dialog, .top')) return null;
  if (box.dataset.named) return { box, held: { named: JSON.parse(box.dataset.named) as Named } };
  const [, id, page] = box.dataset.hold ? ['', box.dataset.hold] : partsOf(box.getAttribute('href')!.slice(2));
  if (page?.startsWith('edit-')) return state.library.notes.some((n) => n.id === page.slice(5)) ? { box, held: { note: page.slice(5) } } : null;
  return !page && state.library.films.some((f) => f.id === id) ? { box, held: { film: id } } : null;
}

/** Stands beside the app and waits for a long press anywhere in it. */
export function LongPress() {
  const [hold, setHold] = useState<Hold | null>(null);
  useEffect(() => {
    let wait: ReturnType<typeof setTimeout> | undefined, at = { x: 0, y: 0 }, ended = () => {}, taken = false, telling = false;
    /** What the finger came down on. The menu is about that, whatever has come to stand there since. */
    let under: ReturnType<typeof heldAt> = null;
    const open = (found: ReturnType<typeof heldAt>, y: number) => {
      if (!found || document.querySelector('dialog[open]')) return false;
      const picture = found.box.querySelector('img')?.getBoundingClientRect();
      setHold({ held: found.held, y, from: picture && picture.width > 0 && picture.width < 160 ? picture : null });
      return true;
    };
    const stop = () => { clearTimeout(wait); ended(); ended = () => {}; };
    const down = (e: PointerEvent) => {
      stop();
      taken = false;
      const target = e.target as Element;
      under = e.isPrimary && !e.button ? heldAt(target) : null;
      if (!under) return;
      at = { x: e.clientX, y: e.clientY };
      // Once the page is held, the same finger no longer scrolls it.
      const rest = (t: Event) => { if (taken) t.preventDefault(); };
      target.addEventListener('touchmove', rest, { passive: false });
      ended = () => target.removeEventListener('touchmove', rest);
      wait = setTimeout(() => {
        if (!open(under, at.y)) return;
        taken = true;
        // Whatever this finger had begun on the page, such as a swipe along the shelf, is over.
        telling = true;
        target.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: e.pointerId, isPrimary: true }));
        telling = false;
      }, LONG);
    };
    const move = (e: PointerEvent) => { if (!taken && Math.hypot(e.clientX - at.x, e.clientY - at.y) > SLIPS) stop(); };
    const up = () => { if (!telling) { stop(); under = null; } };
    // Lifting the finger is not a touch on what lies under it.
    const click = (e: MouseEvent) => { if (!taken) return; taken = false; e.preventDefault(); e.stopImmediatePropagation(); };
    // Android's own long press, and the right button of a mouse.
    const menu = (e: MouseEvent) => { if (!taken && open(under ?? heldAt(e.target as Element), e.clientY)) { stop(); taken = !!(e as PointerEvent).pointerType && (e as PointerEvent).pointerType !== 'mouse'; } };
    addEventListener('pointerdown', down, true); addEventListener('pointermove', move, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
    addEventListener('click', click, true); addEventListener('contextmenu', menu, true); addEventListener('scroll', stop, true);
    return () => {
      stop();
      removeEventListener('pointerdown', down, true); removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true);
      removeEventListener('click', click, true); removeEventListener('contextmenu', menu, true); removeEventListener('scroll', stop, true);
    };
  }, []);
  return hold && <Menu key={JSON.stringify(hold.held)} hold={hold} onClose={() => setHold(null)} />;
}

function Menu({ hold: { held, from, y }, onClose }: { hold: Hold; onClose: () => void }) {
  const { library } = useStore(), box = useRef<HTMLDialogElement>(null), inside = useRef<HTMLDivElement>(null), leaving = useRef(0), still = !moving();
  // A note that has just been deleted is still read on the way out.
  const [note] = useState(() => 'note' in held ? library.notes.find((n) => n.id === held.note) : undefined);
  const film = library.films.find((f) => f.id === ('film' in held ? held.film : note?.filmId)) ?? ('named' in held ? findFilm(library.films, held.named) : undefined);
  useLayoutEffect(() => {
    const dialog = box.current!, lies = inside.current!;
    hush(true);
    dialog.showModal();
    const poster = lies.querySelector<HTMLElement>('.lifted'), high = lies.offsetHeight, top = Math.max(56, Math.min(y + 16, innerHeight - high - 44)); // just below the finger, or as low as it fits
    lies.style.top = `${top}px`;
    if (poster && from) {
      const { left, top: over, width } = poster.getBoundingClientRect(); // still moved by what it starts from
      dialog.style.setProperty('--from', `translate(${from.left - left}px, ${from.top - over}px) scale(${from.width / width})`);
    }
    void dialog.offsetWidth; // it has to be seen where it starts before it can move
    dialog.classList.add('on');
    return () => { clearTimeout(leaving.current); hush(false); };
  }, []);
  const leave = (after = 0, then?: () => void) => {
    if (leaving.current) return;
    leaving.current = window.setTimeout(() => {
      box.current?.classList.remove('on');
      leaving.current = window.setTimeout(() => { box.current?.close(); onClose(); then?.(); }, still ? 0 : GOES);
    }, after);
  };
  // It goes with a finger in any direction, and is gone once that has gone far or fast enough.
  const pull = useRef<{ x: number; y: number; by: [number, number]; at: number; speed: number; on: boolean } | null>(null), swiped = useRef(false);
  const put = (x: number, y: number, clear: number, soft: boolean) => {
    const lies = inside.current!, haze = lies.previousElementSibling as HTMLElement;
    Object.assign(lies.style, { transform: `translate(${x}px, ${y}px)`, transition: soft ? 'transform var(--goes) var(--ease-comes)' : 'none' });
    Object.assign(haze.style, { opacity: String(clear), transition: soft ? '' : 'none' });
  };
  const down = (e: PointerEvent) => {
    swiped.current = false;
    pull.current = e.isPrimary && !leaving.current && !(e.target as Element).closest('.score') ? { x: e.clientX, y: e.clientY, by: [0, 0], at: e.timeStamp, speed: 0, on: false } : null;
  };
  const move = (e: PointerEvent) => {
    const p = pull.current;
    if (!p || leaving.current) return;
    const by: [number, number] = [e.clientX - p.x, e.clientY - p.y], far = Math.hypot(...by);
    if (!p.on) { if (far < SLIPS) return; p.on = swiped.current = true; box.current!.setPointerCapture(e.pointerId); }
    p.speed = (far - Math.hypot(...p.by)) / Math.max(1, e.timeStamp - p.at);
    p.by = by; p.at = e.timeStamp;
    if (!still) put(...by, Math.max(.4, 1 - far / 400), false);
  };
  const up = (e: PointerEvent) => {
    const p = pull.current;
    pull.current = null;
    if (!p?.on || leaving.current) return;
    const [x, y] = p.by, far = Math.hypot(x, y), fast = e.timeStamp - p.at < 80 ? p.speed : 0;
    if (e.type === 'pointercancel' || fast < -.2 || (far < FAR && fast < FAST)) { if (!still) put(0, 0, 1, true); return; }
    if (!still) { box.current!.classList.add('thrown'); put(x + 120 * x / far, y + 120 * y / far, 0, true); }
    leave();
  };
  return (
    <dialog class={still ? 'long-press still' : 'long-press'} ref={box} aria-label={note ? 'Your note' : film?.title ?? ('named' in held ? held.named.title : '')}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={(e) => { if (swiped.current) { swiped.current = false; e.preventDefault(); e.stopPropagation(); } }}
      onCancel={(e) => { e.preventDefault(); leave(); }} onClick={(e) => { if (!(e.target as Element).closest('button, .score, .held-note')) leave(); }}>
      <div class="haze" tabIndex={-1} autofocus />
      <div class="held" ref={inside}>
        {note && film ? <OfNote note={note} film={film} leave={leave} /> : film ? <OfFilm film={film} leave={leave} /> : 'named' in held && <OfNew named={held.named} leave={leave} />}
      </div>
    </dialog>
  );
}
type Leave = (after?: number, then?: () => void) => void;

/** What is true of it, with a full bead, or what can be done, with an open one. */
const Row = ({ on, fixed, waits, onPick, children }: { on?: boolean; fixed?: boolean; waits?: boolean; onPick: () => void; children: ComponentChildren }) => (
  <button class="held-row" aria-pressed={on} disabled={fixed} aria-busy={waits} data-sent={on ? 'yes' : waits ? 'going' : 'no'} onClick={onPick}><span>{children}</span><i class="fills" aria-hidden="true" /></button>
);

const Head = ({ title, says, children }: { title: string; says: string; children: ComponentChildren }) => (
  <div class="held-head"><span class="lifted">{children}</span><div><h2 style={{ '--long': Math.max(...title.split(' ').map((word) => word.length)) } as CSSProperties}>{printed(title)}</h2><p class="caption soft">{says}</p></div></div>
);

/** Asking for a pack, with the same ribbon as on the film's page. */
const Ask = ({ request, onSent }: { request: ReturnType<typeof useRequest>; onSent: () => void }) => <>
  <Row on={request.done} waits={request.sending} onPick={() => { if (!request.sending && !request.done) void request.send().then((sent) => { if (sent) onSent(); }); }}><span aria-hidden={request.done}>Request a pack</span><span aria-hidden={!request.done}>Pack requested</span></Row>
  {request.failed && <p class="caption soft" role="alert">{request.failed}</p>}
</>;

function OfFilm({ film, leave }: { film: Film; leave: Leave }) {
  const { library, packs } = useStore(), colour = useLook(film).colours[0], request = useRequest(film);
  const watched = isWatched(library, film), seen = lastSeen(library, film), pinned = library.pinned === film.id, onList = !!listedAs(library, film);
  // What stands here is settled when it opens, so nothing moves under the finger that has just filled a bead.
  const [had] = useState({ watched, asks: !packs.has(film.id) && request.can && !request.done, undone: !watched || (!!film.markedWatched && !viewingsOf(library, film.id).length), lists: onList || (seen ?? '') < today() });
  const change = (make: () => Promise<unknown>) => { void make(); leave(SEEN); };
  return (
    <div style={{ '--own': colour } as CSSProperties}>
      <Head title={film.title} says={had.watched ? (seen ? `Watched ${day(seen)}` : 'Watched') : [directorOf(film), film.year].filter(Boolean).join(', ')}><Poster film={film} /></Head>
      {had.watched && <Score film={film} />}
      {had.watched && <Row onPick={() => leave(0, () => go(filmPath(film, 'write')))}>Write a note</Row>}
      <Row on={pinned} onPick={() => change(() => (pinned ? passOver(film) : edit((l) => choose(l, film.id, today()))))}>Tonight</Row>
      {had.lists && <Row on={onList} onPick={() => change(() => edit((l) => list(l, film.id, !onList)))}>Watchlist</Row>}
      {had.undone && <Row on={watched} onPick={() => change(() => markWatched(film, !watched))}>Watched</Row>}
      {had.asks && <Ask request={request} onSent={() => leave(SEEN * 2)} />}
    </div>
  );
}
const list = (l: Library, id: string, on: boolean) => { if (on) addToWatchlist(l, id, today()); else l.watchlist = l.watchlist.filter((w) => w.filmId !== id); };

/** A film that is not on this phone yet. It comes onto it with the first thing that is said of it. */
function OfNew({ named, leave }: { named: Named; leave: Leave }) {
  const { title, year, tmdbId = null, poster, released } = named, [chosen, setChosen] = useState(''), { shades } = useStore();
  // Its own colour, as for any other film, and never that of the page it was found on. Until it has been read, a grey.
  const colour = (poster && (strangerLook(poster)?.colours[0] ?? shades[poster])) || UNKNOWN.colours[0];
  useEffect(() => { if (poster) void wantShades([poster]); }, [poster]);
  // What it will be on this phone, so that what is asked for now is known as its own later.
  const [film] = useState(() => addFilm([...state.library.films], { title, year, tmdbId })), request = useRequest(film, released), [asks] = useState(request.can && !request.done);
  const take = (name: string, change: (l: Library, film: Film) => void = () => {}, after = SEEN) => {
    if (chosen) return;
    setChosen(name);
    let added: Film | undefined;
    // Once it is known, this menu would become that of a film on the phone, so it is added on the way out.
    leave(after, () => void edit((l) => { added = addFilm(l.films, { title, year, tmdbId }); change(l, added); }).then(() => { if (added) shownAs(added, poster); }));
  };
  return (
    <div style={{ '--own': colour } as CSSProperties}>
      <Head title={title} says={String(year ?? '')}><span class="poster">{poster && <img src={posterUrl(poster, 342)} alt="" crossOrigin="anonymous" />}</span></Head>
      <Row on={chosen === 'Tonight'} onPick={() => take('Tonight', (l, film) => choose(l, film.id, today()))}>Tonight</Row>
      <Row on={chosen === 'Watchlist'} onPick={() => take('Watchlist', (l, film) => addToWatchlist(l, film.id, today()))}>Watchlist</Row>
      <Row on={chosen === 'Watched'} onPick={() => take('Watched', (_, film) => { Object.assign(film, { markedWatched: today(), markedAt: new Date().toISOString() }); })}>Watched</Row>
      {asks && <Ask request={request} onSent={() => take('Request', undefined, SEEN * 2)} />}
    </div>
  );
}

function OfNote({ note, film, leave }: { note: Note; film: Film; leave: Leave }) {
  const colour = useLook(film).colours[0], [copied, setCopied] = useState(false), [sure, setSure] = useState(0);
  const about = [film.title, note.at !== undefined && clockOf(note.at), listed(pillarsOf(note).map(pillarName))].filter(Boolean).join(', ');
  const remove = () => {
    if (!sure) { setSure(performance.now()); return; }
    if (performance.now() - sure < 600) return; // a second touch by accident
    leave(0, () => void edit((l) => { l.notes = l.notes.filter((n) => n.id !== note.id); for (const key of Object.keys(l.unsaved)) if (key.startsWith(note.id)) delete l.unsaved[key]; }));
  };
  return (
    <div style={{ '--own': colour } as CSSProperties}>
      <div class="held-note">{note.text && <p>{begun(note.text)}</p>}<p class="caption">{about}</p></div>
      <Row onPick={() => leave(0, () => go(filmPath(film, `edit-${note.id}`)))}>Edit</Row>
      {note.text && <Row on={copied} onPick={() => { void navigator.clipboard.writeText(note.text).then(() => { setCopied(true); leave(SEEN * 2); }, () => {}); }}>{copied ? 'Copied' : 'Copy'}</Row>}
      <Row onPick={remove}>{sure ? 'Delete it for good' : 'Delete'}</Row>
    </div>
  );
}
