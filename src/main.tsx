import { Component, render, type ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import './tokens.css';
import '../design/project/components/bundle.css';
import './app.css';
import { grain, wearMask } from './art.ts';
import { fetchRest, hasTexts, isWaiting, lacksTexts } from './drawings.ts';
import { FilmPage } from './film.tsx';
import { ChapterRail, GuidePage } from './guide.tsx';
import { Library } from './home.tsx';
import { Missing } from './missing.tsx';
import { TOUR, TourPage, TourRail } from './tour.tsx';
import { SettingsPage } from './settings.tsx';
import { Rail, trail } from './pages.tsx';
import { Notebook, Write, WRITES } from './notes.tsx';
import { changeOver, saveAhead } from './details.ts';
import { comeBack, refresh, start, state, useStore } from './store.ts';
import { chapterAt } from './lessons.ts';
import { isWatched, watchlist } from './library.ts';
import { PersonPage } from './person.tsx';
import { Tonight } from './tonight.tsx';
import { LongPress } from './held.tsx';
import { Upright } from './upright.tsx';
import { keepSwipe, leaveBehind } from './swipe.ts';
import { travel } from './travel.ts';
import { above, AGAIN, go as goTo, isBack, keepWay, partsOf, route } from './way.ts';
import { EVENING, Finished, Moments, Noticed, Primer, Stayed, Watch, WhereNext } from './watch.tsx';
import { hasPrimer, leadsOn, whereNext } from './next.ts';

history.scrollRestoration = 'manual';
document.documentElement.style.setProperty('--wear', wearMask());
document.documentElement.style.setProperty('--grain', grain());
const TABS: [to: string, name: string, icon: string][] = [
  ['', 'Tonight', 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z'],
  ['films', 'Films', 'M4 3.5h16v17H4zM8 3.5v17M16 3.5v17M4 9.2h4M4 14.8h4M16 9.2h4M16 14.8h4M8 12h8'],
  ['guide', 'Guide', 'M12 6.500C9.800 4.800 6.800 4.300 3.500 4.500v14c3.300-.2 6.300.3 8.500 2 2.200-1.700 5.200-2.200 8.500-2v-14c-3.300-.2-6.300.3-8.500 2zM12 6.500v14'],
  ['notebook', 'Notebook', 'M5 3.5h14v17H5zM8.5 8.500h7M8.5 12h7M8.5 15.500h3.500'],
  ['settings', 'Settings', 'M3.500 7h9.500M18 7h2.500M3.500 17h2.500M11 17h9.500M15.500 4.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM8.500 14.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z'],
];
const scrolls: Record<string, number> = {}; // where each page was left
let moved = false; // whether he has gone anywhere yet

// Safari puts its frame round whatever a closed card gives the focus back to, after a touch as well. It is only of use with a keyboard.
const by = (touch: boolean) => () => document.documentElement.classList.toggle('touched', touch);
addEventListener('pointerdown', by(true), true);
addEventListener('keydown', by(false), true);

const Unopened = () => <><h1>It did not open.</h1><a class="btn primary label" href="#/">Tonight</a></>;
/** One page that cannot be drawn must not take the whole app with it. */
class Safe extends Component<{ children: ComponentChildren }, { broken: boolean }> {
  state = { broken: false };
  componentDidMount() { addEventListener('hashchange', () => { if (this.state.broken) this.setState({ broken: false }); }); }
  componentDidCatch(error: unknown) { console.error(error); this.setState({ broken: true }); }
  render() {
    return this.state.broken ? <main class="screen lost-page"><Unopened /></main> : this.props.children;
  }
}

function App() {
  const { ready, library, packs, meta, problem } = useStore();
  const [path, setPath] = useState(route), [waits, setWaits] = useState(() => isWaiting(route()));
  // The last evening can lead to a film that a chapter names too. That film stands first on Tonight, so it is found before anything is shown there.
  const [, redraw] = useState(false), late = !path && lacksTexts() && library.films.some((f) => f.markedWatched), wait = waits || late;
  useEffect(() => { if (ready) void fetchRest().then(() => redraw(true)); }, [ready]);
  const last = useRef('');

  useEffect(() => {
    let at = route();
    const go = () => { if (isWaiting(route())) { void fetchRest().then(() => { if (route() !== at) go(); }); return; } const from = at, to = route(); scrolls[from] = scrollY; at = to; moved = true; leaveBehind(from, to); changeOver(); travel(from, to, () => setPath(to)); };
    const scroll = () => { if (route() === at) scrolls[at] = scrollY; };
    let leave = () => {};
    // The way back from a chapter leads to its part, which only the texts know. So where a page waits for them, its way does too.
    if (waits) void fetchRest().then(() => { leave = keepWay(go); setWaits(false); }); else leave = keepWay(go);
    const rest = keepSwipe();
    addEventListener('scroll', scroll, { passive: true });
    return () => { leave(); rest(); removeEventListener('scroll', scroll); };
  }, []);

  // The first visit begins with the tour, unless a link led to some other page.
  const begins = ready && state.first && !path;
  useEffect(() => { if (!ready) return; state.first = false; if (begins) goTo(TOUR); }, [ready]);

  const [page, id, asked] = partsOf(path);
  const film = page === 'film' ? library.films.find((f) => f.id === id) : undefined;
  const pack = film && packs.get(film.id);
  // Words that are no longer here are looked for in the film's notes, and a page the film does not have is the film's own.
  const gone = !!film && !!asked && (asked.startsWith('edit-') ? !library.notes.some((n) => n.id === asked.slice(5)) : asked.startsWith('line-') && !pack?.reading[Number(asked.slice(5))]);
  // What others noticed, and where the film leads, wait until it has been seen.
  const none = asked === 'before' ? !(film && hasPrimer(library, film, meta, pack)) : asked === 'noticed' ? !(film && pack?.during.length && isWatched(library, film)) : asked === 'next' && !(film && isWatched(library, film) && leadsOn(whereNext(library, film, meta, packs)));
  const mode = gone ? 'notes' : none ? undefined : asked && pack && !EVENING.test(asked) && !/^person-/.test(asked) && !WRITES.test(asked) && !trail(pack, isWatched(library, film), true, true).flat().some((stop) => stop.page === asked) ? undefined : asked;
  const isTab = TABS.some(([to]) => to === path);

  useLayoutEffect(() => {
    // A tab is found again where it was left, and so is any page gone back to, except a film's after an evening with it. So is a page over the last one that was reached by another way.
    const inside = !!film && (mode ? last.current.startsWith('guide/') && last.current.endsWith(path.slice(4)) : last.current.startsWith(`${path}/`) && !EVENING.test(partsOf(last.current)[2] ?? '')) || page === 'guide' && !isTab && !mode && (last.current.startsWith('film/') || above(last.current).at(-1) === path);
    const back = isBack() && !(film && !mode && EVENING.test(partsOf(last.current)[2] ?? ''));
    last.current = path;
    scrollTo(0, isTab || inside || back ? scrolls[path] ?? 0 : 0);
    dispatchEvent(new Event('scroll')); // whatever follows the scroll is right before the page is seen
    // Every page says which one it is, in the browser's list and to a screen reader.
    const main = document.querySelector('main'), head = main?.querySelector('h1'), name = TABS.find(([to]) => to === path)?.[1] ?? head?.getAttribute('aria-label') ?? head?.textContent;
    const called = [name, film && mode && film.title !== name && film.title].filter(Boolean).join(', ');
    document.title = called && called !== 'Ebert' ? `${called} | Ebert` : 'Ebert';
    if (called) main?.setAttribute('aria-label', called);
    if (moved) main?.focus({ preventScroll: true });
  }, [path, ready, wait]);

  if (!ready || wait) return problem ? <main class="screen"><p class="body">{problem}</p></main> : null;
  if (begins) return null;
  const trouble = problem && <p class="trouble body" role="alert">{problem}</p>;
  const alone = !film || !mode ? null : mode === 'before' ? <Primer film={film} pack={pack} /> : mode === 'watch' ? <Watch film={film} /> : mode === 'finished' ? <Finished film={film} /> : mode === 'moments' ? <Moments film={film} /> : mode === 'stayed' ? <Stayed film={film} /> : pack && mode === 'noticed' ? <Noticed film={film} pack={pack} /> : mode === 'next' ? <WhereNext film={film} /> : WRITES.test(mode) ? <Write key={mode} film={film} pack={pack} page={mode} /> : null;
  if (alone) return <>{alone}{trouble}</>;
  const tour = page === 'tour', tab = page === 'film' || page === 'person' ? 'films' : TABS.some(([to]) => to === page) ? page : '', rail = film && mode && !/^person-/.test(mode) && (pack || mode === 'notes' || mode === 'lineage');
  const from = path.split('/').slice(2).join('/'), chapter = page === 'guide' && !!chapterAt(`guide/${id}`);
  return (
    <>
    <main class={rail || chapter ? 'screen sideways' : 'screen'} tabIndex={-1}>
      {trouble}
      {page === 'tour' ? <TourPage key={id ?? ''} page={id ?? ''} /> : film ? <FilmPage key={film.id} film={film} page={mode ?? ''} /> : page === 'settings' ? <SettingsPage key={id ?? ''} page={id ?? ''} /> : page === 'films' ? <Library /> : page === 'guide' && !hasTexts() ? <div class="lost-page"><Unopened /></div> : page === 'guide' ? <GuidePage key={id ?? ''} page={id ?? ''} from={from} /> : page === 'person' && Number(id) ? <PersonPage key={id} id={Number(id)} work="acting" /> : page === 'notebook' ? <Notebook /> : page === 'film' ? <Missing key={id ?? ''} id={id ?? ''} /> : <Tonight key={state.visit} />}
    </main>
    <nav class="tabs" aria-label="Main">
      {rail && <Rail film={film} pack={pack} page={mode} />}
      {chapter && <ChapterRail chapter={id} tail={library.films.some((f) => f.id === partsOf(from)[0]) ? `/${from}` : ''} />}
      {tour && <TourRail page={id ?? ''} />}
      {!tour && !rail && !chapter && TABS.map(([to, name, icon]) => <a key={to} class="heading" aria-label={name} href={`#/${to}`} aria-current={to === tab ? 'page' : undefined}
        onClick={() => { if (to === path) { dispatchEvent(new Event(AGAIN)); scrollTo({ top: 0 }); } }}><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d={icon} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg></a>)}
    </nav>
    </>
  );
}

const AWAY = 30 * 60_000; // ms after which it is another visit

// Safari on iPhone ignores the page's own request not to be zoomed, so the gesture is turned down here too.
for (const pinch of ['gesturestart', 'gesturechange']) addEventListener(pinch, (e) => e.preventDefault(), { passive: false });

// The same for the menu that Android opens on a long press.
addEventListener('contextmenu', (e) => { if (!(e.target as Element).closest?.('input, textarea')) e.preventDefault(); });

render(<Safe><App /></Safe>, document.getElementById('app')!);
render(<Upright />, document.body.appendChild(document.createElement('div')));
render(<LongPress />, document.body.appendChild(document.createElement('div')));

start().then(() => {
  void navigator.storage?.persist?.();
  void refresh();
  // Once the page that was opened has what it needs.
  const ahead = () => setTimeout(() => void saveAhead(() => watchlist(state.library, state.packs)), 8000);
  ahead();
  let since = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { since = Date.now(); changeOver(); return; }
    if (since && Date.now() - since >= AWAY) comeBack();
    void refresh(); ahead();
  });
}, () => {
  document.getElementById('app')!.textContent = 'Ebert could not open its storage on this phone. Close it and open it again.';
});

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const updating = !!navigator.serviceWorker.controller;
  const opened = Date.now();
  void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
  // A new version takes over just after opening. Never while he is watching or writing.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const busy = EVENING.test(partsOf(route())[2] ?? '') || document.activeElement?.matches('input, textarea');
    if (updating && !busy && Date.now() - opened < 10_000) location.reload();
  });
}
