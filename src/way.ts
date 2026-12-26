import { chapterAt, partOf } from './lessons.ts';

// The way back. It goes up one level, from a page to its film to the tab he came from, however he moved about in between.
// The browser's own history is kept to those levels, so the phone's swipe back follows them too.

/** Sent when the tab he is on is touched again. */
/** The parts of an address. One that was typed or cut wrongly is taken as it stands. */
export const partsOf = (route: string) => route.split('/').map((part) => { try { return decodeURIComponent(part); } catch { return part; } });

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
  // A chapter lies under its part.
  const over = page === 'guide' && partOf(id);
  return page === 'settings' && id || page === 'tour' ? ['settings'] : over ? ['guide', `guide/${over.id}`] : page === 'guide' && id ? ['guide'] : [];
}
const level = (to: string) => above(to).length;

/** A chapter of the Guide that was not opened from a film. A film opened from it lies under it. */
const isChapter = (to: string) => !!chapterAt(to);

/** How to go somewhere: how many steps back first, and the path once there. Without a step back, `add` puts the page after this one. */
export function plan(path: string[], to: string): { back: number; add: boolean; path: string[] } {
  const chapter = to.startsWith('film/') ? path.findIndex((p, i) => isChapter(p) && (path[i + 1] ?? to).startsWith('film/')) : -1;
  if (chapter >= 0) { const then = plan(path.slice(chapter + 1), to); return { ...then, path: [...path.slice(0, chapter + 1), ...then.path] }; }
  const at = path.findIndex((p) => level(p) >= level(to));
  return at < 0 ? { back: 0, add: true, path: [...path, to] } : { back: path.length - 1 - at, add: false, path: [...path.slice(0, at), to] };
}

/** Where back leads from the page at the end of the path. */
export function up(path: string[]): string {
  const [last, before] = [path.at(-1)!, path.at(-2)], over = above(last).at(-1) ?? HOME;
  if (before !== undefined && isChapter(before) && over === HOME) return before;
  return before !== undefined && level(before) === level(over) && level(over) === 0 ? before : over;
}

export const route = () => location.hash.replace(/^#\/?/, '');

let path: string[] = [];
let next: string[] | null = null; // set while the browser steps back to make room for it
let tell = () => {};

const put = (how: 'pushState' | 'replaceState', to: string[]) => {
  path = to;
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

export function go(href: string) {
  const to = href.replace(/^#\/?/, '');
  if (next || to === path.at(-1)) return;
  const { back, add, path: then } = plan(path, to);
  if (back) { next = then; history.go(-back); return; }
  put(add ? 'pushState' : 'replaceState', then);
  tell();
}

export const wayUp = () => up(path);
/** The page this one was opened from, or nothing. */
export const cameFrom = () => path.at(-2) ?? '';

/** Starts keeping the way. `changed` is called after every move. */
export function keepWay(changed: () => void) {
  tell = changed;
  const kept = () => (history.state as { path?: string[] } | null)?.path;
  path = kept() ?? [];
  if (path.at(-1) !== route()) settle();
  const pop = () => {
    const then = next;
    next = null;
    path = kept() ?? [];
    if (then) { if (then.at(-1) !== route() || !kept()) put('replaceState', then); } else if (path.at(-1) !== route()) settle();
    tell();
  };
  const click = (e: MouseEvent) => {
    const link = (e.target as Element).closest?.('a[href^="#/"]');
    if (!link || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    go(link.getAttribute('href')!);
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
