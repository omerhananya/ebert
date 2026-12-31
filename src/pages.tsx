// The pages of a pack, in the order they are read.
import type { ComponentChildren, CSSProperties, Ref } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { contrast, drawAsk, drawDebate, drawHung, drawMarks, drawPillar, drawReading, drawTheme, drawVoice, drawWords, FEET, GROUND, groundOf, legible, lengthsOf, LONG, mix, ON_DEEP, ON_LIGHT, SHEET, twistOf, voiceTones, type Scene } from './art.ts';
import { chaptersOn } from './lessons.ts';
import { begun, clockOf, inOrder, isWatched, listed, markNext, wordsOf, type Film, type Words } from './library.ts';
import { alsoAbout } from './next.ts';
import { PILLARS, pillarName, sourcesFor, voices, type ACTING_WORDS, type Pack, type PackNote, type Pillar, type SOUND_WORDS } from './pack.ts';
import { By, clear, day, filmPath, Outside, Poster, Top, useLook, useMissing, useOpenTop, printed, toTop } from './parts.tsx';
import { MadeBy, useHasLineage } from './person.tsx';
import { moving, Picture, useBeads } from './picture.tsx';
import { WAVES } from './scene.ts';
import { edit, useStore } from './store.ts';
import { keepBar } from './swipe.ts';
import { Told } from './terms.tsx';
import { glide } from './travel.ts';
import { go } from './way.ts';

type Stop = { name: string; page: string };
/** Every page of a film, in reading order: its pillars, its themes, then the rest. */
export function trail(pack: Pack | undefined, watched: boolean, notes = watched, lineage = false): Stop[][] {
  const kin = lineage ? [{ name: 'Lineage', page: 'lineage' }] : [], last = notes ? [{ name: 'Notes', page: 'notes' }] : [];
  return !pack ? [[...kin, ...last]] : [
    PILLARS.map((p) => ({ name: pillarName(p), page: p })),
    pack.themes.map((t, i) => ({ name: t.name, page: `theme-${i + 1}` })),
    [
      ...(watched ? [{ name: 'Debate', page: 'debate' }, { name: 'Anecdotes', page: 'stories' }] : []),
      ...kin,
      { name: 'Reading', page: 'reading' },
      ...last,
    ],
  ];
}
function useTrail(film: Film, pack: Pack | undefined, page: string) {
  const { library } = useStore(), kin = useHasLineage(film, pack);
  const watched = isWatched(library, film), parts = trail(pack, watched, page === 'notes' || watched || wordsOf(library, film.id).length > 0, page === 'lineage' || kin);
  return { parts, at: Math.max(0, parts.findIndex((part) => part.some((p) => p.page === page))) };
}

const BEAD = 48, CLOSE = 22, REST = 110; // px a bead has to itself, and at least where there are many, and ms the finger rests before the page follows
const APART = 58; // px between beads without names
const between = (a: number, b: number, k: number) => a + (b - a) * k;

/**
 * The pages beside this one, as beads on a ribbon along the bottom. The one he is on is its name. A finger slides along them: the name opens
 * under it all the way, and the page follows once it rests or is lifted, so that no page is built in the middle of a movement.
 */
export function Rail({ film, pack, page }: { film: Film; pack?: Pack; page: string }) {
  const { parts, at } = useTrail(film, pack, page);
  return <Beads key={at} path={(to) => filmPath(film, to)} stops={parts[at]} page={page} />;
}
/** When `quiet`, the bead of this page is full, and names are only there while a finger slides along them. */
export function Beads({ path, stops, page, quiet }: { path: (page: string) => string; stops: Stop[]; page: string; quiet?: boolean }) {
  const rail = useRef<HTMLDivElement>(null), here = Math.max(0, stops.findIndex((p) => p.page === page)), many = stops.length;
  const live = useRef({ here, at: here, goal: here, frame: 0, last: 0, wait: 0, sliding: false, said: quiet ? 0 : 1, names: [] as number[] });
  live.current.here = here;
  // Where there are many, they stand closer together, so that the longest name still fits.
  const bead = () => Math.max(CLOSE, Math.min(BEAD, (rail.current!.clientWidth - 16 - Math.max(0, ...live.current.names)) / Math.max(1, many - 1)));

  // Where everything lies when the name is open at `at`, which can be anywhere between two beads.
  const lay = (at: number) => {
    const wide = rail.current!.clientWidth, most = wide - (many - 1) * bead() - 16;
    const { said } = live.current, open = stops.map((_, i) => Math.max(0, 1 - Math.abs(i - at)) * said), apart = between(Math.min(APART, (wide - 16) / many), bead(), said), widths = open.map((o, i) => between(apart, Math.max(bead(), Math.min(most, live.current.names[i] ?? 0)), o));
    let x = (wide - widths.reduce((a, b) => a + b, 0)) / 2;
    return widths.map((w, i) => { x += w; return { left: x - w, w, open: open[i] }; });
  };
  const place = () => lay(live.current.at).forEach(({ left, w, open }, i) => {
    const a = rail.current!.querySelectorAll('a')[i], [stop, name] = a.children as unknown as HTMLElement[];
    a.style.width = `${w}px`; a.style.transform = `translateX(${left}px)`;
    if (quiet) stop.style.setProperty('--full', String(Math.max(0, 1 - Math.abs(i - live.current.at))));
    stop.style.opacity = String(Math.max(0, 1 - open * 2.5)); name.style.clipPath = `inset(0 ${(1 - open) * 50}%)`; /* the ribbon parts from the middle, and the word comes up in the gap */ name.style.color = `color-mix(in srgb, var(--ink) ${Math.min(1, Math.max(0, (open - 0.4) / 0.45)) * 100}%, transparent)`; name.style.maxWidth = `${rail.current!.clientWidth - (many - 1) * bead() - 16}px`; name.style.visibility = open ? 'visible' : 'hidden';
  });
  const follow = () => {
    const n = live.current;
    if (n.frame) return;
    n.last = performance.now();
    const step = (t: number) => {
      n.at = moving() ? between(n.at, n.goal, 1 - Math.exp(-Math.max(0, t - n.last) / 65)) : n.goal;
      const says = !quiet || n.sliding ? 1 : 0;
      n.said = moving() ? between(n.said, says, 1 - Math.exp(-Math.max(0, t - n.last) / 90)) : says;
      n.last = t;
      const still = Math.abs(n.at - n.goal) < 0.002 && Math.abs(n.said - says) < 0.004;
      if (still) { n.at = n.goal; n.said = says; }
      place();
      n.frame = still ? 0 : requestAnimationFrame(step);
    };
    n.frame = requestAnimationFrame(step);
  };
  const open = (i: number) => {
    clearTimeout(live.current.wait);
    const from = live.current.here;
    if (i !== from) glide(() => go(path(stops[i].page)), i > from ? 1 : -1);
  };
  /** The place between the beads that a finger is over, held a little by each bead. */
  const under = (x: number) => {
    const left = rail.current!.getBoundingClientRect().left, middles = stops.map((_, i) => { const { left: from, w } = lay(i)[i]; return left + from + w / 2; });
    const next = middles.findIndex((m) => m > x);
    if (next === 0 || many < 2) return 0;
    if (next < 0) return many - 1;
    const k = (x - middles[next - 1]) / (middles[next] - middles[next - 1]);
    return next - 1 + k * k * (3 - 2 * k);
  };

  useLayoutEffect(() => {
    const wides = () => [...rail.current!.querySelectorAll<HTMLElement>('.name')].map((name) => { name.style.maxWidth = 'none'; name.style.width = 'max-content'; const wide = Math.ceil(name.getBoundingClientRect().width) + 1; name.style.maxWidth = name.style.width = ''; return wide; });
    // Where even close beads leave too little room for the longest name, all of them get a little smaller.
    const measure = () => {
      const { style, clientWidth } = rail.current!;
      style.setProperty('--fit', '1');
      const names = wides(), fit = (clientWidth - 16 - (many - 1) * CLOSE - 24) / (Math.max(...names) - 24); // 24 is what lies beside the word
      if (fit < 1) style.setProperty('--fit', String(Math.max(0.62, fit)));
      live.current.names = fit < 1 ? wides() : names;
      place();
    };
    measure();
    void document.fonts.ready.then(() => { if (rail.current) measure(); });
    addEventListener('resize', measure);
    return () => { removeEventListener('resize', measure); cancelAnimationFrame(live.current.frame); clearTimeout(live.current.wait); };
  }, [stops.map((p) => p.name).join()]);
  useLayoutEffect(() => { if (!live.current.sliding) { live.current.goal = here; follow(); } }, [here]);

  // Touches are taken whole, from the first moment: a bead is a link, and the phone would like to do things of its own with those.
  useLayoutEffect(() => {
    const el = rail.current!, n = live.current;
    let from: { x: number; id: number } | null = null;
    const find = (e: TouchEvent) => [...e.changedTouches].find((t) => t.identifier === from?.id);
    const start = (e: TouchEvent) => { e.preventDefault(); if (!from) from = { x: e.changedTouches[0].clientX, id: e.changedTouches[0].identifier }; };
    const move = (e: TouchEvent) => {
      const touch = find(e);
      if (!from || !touch) return;
      if (!n.sliding && Math.abs(touch.clientX - from.x) < 6) return;
      n.sliding = true;
      const before = Math.round(n.goal);
      n.goal = under(touch.clientX);
      const over = Math.round(n.goal);
      if (over !== before) { clearTimeout(n.wait); n.wait = window.setTimeout(() => latest.current(over), REST); }
      follow();
    };
    const end = (e: TouchEvent) => {
      const touch = find(e);
      if (!from || !touch) return;
      const slid = n.sliding;
      from = null; n.sliding = false;
      if (!slid && e.type === 'touchcancel') return;
      if (!slid) { const box = el.getBoundingClientRect(), x = touch.clientX - box.left, on = lay(n.at).findIndex(({ left, w }) => x >= left && x < left + w); if (on < 0) return; n.goal = on; } else n.goal = Math.round(n.goal);
      follow();
      latest.current(n.goal);
    };
    el.addEventListener('touchstart', start, { passive: false }); el.addEventListener('touchmove', move, { passive: true });
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
    return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end); };
  }, [stops.map((p) => p.name).join()]);
  const latest = useRef(open);
  latest.current = open;
  // A finger on the page itself moves along the beads too.
  useLayoutEffect(() => keepBar({
    has: (by) => !!stops[here + by],
    lean: (by) => { const n = live.current; n.sliding = Math.abs(by) % 1 > 0; n.goal = here + by; follow(); },
    turn: (by) => latest.current(here + by),
  }), [here, stops.map((p) => p.page).join()]);

  return (
    <div class={`rail${many > 6 ? ' many' : ''}${quiet ? ' quiet' : ''}`} ref={rail}>
      {stops.map((p, i) => (
        <a key={p.page} href={path(p.page)} aria-label={p.name} aria-current={p.page === page ? 'page' : undefined} onClick={(e) => { e.preventDefault(); open(i); }}><span class="stop" /><span class="name">{p.name}</span></a>
      ))}
    </div>
  );
}

export interface PageProps { film: Film; pack: Pack; scene: Scene; watched: boolean }

function Said({ pack, note, page }: { pack: Pack; note: PackNote; page: string[] }) {
  if (!sourcesFor(pack, note).length) return null;
  return (
    <div class="said">
      <p class="reading"><Told pack={pack} text={note.text} page={page} /></p>
      {note.quote && !note.text.includes(note.quote.text) && <blockquote class="reading">“{note.quote.text}”</blockquote>}
      <By pack={pack} item={note} />
    </div>
  );
}

const FULL = 382, NAME = 408; // the least a picture has to fill, and where the name starts under the clock. app.css has the same.
/** How far up a picture made of lines is pulled. The others stand on the feet of the name's letters. */
const UP: Partial<Record<Pillar, number>> = { story: 0, acting: -112, sound: 0 };
/** `foot` is where the part that stays ends, as far down as the picture counts it. */
type Draw = (g: CanvasRenderingContext2D, width: number, height: number, t: number, foot: number) => void;
const WORDS: Record<keyof typeof SOUND_WORDS | keyof typeof ACTING_WORDS, string> = {
  buzz: 'buzzing', clash: 'clashing', build: 'building', quiet: 'quiet', pulse: 'pulsing', pluck: 'plucked', groove: 'funky', voices: 'full of voices', unscored: 'unscored',
  still: 'still', deadpan: 'deadpan', large: 'large', loose: 'natural', wild: 'wild',
};

/**
 * The way most pages of a film open: a picture, the page's name as wide as the screen, and what it says in one line. They move up with the
 * page like everything else on it, until the name is under the way back. There they stay, and the rest is read below them. The page itself does
 * this, so scrolling never moves a picture. It runs down behind the name, and what is `near` is drawn again in front of it. With no `up`,
 * the picture stands on the feet of the letters. A `deep` one has room below the name. A `shore` ends in an edge of its own, with
 * room for a line that stands on the picture. `--pin` is how far down the part that stays reaches, for a line that is to stay under it.
 */
export function Unfolding({ name, idea, up, deep, shore, draw, near, children }: { name: string; idea?: string; up?: number; deep?: boolean; shore?: boolean; draw: Draw; near: Draw; children: ComponentChildren }) {
  const view = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null), letters = useRef<HTMLSpanElement>(null);
  const [place, setPlace] = useState<CSSProperties>({}), [pin, setPin] = useState(0), [foot, setFoot] = useState(0);
  useOpenTop();

  useLayoutEffect(() => {
    const fit = () => {
      const h = letters.current, box = view.current;
      if (!h || !box) return;
      // Twice, because the letters change a little in shape as they grow.
      for (let size = 100, n = 0; n < 2; n++) {
        h.style.fontSize = `${size}px`;
        size = Math.min(150, (size * (h.parentElement!.clientWidth - 40)) / h.offsetWidth);
        h.style.fontSize = `${size}px`;
      }
      const width = box.clientWidth, inset = title.current!.offsetTop - NAME, scale = Math.max(width / 390, (FULL + inset) / FULL), sheet = 390 * scale;
      const feet = title.current!.offsetTop + title.current!.offsetHeight * 0.79;
      const top = up === undefined ? feet - (FEET * sheet) / SHEET.width : up * scale;
      setPlace({ width: `${sheet}px`, height: `${(sheet * LONG) / SHEET.width}px`, left: `${(width - sheet) / 2}px`, top: `${top}px` });
      setPin(box.offsetHeight - 340); setFoot(((box.offsetHeight - top) * SHEET.width) / sheet);
    };
    fit();
    void document.fonts.ready.then(fit);
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, [name]);

  const whole = (paint: Draw) => (g: CanvasRenderingContext2D, w: number, h: number, t: number) => { g.scale(w / SHEET.width, w / SHEET.width); paint(g, w, h, t, foot); };
  return (
    <article class="pillar" style={{ '--pin': `${pin}px` } as CSSProperties}>
      <div class={shore ? 'banner shore' : 'banner'} onClick={toTop}>
        <div class={shore ? 'view' : up === undefined ? 'view solid' : deep ? 'view deep' : 'view'} ref={view}>
          <div class="sheet" style={place}><Picture draw={whole(draw)} /></div>
          {!shore && <div class="fade" />}
          <h1 class="woven" ref={title}><span ref={letters} data-here>{name}</span></h1>
          <div class="front"><div class="sheet" style={place}><Picture draw={whole(near)} /></div></div>
        </div>
        {idea && <h2 class="idea">{idea}</h2>}
      </div>
      {children}
    </article>
  );
}

/** Under what the makers said, on one ribbon: what the reader wrote about this pillar, the way to write more, and then the Guide's chapters on it that name the film. */
function Yours({ film, pillar }: { film: Film; pillar: Pillar }) {
  const { library } = useStore(), { box, beads } = useBeads(), colour = useLook(film).colours[0], chapters = chaptersOn(film).filter((c) => c.pillar === pillar);
  const words = inOrder(wordsOf(library, film.id).filter((w) => w.id && !w.from && w.kind !== 'Impressions' && w.pillars.includes(pillar))), tones = [...words, 0].map(() => colour).concat(chapters.map(() => WAVES[1]));
  return (
    <section class="yours" ref={box}>
      <Picture draw={(g, w, h, t) => drawMarks(g, w, h, t, null, beads(g).map((bead, i) => ({ ...bead, colour: tones[i] })))} />
      <ol>
        {words.map((w) => <li key={w.id}><a href={filmPath(film, `edit-${w.id}`)}><i data-full={1} /><span class="caption" style={{ color: legible(colour) }}>You, {w.at !== undefined ? `at ${clockOf(w.at)}` : day(w.date!)}</span><span class="title">{begun(w.text)}</span></a></li>)}
        <li><a href={filmPath(film, `write-${pillar}`)}><i data-full={0} /><span class="title">Write a note</span></a></li>
        {chapters.map((c) => <li key={c.id}><a href={`#/guide/${c.id}/${film.id}/${pillar}`}><i data-full={0} /><span class="title">{c.name}</span><span class="caption" style={{ color: legible(WAVES[1]) }}>{c.ask}</span></a></li>)}
      </ol>
    </section>
  );
}

export function PillarPage({ film, pack, scene, watched, pillar }: PageProps & { pillar: Pillar }) {
  const { title, notes, after } = pack.pillars[pillar];
  const page = [...notes, ...(after && watched ? [after] : [])].map((n) => n.text);
  const said = (pillar === 'sound' || pillar === 'acting' ? pack.facts[pillar] ?? [] : []).map(({ word }) => WORDS[word]);
  return (
    <>
      <Unfolding name={pillarName(pillar)} idea={title} up={UP[pillar]} draw={(g, _w, _h, t) => drawPillar(pillar, g, scene, t)} near={(g, _w, _h, t) => drawPillar(pillar, g, scene, t, true)}>
        <MadeBy film={film} pillar={pillar} />
        {said.length > 0 && <p class="caption hot">Described as {listed(said)}</p>}
        {notes.map((n, i) => <Said key={i} pack={pack} note={n} page={page} />)}
        {after && (watched
          ? <section class="late"><h2 class="label hot">Now that you have seen it</h2><Said pack={pack} note={after} page={page} /></section>
          : <p class="body soft later">One more paragraph opens after the film.</p>)}
        {watched && <Yours film={film} pillar={pillar} />}
      </Unfolding>
      <Top film={film} />
    </>
  );
}

/** Where a theme's ribbon ends: the other films that have it, each on a bead. The fewer there are, the larger. Only their posters, and nothing of what is said there. */
function Hung({ theme, colour, ground, films }: { theme: string; colour: string; ground: string; films: ReturnType<typeof alsoAbout> }) {
  const { box, beads } = useBeads();
  return (
    <section class={`also-in of-${films.length}`} ref={box} aria-label={`${theme} is also in`}>
      <Picture draw={(g, w, h, t) => { const [words, ...ends] = beads(g); if (words) drawHung(g, w, h, t, colour, ground, words.y, ends); }} />
      <h2><i data-full={1} />Also in</h2>
      <ol>{films.map((film) => <Hanging key={film.id} film={film} />)}</ol>
    </section>
  );
}
function Hanging({ film }: { film: Film }) {
  const missing = useMissing(film); // a poster that is not there has the name on it
  return <li style={{ '--long': Math.max(...film.title.split(' ').map((word) => word.length)) } as CSSProperties}><i data-full={1} /><a href={filmPath(film)} aria-label={film.title}><Poster film={film} />{!missing && <span>{printed(film.title)}</span>}</a></li>;
}

export function ThemePage({ film, pack, scene, watched, index }: PageProps & { index: number }) {
  const theme = pack.themes[index];
  const colour = [scene.dim, ...scene.rest][index], ground = groundOf(colour);
  const links = PILLARS.flatMap((p) => theme.links.filter((l) => l.pillar === p));
  const people = voices(pack, theme.links.flatMap((l) => l.sources));
  const twist = twistOf(film.title, theme.name, index), { library, packs } = useStore(), others = alsoAbout(theme.name, film.id, library, packs);
  return (
    <div class="theme" style={{ '--strand': colour, '--ground': ground, background: ground } as CSSProperties}>
      <Unfolding name={theme.name} up={-104} draw={(g, _w, _h, t) => drawTheme(g, scene, colour, ground, people, twist, t)} near={(g, _w, _h, t) => drawTheme(g, scene, colour, ground, people, twist, t, true)}>
        <div class={others.length ? 'links goes-on' : 'links'}>
          {links.map((l) => watched || l.spoiler !== 'full'
            ? <div class="said" key={l.pillar}><h2 class="heading">{pillarName(l.pillar)}</h2><p class="reading"><Told pack={pack} text={l.text} page={links.filter((o) => watched || o.spoiler !== 'full').map((o) => o.text)} /></p><By pack={pack} item={l} /></div>
            : <div class="said waiting" key={l.pillar}><h2 class="heading">{pillarName(l.pillar)}</h2><p class="body">Opens after the film.</p></div>)}
        </div>
        {others.length > 0 && <Hung theme={theme.name} colour={colour} ground={ground} films={others} />}
      </Unfolding>
      <Top film={film} />
    </div>
  );
}

/** An ordinary page: its name, what is on it, and the way on. */
export function Plain({ title, film, children }: { title: string; film: Film; children: ComponentChildren }) {
  return (
    <div class="plain">
      <Top film={film} />
      <h1 class="display">{title}</h1>
      {children}
    </div>
  );
}

/** How many answers there are to all the questions together. */
export const voicesIn = (pack: Pack) => pack.reactions.reduce((sum, r) => sum + r.views.filter((v) => sourcesFor(pack, v).length).length, 0);

const LIFT = 40; // how far a voice's wave starts above its own place, in pixels. app.css has the same.
/** The questions people answer differently. Each stands on the wave under the page's name while its voices are read, and the voices go away under that wave. */
export function Debate({ film, pack, scene }: PageProps) {
  const tones = voiceTones(scene), heard = pack.reactions.map((r) => ({ ...r, views: r.views.filter((v) => sourcesFor(pack, v).length) }));
  const ink = (tone: string) => (contrast(tone, ON_LIGHT) > contrast(tone, ON_DEEP) ? ON_LIGHT : ON_DEEP);
  const all = voicesIn(pack);
  let voice = 0;
  // A question that has to make room for the next goes before it would reach the name.
  useLayoutEffect(() => {
    const follow = () => { const all = document.querySelectorAll<HTMLElement>('.asked .idea'); if (all[0]) clear(all, parseFloat(getComputedStyle(all[0]).top) - 26, 26); };
    follow();
    addEventListener('scroll', follow, { passive: true });
    return () => removeEventListener('scroll', follow);
  });
  return (
    <>
      <Unfolding name="Debate" shore draw={(g, _w, _h, t, foot) => drawDebate(g, scene, all, t, false, foot)} near={(g, _w, _h, t, foot) => drawDebate(g, scene, all, t, true, foot)}>
        {heard.map(({ question, views }, nth) => (
          <section class="asked" key={question}>
            {nth > 0 && <Picture class="swell" draw={(g, w, h, t) => drawAsk(g, w, h, t, scene, nth + 7, LIFT)} />}
            <h2 class="idea">{question}</h2>
            {views.map((v, i) => {
              const n = voice++, tone = tones[i % tones.length];
              return (
                <div class="voice-of" key={i} style={{ color: ink(tone) }}>
                  <Picture class="swell" draw={(g, w, h, t) => drawVoice(g, w, h, t, tone, n, LIFT)} />
                  {v.quote && <blockquote style={{ fontSize: `min(${Math.min(74, 640 / Math.max(...v.quote.text.split(' ').map((w) => w.length + 2), v.quote.text.length / 2)) / 3.9}vw, 84px)` }}>“{v.quote.text}”</blockquote>}
                  <p class={v.quote ? 'reading' : 'said-alone'}><Told pack={pack} text={v.text} page={heard.flatMap((h) => h.views.map((o) => o.text))} /></p>
                  <By pack={pack} item={v} />
                </div>
              );
            })}
            {nth === heard.length - 1 && <div class="ebb"><Picture class="swell" draw={(g, w, h, t) => drawVoice(g, w, h, t, GROUND, voice, LIFT)} /></div>}
          </section>
        ))}
      </Unfolding>
      <Top film={film} />
    </>
  );
}

const TURN = 460; // ms

/** Stories on cards. A card turns over under the finger, and the next story is on its back. */
export function Stories({ film, pack }: PageProps) {
  const [at, setAt] = useState(0);
  const stories = pack.anecdotes.filter((a) => sourcesFor(pack, a).length), many = stories.length > 1;
  const around = (i: number) => (i + stories.length) % stories.length;
  const cards = useRef<(HTMLElement | null)[]>([]);
  const turn = useRef({ now: 0, frame: 0, start: null as null | { x: number; y: number; width: number }, moved: false, waits: false, turns: false }); // `turns` from the touch itself until the next card is there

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

  // A story too long for its card is set smaller, a little at a time, until it fits. Who said it gets smaller with it, down to the size it usually has.
  useLayoutEffect(() => {
    const fit = () => cards.current.forEach((card) => {
      const words = card?.firstElementChild as HTMLElement | null, said = card?.lastElementChild as HTMLElement | null;
      if (!card || !words || !said) return;
      words.style.fontSize = said.style.fontSize = '';
      const [size, small] = [words, said].map((el) => parseFloat(getComputedStyle(el).fontSize));
      for (let k = 0.97; card.scrollHeight > card.clientHeight && size * k > 14; k -= 0.03) {
        words.style.fontSize = `${size * k}px`;
        said.style.fontSize = `${Math.max(Math.min(small, 13), small * k)}px`;
      }
    });
    fit();
    void document.fonts.ready.then(fit);
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, []);

  const settle = (to: -1 | 0 | 1) => {
    cancelAnimationFrame(turn.current.frame);
    turn.current.turns = to !== 0;
    const from = turn.current.now, began = performance.now(), time = moving() ? Math.max(1, TURN * Math.abs(to - from)) : 1;
    const step = () => {
      const done = Math.min(1, (performance.now() - began) / time);
      show(from + (to - from) * (1 - (1 - done) ** 3));
      if (done < 1) turn.current.frame = requestAnimationFrame(step);
      else { turn.current.now = 0; if (to) setAt(around(at + to)); else if (turn.current.waits) { turn.current.waits = false; settle(1); } }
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
    // A touch while a card is still turning counts once that has landed.
    onClick: (e: MouseEvent) => { if (!many || turn.current.moved || (e.target as HTMLElement).closest('a')) return; if (turn.current.now || turn.current.turns) turn.current.waits = true; else settle(1); },
  };
  useEffect(() => { turn.current.turns = false; if (turn.current.waits) { turn.current.waits = false; settle(1); } }, [at]);
  // The same for a keyboard, or a screen reader.
  const keys = (e: KeyboardEvent) => {
    const to = e.key === 'ArrowLeft' ? -1 : ['ArrowRight', 'Enter', ' '].includes(e.key) ? 1 : 0;
    if (!to || turn.current.now || (e.target as HTMLElement).closest('a')) return;
    e.preventDefault();
    settle(to);
  };
  return (
    <Plain title="Anecdotes" film={film}>
      <div class="stack-of" {...drag} {...(many && { tabIndex: 0, role: 'group', 'aria-roledescription': 'cards', 'aria-label': `Anecdote ${at + 1} of ${stories.length}`, onKeyDown: keys })}>
        {stories.map((story, i) => (
          <article key={i} ref={(el) => { cards.current[i] = el; }} aria-hidden={i !== at}>
            <p class={story.text.length > 110 ? 'story long' : 'story'}>{story.text}</p><By pack={pack} item={story} />
          </article>
        ))}
      </div>
      {/* A screen reader keeps swipes for itself, so for it there are two buttons. */}
      {many && <div class="unseen" role="group" aria-label="Turn the cards"><button tabIndex={-1} onClick={() => { if (!turn.current.now) settle(-1); }}>Earlier anecdote</button><button tabIndex={-1} onClick={() => { if (!turn.current.now) settle(1); }}>Next anecdote</button></div>}
      <p class="unseen" aria-live="polite">{at || turn.current.moved ? stories[at].text : ''}</p>
    </Plain>
  );
}

/** What there is to read, with a colour for each kind. */
export function piecesOf(pack: Pack, scene: Scene) {
  const items = pack.reading.filter((r) => sourcesFor(pack, r).length), kinds = [...new Set(items.map((r) => r.kind))];
  const tones = [...scene.colours, mix(scene.colours[0], '#ffffff', 0.55)];
  return items.map((r) => ({ ...r, leaves: Math.max(1, Math.round(r.minutes)), colour: tones[kinds.indexOf(r.kind) % tones.length] }));
}

const MARKS = { later: 'Later', read: 'Read' };
export function Reading({ film, pack, scene }: PageProps) {
  const { library } = useStore();
  const items = piecesOf(pack, scene), pieces = items.map(({ leaves, colour }) => ({ minutes: leaves, colour }));
  const { box, beads } = useBeads(), kept = wordsOf(library, film.id).filter((w) => w.from);
  return (
    <>
      <Unfolding name="Reading" draw={(g, _w, _h, t) => drawReading(g, pieces, t)} near={(g, _w, _h, t) => drawReading(g, pieces, t, true)}>
        <div class="to-read" ref={box as Ref<HTMLDivElement>}>
          {items.map((r) => {
            const mark = library.marks[r.url], lines = kept.filter((w) => w.from!.url === r.url);
            return (
              <article class="read" key={r.url}>
                <Outside class="read-of" href={r.url}>
                  <span class="caption kind"><span style={{ color: legible(r.colour) }}>{r.kind[0].toUpperCase() + r.kind.slice(1)}</span> <span class="soft">{[`${r.minutes} min`, r.spoiler !== 'none' && `${r.spoiler} spoilers`, r.paywalled && 'paywalled'].filter(Boolean).join(', ')}</span>{mark && <span class="mark">{MARKS[mark]}</span>}</span>
                  <span class="piece">{r.title}</span>
                  <span class="reading">{r.covers}</span>
                  <span class="caption soft">{r.author}, {r.outlet}, {r.year}</span>
                </Outside>
                <button class="bead" data-full={mark === 'read' ? 1 : mark ? 0.5 : 0} aria-label={`${r.title}: ${mark ? MARKS[mark] : 'Not marked'}`} onClick={() => edit((l) => markNext(l, r.url))} />
                {lines.map((w) => <Kept key={w.id} film={film} words={w} colour={r.colour} />)}
                {(mark === 'read' || lines.length > 0) && <a class="btn quiet label" href={filmPath(film, `line-${pack.reading.findIndex((p) => p.url === r.url)}`)}>{lines.length ? 'Keep another line' : 'Keep a line'}</a>}
              </article>
            );
          })}
          <Picture class="marks" draw={(g, w, h, t) => drawMarks(g, w, h, t, scene.colours[0], beads(g).map((bead, i) => ({ ...bead, colour: items[i]?.colour ?? scene.colours[0] })))} />
        </div>
      </Unfolding>
      <Top film={film} />
    </>
  );
}

/** A line he kept, under the piece it is from. Touching it opens it for a change. */
function Kept({ film, words, colour }: { film: Film; words: Words; colour: string }) {
  const lengths = lengthsOf(words.text);
  return (
    <a class="kept" href={filmPath(film, `edit-${words.id}`)}>
      <Picture class="slabs" draw={(g, w, h, t) => drawWords(g, w, h, t, lengths, [[3, colour]], 9)} />
      <span class="caption soft">{words.kind}</span><span class="wrote">“{words.text}”</span>
    </a>
  );
}
