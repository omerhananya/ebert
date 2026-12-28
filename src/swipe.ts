// The swipe back from the left edge. The page goes with the finger, and the one it came from already lies under it.
// The phone's own swipe moves two photographs and then changes the page, which feels like a browser.
import { EASE_COMES, QUICK } from './motion.ts';
import { moving, setTime, timeNow } from './picture.tsx';
import { arriveStill } from './travel.ts';
import { above, behind, go, route, wayUp } from './way.ts';

const EDGE = 24, STRAYS = 14, LAG = 0.28; // px, how far a touch may stray, and how much slower the page underneath moves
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

interface Swipe { x: number; y: number; way: '' | 'back' | 'read'; last: number; at: number; speed: number; page?: Still; under?: Still }

/** Starts answering the swipe. */
export function keepSwipe() {
  let now: Swipe | null = null, landing = false;
  const place = ({ page, under }: Swipe, x: number) => {
    page!.box.style.transform = `translate3d(${x}px, 0, 0)`;
    under!.box.style.transform = `translate3d(${(x - innerWidth) * LAG}px, 0, 0)`;
    (under!.box.firstElementChild as HTMLElement).style.opacity = String(0.4 + (0.6 * x) / innerWidth);
  };
  const start = (e: TouchEvent) => {
    if (landing) { if (e.cancelable) e.preventDefault(); return; }
    const { clientX: x, clientY: y } = e.touches[0];
    if (e.touches.length > 1 || x > EDGE || !moving() || !above(route()).length || !document.querySelector('main.screen') || document.querySelector('dialog[open]')) return;
    e.preventDefault(); // or the phone's own swipe would begin
    now = { x, y, way: '', last: y, at: e.timeStamp, speed: 0 };
  };
  const move = (e: TouchEvent) => {
    if (!now) return;
    const { clientX, clientY } = e.touches[0], x = clientX - now.x, y = clientY - now.y;
    if (!now.way) {
      if (Math.hypot(x, y) < STRAYS) return;
      now.way = x > Math.abs(y) ? 'back' : 'read';
      now.last = now.way === 'back' ? clientX : clientY;
      if (now.way === 'back') {
        now.page = still();
        now.under = kept.get(wayUp());
        if (!now.under) { const box = document.createElement('div'); box.className = 'standing'; box.append(document.createElement('div')); now.under = { box, rows: [], time: timeNow() }; }
        if (!now.page) { now = null; return; }
        stand(now.under); stand(now.page);
        now.page.box.classList.add('leaving');
      }
    }
    const to = now.way === 'back' ? clientX : clientY, passed = Math.max(1, e.timeStamp - now.at);
    now.speed += ((to - now.last) / passed - now.speed) * Math.min(1, passed / 40);
    if (now.way === 'back') place(now, Math.max(0, x)); else scrollBy(0, now.last - to);
    now.last = to; now.at = e.timeStamp;
  };
  const end = (e: TouchEvent) => {
    const was = now;
    now = null;
    if (!was) return;
    if (!was.way) { if (e.type === 'touchend') (document.elementFromPoint(was.x, was.y)?.closest('a, button') as HTMLElement | null)?.click(); return; }
    if (e.timeStamp - was.at > 80) was.speed = 0; // it had stopped before it was lifted
    if (was.way === 'read') { coast(was.speed); return; }
    const page = was.page!.box, under = was.under!.box, x = Math.max(0, was.last - was.x), leaves = e.type === 'touchend' && (was.speed > 0.35 || (x > innerWidth * 0.4 && was.speed > -0.2));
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
