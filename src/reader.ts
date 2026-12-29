// What is worked out from the points of a poster. It takes a phone a while, so it happens beside the page, in reader.worker.ts.
import { fadeOf, hills, paintOf, palette, pastels, READ, type Look } from './art.ts';
import { pickPoster, placeOf, type Pixels } from './pick.ts';

/** The copies of a poster that its look is read from. `source` is the poster its colours come from, if that is another one. */
export interface Copies { large: Pixels; source?: Pixels; tiny: Pixels; band?: { small: Pixels; large: Pixels } }
export type Task = { does: 'look'; poster: string; clean: boolean; copies: Copies } | { does: 'pick'; own: string; others: string[] };
/** Gets a copy of a poster, as small or as large as it is needed. */
export type Fetch = (poster: string, size: 'small' | 'large') => Promise<Pixels>;
type Rest = () => Promise<void>;

const rowsOf = ({ data, width, height }: Pixels) => Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => { const i = (y * width + x) * 4; return [data[i], data[i + 1], data[i + 2]]; }));

export async function work(task: Task, get: Fetch, rest: Rest): Promise<unknown> {
  if (task.does === 'pick') return pickPoster(task.own, task.others, { small: (poster) => get(poster, 'small'), large: (poster) => get(poster, 'large') }, rest);
  const { poster, clean, copies: { large, source, tiny, band } } = task, rows = rowsOf(large);
  await rest();
  const colours = palette((source ? rowsOf(source) : rows).flat());
  await rest();
  const few = rowsOf(tiny);
  return { read: READ, poster, fade: fadeOf(rows, colours), colours: pastels(colours), hills: hills(few), paint: paintOf(few.flat()), ...(band && { place: await placeOf(band.small, band.large, clean, rest) }) } satisfies Look;
}
