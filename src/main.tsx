import { render } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import './tokens.css';
import '../design/project/components/bundle.css';
import './app.css';
import { FilmPage } from './film.tsx';
import { Home } from './home.tsx';
import { filmPath } from './parts.tsx';
import { Settings } from './settings.tsx';
import { refresh, start, useStore } from './store.ts';
import { Watch } from './watch.tsx';

history.scrollRestoration = 'manual';
let homeScroll = 0;
let moved = false; // whether there is a page of ours to go back to

const route = () => location.hash.replace(/^#\/?/, '');

function App() {
  const { ready, library, packs, problem } = useStore();
  const [path, setPath] = useState(route);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    const go = () => { moved = true; setPath(route()); };
    const scroll = () => { if (!route()) homeScroll = scrollY; };
    addEventListener('hashchange', go);
    addEventListener('scroll', scroll, { passive: true });
    return () => { removeEventListener('hashchange', go); removeEventListener('scroll', scroll); };
  }, []);

  const [page, id, mode] = path.split('/').map(decodeURIComponent);
  const film = page === 'film' ? library.films.find((f) => f.id === id) : undefined;
  const pack = film && packs.get(film.id);

  useLayoutEffect(() => {
    scrollTo(0, path ? 0 : homeScroll);
    if (moved) main.current?.focus({ preventScroll: true });
  }, [path, ready]);

  if (!ready) return problem ? <main class="screen"><p class="body">{problem}</p></main> : null;
  if (film && pack && mode === 'watch') {
    return <Watch film={film} pack={pack} onClose={() => { if (moved) history.back(); else location.replace(filmPath(film)); }} />;
  }
  return (
    <main class="screen" ref={main} tabIndex={-1}>
      {problem && <p class="card body" role="alert">{problem}</p>}
      {path && <nav><a class="btn quiet label" href="#/">Home</a></nav>}
      {film ? <FilmPage key={film.id} film={film} /> : page === 'settings' ? <Settings /> : page ? <p class="body soft">This film is not on your phone.</p> : <Home />}
    </main>
  );
}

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
    const busy = route().endsWith('/watch') || document.activeElement?.matches('input, textarea');
    if (updating && !busy && Date.now() - opened < 10_000) location.reload();
  });
}
