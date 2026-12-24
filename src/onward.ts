// Turns down the iPhone's swipe forward. The swipe back stays.
// The phone offers it only after going back, so the edge is guarded only then, and works as usual the rest of the time.
const EDGE = 24; // px
const FURTHEST = 'furthest';

const place = (): number | undefined => (history.state as { place?: number } | null)?.place;
const furthest = () => Number(sessionStorage.getItem(FURTHEST) ?? 0);
let here = place() ?? 0;

const arrive = (at: number) => {
  here = at;
  history.replaceState({ place: at }, '');
  sessionStorage.setItem(FURTHEST, String(at));
};

export function guardForward() {
  if (place() === undefined) arrive(0);
  addEventListener('hashchange', () => {
    const at = place();
    if (at === undefined) arrive(here + 1); // a new page, which drops whatever was ahead
    else here = at;
  });
  if (!CSS.supports('-webkit-touch-callout', 'none')) return; // only iPhone and iPad swipe this way
  addEventListener('touchstart', (e) => {
    if (here < furthest() && e.touches.length === 1 && e.touches[0].clientX > innerWidth - EDGE) e.preventDefault();
  }, { passive: false });
}
