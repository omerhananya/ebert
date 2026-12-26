// The score of a film: five beads on its ribbon, with halves.
import { useRef, useState } from 'preact/hooks';
import { drawStops } from './art.ts';
import { rate, ratingOf, stars, type Film } from './library.ts';
import { useLook } from './parts.tsx';
import { moving, Picture } from './picture.tsx';
import { edit, useStore } from './store.ts';
import { slidTo, tapped } from './scoring.ts';

/** A touch on a bead fills it and those before it. Another empties half of it, and a third takes the score away. A finger can also slide along. */
export function Score({ film }: { film: Film }) {
  const { library } = useStore(), kept = ratingOf(library, film) ?? 0, [held, setHeld] = useState<number | null>(null), now = held ?? kept;
  const colour = useLook(film).colours[0], full = useRef<number[]>([]), touch = useRef<{ x: number; slides: boolean } | null>(null);
  const give = async (score: number) => { setHeld(score); await edit((l) => rate(l, film.id, score || null)); setHeld(null); };
  const along = (e: PointerEvent) => { const { left, width } = (e.currentTarget as HTMLElement).getBoundingClientRect(); return (e.clientX - left) / width; };
  return (
    <div class="score"
      onPointerDown={(e) => { if (!e.isPrimary) return; touch.current = { x: e.clientX, slides: false }; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => {
        const from = touch.current;
        if (!from || (!from.slides && Math.abs(e.clientX - from.x) < 8)) return;
        from.slides = true; setHeld(slidTo(along(e)));
      }}
      onPointerUp={(e) => { const from = touch.current; touch.current = null; if (from) void give(from.slides ? slidTo(along(e)) : tapped(kept, along(e))); }}
      onPointerCancel={() => { touch.current = null; setHeld(null); }}>
      <Picture draw={(g, w, h, t) => {
        full.current = [0, 1, 2, 3, 4].map((i) => { const goal = Math.min(1, Math.max(0, now - i)), was = full.current[i] ?? goal; return moving() ? was + (goal - was) * 0.24 : goal; });
        drawStops(g, w, h, t, colour, full.current, true);
      }} />
      <input type="range" min="0" max="5" step="0.5" value={now} aria-label="Score" aria-valuetext={now ? `${stars(now)} of 5` : 'No score'} onInput={(e) => { void give(Number(e.currentTarget.value)); }} />
    </div>
  );
}
