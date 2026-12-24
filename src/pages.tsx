// The pages of a pack, in the order they are read.
import type { ComponentChildren, CSSProperties, Ref } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { contrast, drawPillar, drawTheme, GROUND, mix, SHEET, split, type Scene } from './art.ts';
import type { Film } from './library.ts';
import { PILLARS, pillarName, sourcesFor, voices, type Pack, type PackNote, type Pillar } from './pack.ts';
import { By, filmPath, Outside, Top } from './parts.tsx';
import { Picture } from './picture.tsx';

/** Every page after the weave, in reading order. */
export function trail(pack: Pack, watched: boolean): { name: string; page: string }[] {
  return [
    ...PILLARS.map((p) => ({ name: pillarName(p), page: p as string })),
    ...pack.themes.map((t, i) => ({ name: t.name, page: `theme-${i + 1}` })),
    ...(watched ? [{ name: 'Where they split', page: 'split' }, { name: 'Stories', page: 'stories' }] : []),
    { name: 'Reading', page: 'reading' },
    { name: 'Your notes', page: 'notes' },
  ];
}

export function Steps({ film, pack, watched, page }: { film: Film; pack: Pack; watched: boolean; page: string }) {
  const pages = trail(pack, watched), at = pages.findIndex((p) => p.page === page);
  const before = pages[at - 1], after = pages[at + 1];
  return (
    <nav class="steps label" aria-label="Pages">
      {before ? <a href={filmPath(film, before.page)}>Previous: {before.name}</a> : <span />}
      {after && <a class="hot" href={filmPath(film, after.page)}>Next: {after.name}</a>}
    </nav>
  );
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

// The picture at its full height, how much of it stays once it has shrunk, and the line its title becomes. The bar is the row of names over it.
const FULL = 382, BAR = 62, SMALL = 150, STRIP = 40;
// Per pillar: how wide the picture is on a 390-pixel screen, how far it is pulled up at first, and once it is small.
const PLACE: Record<Pillar, [width: number, full: number, small: number]> = {
  story: [241, 0, -125], acting: [360, -88, -206], staging: [436, -268, -318], camera: [416, -138, -245], sound: [390, -118, -234],
};
const WORDS: Record<string, string> = { buzz: 'buzzing', clash: 'clashing', build: 'building', quiet: 'quiet' };

/** A picture and its title that shrink into a banner as the page is read, and grow back at the top. */
function Unfolding({ title, place: [wide, full, tucked], draw, children }: { title: string; place: [number, number, number]; draw: Parameters<typeof Picture>[0]['draw']; children: (big: Ref<HTMLHeadingElement>) => ComponentChildren }) {
  const banner = useRef<HTMLDivElement>(null), sheet = useRef<HTMLDivElement>(null), fade = useRef<HTMLDivElement>(null), small = useRef<HTMLDivElement>(null), soft = useRef<HTMLDivElement>(null), big = useRef<HTMLHeadingElement>(null);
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
      const middle = (SMALL + BAR) / 2, end = inset + middle - (middle - tucked) * scale;
      fit = () => {
        next = 0;
        const gone = Math.max(0, scrollY), left = Math.max(SMALL, FULL - gone), part = (FULL - left) / (FULL - SMALL);
        const heading = big.current!, from = heading.offsetTop - SMALL - inset;
        const joined = Math.max(0, Math.min(1, (gone - from) / heading.offsetHeight)), strip = STRIP * Math.min(1, joined * 1.6);
        box.style.clipPath = `inset(0 0 ${FULL + STRIP - left - strip}px 0)`;
        sheet.current!.style.transform = `translate3d(0, ${full * scale + (end - full * scale) * part}px, 0)`;
        fade.current!.style.transform = `translate3d(0, ${left - FULL}px, 0)`;
        small.current!.style.transform = `translate3d(0, ${left - FULL}px, 0)`;
        soft.current!.style.transform = `translate3d(0, ${left + strip - FULL - STRIP}px, 0)`;
        small.current!.firstElementChild!.setAttribute('style', `opacity:${Math.max(0, joined * 2 - 1)}`);
      };
      fit();
    };
    const scroll = () => { next ||= requestAnimationFrame(() => fit()); };
    const sized = new ResizeObserver(measure);
    sized.observe(box); sized.observe(big.current!);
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
        <div class="strip" ref={small} aria-hidden="true"><span>{title}</span></div>
      </div>
      <div class="under-banner" ref={soft} />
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
      <Top back={film.title} to={filmPath(film)} here={pillarName(pillar)} />
      <article class="pillar">
        <h1 class="idea" ref={big}>{title}</h1>
        {sound.length > 0 && <p class="caption hot">{new Intl.ListFormat('en-GB').format(sound).replace(/^./, (c) => c.toUpperCase())}: how at least two of these people describe the music, in these words or close to them. That sets how the lines move.</p>}
        {notes.map((n, i) => <Said key={i} pack={pack} note={n} />)}
        {after && (watched
          ? <section class="late"><h2 class="label hot">Now that you have seen it</h2><Said pack={pack} note={after} /></section>
          : <p class="body soft later">One more paragraph opens after the film.</p>)}
        <Steps film={film} pack={pack} watched={watched} page={pillar} />
      </article>
      </>
    )}</Unfolding>
  );
}

export function ThemePage({ film, pack, scene, watched, index }: PageProps & { index: number }) {
  const theme = pack.themes[index];
  const colour = [scene.dim, ...scene.rest][index], ground = mix(colour, GROUND, 0.27);
  const links = PILLARS.flatMap((p) => theme.links.filter((l) => l.pillar === p));
  const ids = links.filter((l) => watched || l.spoiler !== 'full').flatMap((l) => l.sources);
  const names = [...new Set(sourcesFor(pack, { sources: ids }).map((s) => s.person))];
  const people = voices(pack, theme.links.flatMap((l) => l.sources));
  const name = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const fit = () => {
      const h = name.current;
      if (!h) return;
      h.style.fontSize = '100px';
      h.style.fontSize = `${Math.min(150, (100 * h.parentElement!.clientWidth) / h.offsetWidth)}px`;
    };
    fit();
    void document.fonts.ready.then(fit);
  }, [theme.name]);
  return (
    <div class="theme" style={{ '--strand': colour, '--ground': ground, background: ground } as CSSProperties}>
      <Unfolding title={theme.name} place={[390, -104, -190]} draw={(g, _w, _h, t) => drawTheme(g, scene, colour, ground, people, t)}>{(big) => (
        <>
          <Top back={film.title} to={filmPath(film)} here="Theme" />
          <article class="pillar">
            <h1 ref={big}><span ref={name}>{theme.name}</span></h1>
            {names.length > 0 && <p class="body">Raised by {new Intl.ListFormat('en-GB').format(names)}.</p>}
            <div class="links">
              {links.map((l) => watched || l.spoiler !== 'full'
                ? <div class="said" key={l.pillar}><h2 class="heading">{pillarName(l.pillar)}</h2><p class="reading">{l.text}</p><By pack={pack} item={l} /></div>
                : <div class="said waiting" key={l.pillar}><h2 class="heading">{pillarName(l.pillar)}</h2><p class="body">Opens after the film.</p></div>)}
            </div>
            <Steps film={film} pack={pack} watched={watched} page={`theme-${index + 1}`} />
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
      <Top back={film.title} to={filmPath(film)} />
      <h1 class="display">{title}</h1>
      {children}
      <Steps film={film} pack={pack} watched={watched} page={page} />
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

export function Stories({ film, pack, watched }: PageProps) {
  const [at, go] = useState(0);
  const stories = pack.anecdotes.filter((a) => sourcesFor(pack, a).length), story = stories[at % stories.length];
  return (
    <Plain title="Stories from the set" page="stories" {...{ film, pack, watched }}>
      <div class="stack-of" aria-live="polite">
        <article key={at}><p class={story.text.length > 110 ? 'story long' : 'story'}>{story.text}</p><By pack={pack} item={story} /></article>
      </div>
      {stories.length > 1 && <button class="btn quiet label end" onClick={() => go(at + 1)}>Next story</button>}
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
