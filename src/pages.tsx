// The pages of a pack, in the order they are read.
import type { ComponentChildren, CSSProperties } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { contrast, drawPillar, drawTheme, GROUND, LONG, mix, SHEET, split, twistOf, type Scene } from './art.ts';
import { isWatched, type Film } from './library.ts';
import { PILLARS, pillarName, sourcesFor, voices, type Pack, type PackNote, type Pillar } from './pack.ts';
import { By, filmPath, Outside, Top, useOpenTop } from './parts.tsx';
import { moving, Picture } from './picture.tsx';
import { useStore } from './store.ts';
import { glide } from './travel.ts';
import { go } from './way.ts';

type Stop = { name: string; page: string };
/** Every page of a film, in reading order: its pillars, its themes, then the rest. */
export function trail(pack: Pack, watched: boolean): Stop[][] {
  return [
    PILLARS.map((p) => ({ name: pillarName(p), page: p })),
    pack.themes.map((t, i) => ({ name: t.name, page: `theme-${i + 1}` })),
    [
      ...(watched ? [{ name: 'Where they split', page: 'split' }, { name: 'Anecdotes', page: 'stories' }] : []),
      { name: 'Reading', page: 'reading' },
    ],
  ];
}
function useTrail(film: Film, pack: Pack, page: string) {
  const { library } = useStore();
  const parts = trail(pack, isWatched(library, film));
  return { parts, at: Math.max(0, parts.findIndex((part) => part.some((p) => p.page === page))) };
}

/** The pages beside this one, as beads on a ribbon along the bottom. The one he is on is its name. A finger can slide along them. */
export function Rail({ film, pack, page }: { film: Film; pack: Pack; page: string }) {
  const { parts, at } = useTrail(film, pack, page);
  const slide = useRef<{ x: number; on: boolean } | null>(null);
  const over = (e: PointerEvent) => {
    const now = slide.current, rail = e.currentTarget as HTMLElement;
    if (!now) return;
    if (!now.on) {
      if (Math.abs(e.clientX - now.x) < 8) return; // still a tap
      now.on = true;
      rail.setPointerCapture(e.pointerId);
    }
    const beads = [...rail.children], here = beads.findIndex((bead) => bead.hasAttribute('aria-current'));
    const under = beads.findIndex((bead) => { const r = bead.getBoundingClientRect(); return e.clientX >= r.left && e.clientX < r.right; });
    // The beads are still making room for a name as the finger goes on, so only one that lies the way it is going counts.
    if (under < 0 || under === here || (under > here) !== (e.clientX > now.x)) return;
    now.x = e.clientX;
    glide(() => go(beads[under].getAttribute('href')!));
  };
  return (
    <div class="rail" key={at} onPointerDown={(e) => { slide.current = { x: e.clientX, on: false }; }} onPointerMove={over}
      onPointerUp={() => { slide.current = null; }} onPointerCancel={() => { slide.current = null; }}>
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

const FULL = 382, NAME = 408, BAR = 62; // the least a picture has to fill, where the name starts, and the bar over them with the way back
const PINNED = 68; // where the page's name comes to rest, just under that bar
// Per pillar: how wide the picture is on a 390-pixel screen, how far it is pulled up at first, and once it is small.
const PLACE: Record<Pillar, [width: number, full: number, small: number]> = {
  story: [390, 0, -90], acting: [390, -112, -190], staging: [436, -268, -318], camera: [416, -138, -245], sound: [390, 0, -92],
};
const SOLID: Pillar[] = ['staging', 'camera'];
type Draw = Parameters<typeof Picture>[0]['draw'];
const WORDS: Record<string, string> = { buzz: 'buzzing', clash: 'clashing', build: 'building', quiet: 'quiet' };

/**
 * A pillar's or a theme's page: its picture, and its name as wide as the screen. The picture shrinks into a banner as the page is read,
 * and grows back at the top. A picture made of lines runs on down through the name, and its `near` side is drawn again in front of it.
 * A `solid` picture sinks into the ground where the name starts. The name slides into it, and it darkens there.
 */
function Unfolding({ name, place: [wide, full, tucked], draw, near, solid = false, children }: { name: string; place: [number, number, number]; draw: Draw; near: Draw; solid?: boolean; children: ComponentChildren }) {
  const banner = useRef<HTMLDivElement>(null), sheet = useRef<HTMLDivElement>(null), fade = useRef<HTMLDivElement>(null), soft = useRef<HTMLDivElement>(null), room = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null), letters = useRef<HTMLSpanElement>(null), front = useRef<HTMLDivElement>(null), frontSheet = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<CSSProperties>({});
  useOpenTop();

  useLayoutEffect(() => {
    const fit = () => {
      const h = letters.current;
      if (!h) return;
      h.style.fontSize = '100px';
      h.style.fontSize = `${Math.min(150, (100 * (h.parentElement!.clientWidth - 40)) / h.offsetWidth)}px`;
    };
    fit();
    void document.fonts.ready.then(fit);
  }, [name]);

  useLayoutEffect(() => {
    const box = banner.current!;
    let next = 0, fit = () => {};
    const measure = () => {
      const width = box.clientWidth, inset = room.current!.offsetTop - NAME, tall = title.current!.offsetHeight;
      const high = NAME + (solid ? 14 : tall + 10), scale = Math.max(width / 390, (FULL + inset) / FULL);
      const sheetWidth = wide * scale;
      setPlace({ width: `${sheetWidth}px`, height: `${(sheetWidth * (solid ? SHEET.height : LONG)) / SHEET.width}px`, left: `${(width - sheetWidth) / 2}px` });
      box.style.height = front.current!.style.height = soft.current!.style.top = `${inset + high}px`;
      // Once small, the part that shows is centred under the bar.
      const least = PINNED + tall + 6;
      room.current!.style.height = `${tall}px`;
      const middle = (least + BAR) / 2, end = inset + middle - (middle - tucked) * scale;
      fit = () => {
        next = 0;
        const gone = Math.max(0, scrollY), left = Math.max(least, high - gone), part = (high - left) / (high - least);
        box.style.clipPath = `inset(0 0 ${high - left}px 0)`;
        const slide = `translate3d(0, ${full * scale + (end - full * scale) * part}px, 0)`;
        sheet.current!.style.transform = frontSheet.current!.style.transform = slide;
        sheet.current!.style.opacity = String(solid ? 1 - 0.6 * part : 1);
        title.current!.style.transform = `translate3d(0, ${Math.max(inset + PINNED, room.current!.offsetTop - gone)}px, 0)`;
        front.current!.style.setProperty('--end', `${inset + left}px`);
        fade.current!.style.transform = soft.current!.style.transform = `translate3d(0, ${left - high}px, 0)`;
      };
      fit();
    };
    const scroll = () => { next ||= requestAnimationFrame(() => fit()); };
    const sized = new ResizeObserver(measure);
    sized.observe(title.current!); // as wide as the page
    addEventListener('scroll', scroll, { passive: true });
    return () => { sized.disconnect(); removeEventListener('scroll', scroll); cancelAnimationFrame(next); };
  }, [name]);

  const whole = (paint: Draw): Draw => (g, w, h, t) => { g.scale(w / SHEET.width, w / SHEET.width); paint(g, w, h, t); };
  return (
    <>
      <div class="banner" ref={banner}>
        <div class="sheet" ref={sheet} style={place}><Picture draw={whole(draw)} /></div>
        <div class={solid ? 'fade deep' : 'fade'} ref={fade} />
      </div>
      <div class="under-banner" ref={soft} />
      <h1 class="woven" ref={title}><span ref={letters} data-here>{name}</span></h1>
      <div class="front" ref={front}><div class="sheet" ref={frontSheet} style={place}><Picture draw={whole(near)} /></div></div>
      <article class="pillar"><div ref={room} />{children}</article>
    </>
  );
}

export function PillarPage({ film, pack, scene, watched, pillar }: PageProps & { pillar: Pillar }) {
  const { title, notes, after } = pack.pillars[pillar];
  const sound = pillar === 'sound' ? [...scene.sound].map((w) => WORDS[w]) : [];
  return (
    <>
      <Unfolding name={pillarName(pillar)} place={PLACE[pillar]} solid={SOLID.includes(pillar)} draw={(g, _w, _h, t) => drawPillar(pillar, g, scene, t)} near={(g, _w, _h, t) => drawPillar(pillar, g, scene, t, true)}>
        <h2 class="idea">{title}</h2>
        {sound.length > 0 && <p class="caption hot">{new Intl.ListFormat('en-GB').format(sound).replace(/^./, (c) => c.toUpperCase())}: how at least two of these people describe the music, in these words or close to them. That sets how the lines move.</p>}
        {notes.map((n, i) => <Said key={i} pack={pack} note={n} />)}
        {after && (watched
          ? <section class="late"><h2 class="label hot">Now that you have seen it</h2><Said pack={pack} note={after} /></section>
          : <p class="body soft later">One more paragraph opens after the film.</p>)}
        <Onward film={film} pack={pack} page={pillar} />
      </Unfolding>
      <Top back={film.title} film={film} />
    </>
  );
}

export function ThemePage({ film, pack, scene, watched, index }: PageProps & { index: number }) {
  const theme = pack.themes[index];
  const colour = [scene.dim, ...scene.rest][index], ground = mix(colour, GROUND, 0.27);
  const links = PILLARS.flatMap((p) => theme.links.filter((l) => l.pillar === p));
  const people = voices(pack, theme.links.flatMap((l) => l.sources));
  const twist = twistOf(film.title, theme.name, index);
  return (
    <div class="theme" style={{ '--strand': colour, '--ground': ground, background: ground } as CSSProperties}>
      <Unfolding name={theme.name} place={[390, -104, -120]} draw={(g, _w, _h, t) => drawTheme(g, scene, colour, ground, people, twist, t)} near={(g, _w, _h, t) => drawTheme(g, scene, colour, ground, people, twist, t, true)}>
        <div class="links">
          {links.map((l) => watched || l.spoiler !== 'full'
            ? <div class="said" key={l.pillar}><h2 class="heading">{pillarName(l.pillar)}</h2><p class="reading">{l.text}</p><By pack={pack} item={l} /></div>
            : <div class="said waiting" key={l.pillar}><h2 class="heading">{pillarName(l.pillar)}</h2><p class="body">Opens after the film.</p></div>)}
        </div>
        <Onward film={film} pack={pack} page={`theme-${index + 1}`} />
      </Unfolding>
      <Top back={film.title} film={film} />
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

  // A story too long for its card is set smaller, a little at a time, until it fits.
  useLayoutEffect(() => {
    const fit = () => cards.current.forEach((card) => {
      const words = card?.firstElementChild as HTMLElement | null;
      if (!card || !words) return;
      words.style.fontSize = '';
      for (let size = parseFloat(getComputedStyle(words).fontSize); card.scrollHeight > card.clientHeight && size > 14; size--) words.style.fontSize = `${size}px`;
    });
    fit();
    void document.fonts.ready.then(fit);
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, []);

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
  // The same for a keyboard, or a screen reader.
  const keys = (e: KeyboardEvent) => {
    const to = e.key === 'ArrowLeft' ? -1 : ['ArrowRight', 'Enter', ' '].includes(e.key) ? 1 : 0;
    if (!to || turn.current.now || (e.target as HTMLElement).closest('a')) return;
    e.preventDefault();
    settle(to);
  };
  return (
    <Plain title="Anecdotes" page="stories" {...{ film, pack, watched }}>
      <div class="stack-of" {...drag} {...(many && { tabIndex: 0, role: 'group', 'aria-roledescription': 'cards', 'aria-label': `Anecdote ${at + 1} of ${stories.length}`, onKeyDown: keys })}>
        {stories.map((story, i) => (
          <article key={i} ref={(el) => { cards.current[i] = el; }} aria-hidden={i !== at}>
            <p class={story.text.length > 110 ? 'story long' : 'story'}>{story.text}</p><By pack={pack} item={story} />
          </article>
        ))}
      </div>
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
