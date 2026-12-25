// A double feature: a film and one its makers drew on, in one evening.
import type { CSSProperties } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { drawJoin } from './art.ts';
import { addFilm, choose, findFilm, type Film } from './library.ts';
import { sourcesFor, type Pack } from './pack.ts';
import { By, Poster, runtimeOf, time, Top, useLook, useOpenTop } from './parts.tsx';
import { Picture } from './picture.tsx';
import { edit, loadPhoto, namedAs, readyPhoto, useStore, wantMeta } from './store.ts';
import { useStart } from './tonight.tsx';
import { go } from './way.ts';

type Drew = Pack['drewOn'][number];
export const pairPage = (pack: Pack, drew: Drew) => `pair-${pack.drewOn.indexOf(drew) + 1}`;
/** The film a page of this kind is about, if someone named it. */
export function drawnOn(pack: Pack, page: string): Drew | undefined {
  const drew = pack.drewOn[Number(/^pair-([1-9]\d?)$/.exec(page)?.[1]) - 1];
  return drew && sourcesFor(pack, drew).length ? drew : undefined;
}

export function Pair({ film, pack, drew }: { film: Film; pack: Pack; drew: Drew }) {
  const { library, meta, named } = useStore();
  const ref = { title: drew.title, year: drew.year, tmdbId: drew.tmdbId ?? named[namedAs(drew)]?.tmdbId ?? null };
  const first = findFilm(library.films, ref), look = useLook(film), start = useStart();
  useOpenTop();
  // Opened like any other film that is not on this phone yet: it joins it, but no list.
  useEffect(() => { if (first) wantMeta(first); else void edit((l) => { addFilm(l.films, ref); }); wantMeta(film); }, [first?.id]);

  const poster = meta[film.id]?.poster, [image, setImage] = useState(() => (poster && readyPhoto(poster)) || null);
  useLayoutEffect(() => {
    if (!poster) return;
    let current = true;
    const ready = readyPhoto(poster);
    if (ready) setImage(ready);
    void loadPhoto(poster, 780).then((sharp) => { if (current) setImage(sharp); }, () => {});
    return () => { current = false; };
  }, [poster]);

  // The wave lies a little above the middle, or higher where the words need the room.
  const words = useRef<HTMLElement>(null), [at, setAt] = useState(0), [seen, setSeen] = useState(false);
  useLayoutEffect(() => {
    const sized = new ResizeObserver(() => setAt(Math.max(120, Math.min(words.current!.parentElement!.clientHeight * 0.45, words.current!.offsetTop - 56))));
    sized.observe(words.current!); sized.observe(words.current!.parentElement!);
    return () => sized.disconnect();
  }, []);

  const title = `${drew.title}, then ${film.title}`, one = first ? runtimeOf(first) : null, two = runtimeOf(film);
  const clock = (after: number) => time(new Date(start.getTime() + after * 60_000));
  const chosen = !!first && library.pinned === first.id && library.then === film.id;
  const both = async () => { if (await edit((l) => choose(l, addFilm(l.films, ref).id, film.id))) go('#/'); };
  return (
    <>
      <article class="pair" style={{ '--at': `${at}px` } as CSSProperties}>
        <div class={seen ? 'over' : 'over waiting'}>{first && <Poster film={first} size={780} onSeen={() => setSeen(true)} />}</div>
        <Picture draw={(g, w, h, t) => at && drawJoin(g, w, h, t, at, look.colours[0], image)} />
        <div class={look.fade ? 'sink pale' : 'sink'} />
        <section ref={words}>
          <h1 style={{ fontSize: `min(${Math.min(12, 77 / Math.sqrt(title.length))}vw, 60px)` }}>{title}</h1>
          <div class="caption soft">The second drew on the first. {sourcesFor(pack, drew).every((s) => s.role === 'filmmaker') && 'Named by '}<By pack={pack} item={drew} /></div>
          {chosen ? <a class="btn primary label" href="#/">Go to tonight</a> : <button class="btn primary label" onClick={both}>Watch both tonight</button>}
          <p class="caption soft">{one && two ? `The first from ${clock(0)} to ${clock(one)}, the second until ${clock(one + two)}` : '\u00a0'}</p>
        </section>
      </article>
      <Top back="Lineage" film={film} />
    </>
  );
}
