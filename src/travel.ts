// Moves from page to page. What both pages share, a poster or a name, travels between its two places.
import { moving } from './picture.tsx';

const parts = (route: string) => route.split('/').map(decodeURIComponent);

/** On the page now showing, names what it shares with the other one, so the browser can pair the two up. */
function pair(showing: string, other: string): HTMLElement[] {
  const [page, id, part = ''] = parts(showing), [otherPage, otherId, otherPart = ''] = parts(other);
  const shared = (selector: string, name: string) => {
    const found = document.querySelector<HTMLElement>(selector), box = found?.getBoundingClientRect();
    if (!found || !box || box.bottom < 0 || box.top > innerHeight) return []; // out of sight, it would fly in from nowhere
    found.style.viewTransitionName = name;
    return [found];
  };
  if (page !== 'film' && otherPage === 'film' && !otherPart) return shared(`[data-film="${CSS.escape(otherId)}"] .poster`, 'poster');
  if (page !== 'film' || otherPage !== 'film' || id !== otherId) return [];
  // A name on a pillar's page grows into the page of that person.
  if (part && otherPart) return otherPart.startsWith('person-') ? shared(`[data-part="${CSS.escape(otherPart)}"]`, 'name') : part.startsWith('person-') ? shared('[data-here]', 'name') : [];
  if (!part === !otherPart) return [];
  return shared(part ? '[data-here]' : `[data-part="${CSS.escape(otherPart)}"]`, 'name');
}

let swiped = false;
addEventListener('popstate', (e) => { swiped = (e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition ?? false; });

let gliding = false;
/** Moves without a journey between the two pages, for a finger that is still sliding. The new page only comes up softly. */
export function glide(move: () => void) { gliding = true; move(); gliding = false; }

/** Runs `change`, which draws the new page. Without motion, or after a swipe the phone already animated, it just happens. */
export function travel(from: string, to: string, change: () => void) {
  if (gliding) { change(); if (moving()) document.querySelector('main')?.animate({ opacity: [0.15, 1] }, { duration: 260, easing: 'ease-out' }); return; }
  if (!document.startViewTransition || !moving() || swiped || document.hidden) { swiped = false; change(); return; }
  let named = pair(from, to);
  const clear = () => { for (const el of named) el.style.viewTransitionName = ''; };
  const trip = document.startViewTransition(async () => {
    clear();
    change();
    await new Promise((done) => setTimeout(done, 0)); // the new page is drawn just after this
    named = pair(to, from);
  });
  trip.ready.catch(() => {}); // a second tap cuts the first trip short, which is fine
  void trip.finished.finally(clear);
}
