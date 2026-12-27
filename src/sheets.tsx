// The paper a note is written on, with a question on it. The next question is the sheet behind.
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { placeOf, type Question } from './ask.ts';
import { moving } from './picture.tsx';

/** What one sheet asks. A blank one asks nothing. */
export interface Asked { id: string; text: string; from?: Question }
export const BLANK: Asked = { id: '', text: '' };

const AWAY = 340; // ms for a sheet to leave

const Mark = ({ cross }: { cross: boolean }) => <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">{cross ? <path d="M3 3l12 12M15 3L3 15" /> : <><path d="M5 6.2C5 3.6 6.8 2.2 9 2.2s4 1.4 4 3.7c0 2.9-4 3.1-4 6" /><path d="M9 15.7v.1" stroke-width="2.4" /></>}</svg>;
const Asks = ({ sheet }: { sheet: Asked }) => sheet.text ? <><p class="paper-question">{sheet.text}</p>{sheet.from && <p class="caption from-book">{placeOf(sheet.from)}</p>}</> : null;

/** `turn` opens another sheet and is left out once something is written, so the question never changes over words. `corner` takes the question off, or brings it back. */
export function Sheets({ now, before, after, turn, corner, text, write }: { now: Asked; before: Asked; after: Asked; turn?: (to: Asked) => void; corner: () => void; text: string; write: (text: string) => void }) {
  const box = useRef<HTMLDivElement>(null), top = useRef<HTMLDivElement>(null), under = useRef<HTMLDivElement>(null);
  const hand = useRef({ now: 0, frame: 0, start: null as null | { x: number; y: number; width: number }, moved: false, waits: false, turns: false }); // `turns` from the touch itself until the next sheet is there

  // `part` runs from -1, gone to the right, through 0 to 1, gone to the left. The sheet behind straightens as this one leaves.
  const show = (part: number) => {
    const sheet = top.current, next = under.current, far = Math.abs(part);
    hand.current.now = part;
    if (!sheet || !next) return;
    sheet.style.transform = part ? `translateX(${-118 * part}%) rotate(${-7 * part}deg)` : '';
    next.dataset.side = part < 0 ? 'before' : 'after';
    next.style.setProperty('--come', String(far));
  };
  // After a turn the sheet after that one slides out from under it.
  useLayoutEffect(() => {
    const turned = hand.current.now !== 0;
    show(0);
    if (turned && moving()) {
      const began = performance.now(), out = () => {
        const done = Math.min(1, (performance.now() - began) / AWAY);
        under.current?.style.setProperty('--come', String((1 - done) ** 3));
        if (done < 1) hand.current.frame = requestAnimationFrame(out);
      };
      under.current?.style.setProperty('--come', '1');
      hand.current.frame = requestAnimationFrame(out);
    }
    return () => cancelAnimationFrame(hand.current.frame);
  }, [now.id]);

  const settle = (to: -1 | 0 | 1) => {
    cancelAnimationFrame(hand.current.frame);
    hand.current.turns = to !== 0;
    const from = hand.current.now, began = performance.now(), time = moving() ? Math.max(1, AWAY * Math.abs(to - from)) : 1;
    const step = () => {
      const done = Math.min(1, (performance.now() - began) / time);
      show(from + (to - from) * (1 - (1 - done) ** 3));
      if (done < 1) hand.current.frame = requestAnimationFrame(step);
      else if (to) turn?.(to > 0 ? after : before); // the new question puts the sheet back; see above
      else if (hand.current.waits) { hand.current.waits = false; settle(1); }
    };
    hand.current.frame = requestAnimationFrame(step);
  };
  // A touch while a sheet is still turning counts once that has landed.
  useEffect(() => { hand.current.turns = false; if (hand.current.waits) { hand.current.waits = false; if (turn) settle(1); } }, [now.id]);
  const drag = turn && {
    onPointerDown: (e: PointerEvent) => {
      hand.current.moved = false;
      if (e.isPrimary && !hand.current.now) hand.current.start = { x: e.clientX, y: e.clientY, width: box.current!.offsetWidth };
    },
    onPointerMove: (e: PointerEvent) => {
      const { start } = hand.current;
      if (!start) return;
      const across = start.x - e.clientX;
      if (!hand.current.moved) {
        if (Math.abs(across) < 8 || Math.abs(across) < Math.abs(e.clientY - start.y)) return;
        hand.current.moved = true;
        cancelAnimationFrame(hand.current.frame);
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }
      if (moving()) show(Math.max(-1, Math.min(1, across / start.width)));
    },
    onPointerUp: (e: PointerEvent) => {
      const { start, moved } = hand.current;
      hand.current.start = null;
      if (!start || !moved) return;
      const across = (start.x - e.clientX) / start.width;
      settle(Math.abs(across) > 0.18 ? (across > 0 ? 1 : -1) : 0);
    },
    onPointerCancel: () => { if (hand.current.start && hand.current.moved) settle(0); hand.current.start = null; },
  };
  return (
    <div class={turn ? 'sheet-of questioned more' : 'sheet-of questioned'} ref={box} {...drag}>
      {turn && <div class="behind" ref={under} aria-hidden="true">{[before, after].map((sheet, i) => <div key={i} class={i ? 'after' : 'before'}><Asks sheet={sheet} /><p class="blank">Write here</p><span class="paper-corner"><Mark cross={!!sheet.text} /></span></div>)}</div>}
      <div class="top-sheet" ref={top}>
        <div aria-live="polite"><Asks sheet={now} /></div>
        <textarea class="words" aria-label={now.text || 'Your note'} placeholder="Write here" value={text} onInput={(e) => write(e.currentTarget.value)} />
        <button class="paper-corner" aria-label={now.text ? 'Write without a question' : 'Ask me a question'} onClick={corner}>
          <Mark cross={!!now.text} />
        </button>
      </div>
      {turn && <button class="next-sheet" aria-label="Next question" onClick={() => { if (hand.current.moved) return; if (hand.current.now || hand.current.turns) hand.current.waits = true; else settle(1); }} />}
    </div>
  );
}
