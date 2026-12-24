// One large poster, and the others standing on the line of the bar below. Tonight uses it for films, and a film's page for its posters.
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { swap, type Film } from './library.ts';
import { Poster, tint, useLook, useOpenTop } from './parts.tsx';
import { moving } from './picture.tsx';

/** A film, or one poster of a film. */
export interface Item { id: string; film: Film; poster?: string; name?: string }

const RISE = 620; // how long a film takes to fill the screen, in ms
const PACE = 300; // and how long before the next may start
const ease = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;

/** What was shown stays under what is shown now, until that has arrived. */
function useStack(item: Item): { key: number; item: Item }[] {
  const stack = useRef([{ key: 0, item }]);
  const [, redraw] = useState(0);
  const top = stack.current.at(-1)!;
  if (top.item.id !== item.id) stack.current = [...(moving() ? stack.current : []), { key: top.key + 1, item }];
  else top.item = item;
  useEffect(() => {
    if (stack.current.length === 1) return;
    const timer = setTimeout(() => { stack.current = stack.current.slice(-1); redraw((n) => n + 1); }, RISE + 60);
    return () => clearTimeout(timer);
  }, [item.id]);
  return stack.current;
}

/** The large poster. It grows out of the place on the shelf that it was taken from: up first, then to both sides. */
function Sheet({ item: { film, poster }, from }: { item: Item; from: [left: number, right: number] | null }) {
  const look = useLook(film, poster), box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!from || !moving()) return;
    const steps = Array.from({ length: 32 }, (_, i) => {
      const up = 1 - ease(i / 31 / 0.6), aside = 1 - ease((i / 31 - 0.22) / 0.78);
      return { clipPath: `inset(${up * 100}% ${aside * from[1]}px 0 ${aside * from[0]}px)` };
    });
    box.current!.animate(steps, { duration: RISE });
  }, []);
  return <div class={look.fade ? 'cover pale' : 'cover'} ref={box} style={tint(look)}><Poster film={film} path={poster} size={780} /></div>;
}

/** One place on the shelf. What is taken from it leaves upwards, and the one put back follows. */
function Place({ item, pick }: { item: Item; pick: () => void }) {
  useLook(item.film, item.poster); // so its colours are ready when it is picked
  const stack = useStack(item), box = useRef<HTMLButtonElement>(null);
  const now = stack.at(-1)!.key;
  useLayoutEffect(() => {
    if (!now || !moving()) return;
    const timing = { duration: RISE * 0.7, easing: 'cubic-bezier(.22, .8, .25, 1)', fill: 'both' } as const;
    [...box.current!.children].forEach((poster, i, all) => {
      const last = i === all.length - 1;
      poster.animate({ transform: last ? ['translateY(102%)', 'none'] : ['none', 'translateY(-102%)'] }, timing);
    });
  }, [now]);
  return (
    <button ref={box} aria-label={item.name ?? item.film.title} onClick={(e) => { if (e.detail === 0) pick(); }}>
      {stack.map(({ key, item }) => <Poster key={key} film={item.film} path={item.poster} />)}
    </button>
  );
}

/** The first item is the large one. `show` gets the new order, and `open` answers a tap on the large poster. */
export function Shelf<T extends Item>({ items, show, open, label, waiting, children }: { items: T[]; show: (items: T[]) => void; open?: () => void; label: string; waiting?: boolean; children: ComponentChildren }) {
  const item = items[0], shelf = items.slice(1), many = shelf.length;
  const look = useLook(item.film, item.poster), stack = useStack(item);
  useOpenTop();
  const row = useRef<HTMLDivElement>(null), from = useRef<[number, number] | null>(null);
  const turned = useRef(0); // the place last picked, from which a swipe goes on
  const touch = useRef<{ items: T[]; place: number } | null>(null), began = useRef<{ x: number; y: number } | null>(null);

  // The first touch is answered at once. Until that one is well on its way, the same place again does nothing, and of any others the last one waits.
  const latest = useRef(items), last = useRef({ at: 0, place: 0, wait: 0 });
  latest.current = items;
  useEffect(() => () => clearTimeout(last.current.wait), []);
  const pick = (place: number, among?: T[]) => {
    const now = last.current, early = moving() ? now.at + PACE - performance.now() : 0;
    clearTimeout(now.wait);
    if (early <= 0) { last.current = { at: performance.now(), place, wait: 0 }; rise(place, among ?? latest.current); }
    else if (among || place !== now.place) now.wait = window.setTimeout(() => pick(place, among), early);
  };
  const rise = (place: number, among: T[]) => {
    const all = row.current!.getBoundingClientRect(), one = row.current!.children[place - 1].getBoundingClientRect();
    from.current = [one.left - all.left, all.right - one.right];
    turned.current = place;
    show(swap(among, place));
  };
  // A finger on the shelf shows what is under it, and goes on to the next as it slides.
  const over = (e: PointerEvent) => {
    if (!touch.current) return;
    const place = [...row.current!.children].findIndex((c) => { const r = c.getBoundingClientRect(); return e.clientX >= r.left - 2 && e.clientX < r.right + 2; }) + 1;
    if (!place || place === touch.current.place) return;
    touch.current.place = place;
    pick(place, touch.current.items);
  };
  const swipe = (e: PointerEvent) => {
    const at = began.current;
    began.current = null;
    if (!at) return;
    const x = e.clientX - at.x, y = e.clientY - at.y;
    if (Math.hypot(x, y) < 10) return open?.();
    if (!many || Math.abs(x) < 30 || Math.abs(x) < Math.abs(y)) return;
    const before = turned.current;
    if (performance.now() - last.current.at < PACE) return;
    if (x < 0) return pick((before % many) + 1);
    pick(before || many); // puts back what the last swipe took
    turned.current = before ? before - 1 : many - 1;
  };

  return (
    <div class={many || waiting ? 'tonight' : 'tonight alone'} style={tint(look)}>
      <div class="large" onPointerDown={(e) => { began.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerUp={swipe} onPointerCancel={() => { began.current = null; }}>
        {stack.map(({ key, item }) => <Sheet key={key} item={item} from={key ? from.current : null} />)}
      </div>
      <section>{children}</section>
      {(many > 0 || waiting) && (
        <div class="shelf" role="group" aria-label={label} ref={row}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); touch.current = { items, place: 0 }; over(e); }}
          onPointerMove={over} onPointerUp={() => { touch.current = null; }} onPointerCancel={() => { touch.current = null; }}>
          {shelf.map((f, i) => <Place key={i} item={f} pick={() => pick(i + 1)} />)}
        </div>
      )}
    </div>
  );
}
