// Lineage: the films before and after this one, by who made them and by what they said they drew on.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { drawLineage } from './art.ts';
import { ratingOf, stars, type Film } from './library.ts';
import { sourcesFor, type Pack } from './pack.ts';
import { Unfolding } from './pages.tsx';
import { By, filmPath, today, Top } from './parts.tsx';
import { around, lineageOf, otherJob, personPage, relatives, seriesOf, type Kin } from './people.ts';
import { easing, Made, tone, useOnPhone, useRows, type Ref } from './person.tsx';
import { moving } from './picture.tsx';
import { namedAs, wantChoices, wantNamed, wantPerson } from './details.ts';
import { useStore } from './store.ts';

const LINES = 12;
/** The open space over the foot of the L: how far from the middle of the name, when the screen is as wide as the picture. */
const GAP = -80;
/** What is said after a name: what they did on this film, and on the others below it. Where it was another job, that film says which. */
const DID: Partial<Record<Kin['work'], string>> = { directing: ' directed', camera: ' also shot', editing: ' also edited', staging: ' also designed', sound: ' also scored' };

export function Lineage({ film, pack }: { film: Film; pack?: Pack }) {
  const { library, meta, people, named } = useStore();
  const details = meta[film.id], onPhone = useOnPhone(film), here = (f: Ref) => onPhone(f) === film;
  const who = relatives(details).flatMap((r) => r.who.map((p) => p.id)).join();
  const drewOn = useMemo(() => pack?.drewOn.filter((d) => sourcesFor(pack, d).length) ?? [], [pack]);
  const [reached, setReached] = useState<boolean | null>(() => (who.split(',').every((id) => people[Number(id)]) ? true : null));
  useEffect(() => {
    let current = true;
    void Promise.all([...(who ? who.split(',').map((id) => wantPerson(Number(id))) : []), wantNamed(drewOn)]).then((all) => { if (current) setReached(all.every((ok) => ok !== false)); });
    return () => { current = false; };
  }, [who, drewOn]);

  const series = useMemo(() => seriesOf(details, today(), here), [details, onPhone]);
  // What stands in the series is not named again under the people who made it.
  const kin = useMemo(() => lineageOf(details, people, today(), (f) => !!onPhone(f), here, series.map((f) => f.tmdbId!)), [details, people, onPhone, series]);
  // Everything on the page in one list, so that each poster is read once.
  const refs: Ref[] = [...drewOn.map((d) => ({ title: d.title, year: d.year, tmdbId: d.tmdbId ?? named[namedAs(d)]?.tmdbId, poster: named[namedAs(d)]?.poster })), ...series, ...kin.flatMap((k) => k.films.map((f) => f.credit))];
  const rows = useRows(refs.some(here) ? refs : [...refs, { title: film.title, year: film.year, tmdbId: film.tmdbId }], onPhone);
  const all = refs.map((r) => r.tmdbId).join();
  useEffect(() => { let here = true; void wantChoices(refs, () => here); return () => { here = false; }; }, [all]);
  const said = (known: Film | undefined) => { const rating = known ? ratingOf(library, known) : null; return rating !== null && `you gave it ${stars(rating)}`; };

  // The picture has one line for each film, however often it is on the page.
  const inOrder = rows.filter((r, i) => rows.findIndex((o) => (o.known ? o.known === r.known : o.credit.tmdbId ? o.credit.tmdbId === r.credit.tmdbId : o === r)) === i)
    .sort((a, b) => (a.credit.year ?? 0) - (b.credit.year ?? 0));
  const lines = around(inOrder, inOrder.findIndex((r) => r.known === film), LINES), own = lines.findIndex((r) => r.known === film);
  const now = useRef({ t: -1, come: reached ? 1 : 0, known: [] as number[], tones: [] as string[] });
  const paint = (near: boolean) => (g: CanvasRenderingContext2D, w: number, _h: number, t: number) => {
    const n = now.current, calm = !moving();
    if (t !== n.t || calm) {
      const ease = easing(n.t < 0 ? 0 : t - n.t, calm);
      // Until everyone has been asked for, their number is not known, and a line would have to jump aside for the next.
      if (reached !== null) { n.come = ease(n.come, 1, 0.5); tone(n, lines.map((r) => r.colour), n.t < 0, ease); }
      n.t = t;
    }
    if (reached !== null) drawLineage(g, n.tones.slice(0, lines.length), own, 120 + GAP * (Math.min(innerWidth, 560) / w), n.come, t, near);
  };

  let at = drewOn.length;
  return (
    <>
      <Unfolding name="Lineage" up={0} deep draw={paint(false)} near={paint(true)}>
        {drewOn.length > 0 && (
          <section class="kin">
            <h2 class="big">Influences</h2>
            <ol class="made">
              {drewOn.map((d, i) => (
                <Made key={i} {...rows[i]} note={said(rows[i].known) || undefined}>
                  <div class="named">{sourcesFor(pack!, d).every((s) => s.role === 'filmmaker') && <span class="caption soft">Named by</span>} <By pack={pack!} item={d} /></div>
                </Made>
              ))}
            </ol>
          </section>
        )}
        {series.length > 0 && (
          <section class="kin">
            <h2 class="big">The series</h2>
            <ol class="made">
              {series.map((f) => { const row = rows[at++], own = row.known === film; return <Made key={f.tmdbId} {...row} here={own} note={own ? 'this film' : said(row.known) || undefined} />; })}
            </ol>
          </section>
        )}
        {kin.map(({ work, who: makers, films }) => (
          <section class="kin" key={`${work}-${makers[0].id}`}>
            <h2 class="big">{makers.map((p, i) => <span key={p.id}>{i > 0 && ' and '}<a class="who" data-part={personPage(p.id, work)} href={filmPath(film, personPage(p.id, work))}>{p.name}</a></span>)}{DID[work]}</h2>
            <ol class="made">
              {films.map(({ credit, by }) => {
                const row = rows[at++], own = row.known === film;
                return <Made key={credit.tmdbId} {...row} here={own} note={[own ? 'this film' : said(row.known), by && `directed by ${by.join(' and ')}`, otherJob(credit, work)].filter(Boolean).join(', ')} />;
              })}
            </ol>
          </section>
        ))}
        {!kin.length && !series.length && <p class="body soft" role="status">{reached === null ? 'Looking for the films' : reached ? 'No other films by its makers are known yet.' : 'The films will show here once you are online.'}</p>}
      </Unfolding>
      <Top film={film} />
    </>
  );
}
