// Two swipes. Anywhere on a page that has others beside it, one goes to the next of them, and the beads on the bar go along.
// The other goes back: from the left edge of a page that has none before it, or from anywhere on the first of such pages. The page goes with the finger, and the one it came from already lies under it.
// The phone's own swipe moves two photographs and then changes the page, which feels like a browser.
import { EASE_COMES, EASE_GOES, GOES, QUICK } from './motion.ts';
import { moving, setTime, timeNow } from './picture.tsx';
import { arriveStill, BESIDE } from './travel.ts';
import { above, behind, go, route, wayUp } from './way.ts';

const EDGE = 24, STRAYS = 14, LAG = 0.28; // px, how far a touch may stray, and how much slower the page underneath moves
const FAR = 0.4, FAST = 0.35; // how much of the screen, or px per ms, a page has to be moved to leave

/** The beads on the bar of the page that is open. `lean` opens the name beside this one as far as the finger has gone, and `turn` goes there. */
export interface Bar { has: (by: number) => boolean; lean: (by: number) => void; turn: (by: number) => void }
let bar: Bar | undefined;
/** Called by the bar while it is there. */
export function keepBar(own: Bar) { bar = own; return () => { if (bar === own) bar = undefined; }; }
/** These are swiped themselves, or slide. */
const OWN = '.stack-of, .score, .acted, input, textarea';
const isOwn = (on: Element) => {
  if (on.closest(OWN)) return true;
  for (let at: Element | null = on; at && !at.matches('main'); at = at.parentElement) if (at.scrollWidth > at.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(at).overflowX)) return true;
  return false;
};
const seen = (el: Element) => { const box = el.getBoundingClientRect(); return box.width > 0 && box.bottom > 0 && box.top < innerHeight; };

/** The page as it is now, standing still, with the time its pictures show and where the rows in it that slide sideways were. */
interface Still { box: HTMLElement; rows: [HTMLElement, number][]; time: number }
function still(): Still | undefined {
  const main = document.querySelector<HTMLElement>('main.screen');
  if (!main) return;
  const box = document.createElement('div'), copy = main.cloneNode(true) as HTMLElement, rows: Still['rows'] = [];
  box.className = 'standing';
  box.inert = true;
  for (const card of copy.querySelectorAll('dialog')) card.remove(); // it is not there on the way back
  copy.style.marginTop = `${-scrollY}px`;
  const each = <T extends HTMLElement>(what: string, run: (own: T, made: T) => void) => {
    const made = copy.querySelectorAll<T>(what);
    main.querySelectorAll<T>(what).forEach((own, i) => run(own, made[i]));
  };
  each<HTMLCanvasElement>('canvas', (own, made) => { if (own.width && own.height && seen(own)) made.getContext('2d')!.drawImage(own, 0, 0); });
  each<HTMLImageElement>('img', (own, made) => { if (seen(own)) { made.decoding = 'sync'; made.loading = 'eager'; } });
  each<HTMLInputElement>('input, textarea', (own, made) => { made.value = own.value; });
  each('.run, .row-of', (own, made) => { if (own.scrollLeft) rows.push([made, own.scrollLeft]); });
  box.append(copy);
  return { box, rows, time: timeNow() };
}
const stand = ({ box, rows }: Still) => { document.body.append(box); for (const [row, left] of rows) row.scrollLeft = left; };

const MOST = 8;
const kept = new Map<string, Still>();
/** Called before every move. A page that is gone into is kept as it was, for as long as it can be gone back to. */
export function leaveBehind(from: string, to: string) {
  const way = behind();
  if (moving() && way.at(-1) === from) { const made = still(); if (made) { kept.delete(from); kept.set(from, made); } }
  for (const page of kept.keys()) if (page === to || (!way.includes(page) && above(page).length)) kept.delete(page);
  // Each holds its pictures, so of a long way only the nearest are kept.
  for (const page of kept.keys()) if (kept.size > MOST) kept.delete(page);
}

interface Swipe { x: number; y: number; /** Begun at the edge, where it also has to scroll and touch by itself. */ edge: boolean; way: '' | 'back' | 'read' | 'beside' | 'away'; /** To the page before this one, or the one after. */ by: number; parts: HTMLElement[]; last: number; at: number; speed: number; page?: Still; under?: Still }

/** Starts answering the swipe. */
export function keepSwipe() {
  let now: Swipe | null = null, landing = false;
  const place = ({ page, under }: Swipe, x: number) => {
    page!.box.style.transform = `translate3d(${x}px, 0, 0)`;
    under!.box.style.transform = `translate3d(${(x - innerWidth) * LAG}px, 0, 0)`;
    (under!.box.firstElementChild as HTMLElement).style.opacity = String(0.4 + (0.6 * x) / innerWidth);
  };
  /** Whether a page lies before this one on its bar. Then even a swipe from the edge goes there, and not back to where they were opened from. */
  const before = () => !!bar?.has(-1) && !!document.querySelector('main.sideways');
  const start = (e: TouchEvent) => {
    if (landing) { if (e.cancelable) e.preventDefault(); return; }
    const { clientX: x, clientY: y } = e.touches[0];
    if (e.touches.length > 1) { if (now?.way === 'beside') letGo(now, false); now = null; return; }
    const main = document.querySelector('main.screen'), edge = x <= EDGE, on = e.target as Element;
    if (!main || document.querySelector('dialog[open]') || on.closest('.rail') || (edge ? !before() && (!moving() || !above(route()).length) : !bar || !main.contains(on) || isOwn(on))) return;
    if (edge) e.preventDefault(); // or the phone's own swipe would begin
    now = { x, y, edge, way: '', by: 0, parts: [], last: y, at: e.timeStamp, speed: 0 };
  };
  const move = (e: TouchEvent) => {
    if (!now) return;
    const { clientX, clientY } = e.touches[0], x = clientX - now.x, y = clientY - now.y;
    if (!now.way) {
      if (Math.hypot(x, y) < STRAYS) return;
      if (now.edge) { now.by = -1; now.way = x <= Math.abs(y) ? 'read' : before() ? 'beside' : 'back'; }
      else {
        now.by = x < 0 ? 1 : -1;
        // Up and down is the phone's own, and after the last page there is nothing.
        if (Math.abs(x) <= Math.abs(y) || !bar || document.querySelector('dialog[open]') || (now.by > 0 && !bar.has(1))) { now = null; return; }
        now.way = bar.has(now.by) ? 'beside' : moving() ? 'back' : 'away';
      }
      if (now.way === 'beside' && moving()) now.parts = [...document.querySelectorAll<HTMLElement>(BESIDE)];
      now.last = now.way === 'read' ? clientY : clientX;
      if (now.way === 'back') {
        now.page = still();
        now.under = kept.get(wayUp());
        if (!now.under) { const box = document.createElement('div'); box.className = 'standing'; box.append(document.createElement('div')); now.under = { box, rows: [], time: timeNow() }; }
        if (!now.page) { now = null; return; }
        stand(now.under); stand(now.page);
        now.page.box.classList.add('leaving');
      }
    }
    const to = now.way === 'read' ? clientY : clientX, passed = Math.max(1, e.timeStamp - now.at);
    now.speed += ((to - now.last) / passed - now.speed) * Math.min(1, passed / 40);
    if (now.way === 'back') place(now, Math.max(0, x)); else if (now.way === 'read') scrollBy(0, now.last - to); else if (now.way === 'beside') lean(now, gone(now, clientX));
    now.last = to; now.at = e.timeStamp;
  };
  /** How far the page has gone towards the one beside it, in px. It never goes the other way. */
  const gone = (s: Swipe, x: number) => Math.max(0, (s.x - x) * s.by);
  const lean = (s: Swipe, far: number) => {
    for (const part of s.parts) { part.style.transform = `translate3d(${-s.by * far}px, 0, 0)`; part.style.opacity = String(fade(far)); }
    bar?.lean(s.by * Math.min(1, far / (innerWidth * 0.6)));
  };
  const fade = (far: number) => Math.max(0, 1 - far / innerWidth);
  /** Lets go of a page that was moved: it leaves, and the one beside it comes, or it returns. */
  const letGo = (s: Swipe, leaves: boolean) => {
    const far = gone(s, s.last), goal = leaves ? far + 60 : 0, how = { duration: leaves ? QUICK : GOES, easing: leaves ? EASE_GOES : EASE_COMES, fill: 'forwards' } as const;
    const runs = s.parts.map((part) => part.animate({ transform: `translate3d(${-s.by * goal}px, 0, 0)`, opacity: leaves ? 0 : 1 }, how));
    const clear = () => { for (const run of runs) run.cancel(); for (const part of s.parts) part.style.transform = part.style.opacity = ''; };
    bar?.lean(leaves ? s.by : 0);
    if (!leaves) { void Promise.all(runs.map((run) => run.finished)).then(clear, clear); return; }
    landing = true;
    const turn = () => {
      landing = false;
      const from = route();
      bar?.turn(s.by);
      // Parts that both pages have are put back once the next page is drawn, before it is seen.
      const soon = () => void Promise.resolve().then(() => {}).then(clear);
      if (route() !== from) soon(); else { addEventListener('popstate', soon, { once: true }); setTimeout(clear, 900); }
    };
    void Promise.all(runs.map((run) => run.finished)).then(turn, turn);
  };
  const end = (e: TouchEvent) => {
    const was = now;
    now = null;
    if (!was) return;
    if (!was.way) { if (was.edge && e.type === 'touchend') (document.elementFromPoint(was.x, was.y)?.closest('a, button') as HTMLElement | null)?.click(); return; }
    if (e.timeStamp - was.at > 80) was.speed = 0; // it had stopped before it was lifted
    if (was.way === 'read') { coast(was.speed); return; }
    if (was.way === 'beside' || was.way === 'away') {
      const far = gone(was, was.last), speed = -was.speed * was.by, leaves = e.type === 'touchend' && (speed > FAST || (far > innerWidth * FAR && speed > -0.2));
      if (was.way === 'beside') letGo(was, leaves); else if (leaves) go(`#/${wayUp()}`);
      return;
    }
    const page = was.page!.box, under = was.under!.box, x = Math.max(0, was.last - was.x), leaves = e.type === 'touchend' && (was.speed > FAST || (x > innerWidth * FAR && was.speed > -0.2));
    const goal = leaves ? innerWidth : 0, how = { duration: Math.min(340, Math.max(140, (Math.abs(goal - x) / Math.max(0.9, Math.abs(was.speed))) * 1.3)), easing: EASE_COMES, fill: 'forwards' } as const;
    landing = true;
    void under.animate({ transform: `translate3d(${(goal - innerWidth) * LAG}px, 0, 0)` }, how);
    void under.firstElementChild!.animate({ opacity: leaves ? 1 : 0.4 }, how);
    const clear = () => { page.remove(); under.remove(); landing = false; document.documentElement.classList.remove('at-once'); };
    page.animate({ transform: `translate3d(${goal}px, 0, 0)` }, how).finished.then(() => {
      if (!leaves) { clear(); return; }
      page.remove();
      // The real page comes up under the one that stands still, and then takes its place.
      const late = setTimeout(clear, 900);
      arriveStill(() => requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(late); landing = false; void under.animate({ opacity: 0 }, { duration: QUICK, fill: 'forwards' }).finished.then(clear); })));
      setTime(was.under!.time); // so that its pictures go on from where they stand
      go(`#/${wayUp()}`);
    }, clear);
  };
  /** Text read with a thumb at the very edge glides on when it is let go, as anywhere else. */
  const coast = (speed: number) => {
    let last = performance.now();
    const on = (t: number) => { if (now || Math.abs(speed) < 0.03) return; const passed = t - last; last = t; scrollBy(0, -speed * passed); speed *= Math.exp(-passed / 325); requestAnimationFrame(on); };
    requestAnimationFrame(on);
  };
  const hard = { passive: false } as const;
  addEventListener('touchstart', start, hard); addEventListener('touchmove', move, { passive: true });
  addEventListener('touchend', end); addEventListener('touchcancel', end);
  return () => { removeEventListener('touchstart', start); removeEventListener('touchmove', move); removeEventListener('touchend', end); removeEventListener('touchcancel', end); };
}
