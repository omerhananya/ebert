// The pages of a pack, in the order they are read.
import type { ComponentChildren, CSSProperties, Ref } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { contrast, drawDebate, drawMarks, drawPillar, drawReading, drawTheme, drawVoice, drawWords, FEET, GROUND, lengthsOf, LONG, mix, ON_DEEP, ON_LIGHT, SHEET, twistOf, voiceTones, type Scene } from './art.ts';
import { isWatched, listed, markNext, wordsOf, type Film, type Words } from './library.ts';
import { PILLARS, pillarName, sourcesFor, voices, type Pack, type PackNote, type Pillar } from './pack.ts';
import { By, filmPath, Outside, Top, useOpenTop } from './parts.tsx';
import { MadeBy, useHasLineage } from './person.tsx';
import { moving, Picture, useBeads } from './picture.tsx';
import { edit, useStore } from './store.ts';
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

/** The pages beside this one, as beads on a ribbon along the bottom. The one he is on is its name. A finger can slide along them. */
export function Rail({ film, pack, page }: { film: Film; pack?: Pack; page: string }) {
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
      <p class="reading"><Told pack={pack} text={note.text} /></p>
      {note.quote && !note.text.includes(note.quote.text) && <blockquote class="reading">“{note.quote.text}”</blockquote>}
      <By pack={pack} item={note} />
    </div>
  );
}

const FULL = 382, NAME = 408; // the least a picture has to fill, and where the name starts under the clock. app.css has the same.
/** How far up a picture made of lines is pulled. The others stand on the feet of the name's letters. */
const UP: Partial<Record<Pillar, number>> = { story: 0, acting: -112, sound: 0 };
type Draw = Parameters<typeof Picture>[0]['draw'];
const WORDS: Record<string, string> = { buzz: 'buzzing', clash: 'clashing', build: 'building', quiet: 'quiet' };

/**
 * The way most pages of a film open: a picture, the page's name as wide as the screen, and what it says in one line. They move up with the
 * page like everything else on it, until the name is under the way back. There they stay, and the rest is read below them. The page itself does
 * this, so scrolling never moves a picture. It runs down behind the name, and what is `near` is drawn again in front of it. With no `up`,
 * the picture stands on the feet of the letters. A `deep` one has room below the name. `--pin` is how far down the part that stays reaches, for a line that is to stay under it.
 */
export function Unfolding({ name, idea, up, deep, draw, near, children }: { name: string; idea?: string; up?: number; deep?: boolean; draw: Draw; near: Draw; children: ComponentChildren }) {
  const view = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null), letters = useRef<HTMLSpanElement>(null);
  const [place, setPlace] = useState<CSSProperties>({}), [pin, setPin] = useState(0);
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
      setPlace({ width: `${sheet}px`, height: `${(sheet * LONG) / SHEET.width}px`, left: `${(width - sheet) / 2}px`, top: `${up === undefined ? feet - (FEET * sheet) / SHEET.width : up * scale}px` });
      setPin(box.offsetHeight - 340);
    };
    fit();
    void document.fonts.ready.then(fit);
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, [name]);

  const whole = (paint: Draw): Draw => (g, w, h, t) => { g.scale(w / SHEET.width, w / SHEET.width); paint(g, w, h, t); };
  return (
    <article class="pillar" style={{ '--pin': `${pin}px` } as CSSProperties}>
      <div class="banner">
        <div class={up === undefined ? 'view solid' : deep ? 'view deep' : 'view'} ref={view}>
          <div class="sheet" style={place}><Picture draw={whole(draw)} /></div>
          <div class="fade" />
          <h1 class="woven" ref={title}><span ref={letters} data-here>{name}</span></h1>
          <div class="front"><div class="sheet" style={place}><Picture draw={whole(near)} /></div></div>
        </div>
        {idea && <h2 class="idea">{idea}</h2>}
      </div>
      {children}
    </article>
  );
}

export function PillarPage({ film, pack, scene, watched, pillar }: PageProps & { pillar: Pillar }) {
  const { title, notes, after } = pack.pillars[pillar];
  const sound = pillar === 'sound' ? [...scene.sound].map((w) => WORDS[w]) : [];
  return (
    <>
      <Unfolding name={pillarName(pillar)} idea={title} up={UP[pillar]} draw={(g, _w, _h, t) => drawPillar(pillar, g, scene, t)} near={(g, _w, _h, t) => drawPillar(pillar, g, scene, t, true)}>
        <MadeBy film={film} pillar={pillar} />
        {sound.length > 0 && <p class="caption hot">{listed(sound).replace(/^./, (c) => c.toUpperCase())}: how at least two of these people describe the music, in these words or close to them. That sets how the lines move.</p>}
        {notes.map((n, i) => <Said key={i} pack={pack} note={n} />)}
        {after && (watched
          ? <section class="late"><h2 class="label hot">Now that you have seen it</h2><Said pack={pack} note={after} /></section>
          : <p class="body soft later">One more paragraph opens after the film.</p>)}
        {watched && <div><a class="btn label" href={filmPath(film, `write-${pillar}`)}>Write a note</a></div>}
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
      <Unfolding name={theme.name} up={-104} draw={(g, _w, _h, t) => drawTheme(g, scene, colour, ground, people, twist, t)} near={(g, _w, _h, t) => drawTheme(g, scene, colour, ground, people, twist, t, true)}>
        <div class="links">
          {links.map((l) => watched || l.spoiler !== 'full'
            ? <div class="said" key={l.pillar}><h2 class="heading">{pillarName(l.pillar)}</h2><p class="reading"><Told pack={pack} text={l.text} /></p><By pack={pack} item={l} /></div>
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

/** How many answers there are to all the questions together. */
export const voicesIn = (pack: Pack) => pack.reactions.reduce((sum, r) => sum + r.views.filter((v) => sourcesFor(pack, v).length).length, 0);

const LIFT = 40; // how far a voice's wave starts above its own place, in pixels. app.css has the same.
/** The questions people answer differently. Each question stays under the page's name while its voices are read. */
export function Debate({ film, pack, scene }: PageProps) {
  const tones = voiceTones(scene), heard = pack.reactions.map((r) => ({ ...r, views: r.views.filter((v) => sourcesFor(pack, v).length) }));
  const ink = (tone: string) => (contrast(tone, ON_LIGHT) > contrast(tone, ON_DEEP) ? ON_LIGHT : ON_DEEP);
  const all = voicesIn(pack);
  let voice = 0;
  return (
    <>
      <Unfolding name="Debate" draw={(g, _w, _h, t) => drawDebate(g, scene, all, t)} near={(g, _w, _h, t) => drawDebate(g, scene, all, t, true)}>
        {heard.map(({ question, views }) => (
          <section class="asked" key={question}>
            <h2 class="idea">{question}</h2>
            {views.map((v, i) => {
              const n = voice++, tone = tones[i % tones.length];
              return (
                <div class="voice-of" key={i} style={{ color: ink(tone) }}>
                  <Picture class="swell" draw={(g, w, h, t) => drawVoice(g, w, h, t, tone, n, LIFT)} />
                  {v.quote && <blockquote style={{ fontSize: `min(${Math.min(74, 640 / Math.max(...v.quote.text.split(' ').map((w) => w.length + 2), v.quote.text.length / 2)) / 3.9}vw, 84px)` }}>“{v.quote.text}”</blockquote>}
                  <p class={v.quote ? 'reading' : 'said-alone'}><Told pack={pack} text={v.text} /></p>
                  <By pack={pack} item={v} />
                </div>
              );
            })}
            <div class="ebb"><Picture class="swell" draw={(g, w, h, t) => drawVoice(g, w, h, t, GROUND, voice, LIFT)} /></div>
          </section>
        ))}
        <Onward film={film} pack={pack} page="debate" />
      </Unfolding>
      <Top back={film.title} film={film} />
    </>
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

/** What there is to read, in one line: "Interviews, an essay and a review." */
export function kindsOf(kinds: string[]): string {
  const said = [...new Set(kinds)].map((kind) => (kinds.filter((k) => k === kind).length > 1 ? `${kind}s` : `${/^[aeiou]/.test(kind) ? 'an' : 'a'} ${kind}`));
  return `${listed(said).replace(/^./, (c) => c.toUpperCase())}.`;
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
      <Unfolding name="Reading" idea={kindsOf(items.map((r) => r.kind))} draw={(g, _w, _h, t) => drawReading(g, pieces, t)} near={(g, _w, _h, t) => drawReading(g, pieces, t, true)}>
        <div class="to-read" ref={box as Ref<HTMLDivElement>}>
          {items.map((r) => {
            const mark = library.marks[r.url], lines = kept.filter((w) => w.from!.url === r.url);
            return (
              <article class="read" key={r.url}>
                <Outside class="read-of" href={r.url}>
                  <span class="caption kind"><span style={{ color: r.colour }}>{r.kind[0].toUpperCase() + r.kind.slice(1)}</span> <span class="soft">{[`${r.minutes} min`, r.spoiler !== 'none' && `${r.spoiler} spoilers`, r.paywalled && 'paywalled'].filter(Boolean).join(', ')}</span>{mark && <span class="mark">{MARKS[mark]}</span>}</span>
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
        <Onward film={film} pack={pack} page="reading" />
      </Unfolding>
      <Top back={film.title} film={film} />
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
