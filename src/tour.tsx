// Once round the app: a picture, a name, and a line for each part of it. It opens by itself on the first visit, and can be found in Settings after that.
import { useLayoutEffect, useRef } from 'preact/hooks';
import { drawCurtain, drawKnots, drawMoon, drawNotes, drawTitles, foldsOf, SHEET } from './art.ts';
import { drawScene } from './drawings.ts';
import { fitted, onSheet } from './guide.tsx';
import { Beads } from './pages.tsx';
import { Picture } from './picture.tsx';
import { BLOB_SCENE, BLOBS } from './notes.tsx';
import { COOL, FRAME, PALE, WARM } from './scene.ts';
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
/** The tour is about the app and not about a film, so all of it has the app's own colours, whatever is on the phone. */
const FOLDS = foldsOf([[WARM, PALE, COOL]]).slice(0, 13);
const EDGE = 30, FAR = 45; // px. The phone's own swipe back begins at the edge.

export function TourPage({ page }: { page: string }) {
  const at = Math.max(0, STEPS.findIndex((s) => s.page === page)), step = STEPS[at], last = at === STEPS.length - 1;
  const word = useRef<HTMLSpanElement>(null), from = useRef<{ x: number; y: number } | null>(null), swiped = useRef(false);
  useLayoutEffect(() => fitted(() => (word.current ? [word.current] : []), 0.313), []);

  const draw = (near: boolean) => (g: CanvasRenderingContext2D, w: number, h: number, t: number) => {
    const room = (h - g.canvas.parentElement!.querySelector<HTMLElement>('.titles')!.offsetHeight) / (w / FRAME.width); // what is left above the words
    onSheet(g, w);
    if (step.page === 'guide') { drawScene('guide', g, t, near); return; }
    if (near) return;
    if (step.page === 'ebert') drawTitles(g, t, [COOL, PALE, WARM], room);
    if (step.page === 'tonight') drawMoon(g, t, PALE, room);
    if (step.page === 'films') { g.save(); g.scale(1, room / 240); drawCurtain(g, FRAME.width, 318, t, FOLDS, 0); g.restore(); }
    if (step.page === 'film') drawKnots(g, FRAME.width - 34, room, t, [WARM, PALE, COOL], [0, 1, 2, 3, 4].map((i) => 96 + (i * (room - 170)) / 4));
    if (step.page === 'notebook') { g.save(); g.scale(FRAME.width / SHEET.width, FRAME.width / SHEET.width); drawNotes(g, BLOB_SCENE, BLOBS, t); g.restore(); }
    const fade = g.createLinearGradient(0, room - 70, 0, room);
    fade.addColorStop(0, '#0000'); fade.addColorStop(1, '#000');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = fade; g.fillRect(0, room - 70, FRAME.width, h); g.globalCompositeOperation = 'source-over';
  };

  const move = (by: number) => { const to = STEPS[at + by]; if (to) glide(() => go(`#/tour/${to.page}`), by); };
  return (
    <div class="manual tour"
      onTouchStart={(e) => { const { clientX: x, clientY: y } = e.touches[0]; from.current = e.touches.length === 1 && x > EDGE ? { x, y } : null; swiped.current = false; }}
      onTouchEnd={(e) => { const { clientX: x, clientY: y } = e.changedTouches[0], by = from.current && x - from.current.x; if (by && Math.abs(by) > FAR && Math.abs(by) > Math.abs(y - from.current!.y)) { swiped.current = true; move(by < 0 ? 1 : -1); } }}
      onClick={(e) => { if (!swiped.current && !(e.target as Element).closest('a')) move(1); }}>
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
