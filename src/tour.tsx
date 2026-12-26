// Once round the app: a picture, a name, and a line for each part of it. It opens by itself on the first visit, and can be found in Settings after that.
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { drawCurtain, drawKnots, drawMoon, drawNotes, drawTitles, lengthsOf, sceneOf, SHEET, UNKNOWN } from './art.ts';
import { fitted, onSheet } from './guide.tsx';
import { tonight } from './library.ts';
import { Beads } from './pages.tsx';
import { Poster, tint, useLook } from './parts.tsx';
import { Picture } from './picture.tsx';
import { COOL, drawScene, FRAME, PALE, WARM } from './scene.ts';
import { useStore } from './store.ts';
import { posterUrl } from './tmdb.ts';
import { glide } from './travel.ts';
import { go, wayUp } from './way.ts';

const STEPS: { page: string; name: string; says: string }[] = [
  { page: 'ebert', name: 'Ebert', says: 'For watching films closely.' },
  { page: 'tonight', name: 'Tonight', says: 'The film for this evening.' },
  { page: 'films', name: 'Films', says: 'What you want to see, and what you have seen.' },
  { page: 'film', name: 'A film', says: 'What to notice before it, and what others saw in it after.' },
  { page: 'guide', name: 'Guide', says: 'How films work, and what that does to you.' },
  { page: 'notebook', name: 'Notebook', says: 'What you wrote, film by film.' },
];
export const TOUR = `#/tour/${STEPS[0].page}`;
const WRITTEN = STEPS.map(({ says }) => lengthsOf(says));
const EDGE = 30, FAR = 45; // px. The phone's own swipe back begins at the edge.

export function TourPage({ page }: { page: string }) {
  const { library, packs, looks, meta } = useStore(), film = tonight(library) ?? library.films.find((f) => packs.has(f.id));
  const look = useLook(film), at = Math.max(0, STEPS.findIndex((s) => s.page === page)), step = STEPS[at], poster = film && meta[film.id]?.poster, last = at === STEPS.length - 1;
  const word = useRef<HTMLSpanElement>(null), from = useRef<{ x: number; y: number } | null>(null), swiped = useRef(false);
  useLayoutEffect(() => fitted(() => (word.current ? [word.current] : []), 0.313), []);
  // The poster of the second page is fetched while the first is read.
  useEffect(() => { if (poster) Object.assign(new Image(), { crossOrigin: 'anonymous', src: posterUrl(poster, 780) }); }, [poster]);

  const dyes = library.films.map((f) => looks[f.id]?.colours).filter((c) => !!c), many = 13;
  const folds = Array.from({ length: many }, (_, i) => { const own = dyes[i % dyes.length] ?? UNKNOWN.colours; return own[Math.floor(i / Math.max(1, dyes.length)) % own.length]; });
  const draw = (near: boolean) => (g: CanvasRenderingContext2D, w: number, h: number, t: number) => {
    const room = (h - g.canvas.parentElement!.querySelector<HTMLElement>('.titles')!.offsetHeight) / (w / FRAME.width); // what is left above the words
    onSheet(g, w);
    if (step.page === 'guide') { drawScene('guide', g, t, near); return; }
    if (near) return;
    if (step.page === 'ebert') drawTitles(g, t, [COOL, PALE, WARM], room);
    if (step.page === 'tonight' && !poster) drawMoon(g, t, PALE, room);
    if (step.page === 'films') { g.save(); g.scale(1, room / 240); drawCurtain(g, FRAME.width, 318, t, folds, 0); g.restore(); }
    if (step.page === 'film') drawKnots(g, FRAME.width - 34, room, t, look.colours, [0, 1, 2, 3, 4].map((i) => 96 + (i * (room - 170)) / 4));
    if (step.page === 'notebook') { g.save(); g.scale(FRAME.width / SHEET.width, FRAME.width / SHEET.width); drawNotes(g, sceneOf(null, look, []), WRITTEN, t); g.restore(); }
    const fade = g.createLinearGradient(0, room - 70, 0, room);
    fade.addColorStop(0, '#0000'); fade.addColorStop(1, '#000');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = fade; g.fillRect(0, room - 70, FRAME.width, h); g.globalCompositeOperation = 'source-over';
  };

  const move = (by: number) => { const to = STEPS[at + by]; if (to) glide(() => go(`#/tour/${to.page}`), by); };
  return (
    <div class="manual tour" style={['ebert', 'guide'].includes(step.page) ? undefined : tint(look)}
      onTouchStart={(e) => { const { clientX: x, clientY: y } = e.touches[0]; from.current = e.touches.length === 1 && x > EDGE ? { x, y } : null; swiped.current = false; }}
      onTouchEnd={(e) => { const { clientX: x, clientY: y } = e.changedTouches[0], by = from.current && x - from.current.x; if (by && Math.abs(by) > FAR && Math.abs(by) > Math.abs(y - from.current!.y)) { swiped.current = true; move(by < 0 ? 1 : -1); } }}
      onClick={(e) => { if (!swiped.current && !(e.target as Element).closest('a')) move(1); }}>
      {step.page === 'tonight' && film && poster && <div class="cover"><Poster film={film} size={780} fade={look.fade ?? null} /></div>}
      <Picture draw={draw(false)} />
      <div class="titles">
        <h1><span ref={word}>{step.name}</span></h1>
        <p class="idea">{step.says}</p>
        {last && <a class="btn primary label wide" href="#/">Begin</a>}
      </div>
      {step.page === 'guide' && <Picture class="nearer" draw={draw(true)} />}
      {!last && <a class="skip label" href={`#/${wayUp()}`}>Skip</a>}
    </div>
  );
}

/** The parts of the tour, as beads on the bar. */
export const TourRail = ({ page }: { page: string }) => <Beads path={(to) => `#/tour/${to}`} stops={STEPS} page={page} />;
