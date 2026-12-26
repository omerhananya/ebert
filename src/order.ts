// The order of the watchlist before anyone sorts it: each film leads to the next through someone who worked on both. The rules are in docs/RULES.md.
import type { Film } from './library.ts';
import type { Meta } from './tmdb.ts';

const WORK: [says: string, ...jobs: string[]][] = [
  ['directed by', 'Director'], ['written by', 'Screenplay', 'Writer'], ['shot by', 'Director of Photography'],
  ['scored by', 'Original Music Composer'], ['designed by', 'Production Design', 'Production Designer'], ['edited by', 'Editor'],
];
const everyone = (m: Meta) => [...new Set([...m.cast ?? [], ...m.billed ?? []])];
interface Link { name: string; says: string; weight: number }
/** Everyone two films share who did the same work on both. */
function shared(a: Meta, b: Meta): Link[] {
  const [top, others] = [a, b].map((m) => m.cast ?? []), theirs = new Set(everyone(b));
  // Someone among the three billed first in both counts for more than a small part.
  const cast = everyone(a).filter((name) => theirs.has(name)).map((name) => ({ name, says: `starring ${name}`, weight: top.includes(name) && others.includes(name) ? 1 : 0.6 }));
  return [...cast, ...WORK.flatMap(([says, ...jobs]) => {
    const names = new Set(a.crew.filter((c) => jobs.includes(c.job)).map((c) => c.name));
    return [...new Set(b.crew.filter((c) => jobs.includes(c.job) && names.has(c.name)).map((c) => c.name))].map((name) => ({ name, says: `${says} ${name}`, weight: 0.9 }));
  })];
}

/** A colour as the eye tells it apart from others: light, and two ways of hue. This is OKLab. */
function seen(hex: string): number[] {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0815 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
  return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s];
}

// The same few words down a whole list would be tiresome, so they take turns. Someone named again right after has words of their own.
const TURNS = [(says: string) => `also ${says}`, (says: string) => `${says} too`, (says: string) => says];
const AGAIN = [(says: string) => `${says} again`, (says: string) => `${says} once more`];

/**
 * For each film in a list, who it shares with the one before it, in words, or null when nobody is known to. Whoever was named last gives way to
 * someone else both films share, but when there is no one else they are named again.
 */
export function sharedNotes(films: Film[], meta: Record<string, Meta | undefined>): (string | null)[] {
  let last = '', turn = 0, times = 0;
  return films.map((film, i) => {
    const [a, b] = [i ? meta[films[i - 1].id] : undefined, meta[film.id]], links = a && b ? shared(a, b).sort((x, y) => Number(x.name === last) - Number(y.name === last) || y.weight - x.weight) : [];
    if (!links.length) { last = ''; return null; }
    const [{ name, says }] = links;
    times = name === last ? times + 1 : 0;
    last = name;
    return times ? AGAIN[(times - 1) % AGAIN.length](says) : TURNS[turn++ % TURNS.length](says);
  });
}

const WEIGHS = [0.6, 0.25, 0.15], REMEMBERED = 40;
/**
 * Starts at the first film with a pack, or else at the first. Films whose details are not known yet follow at the end, as they came.
 * `films` come newest first. The same films with the same details always give the same order.
 */
export function leadOn(films: Film[], meta: Record<string, Meta | undefined>, colours: (film: Film) => string[] | undefined, packed: (film: Film) => boolean): Film[] {
  const known = films.filter((f) => meta[f.id]), start = known.find(packed) ?? known[0];
  if (!start) return films;
  const N = known.length, tones = known.map((f) => colours(f)?.map(seen));
  // Only films that name someone in common are compared.
  const works = new Map<string, number[]>();
  known.forEach((f, i) => { for (const name of new Set([...everyone(meta[f.id]!), ...meta[f.id]!.crew.map((c) => c.name)])) works.set(name, [...works.get(name) ?? [], i]); });
  const links = known.map(() => new Map<number, Link[]>());
  for (const at of works.values()) for (const a of at) for (const b of at) if (a !== b && !links[a].has(b)) links[a].set(b, shared(meta[known[a].id]!, meta[known[b].id]!));
  const partners = links.map((row) => [...row].flatMap(([i, l]) => (l.length ? [i] : [])).sort((a, b) => a - b));
  // How far apart two films are in colour. In a long list there are too many pairs to keep, so it is worked out when it is asked for.
  const apart = (a: number, b: number) => {
    const p = tones[a], q = tones[b];
    if (!p || !q) return 0.2;
    let sum = 0;
    for (let i = 0; i < 3; i++) { const x = p[i] ?? p[0], y = q[i] ?? q[0], light = (x[0] - y[0]) * 0.6, green = x[1] - y[1], blue = x[2] - y[2]; sum += WEIGHS[i] * Math.sqrt(light * light + green * green + blue * blue); }
    return sum;
  };
  /** The closest films to one that are still to come: `many` of them, the closest first. */
  const closest = (a: number, many: number): number[] => {
    const best: number[] = [], far: number[] = [];
    for (let b = 0; b < N; b++) {
      if (b === a || gone[b]) continue;
      const d = apart(a, b);
      if (best.length === many && d >= far[many - 1]) continue;
      let at = best.length;
      while (at && far[at - 1] > d) at--;
      best.splice(at, 0, b); far.splice(at, 0, d);
      if (best.length > many) { best.pop(); far.pop(); }
    }
    return best;
  };
  const near: (number[] | undefined)[] = [];
  /** The five closest. A longer list is remembered, and looked up again only once most of it has been used. */
  const nearest = (a: number): number[] => {
    let left = near[a]?.filter((b) => !gone[b]);
    if (!left || (left.length < 5 && near[a]!.length === REMEMBERED)) left = (near[a] = closest(a, REMEMBERED));
    return left.slice(0, 5);
  };
  const used = new Map<string, number>(), gone = new Uint8Array(N), path: number[] = [];

  /** The best film to go on to, looking a few films ahead so that none is left stranded. Whoever led here last does not lead on. */
  const next = (from: number, last: string | undefined, deep: number): { value: number; to: number; link?: Link } | null => {
    // In a long list only the closest of many who share someone are weighed.
    const ways = [...new Set([...partners[from].filter((b) => !gone[b]).sort((x, y) => apart(from, x) - apart(from, y)).slice(0, 12), ...nearest(from)])];
    let best: { value: number; to: number; link?: Link } | null = null;
    for (const to of ways) {
      const link = [...links[from].get(to) ?? []].filter((l) => l.name !== last).sort((x, y) => (used.get(x.name) ?? 0) - (used.get(y.name) ?? 0) || y.weight - x.weight)[0];
      let value = -apart(from, to) * 0.8;
      // A film with few other ways to it goes first.
      if (link) value += link.weight + 0.6 / (1 + partners[to].filter((b) => !gone[b] && b !== to).length) - (used.get(link.name) ?? 0) * 0.12;
      if (deep) { gone[to] = 1; value += 0.7 * (next(to, link?.name, deep - 1)?.value ?? 0); gone[to] = 0; }
      if (!best || value > best.value) best = { value, to, link };
    }
    return best;
  };
  for (let step: { at: number; link?: Link } | null = { at: known.indexOf(start) }; step;) {
    gone[step.at] = 1;
    path.push(step.at);
    if (step.link) used.set(step.link.name, (used.get(step.link.name) ?? 0) + 1);
    const on = next(step.at, step.link?.name, N > 80 ? 1 : 2);
    step = on && { at: on.to, link: on.link };
  }
  return [...path.map((at) => known[at]), ...films.filter((f) => !meta[f.id])];
}
