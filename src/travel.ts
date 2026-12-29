// Moves from page to page. What both pages share, a poster or a name, travels from its old place to its new one, and the rest comes up round it.
// The page itself is moved, never pictures of it: Safari leaves parts of such pictures empty until they have landed, and no touch gets through them.
import { keepFace } from './faces.ts';
import { EACH, EASE, EASE_COMES, GOES, LINES, QUICK, WITH } from './motion.ts';
import { moving } from './picture.tsx';
import { above, partsOf as parts } from './way.ts';

const FLIGHT = { duration: EACH, easing: EASE };
const SOFTLY = { duration: GOES, easing: EASE_COMES, fill: 'backwards' } as const;

const inView = (el: Element) => { const box = el.getBoundingClientRect(); return box.width > 0 && box.bottom > 0 && box.top < innerHeight; };
const find = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].find(inView);
const picture = (el: Element | undefined) => el?.querySelector('img')?.src.split('/').at(-1);

/** What the page `showing` shares with the other one. Out of sight it would fly in from nowhere, so then there is nothing. */
function shared(showing: string, other: string): { kind: 'poster' | 'name'; el: HTMLElement } | undefined {
  const [page, id, part = ''] = parts(showing), [otherPage, otherId, otherPart = ''] = parts(other);
  const as = (kind: 'poster' | 'name', el: HTMLElement | undefined) => el && { kind, el };
  if (page === 'film' && otherPage === 'film') {
    if (id !== otherId) return undefined;
    // A name on a pillar's page grows into the page of that person.
    if (part && otherPart) return as('name', find(otherPart.startsWith('person-') ? `[data-part="${CSS.escape(otherPart)}"]` : part.startsWith('person-') ? '[data-here]' : ':not(*)'));
    if (!part === !otherPart) return undefined;
    return as('name', find(part ? '[data-here]' : `[data-part="${CSS.escape(otherPart)}"]`));
  }
  // The name of a part or a chapter of the Guide grows into its page, and so does that of a setting. From one chapter to the next nothing is shared.
  if (page === otherPage && (page === 'guide' || page === 'settings')) return as('name', find(above(showing).at(-1) === other ? '[data-here]' : above(other).at(-1) === showing ? `[data-part="${CSS.escape(otherId)}"]` : ':not(*)'));
  if (page === 'film' && !part) return as('poster', document.querySelector('.top.on') ? find('.top.on .tile') : find('.over .poster'));
  if (otherPage === 'film' && !otherPart) return as('poster', find(page ? `[data-film="${CSS.escape(otherId)}"] .poster` : '.cover:last-child .poster'));
  return undefined;
}

/** A copy of the fade on a large poster, to go along with it to its next place, where it lies on it at any size. */
function sinkOf(poster: HTMLElement): HTMLCanvasElement | undefined {
  const own = poster.querySelector<HTMLCanvasElement>('.sink-of');
  if (!own?.width) return;
  const copy = own.cloneNode() as HTMLCanvasElement;
  copy.width = own.width; copy.height = own.height;
  copy.getContext('2d')!.drawImage(own, 0, 0);
  return copy;
}

let playing: Animation[] = [], copy: HTMLElement | undefined, leaving: HTMLElement | undefined, carried: HTMLElement | undefined, lifted: HTMLElement | undefined;
function land() {
  for (const a of playing) a.cancel();
  playing = [];
  copy?.remove();
  copy = undefined;
  leaving?.remove();
  leaving = undefined;
  carried?.remove();
  carried = undefined;
  lifted?.remove();
  lifted = undefined;
  document.documentElement.classList.remove('flying');
}
const play = (el: Element, frames: PropertyIndexedKeyframes, how: KeyframeAnimationOptions) => { const a = el.animate(frames, how); playing.push(a); return a; };

/** Everything on the page but `still` comes up softly. Beside a poster that flies here it waits, and is whole as that lands. The lines under the poster follow one after another. */
function comeUp(still?: Element, flies = false) {
  const RISE = { ...SOFTLY, delay: flies || leaving ? WITH : 0 }; // after the words that are clearing away
  const main = document.querySelector('main');
  if (!main) return;
  still ??= main.querySelector('.person .picture') ?? undefined; // someone's photo is simply there
  if (!still || !main.contains(still)) { play(main, { opacity: [0.2, 1] }, RISE); return; }
  const page = still.closest('.opening'); // here the poster lies over all else, and the page is read down from it
  let n = 0;
  const next = () => ({ ...RISE, delay: RISE.delay + (page ? LINES * n++ : 0) });
  for (let at = still; at !== main; at = at.parentElement!)
    for (const beside of at.parentElement!.children) {
      if (beside === at || !(inView(beside) || beside.matches('.top, .shade'))) continue;
      if (!beside.matches('.opening > header')) { play(beside, { opacity: [0, 1] }, beside.matches('.top, .shade') ? RISE : next()); continue; }
      for (const line of beside.children) play(line, { opacity: [0, 1] }, next());
      play(beside, { backgroundColor: ['transparent', getComputedStyle(beside).backgroundColor] }, { duration: FLIGHT.duration / 3 }); // together with the soft edge above it, see below
    }
}

let swiped = false;
addEventListener('popstate', (e) => { swiped = (e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition ?? false; });

/** What moves when a page gives way to the one beside it. The top stays. */
export const BESIDE = '.tinted > :not(.top, .shade, .theme, .plain), .tinted > :is(.theme, .plain) > :not(.top, .shade), .manual > *';
let side = 0;
/** Goes to the page beside this one. It comes in a little from the side it lies on, 1 for the right and -1 for the left. */
export function glide(move: () => void, from: number) { side = from; move(); side = 0; }

let landed: (() => void) | undefined;
/** The next page is simply there, because the swipe back has already shown it coming. `then` is called once it is drawn. */
export function arriveStill(then: () => void) { landed = then; }

/** Runs `change`, which draws the new page. Without motion, or after a swipe the phone already animated, it just happens. */
export function travel(from: string, to: string, change: () => void) {
  if (landed) { const then = landed; landed = undefined; swiped = false; land(); document.documentElement.classList.add('at-once'); change(); setTimeout(then, 0); return; }
  if (side) {
    const from = side * 40;
    land(); change();
    if (moving()) void Promise.resolve().then(() => {}).then(() => { for (const el of document.querySelectorAll(BESIDE)) play(el, { opacity: [0, 1], transform: [`translateX(${from}px)`, 'none'] }, { duration: EACH, easing: EASE_COMES }); });
    return;
  }
  if (!moving() || swiped || document.hidden) { swiped = false; land(); change(); return; }
  const left = shared(from, to), was = left?.el.getBoundingClientRect(), size = left && parseFloat(getComputedStyle(left.el).fontSize), face = left && picture(left.el), drawn = left?.kind === 'poster' ? [...left.el.querySelectorAll('img')].filter((i) => i.complete && i.naturalWidth).at(-1) : undefined;
  const sink = left?.kind === 'poster' ? sinkOf(left.el) : undefined;
  if (drawn) keepFace(drawn);
  const evening = document.querySelector('.tonight'), words = evening && [...evening.querySelectorAll(':scope > section, :scope > .shelf')], tall = evening?.clientHeight;
  land();
  change();
  // The new page is drawn before the next frame, so nothing of it is seen until it has been set going.
  void Promise.resolve().then(() => {}).then(() => {
    // The words and the shelf of Tonight clear away over the page that comes, instead of being gone at once.
    if (evening && words && !evening.isConnected) {
      leaving = evening.cloneNode() as HTMLElement;
      leaving.classList.add('clears');
      leaving.setAttribute('aria-hidden', 'true');
      Object.assign(leaving.style, { bottom: 'auto', height: `${tall}px` });
      leaving.inert = true;
      leaving.append(...words);
      document.body.append(leaving);
      const gone = leaving;
      play(gone, { opacity: [1, 0] }, { duration: QUICK, easing: EASE, fill: 'forwards' }).finished.then(() => gone.remove(), () => {});
    }
    const here = shared(to, from);
    if (!left || !here || !was || left.kind !== here.kind || (here.kind === 'poster' && picture(here.el) !== face)) { comeUp(); return; }
    const now = here.el.getBoundingClientRect();
    if (here.kind === 'poster') {
      document.documentElement.classList.add('flying');
      here.el.dataset.flies = '';
      // The picture from the old page goes along, because the new page's own may take a moment to be drawn.
      if (drawn && !drawn.isConnected) { drawn.setAttribute('aria-hidden', 'true'); here.el.append(drawn); carried = drawn; }
      // The fade of the old page goes along too. Between two large posters it goes over into the new one, and on a small one it clears.
      const large = here.el.closest('.over, .cover');
      comeUp(here.el, true);
      // A poster that comes from below, or was larger, passes behind the words here, and the edge of their ground is soft until it has landed.
      const words = large?.parentElement?.querySelector(':scope > header');
      if (words && (Math.abs(was.top - now.top) > 2 || was.width > now.width + 2)) play(words, { opacity: [0, 1, 1, 0] }, { duration: FLIGHT.duration, pseudoElement: '::before' });
      const own = here.el.querySelector('.sink-of');
      if (own) play(own, { opacity: large && sink ? [0, 1, 1] : [0, 1] }, large && sink ? { duration: FLIGHT.duration, easing: 'linear' } : { ...SOFTLY, duration: QUICK });
      // The new fade comes in over the old one, which leaves only when it is wholly covered. So the poster is never bare, and no edge of either is seen.
      if (sink) {
        if (own && large) own.before(sink); else here.el.append(sink);
        lifted = sink;
        play(sink, { opacity: large ? [1, 1, 0] : [1, 0] }, { duration: FLIGHT.duration, easing: large ? 'linear' : FLIGHT.easing, fill: 'forwards' });
      }
      const flight = play(here.el, { transformOrigin: ['0 0', '0 0'], transform: [`translate(${was.left - now.left}px, ${was.top - now.top}px) scale(${was.width / now.width})`, 'none'] }, FLIGHT);
      const done = () => { drawn?.remove(); lifted?.remove(); delete here.el.dataset.flies; document.documentElement.classList.remove('flying'); };
      flight.finished.then(done, () => { drawn?.remove(); delete here.el.dataset.flies; });
      return;
    }
    // A name flies as a copy over the page, because its own place is cut off by the picture round it.
    comeUp();
    const own = getComputedStyle(here.el), flying = here.el.cloneNode(true) as HTMLElement;
    flying.setAttribute('aria-hidden', 'true');
    if (here.el.closest('.one')) flying.classList.add('one');
    for (const name of ['data-here', 'data-part', 'href']) flying.removeAttribute(name);
    Object.assign(flying.style, { position: 'fixed', zIndex: '6', left: `${now.left}px`, top: `${now.top}px`, width: 'max-content', margin: '0', pointerEvents: 'none', transformOrigin: '0 0', font: own.font, letterSpacing: own.letterSpacing, color: own.color, whiteSpace: 'nowrap' });
    document.body.append(flying);
    copy = flying;
    // They change over only once the copy has all but landed, the page's own first, so the name is never seen twice and never pales.
    play(here.el, { opacity: [0, 0, 1, 1], offset: [0, 0.84, 0.93, 1] }, { duration: FLIGHT.duration });
    const flight = play(flying, { transform: [`translate(${was.left - now.left}px, ${was.top - now.top}px) scale(${size! / parseFloat(own.fontSize)})`, 'none'] }, FLIGHT);
    play(flying, { opacity: [1, 1, 0], offset: [0, 0.93, 1] }, { duration: FLIGHT.duration });
    flight.finished.then(() => flying.remove(), () => {});
  });
}
