// The menu that sorts Films and the Notebook, and narrows down the Glossary.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Sorts } from './library.ts';
import { moving } from './picture.tsx';

/** The order of a list, or with `narrows` what is left in it. The choices unfold under it, in the app's own style. */
export function Sort({ sorts, order: { by, back }, sorted, narrows, choose }: { narrows?: boolean; sorts: Sorts; order: { by: string; back: boolean }; /** Whether it is another order than the list's own. */ sorted: boolean; choose: (name: string) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); button.current?.focus(); }
      if (e.key === 'Tab') setOpen(false);
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const choices = [...box.current!.querySelectorAll<HTMLElement>('[role=menuitemradio]')], at = choices.indexOf(document.activeElement as HTMLElement);
      choices[at < 0 ? 0 : (at + step + choices.length) % choices.length].focus();
    };
    addEventListener('pointerdown', outside);
    addEventListener('keydown', key);
    return () => { removeEventListener('pointerdown', outside); removeEventListener('keydown', key); };
  }, [open]);
  // On a short screen the menu moves up as far as it must to end above the bar.
  const menu = useRef<HTMLDivElement>(null), beneath = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const foot = box.current!.getBoundingClientRect().top + 48 + menu.current!.offsetHeight, bar = document.querySelector('.tabs')?.getBoundingClientRect().top ?? innerHeight;
    menu.current!.style.marginTop = `${Math.min(0, bar - 8 - foot)}px`;
  }, [open]);
  // A finger can slide over the choices, or from the button straight into them. Lifting it chooses.
  const glide = useRef<HTMLSpanElement>(null), under = useRef<HTMLElement | null>(null), down = useRef([0, 0]); // where the finger came down: a slip of a few pixels chooses nothing
  const over = (e: PointerEvent) => {
    const choice = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[role=menuitemradio]') ?? null, mark = glide.current;
    if (choice === under.current || !mark) return;
    if (choice) {
      mark.style.transitionProperty = under.current && moving() ? '' : 'opacity'; // it appears in place, then glides
      mark.style.height = `${choice.offsetHeight}px`;
      mark.style.transform = `translateY(${choice.offsetTop}px)`;
    }
    mark.style.opacity = choice ? '1' : '0';
    under.current = choice;
  };
  // It stays open where a second touch can turn the order around.
  const twoWays = Object.values(sorts).some(Boolean);
  const pick = (name: string) => { choose(name); if (!twoWays) setOpen(false); under.current = null; if (glide.current) glide.current.style.opacity = '0'; };
  const says = (name: string) => sorts[name]?.[back ? 1 : 0];
  const what = narrows ? 'Show only' : 'Sort by';
  const byKey = (e: MouseEvent) => e.detail === 0; // a touch has already been handled when its click arrives
  return (
    <div class="sort" ref={box} onPointerDown={(e) => { under.current = null; if (e.target === beneath.current) return; down.current = [e.clientX, e.clientY]; if (button.current!.contains(e.target as Node)) setOpen(!open); else over(e); }}
      onPointerMove={(e) => { if (open && e.target !== beneath.current && (under.current || Math.hypot(e.clientX - down.current[0], e.clientY - down.current[1]) > 10)) over(e); }}
      onPointerUp={() => { const name = under.current?.dataset.name; if (open && name) pick(name); }}
      onPointerCancel={() => { under.current = null; if (glide.current) glide.current.style.opacity = '0'; }}>
      <button ref={button} aria-haspopup="menu" aria-expanded={open} class={sorted ? 'sorted' : undefined} aria-label={by ? `${what}: ${[by, says(by)].filter(Boolean).join(', ')}` : 'Sort'} onClick={(e) => { if (byKey(e)) setOpen(!open); }}>
        <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d={narrows ? 'M4 7h16M7 12h10M10 17h4' : 'M3.5 7h10M3.5 12h7M3.5 17h4M17.5 6v12M14 14.5l3.5 3.5 3.5-3.5'} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
      {/* A touch beside the menu closes it, and opens nothing. */}
      {open && <i class="beneath" ref={beneath} onClick={() => setOpen(false)} onPointerCancel={() => setOpen(false)} />}
      {open && (
        <div class={moving() ? 'choices unfolds' : 'choices'} ref={menu} role="menu" aria-label={what}>
          <span class="glide" ref={glide} />
          {Object.keys(sorts).map((name) => (
            <button key={name} data-name={name} role="menuitemradio" aria-checked={name === by} aria-label={name === by && says(name) ? `${name}, ${says(name)}` : name} onClick={(e) => { if (byKey(e)) pick(name); }}>
              {twoWays && <small>{name === by && says(name)}</small>}{name}
              {twoWays && <svg viewBox="0 0 12 16" width="12" height="16" aria-hidden="true">{name === by && sorts[name] && <path class={back ? 'upward' : undefined} d="M6 2v12M1.5 9.5L6 14l4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />}</svg>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
