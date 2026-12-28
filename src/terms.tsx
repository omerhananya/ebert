// A craft term, explained on a card where it is used.
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { BOOKS, chapterOf, termsFor, withLines, type Cited } from './lessons.ts';
import { sourcesFor, type Pack, type Term, withTerms } from './pack.ts';
import { By, Outside } from './parts.tsx';
import { moving } from './picture.tsx';
import { route } from './way.ts';

/** From a term on a film's page to its chapter in the Guide, which leads back to that page. */
const toGuide = ({ term }: Term) => { const chapter = chapterOf(term); return chapter && `#/guide/${chapter.id}/${route().replace(/^film\//, '')}`; };

/** Words that lead to a term. They break over lines like all the others, so this is no real button, which cannot, and each word has its own piece of the line. */
export const Lead = ({ said, open }: { said: string; open: () => void }) => (
  <span class="term" role="button" tabIndex={0} aria-haspopup="dialog" onClick={open} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }}>
    {said.split(/(?<=\s)/).map((word, i) => <span key={i}>{word}</span>)}
  </span>
);

/** Who said it, and in which book. */
export function From({ cited }: { cited: Pick<Cited, 'source'> }) {
  const book = BOOKS.find((b) => b.id === cited.source)!, by = `${book.person} (${book.title})`;
  return <p class="caption by">{book.url ? <Outside href={book.url}>{by}</Outside> : by}</p>;
}

/** Text from a pack, with a line under the craft terms in it. `page` is all the text it stands among, so that a term has its line only once there. */
export function Told({ pack, text, page = [text] }: { pack: Pack; text: string; page?: string[] }) {
  const parts = withLines(page, termsFor(pack))[page.indexOf(text)];
  return <Marked parts={parts} by={(t) => (sourcesFor(pack, t).length ? <By pack={pack} item={t} /> : <From cited={{ source: t.sources[0] }} />)} onto={toGuide} />;
}

/** Text cut into pieces, with a line under each that is a term. `by` says where the meaning of a term comes from, and `onto` where to read more. */
export function Marked({ parts, by, onto }: { parts: ReturnType<typeof withTerms>; by: (term: Term) => ComponentChildren; onto?: (term: Term) => string | undefined }) {
  const [open, setOpen] = useState<Term | null>(null);
  return (
    <>
      {parts.map((part, i) => (typeof part === 'string' ? part : <Lead key={i} said={part.said} open={() => setOpen(part.term)} />))}
      {open && <Card term={open} by={by(open)} onto={onto?.(open)} onClose={() => setOpen(null)} />}
    </>
  );
}

const AWAY = 340; // ms. app.css has the same.
/** It comes up from below, or unfolds from the slip of paper at the foot of the Glossary, and goes back the same way. A tap anywhere, a flick down or Escape sends it away. */
export function Card({ term, by, onto, slip, onClose }: { term: Term; by: ComponentChildren; onto?: string; slip?: string; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), card = useRef<HTMLDivElement>(null), start = useRef<number | null>(null), leaving = useRef(0), pulled = useRef(false);
  const still = !moving();
  useLayoutEffect(() => {
    const dialog = box.current!;
    dialog.showModal();
    if (slip) {
      // At first the card is as high as the slip and lies where that lies, with its name as large.
      const lying = document.querySelector<HTMLElement>(`${slip} > .slip:not([aria-hidden="true"])`)!, at = lying.getBoundingClientRect(), { offsetTop, offsetHeight } = card.current!, name = card.current!.querySelector('h2')!, small = lying.querySelector('span')!, size = (el: HTMLElement) => parseFloat(getComputedStyle(el).fontSize), k = size(small) / size(name);
      for (const [key, value] of [['--lies', at.top - offsetTop], ['--shut', Math.max(0, offsetHeight - at.height)], ['--rise', (at.height - size(small)) / 2 - name.offsetTop]] as const) dialog.style.setProperty(key, `${value}px`);
      dialog.style.setProperty('--small', String(k));
      dialog.style.setProperty('--clear', `${document.querySelector('.stage')?.getBoundingClientRect().bottom ?? 0}px`);
    }
    void dialog.offsetWidth; // it has to be seen below before it can come up
    dialog.classList.add('on');
    return () => clearTimeout(leaving.current);
  }, []);
  const leave = () => {
    if (leaving.current) return;
    card.current!.style.cssText = '';
    box.current!.classList.add('leaves'); box.current!.classList.remove('on');
    leaving.current = window.setTimeout(() => { box.current?.close(); onClose(); }, still ? 0 : AWAY);
  };
  const pull = (y: number) => { const by = Math.max(0, y - start.current!); if (by > 6) pulled.current = true; return by; };
  return (
    <dialog class={`term-card${still ? ' still' : ''}${slip ? ' off-pile' : ''}`} ref={box} aria-label={term.term} onWheel={(e) => { if (!(e.target as HTMLElement).closest('.paper')) e.preventDefault(); }} onCancel={(e) => { e.preventDefault(); leave(); }}
      onClick={(e) => { if (!pulled.current && !(e.target as HTMLElement).closest('a')) leave(); }}
      onPointerDown={(e) => { pulled.current = false; start.current = e.isPrimary && !still ? e.clientY : null; }}
      onPointerMove={(e) => { if (start.current !== null && !leaving.current && pull(e.clientY)) card.current!.style.cssText = `transform: translateY(${pull(e.clientY)}px); transition: none`; }}
      onPointerUp={(e) => { if (start.current !== null && !leaving.current) { if (pull(e.clientY) > 50) leave(); else card.current!.style.cssText = ''; } start.current = null; }}
      onPointerCancel={() => { start.current = null; if (!leaving.current) card.current!.style.cssText = ''; }}>
      <div class="veil" tabIndex={-1} autofocus /* the card is still below the screen, and would be scrolled to */ />
      <div class="card" ref={card}>
        <div class="paper">
          <h2>{term.term}</h2>
          <p class="means">{term.definition}</p>
          {by}
          {onto && <a class="onto" href={onto} data-onward=""><span>Read more<span class="unseen">, in the Guide</span></span><span class="reach full" /></a>}
        </div>
      </div>
    </dialog>
  );
}
