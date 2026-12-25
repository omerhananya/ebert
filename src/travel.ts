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

/** The fade that lies over a film's large poster, as something that can go along with it. `scale` is how much smaller the poster will be. */
function sinkOf(poster: HTMLElement) {
  const header = poster.closest('.opening')?.querySelector('header'), cover = poster.closest('.cover');
  if (!header && !cover) return;
  const box = poster.getBoundingClientRect(), own = getComputedStyle(header ?? cover!), pale = !!poster.closest('.pale');
  const [ground, fade] = ['--ground', '--fade'].map((name) => own.getPropertyValue(name).trim());
  const [end, height] = header ? [header.getBoundingClientRect().top - box.top, pale ? 230 : 130] : [cover!.getBoundingClientRect().bottom - box.top, 230];
  return (scale: number) => {
    const sink = document.createElement('i'), px = (y: number) => `${y * scale}px`;
    sink.className = 'sinks';
    sink.style.background = pale
      ? `linear-gradient(#fff ${px(end - height)}, ${fade} ${px(end - height * 0.62)}, color-mix(in srgb, ${fade} 45%, ${ground}) ${px(end - height * 0.34)}, ${ground} ${px(end)})`
      : `linear-gradient(transparent ${px(end - height)}, ${ground} ${px(end)})`;
    if (pale) sink.style.mixBlendMode = 'multiply';
    return sink;
  };
}

let playing: Animation[] = [], copy: HTMLElement | undefined, carried: HTMLElement | undefined, lifted: HTMLElement | undefined;
function land() {
  for (const a of playing) a.cancel();
  playing = [];
  copy?.remove();
  copy = undefined;
  carried?.remove();
  carried = undefined;
  lifted?.remove();
  lifted = undefined;
  document.documentElement.classList.remove('flying');
}
const play = (el: Element, frames: PropertyIndexedKeyframes, how: KeyframeAnimationOptions) => { const a = el.animate(frames, how); playing.push(a); return a; };

/** Everything on the page but `still` comes up softly. With `faded`, the poster was already fading into the page before, and that is not done again. */
function comeUp(still?: Element, faded = false) {
  const main = document.querySelector('main');
  if (!main) return;
  still ??= main.querySelector('.person .picture') ?? undefined; // someone's photo is simply there
  if (!still || !main.contains(still)) { play(main, { opacity: [0.2, 1] }, RISE); return; }
  for (let at = still; at !== main; at = at.parentElement!)
    for (const beside of at.parentElement!.children) {
      if (beside === at || !(inView(beside) || beside.matches('.top, .shade'))) continue;
      if (!beside.matches('.opening > header')) { play(beside, { opacity: [0, 1] }, RISE); continue; }
      for (const line of beside.children) play(line, { opacity: faded ? [0, 1] : [0, 0, 1] }, faded ? RISE : { ...RISE, duration: FLIGHT.duration }); // a poster coming from a list passes here first
      if (faded) continue;
      // The fade of a pale poster is blended with the poster. Faded as one with its text it would blend with nothing, and show as white.
      for (const pseudoElement of ['::before', '::after']) play(beside, { opacity: [0, 1] }, { ...RISE, pseudoElement });
      play(beside, { backgroundColor: ['transparent', getComputedStyle(beside).backgroundColor] }, RISE);
    }
}

let swiped = false;
addEventListener('popstate', (e) => { swiped = (e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition ?? false; });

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
    if (moving()) void Promise.resolve().then(() => {}).then(() => { for (const el of document.querySelectorAll('.tinted > :not(.top, .shade)')) play(el, { opacity: [0, 1], transform: [`translateX(${from}px)`, 'none'] }, { duration: 340, easing: FLIGHT.easing }); });
    return;
  }
  if (!moving() || swiped || document.hidden) { swiped = false; land(); change(); return; }
  const left = shared(from, to), was = left?.el.getBoundingClientRect(), size = left && parseFloat(getComputedStyle(left.el).fontSize), face = left && picture(left.el), drawn = left?.kind === 'poster' ? [...left.el.querySelectorAll('img')].filter((i) => i.complete && i.naturalWidth).at(-1) : undefined;
  const sinks = left?.kind === 'poster' ? sinkOf(left.el) : undefined;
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
      // The picture from the old page goes along, because the new page's own may take a moment to be drawn.
      if (drawn && !drawn.isConnected) { drawn.setAttribute('aria-hidden', 'true'); here.el.append(drawn); carried = drawn; }
      // Between two large posters the fade stays where it is. Going back to a small one, it goes along and clears on the way.
      const large = here.el.closest('.over, .cover');
      comeUp(here.el, !!large && Math.abs(was.width - now.width) < 2);
      if (sinks && !large) {
        const scale = now.width / was.width, sink = sinks(scale);
        here.el.append(sink);
        lifted = sink;
        play(sink, { opacity: [1, 0] }, { ...FLIGHT, fill: 'forwards' });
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
    play(here.el, { opacity: [0, 0, 1] }, { duration: FLIGHT.duration });
    const flight = play(flying, { transform: [`translate(${was.left - now.left}px, ${was.top - now.top}px) scale(${size! / parseFloat(own.fontSize)})`, 'none'] }, FLIGHT);
    play(flying, { opacity: [1, 1, 0], offset: [0, 0.7, 1] }, { duration: FLIGHT.duration });
    flight.finished.then(() => flying.remove(), () => {});
  });
}
