import { render } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import './tokens.css';
import '../design/project/components/bundle.css';
import './app.css';
import { FilmPage } from './film.tsx';
import { Library, Tonight } from './home.tsx';
import { Pictures, Settings } from './settings.tsx';
import { guardForward } from './onward.ts';
import { refresh, start, useStore } from './store.ts';
import { travel } from './travel.ts';
import { Finished, Stayed, Watch } from './watch.tsx';

history.scrollRestoration = 'manual';
const TABS = [['', 'Tonight'], ['films', 'Films']];
const scrolls: Record<string, number> = {}; // where each tab was left
let moved = false; // whether he has gone anywhere yet

const route = () => location.hash.replace(/^#\/?/, '');

function App() {
  const { ready, library, packs, problem } = useStore();
  const [path, setPath] = useState(route);
  const main = useRef<HTMLElement>(null), last = useRef('');

  useEffect(() => {
    let at = route();
    const go = () => { const from = at, to = route(); at = to; moved = true; travel(from, to, () => setPath(to)); };
    const scroll = () => { if (route() === at) scrolls[at] = scrollY; };
    addEventListener('hashchange', go);
    addEventListener('scroll', scroll, { passive: true });
    return () => { removeEventListener('hashchange', go); removeEventListener('scroll', scroll); };
  }, []);

  const [page, id, mode] = path.split('/').map(decodeURIComponent);
  const film = page === 'film' ? library.films.find((f) => f.id === id) : undefined;
  const pack = film && packs.get(film.id);
  const isTab = TABS.some(([to]) => to === path);

  useLayoutEffect(() => {
    // A tab, or a film's page seen from one of its own pages, is found again where it was left.
    const inside = !!film && !mode && last.current.startsWith(`${path}/`) && !/\/(watch|finished|stayed)$/.test(last.current);
    last.current = path;
    scrollTo(0, isTab || inside ? scrolls[path] ?? 0 : 0);
    if (moved) main.current?.focus({ preventScroll: true });
  }, [path, ready]);

  if (!ready) return problem ? <main class="screen"><p class="body">{problem}</p></main> : null;
  if (film && pack && mode === 'watch') return <Watch film={film} pack={pack} />;
  if (film && pack && mode === 'finished') return <Finished film={film} />;
  if (film && pack && mode === 'stayed') return <Stayed film={film} />;
  const tab = page === 'films' || page === 'film' ? 'films' : '';
  return (
    <>
    <main class="screen" ref={main} tabIndex={-1}>
      {problem && <p class="card body" role="alert">{problem}</p>}
      {film ? <FilmPage key={film.id} film={film} page={mode ?? ''} /> : page === 'settings' ? <Settings /> : page === 'pictures' ? <Pictures /> : page === 'films' ? <Library /> : page ? <p class="body soft">This film is not on your phone.</p> : <Tonight />}
    </main>
    <nav class="tabs" aria-label="Main">
      {TABS.map(([to, name]) => <a key={to} class="label" href={`#/${to}`} aria-current={to === tab ? 'page' : undefined}
        onClick={() => { if (to === path) scrollTo({ top: 0 }); }}>{name}</a>)}
    </nav>
    </>
  );
}

// Safari on iPhone ignores the page's own request not to be zoomed, so the gesture is turned down here too.
for (const pinch of ['gesturestart', 'gesturechange']) addEventListener(pinch, (e) => e.preventDefault(), { passive: false });

// The same for the menu that Android opens on a long press.
addEventListener('contextmenu', (e) => { if (!(e.target as Element).closest?.('input, textarea')) e.preventDefault(); });

guardForward();
render(<App />, document.getElementById('app')!);

start().then(() => {
  void navigator.storage?.persist?.();
  void refresh();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void refresh(); });
  // Pull to refresh: iOS lets the page stretch past its top, so a long pull reads as a negative scroll.
  let pull = 0;
  addEventListener('touchstart', () => { pull = 0; }, { passive: true });
  addEventListener('scroll', () => { pull = Math.min(pull, scrollY); }, { passive: true });
  addEventListener('touchend', () => { if (pull < -70) void refresh(); }, { passive: true });
}, () => {
  document.getElementById('app')!.textContent = 'Ebert could not open its storage on this phone. Close it and open it again.';
});

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const updating = !!navigator.serviceWorker.controller;
  const opened = Date.now();
  void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
  // A new version takes over just after opening. Never while he is watching or writing.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const busy = /\/(watch|finished|stayed)$/.test(route()) || document.activeElement?.matches('input, textarea');
    if (updating && !busy && Date.now() - opened < 10_000) location.reload();
  });
}
