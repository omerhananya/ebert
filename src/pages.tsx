// The pages of a pack, in the order they are read.
import type { ComponentChildren, CSSProperties, Ref } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { contrast, drawPillar, drawTheme, GROUND, mix, SHEET, split, twistOf, type Scene } from './art.ts';
import { hasNotes, isWatched, type Film } from './library.ts';
import { PILLARS, pillarName, sourcesFor, voices, type Pack, type PackNote, type Pillar } from './pack.ts';
import { By, filmPath, Outside, Top } from './parts.tsx';
import { moving, Picture } from './picture.tsx';
import { useStore } from './store.ts';

type Stop = { name: string; page: string };
/** Every page of a film, in reading order: its pillars, its themes, then the rest. */
export function trail(pack: Pack, watched: boolean, notes: boolean): Stop[][] {
  return [
    PILLARS.map((p) => ({ name: pillarName(p), page: p })),
    pack.themes.map((t, i) => ({ name: t.name, page: `theme-${i + 1}` })),
    [
      ...(watched ? [{ name: 'Where they split', page: 'split' }, { name: 'Anecdotes', page: 'stories' }] : []),
      { name: 'Reading', page: 'reading' },
      ...(notes ? [{ name: 'Your notes', page: 'notes' }] : []),
    ],
  ];
}
function useTrail(film: Film, pack: Pack, page: string) {
  const { library } = useStore();
  const parts = trail(pack, isWatched(library, film), hasNotes(library, film));
  return { parts, at: Math.max(0, parts.findIndex((part) => part.some((p) => p.page === page))) };
}

/** The pages beside this one, as beads on a ribbon along the bottom. The one he is on is its name. */
export function Rail({ film, pack, page }: { film: Film; pack: Pack; page: string }) {
  const { parts, at } = useTrail(film, pack, page);
  return (
    <div class="rail" key={at}>
      {parts[at].map((p) => (
        <a key={p.page} href={filmPath(film, p.page)} aria-label={p.name} aria-current={p.page === page ? 'page' : undefined}><span class="stop" /><span class="name">{p.name}</span></a>
      ))}
    </div>
  );
}

/** At the end of a page that is last among those on the rail, the way on to the next part. */
export function Onward({ film, pack, page }: { film: Film; pack: Pack; page: string }) {
  const { parts, at } = useTrail(film, pack, page), next = parts[at + 1]?.[0];
  if (!next || parts[at].at(-1)?.page !== page) return null;
  return <a class="onward label hot" href={filmPath(film, next.page)}>Next: {next.name}</a>;
}

export interface PageProps { film: Film; pack: Pack; scene: Scene; watched: boolean }

function Said({ pack, note }: { pack: Pack; note: PackNote }) {
  if (!sourcesFor(pack, note).length) return null;
  return (
    <div class="said">
      <p class="reading">{note.text}</p>
      {note.quote && !note.text.includes(note.quote.text) && <blockquote class="reading">“{note.quote.text}”</blockquote>}
      <By pack={pack} item={note} />
    </div>
  );
}

// The picture at its full height, how much of it stays once it has shrunk, and the line its title becomes. The bar is the way back, over it.
const FULL = 382, BAR = 62, SMALL = 150, STRIP = 40;
const PINNED = 68; // where a woven name comes to rest, just under the way back
// Per pillar: how wide the picture is on a 390-pixel screen, how far it is pulled up at first, and once it is small.
const PLACE: Record<Pillar, [width: number, full: number, small: number]> = {
  story: [241, 0, -125], acting: [360, -88, -206], staging: [436, -268, -318], camera: [416, -138, -245], sound: [390, -118, -234],
};
type Draw = Parameters<typeof Picture>[0]['draw'];
const WORDS: Record<string, string> = { buzz: 'buzzing', clash: 'clashing', build: 'building', quiet: 'quiet' };

/**
 * A picture and its title that shrink into a banner as the page is read, and grow back at the top. The title becomes a small line,
 * or with `woven` keeps its size and slides into the picture, whose near side is drawn again in front of it.
 */
function Unfolding({ title, place: [wide, full, tucked], draw, woven, children }: { title: string; place: [number, number, number]; draw: Draw; woven?: { name: ComponentChildren; near: Draw }; children: (big: Ref<HTMLHeadingElement>) => ComponentChildren }) {
  const banner = useRef<HTMLDivElement>(null), sheet = useRef<HTMLDivElement>(null), fade = useRef<HTMLDivElement>(null), small = useRef<HTMLDivElement>(null), soft = useRef<HTMLDivElement>(null), big = useRef<HTMLHeadingElement>(null);
  const name = useRef<HTMLHeadingElement>(null), front = useRef<HTMLDivElement>(null), frontSheet = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<CSSProperties>({});

  useLayoutEffect(() => {
    const box = banner.current!;
    let next = 0, fit = () => {};
    const measure = () => {
      const width = box.clientWidth, inset = box.offsetHeight - FULL - STRIP;
      const scale = Math.max(width / 390, (FULL + inset) / FULL);
      const sheetWidth = wide * scale;
      setPlace({ width: `${sheetWidth}px`, height: `${(sheetWidth * SHEET.height) / SHEET.width}px`, left: `${(width - sheetWidth) / 2}px` });
      // Once small, the part that shows is centred under the bar.
      const letters = name.current?.offsetHeight ?? 0, least = woven ? PINNED + letters + 6 : SMALL;
      if (woven) big.current!.style.height = `${letters}px`;
      const middle = (least + BAR) / 2, end = inset + middle - (middle - tucked) * scale;
      fit = () => {
        next = 0;
        const gone = Math.max(0, scrollY), left = Math.max(least, FULL - gone), part = (FULL - left) / (FULL - least);
        const heading = big.current!, from = heading.offsetTop - least - inset;
        const joined = Math.max(0, Math.min(1, (gone - from) / heading.offsetHeight)), strip = woven ? 0 : STRIP * Math.min(1, joined * 1.6);
        box.style.clipPath = `inset(0 0 ${FULL + STRIP - left - strip}px 0)`;
        const slide = `translate3d(0, ${full * scale + (end - full * scale) * part}px, 0)`;
        sheet.current!.style.transform = slide;
        if (woven) {
          name.current!.style.transform = `translate3d(0, ${Math.max(inset + PINNED, heading.offsetTop - gone)}px, 0)`;
          frontSheet.current!.style.transform = slide;
          front.current!.style.setProperty('--end', `${inset + left}px`);
        }
        fade.current!.style.transform = `translate3d(0, ${left - FULL}px, 0)`;
        small.current!.style.transform = `translate3d(0, ${left - FULL}px, 0)`;
        soft.current!.style.transform = `translate3d(0, ${left + strip - FULL - STRIP}px, 0)`;
        small.current!.firstElementChild!.setAttribute('style', `opacity:${Math.max(0, joined * 2 - 1)}`);
      };
      fit();
    };
    const scroll = () => { next ||= requestAnimationFrame(() => fit()); };
    const sized = new ResizeObserver(measure);
    sized.observe(box); sized.observe(name.current ?? big.current!);
    addEventListener('scroll', scroll, { passive: true });
    return () => { sized.disconnect(); removeEventListener('scroll', scroll); cancelAnimationFrame(next); };
  }, [title]);

  return (
    <>
      <div class="banner" ref={banner}>
        <div class="sheet" ref={sheet} style={place}>
          <Picture draw={(g, w, h, t) => { g.scale(w / SHEET.width, h / SHEET.height); draw(g, w, h, t); }} />
        </div>
        <div class="fade" ref={fade} />
        <div class="strip" ref={small} aria-hidden="true"><span>{!woven && title}</span></div>
      </div>
      <div class="under-banner" ref={soft} />
      {woven && (
        <>
          <h1 class="woven" ref={name}>{woven.name}</h1>
          <div class="front" ref={front}><div class="sheet" ref={frontSheet} style={place}>
            <Picture draw={(g, w, h, t) => { g.scale(w / SHEET.width, h / SHEET.height); woven.near(g, w, h, t); }} />
          </div></div>
        </>
      )}
      {children(big)}
    </>
  );
}

export function PillarPage({ film, pack, scene, watched, pillar }: PageProps & { pillar: Pillar }) {
  const { title, notes, after } = pack.pillars[pillar];
  const sound = pillar === 'sound' ? [...scene.sound].map((w) => WORDS[w]) : [];
  return (
    <Unfolding title={title} place={PLACE[pillar]} draw={(g, _w, _h, t) => drawPillar(pillar, g, scene, t)}>{(big) => (
      <>
      <Top back={film.title} film={film} here={pillarName(pillar)} />
      <article class="pillar">
        <h1 class="idea" ref={big}>{title}</h1>
        {sound.length > 0 && <p class="caption hot">{new Intl.ListFormat('en-GB').format(sound).replace(/^./, (c) => c.toUpperCase())}: how at least two of these people describe the music, in these words or close to them. That sets how the lines move.</p>}
        {notes.map((n, i) => <Said key={i} pack={pack} note={n} />)}
        {after && (watched
          ? <section class="late"><h2 class="label hot">Now that you have seen it</h2><Said pack={pack} note={after} /></section>
          : <p class="body soft later">One more paragraph opens after the film.</p>)}
        <Onward film={film} pack={pack} page={pillar} />
      </article>
      </>
    )}</Unfolding>
  );
}

export function ThemePage({ film, pack, scene, watched, index }: PageProps & { index: number }) {
  const theme = pack.themes[index];
  const colour = [scene.dim, ...scene.rest][index], ground = mix(colour, GROUND, 0.27);
  const links = PILLARS.flatMap((p) => theme.links.filter((l) => l.pillar === p));
  const people = voices(pack, theme.links.flatMap((l) => l.sources));
  const twist = twistOf(film.title, theme.name, index);
  const name = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const fit = () => {
      const h = name.current;
      if (!h) return;
      h.style.fontSize = '100px';
      h.style.fontSize = `${Math.min(150, (100 * (h.parentElement!.clientWidth - 40)) / h.offsetWidth)}px`;
    };
    fit();
    void document.fonts.ready.then(fit);
  }, [theme.name]);
  return (
    <div class="theme" style={{ '--strand': colour, '--ground': ground, background: ground } as CSSProperties}>
      <Unfolding title={theme.name} place={[390, -104, -120]} draw={(g, _w, _h, t) => drawTheme(g, scene, colour, ground, people, twist, t)}
        woven={{ name: <span ref={name} data-here>{theme.name}</span>, near: (g, _w, _h, t) => drawTheme(g, scene, colour, ground, people, twist, t, true) }}>{(big) => (
        <>
          <Top back={film.title} film={film} />
          <article class="pillar">
            <div ref={big} />
            <div class="links">
              {links.map((l) => watched || l.spoiler !== 'full'
                ? <div class="said" key={l.pillar}><h2 class="heading">{pillarName(l.pillar)}</h2><p class="reading">{l.text}</p><By pack={pack} item={l} /></div>
                : <div class="said waiting" key={l.pillar}><h2 class="heading">{pillarName(l.pillar)}</h2><p class="body">Opens after the film.</p></div>)}
            </div>
            <Onward film={film} pack={pack} page={`theme-${index + 1}`} />
          </article>
        </>
      )}</Unfolding>
    </div>
  );
}

/** An ordinary page: its name, what is on it, and the way on. */
export function Plain({ title, film, pack, watched, page, children }: { title: string; film: Film; pack: Pack; watched: boolean; page: string; children: ComponentChildren }) {
  return (
    <div class="plain">
      <Top back={film.title} film={film} />
      <h1 class="display">{title}</h1>
      {children}
      <Onward film={film} pack={pack} page={page} />
    </div>
  );
}

export function Split({ film, pack, scene, watched }: PageProps) {
  const { dim, rest } = split(scene.colours);
  const bands = [rest[0], mix(dim, GROUND, 0.7), mix(rest[1], GROUND, 0.3), '#000000'];
  const ink = (band: string) => (contrast(band, '#1d0f08') > contrast(band, '#fff3e6') ? '#1d0f08' : '#fff3e6');
  return (
    <Plain title="Where they split" page="split" {...{ film, pack, watched }}>
      {pack.reactions.map((r) => (
        <section class="bands" key={r.question}>
          <h2 class="heading">{r.question}</h2>
          {r.views.filter((v) => sourcesFor(pack, v).length).map((v, i) => (
            <div class="band" key={i} style={{ background: bands[i], color: ink(bands[i]) }}>
              {v.quote && <blockquote style={{ fontSize: `min(${Math.min(74, 640 / Math.max(...v.quote.text.split(' ').map((w) => w.length + 2), v.quote.text.length / 2)) / 3.9}vw, 84px)` }}>“{v.quote.text}”</blockquote>}
              <p class={v.quote ? 'body' : 'heading'}>{v.text}</p>
              <By pack={pack} item={v} />
            </div>
          ))}
        </section>
      ))}
    </Plain>
  );
}

const TURN = 460; // ms

const Arrow = ({ back }: { back?: boolean }) => (
  <svg viewBox="0 0 48 24" width="48" height="24" aria-hidden="true"><path d={back ? 'M45 12H4M13 3l-9 9 9 9' : 'M3 12h41M35 3l9 9-9 9'} fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg>
);

/** Stories on cards. A card turns over under the finger, and the next story is on its back. */
export function Stories({ film, pack, watched }: PageProps) {
  const [at, setAt] = useState(0);
  const stories = pack.anecdotes.filter((a) => sourcesFor(pack, a).length), many = stories.length > 1;
  const around = (i: number) => (i + stories.length) % stories.length;
  const cards = useRef<(HTMLElement | null)[]>([]);
  const turn = useRef({ now: 0, frame: 0, start: null as null | { x: number; y: number; width: number }, moved: false });

  // `part` runs from -1, turned back to the story before, through 0 to 1, turned on to the next.
  const show = (part: number) => {
    turn.current.now = part;
    const other = around(at + (part < 0 ? -1 : 1)), lift = Math.sin(Math.PI * Math.abs(part));
    cards.current.forEach((card, i) => {
      if (!card) return;
      const angle = i === at ? -180 * part : i === other && part ? -180 * part + 180 * Math.sign(part) : null;
      card.style.visibility = angle === null || Math.abs(angle) > 90 ? 'hidden' : 'visible';
      card.style.transform = angle ? `perspective(1100px) translateY(${-14 * lift}px) scale(${1 - 0.06 * lift}) rotateY(${angle}deg)` : '';
    });
  };
  useLayoutEffect(() => { show(0); return () => cancelAnimationFrame(turn.current.frame); }, [at]);

  const settle = (to: -1 | 0 | 1) => {
    cancelAnimationFrame(turn.current.frame);
    const from = turn.current.now, began = performance.now(), time = moving() ? Math.max(1, TURN * Math.abs(to - from)) : 1;
    const step = () => {
      const done = Math.min(1, (performance.now() - began) / time);
      show(from + (to - from) * (1 - (1 - done) ** 3));
      if (done < 1) turn.current.frame = requestAnimationFrame(step);
      else { turn.current.now = 0; if (to) setAt(around(at + to)); }
    };
    turn.current.frame = requestAnimationFrame(step);
  };
  const drag = {
    onPointerDown: (e: PointerEvent) => {
      turn.current.moved = false;
      if (!many || !e.isPrimary || turn.current.now) return; // a turn already under way finishes first
      turn.current.start = { x: e.clientX, y: e.clientY, width: (e.currentTarget as HTMLElement).offsetWidth };
    },
    onPointerMove: (e: PointerEvent) => {
      const { start } = turn.current;
      if (!start) return;
      const across = start.x - e.clientX;
      if (!turn.current.moved) {
        if (Math.abs(across) < 8 || Math.abs(across) < Math.abs(e.clientY - start.y)) return;
        turn.current.moved = true;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }
      if (moving()) show(Math.max(-1, Math.min(1, across / start.width)));
    },
    onPointerUp: (e: PointerEvent) => {
      const { start, moved } = turn.current;
      turn.current.start = null;
      if (!start || !moved) return;
      const across = (start.x - e.clientX) / start.width;
      settle(Math.abs(across) > 0.18 ? (across > 0 ? 1 : -1) : 0);
    },
    onPointerCancel: () => { if (turn.current.start && turn.current.moved) settle(0); turn.current.start = null; },
    onClick: (e: MouseEvent) => { if (many && !turn.current.moved && !turn.current.now && !(e.target as HTMLElement).closest('a')) settle(1); },
  };
  return (
    <Plain title="Anecdotes" page="stories" {...{ film, pack, watched }}>
      <div class="stack-of" {...drag}>
        {stories.map((story, i) => (
          <article key={i} ref={(el) => { cards.current[i] = el; }} aria-hidden={i !== at}>
            <p class={story.text.length > 110 ? 'story long' : 'story'}>{story.text}</p><By pack={pack} item={story} />
          </article>
        ))}
      </div>
      {many && (
        <div class="flicks">
          <button class="btn" aria-label="Previous story" onClick={() => { if (!turn.current.now) settle(-1); }}><Arrow back /></button>
          <button class="btn" aria-label="Next story" onClick={() => { if (!turn.current.now) settle(1); }}><Arrow /></button>
        </div>
      )}
      <p class="unseen" aria-live="polite">{at || turn.current.moved ? stories[at].text : ''}</p>
    </Plain>
  );
}

export function Reading({ film, pack, watched }: PageProps) {
  return (
    <Plain title="Reading" page="reading" {...{ film, pack, watched }}>
      <div>
        {pack.reading.filter((r) => sourcesFor(pack, r).length).map((r) => (
          <Outside class="read" href={r.url} key={r.url}>
            <span class="caption"><span class="hot">{r.kind[0].toUpperCase() + r.kind.slice(1)}</span>{[`${r.minutes} min`, r.spoiler !== 'none' && `${r.spoiler} spoilers`, r.paywalled && 'paywalled'].filter(Boolean).join(', ')}</span>
            <span class="heading">{r.title}</span>
            <span class="caption soft">{r.author}, {r.outlet}, {r.year}</span>
            <span class="body soft">{r.covers}</span>
          </Outside>
        ))}
      </div>
    </Plain>
  );
}
