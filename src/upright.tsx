// Ebert is made for a phone that is held upright. An iPhone turns every app with it and takes no request against that, so a layer over the page asks for it.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { drawTurn } from './art.ts';
import { COOL, PALE, WARM } from './scene.ts';
import { moving, Picture } from './picture.tsx';

const NARROW = 500; // px, the short side of a phone at the most
/** Which way the phone lies, or 0 while it stands. A keyboard can also leave less height than width, but turns nothing. */
const lying = () => {
  // `screen.orientation.angle` counts from what a device takes for its own upright, which is not always ours.
  const side = window.orientation ?? (screen.orientation?.type.startsWith('landscape') ? 90 : 0);
  const phone = Math.min(screen.width, screen.height) <= NARROW && matchMedia('(pointer: coarse)').matches;
  return phone && Math.abs(side) === 90 && innerWidth > innerHeight ? Math.sign(side) : 0;
};

/** The layer itself. The page stays as it is under it, and is where it was once the phone stands again. */
export function Upright() {
  const [way, setWay] = useState(lying), left = useRef(0), since = useRef<number | null>(null);
  useEffect(() => {
    const turned = () => { const now = lying(); since.current = null; setWay(now); };
    const scrolled = () => { if (innerWidth < innerHeight) left.current = scrollY; };
    const all = [[window, 'resize'], [window, 'orientationchange'], [screen.orientation, 'change']] as const;
    for (const [of, what] of all) of?.addEventListener(what, turned);
    addEventListener('scroll', scrolled, { passive: true });
    return () => { for (const [of, what] of all) of?.removeEventListener(what, turned); removeEventListener('scroll', scrolled); };
  }, []);
  useLayoutEffect(() => { // with the layer, so that nothing blank is seen between the two
    if (!way) return;
    const app = document.getElementById('app')!, back = left.current;
    app.classList.add('waits');
    const look = setInterval(() => setWay(lying()), 400); // a phone may tell of the turn before it knows its new size, and nobody is ever kept out
    return () => { clearInterval(look); app.classList.remove('waits'); requestAnimationFrame(() => scrollTo(0, back)); };
  }, [!way]);
  if (!way) return null;
  return (
    <div class="turn" role="alert">
      <Picture draw={(g, w, h, t) => drawTurn(g, w, h, t, [COOL, WARM, PALE], way, moving() ? t - (since.current ??= t) : null)} />
      <p>Turn your phone upright</p>
    </div>
  );
}
