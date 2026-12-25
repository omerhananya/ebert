import { fadeOf, hills, palette, READ, type Look } from './art.ts';
import { pickPoster, placeOf, type Pixels } from './pick.ts';
import { posterUrl } from './tmdb.ts';

async function load(poster: string, width: 154 | 342 = 342): Promise<HTMLImageElement> {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = posterUrl(poster, width);
  await image.decode();
  return image;
}

/** Lets the phone draw a frame if it wants to. A timer would wait four thousandths of a second each time, and there are many. */
const breathe = () => new Promise<void>((done) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); done(); }; port2.postMessage(0); });

/** A small copy of a picture. A phone can say a picture is ready and still draw nothing, so it is given a moment and asked again. */
async function copy(image: HTMLImageElement, width: number, height: number): Promise<Pixels> {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const pen = canvas.getContext('2d', { willReadFrequently: true })!;
  pen.imageSmoothingQuality = 'high';
  for (let wait = 0; wait < 4; wait++) {
    if (wait) await new Promise((done) => setTimeout(done, 250 * wait));
    pen.drawImage(image, 0, 0, width, height);
    const pixels = pen.getImageData(0, 0, width, height);
    if (pixels.data[3]) return pixels; // nothing was drawn otherwise, and black pixels would give greys
  }
  throw new Error('The poster could not be drawn.');
}

/** The poster a film is shown with, by the rules in docs/RULES.md, and whether it is still the film's own picture. It is not `settled` when a copy could not be loaded. */
export async function choosePoster(own: string, others: string[]): Promise<{ poster: string; twin: boolean; settled: boolean }> {
  let settled = true;
  const kept = new Map<string, Promise<unknown>>();
  const once = <T,>(key: string, make: () => Promise<T>) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key) as Promise<T>; };
  const get = (poster: string, width?: 154) => load(poster, width).catch((error) => { settled = false; throw error; });
  const large = (poster: string) => once(`large ${poster}`, () => get(poster));
  const picked = await pickPoster(own, others, {
    // The others are first compared by their smallest copies, because there can be twenty.
    small: (poster) => once(`60 ${poster}`, async () => copy(await (poster === own ? large(own) : get(poster, 154)), 60, 90)),
    large: (poster) => once(`240 ${poster}`, async () => copy(await large(poster), 240, 360)),
  }, breathe);
  return { ...picked, settled };
}

const rowsOf = ({ data, width, height }: Pixels) => Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => [...Array.prototype.slice.call(data, (y * width + x) * 4, (y * width + x) * 4 + 3)] as number[]));
/**
 * Reads a poster's colours and shapes, and which part of it a band shows. The colours come from `own` where that is given, because a film's own poster
 * can have its best colour in its title. `clean` when the poster is said to have no lettering.
 */
export async function readLook(poster: string, { own, clean = false, place = true }: { own?: string; clean?: boolean; place?: boolean } = {}): Promise<Look> {
  const image = await load(poster), source = own && own !== poster ? await load(own).catch(() => image) : image;
  const large = await copy(image, 180, 270), rows = rowsOf(large);
  await breathe();
  const colours = palette(source === image ? rows.flat() : rowsOf(await copy(source, 180, 270)).flat());
  await breathe();
  return {
    read: READ, poster, fade: fadeOf(rows, colours), colours, hills: hills(rowsOf(await copy(image, 40, 60))),
    ...(place && { place: await placeOf(await copy(image, 60, 90), await copy(image, 240, 360), clean, breathe) }),
  };
}
