import { partOf } from './lessons.ts';

// The way back. It leads to the very page this one was opened from. Pages side by side, as on the bar at the bottom, take each other's place, so moving
// along them adds nothing to it. The browser's own history is kept to those steps, so the phone's swipe back follows them too.

/** The parts of an address. One that was typed or cut wrongly is taken as it stands. */
export const partsOf = (route: string) => route.split('/').map((part) => { try { return decodeURIComponent(part); } catch { return part; } });

/** Sent when the open tab is touched again. */
export const AGAIN = 'again';

const HOME = 'films';
const FURTHEST = 'furthest';
const EDGE = 24; // px

/** The pages over this one, from the top. */
export function above(to: string): string[] {
  const [page, id, part] = to.split('/');
  if (page === 'film') return !part ? [HOME] : /^line-\d+$/.test(part) ? [HOME, `film/${id}`, `film/${id}/reading`] : /^write-/.test(part) ? [HOME, `film/${id}`, `film/${id}/${part.slice(6)}`] : /^(write|review|edit-.+)$/.test(part) ? [HOME, `film/${id}`, `film/${id}/notes`] : [HOME, `film/${id}`];
  // A chapter opened from a term on a film's page lies under that page: guide/<chapter>/<film>/<page>.
  if (page === 'guide' && part) { const film = `film/${to.split('/').slice(2).join('/')}`; return [...above(film), film]; }
  if (page === 'person') return [HOME]; // someone found in the search there
  // A chapter lies under its part.
  const over = page === 'guide' && partOf(id);
  return page === 'settings' && id || page === 'tour' ? ['settings'] : over ? ['guide', `guide/${over.id}`] : page === 'guide' && id ? ['guide'] : [];
}
const level = (to: string) => above(to).length;

/** Someone's page under a film. It is opened from a name on another page of it, and has no place on the bar. */
const isPerson = (to = '') => /^film\/[^/]+\/person-/.test(to);

/** A chapter, also one that was opened from a film. */
const isLesson = (to = '') => { const [page, id] = to.split('/'); return page === 'guide' && !!id && !!partOf(id); };

/** The film a page belongs to. A chapter of the Guide opened from a film belongs to it too. */
const filmOf = (to = '') => { const [page, id, from] = to.split('/'); return page === 'film' ? id : page === 'guide' ? from : undefined; };

/**
 * How to go somewhere: how many steps back first, and the path once there. Without a step back, `add` puts the page after this one.
 * `onward` is for a page that was asked for in the middle of another, as from the card of a term: it always comes after that one.
 */
export function plan(path: string[], to: string, onward = false): { back: number; add: boolean; path: string[] } {
  if (path.length > 1 && to === path.at(-2)) return { back: 1, add: false, path: path.slice(0, -1) };
  const film = filmOf(to), last = path.at(-1);
  if (onward && last !== undefined && last !== to) return { back: 0, add: true, path: [...path, to] };
  // From one chapter to the next only the open one makes room, so that whatever it was opened from stays.
  if (isLesson(to) && isLesson(last) && filmOf(to) === filmOf(last)) return { back: 0, add: false, path: [...path.slice(0, -1), to] };
  // A film comes after whatever page it was opened from, and so does someone named on a page of a film.
  if (film && last !== undefined && (filmOf(last) !== film || (isPerson(to) && !isPerson(last)))) return { back: 0, add: true, path: [...path, to] };
  // Within a film only its own pages make room, and those of the film before stay.
  const from = film && filmOf(last) ? path.findLastIndex((p) => filmOf(p) !== film) + 1 : 0;
  const at = path.findIndex((p, i) => i >= from && level(p) >= level(to));
  return at < 0 ? { back: 0, add: true, path: [...path, to] } : { back: path.length - 1 - at, add: false, path: [...path.slice(0, at), to] };
}

/** Where back leads from the page at the end of the path: to the one it was opened from, or without one to the page over it. */
export const up = (path: string[]): string => path.at(-2) ?? above(path.at(-1)!).at(-1) ?? HOME;

export const route = () => location.hash.replace(/^#\/?/, '');

let path: string[] = [], returned = false;
let next: string[] | null = null; // set while the browser steps back to make room for it
let tell = () => {};
let late: ReturnType<typeof setTimeout> | undefined;
const LATE = 700; // ms

const walk = (to: string[]) => { returned = to.length < path.length && to.every((page, i) => page === path[i]); path = to; };
const put = (how: 'pushState' | 'replaceState', to: string[]) => {
  walk(to);
  history[how]({ path }, '', `#/${to.at(-1)}`);
  history.scrollRestoration = 'manual'; // Safari keeps this for each page of the history by itself
  if (how === 'pushState') sessionStorage.setItem(FURTHEST, String(path.length));
};

/** Opened straight at a page: the pages over it go in behind it. */
const settle = () => {
  const all = [...above(route()), route()];
  all.forEach((_, i) => put(i ? 'pushState' : 'replaceState', all.slice(0, i + 1)));
  sessionStorage.setItem(FURTHEST, String(path.length));
};

export function go(href: string, onward = false) {
  const to = href.replace(/^#\/?/, '');
  if (next || to === path.at(-1)) return;
  const { back, add, path: then } = plan(path, to, onward);
  if (back) {
    next = then;
    history.go(-back);
    // A browser keeps only so many steps, and says nothing when asked to go back further than that. Then the page takes the place of this one.
    late = setTimeout(() => { if (next !== then) return; next = null; put('replaceState', then); tell(); }, LATE);
    return;
  }
  put(add ? 'pushState' : 'replaceState', then);
  tell();
}

export const wayUp = () => up(path);
/** The pages that can be gone back to from here, and whether this one was just gone back to. */
export const behind = () => path.slice(0, -1);
export const isBack = () => returned;

/** Starts keeping the way. `changed` is called after every move. */
export function keepWay(changed: () => void) {
  tell = changed;
  const kept = () => (history.state as { path?: string[] } | null)?.path;
  path = kept() ?? [];
  if (path.at(-1) !== route()) settle();
  const pop = () => {
    const then = next;
    next = null;
    clearTimeout(late);
    walk(kept() ?? []);
    if (then) { if (then.at(-1) !== route() || !kept()) put('replaceState', then); } else if (path.at(-1) !== route()) settle();
    tell();
  };
  const click = (e: MouseEvent) => {
    const link = (e.target as Element).closest?.('a[href^="#/"]');
    if (!link || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    go(link.getAttribute('href')!, link.hasAttribute('data-onward'));
  };
  // The iPhone's swipe forward is turned down. The phone offers it only after going back, so the edge is guarded only then.
  const edge = (e: TouchEvent) => {
    const ahead = path.length < Number(sessionStorage.getItem(FURTHEST) ?? 0);
    if (ahead && e.touches.length === 1 && e.touches[0].clientX > innerWidth - EDGE) e.preventDefault();
  };
  addEventListener('popstate', pop);
  document.addEventListener('click', click);
  if (CSS.supports('-webkit-touch-callout', 'none')) addEventListener('touchstart', edge, { passive: false }); // only iPhone and iPad swipe this way
  return () => { removeEventListener('popstate', pop); document.removeEventListener('click', click); removeEventListener('touchstart', edge); };
}
