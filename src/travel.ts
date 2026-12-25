// Moves from page to page. What both pages share, a poster or a name, travels from its old place to its new one, and the rest comes up round it.
// The page itself is moved, never pictures of it: Safari leaves parts of such pictures empty until they have landed, and no touch gets through them.
import { moving } from './picture.tsx';

const FLIGHT = { duration: 380, easing: 'cubic-bezier(.22, .8, .25, 1)' };
const RISE = { duration: 260, easing: 'ease-out', fill: 'backwards' } as const;

const parts = (route: string) => route.split('/').map(decodeURIComponent);
const inView = (el: Element) => { const box = el.getBoundingClientRect(); return box.width > 0 && box.bottom > 0 && box.top < innerHeight; };
const find = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].find(inView);
const picture = (el: Element | undefined) => el?.querySelector('img')?.src.split('/').at(-1);

/** What the page `showing` shares with the other one. Out of sight it would fly in from nowhere, so then there is nothing. */
function shared(showing: string, other: string): { kind: 'poster' | 'name'; el: HTMLElement } | undefined {
  const [page, id, part = ''] = parts(showing), [otherPage, otherId, otherPart = ''] = parts(other);
  const as = (kind: 'poster' | 'name', el: HTMLElement | undefined) => el && { kind, el };
  if (page === 'film' && otherPage === 'film') {
    if (id !== otherId) return;
    // A name on a pillar's page grows into the page of that person.
    if (part && otherPart) return as('name', find(otherPart.startsWith('person-') ? `[data-part="${CSS.escape(otherPart)}"]` : part.startsWith('person-') ? '[data-here]' : ':not(*)'));
    if (!part === !otherPart) return;
    return as('name', find(part ? '[data-here]' : `[data-part="${CSS.escape(otherPart)}"]`));
  }
  if (page === 'film' && !part) return as('poster', document.querySelector('.top.on') ? find('.top.on .tile') : find('.over .poster'));
  if (otherPage === 'film' && !otherPart) return as('poster', find(page ? `[data-film="${CSS.escape(otherId)}"] .poster` : '.cover:last-child .poster'));
}

let playing: Animation[] = [], copy: HTMLElement | undefined;
function land() {
  for (const a of playing) a.cancel();
  playing = [];
  copy?.remove();
  copy = undefined;
  document.documentElement.classList.remove('flying');
}
const play = (el: Element, frames: PropertyIndexedKeyframes, how: KeyframeAnimationOptions) => { const a = el.animate(frames, how); playing.push(a); return a; };

/** Everything on the page but `still` comes up softly. */
function comeUp(still?: Element) {
  const main = document.querySelector('main');
  if (!main) return;
  if (!still || !main.contains(still)) { play(main, { opacity: [0.2, 1] }, RISE); return; }
  for (let at = still; at !== main; at = at.parentElement!)
    for (const beside of at.parentElement!.children) if (beside !== at && (inView(beside) || beside.matches('.top, .shade'))) play(beside, { opacity: [0, 1] }, RISE);
}

let swiped = false;
addEventListener('popstate', (e) => { swiped = (e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition ?? false; });

let gliding = false;
/** Moves without a journey between the two pages, for a finger that is still sliding. The new page only comes up softly. */
export function glide(move: () => void) { gliding = true; move(); gliding = false; }

/** Runs `change`, which draws the new page. Without motion, or after a swipe the phone already animated, it just happens. */
export function travel(from: string, to: string, change: () => void) {
  if (gliding) { land(); change(); if (moving()) document.querySelector('main')?.animate({ opacity: [0.15, 1] }, { duration: 260, easing: 'ease-out' }); return; }
  if (!moving() || swiped || document.hidden) { swiped = false; land(); change(); return; }
  const left = shared(from, to), was = left?.el.getBoundingClientRect(), size = left && parseFloat(getComputedStyle(left.el).fontSize), face = left && picture(left.el);
  land();
  change();
  // The new page is drawn before the next frame, so nothing of it is seen until it has been set going.
  void Promise.resolve().then(() => {}).then(() => {
    const here = shared(to, from);
    if (!left || !here || !was || left.kind !== here.kind || (here.kind === 'poster' && picture(here.el) !== face)) { comeUp(); return; }
    const now = here.el.getBoundingClientRect();
    if (here.kind === 'poster') {
      document.documentElement.classList.add('flying');
      here.el.dataset.flies = '';
      comeUp(here.el);
      const flight = play(here.el, { transformOrigin: ['0 0', '0 0'], transform: [`translate(${was.left - now.left}px, ${was.top - now.top}px) scale(${was.width / now.width})`, 'none'] }, FLIGHT);
      const done = () => { delete here.el.dataset.flies; document.documentElement.classList.remove('flying'); };
      flight.finished.then(done, () => { delete here.el.dataset.flies; });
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
    play(here.el, { opacity: [0, 0, 1] }, { duration: FLIGHT.duration });
    const flight = play(flying, { transform: [`translate(${was.left - now.left}px, ${was.top - now.top}px) scale(${size! / parseFloat(own.fontSize)})`, 'none'] }, FLIGHT);
    play(flying, { opacity: [1, 1, 0], offset: [0, 0.7, 1] }, { duration: FLIGHT.duration });
    flight.finished.then(() => flying.remove(), () => {});
  });
}
