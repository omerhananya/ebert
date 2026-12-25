import { fadeOf, hills, palette, READ, type Look } from './art.ts';
import { hasLetters, isPoor, isTwin, pickPoster } from './pick.ts';
import { posterUrl } from './tmdb.ts';

async function load(poster: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = posterUrl(poster, 342);
  await image.decode();
  return image;
}

/** Lets the phone draw a frame if it wants to. A timer would wait four thousandths of a second each time, and there are many. */
const breathe = () => new Promise<void>((done) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); done(); }; port2.postMessage(0); });

/** The poster a film is shown with, by the rules in docs/RULES.md. The others are fetched only when something is wrong with its own. */
export function choosePoster(own: string, others: string[]): Promise<string> {
  const images = new Map<string, Promise<HTMLImageElement>>();
  const copy = async (poster: string, width: number, height: number) => {
    if (!images.has(poster)) images.set(poster, load(poster));
    const image = await images.get(poster)!, canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const pen = canvas.getContext('2d', { willReadFrequently: true })!;
    pen.imageSmoothingQuality = 'high';
    for (let wait = 0; wait < 4; wait++) {
      if (wait) await new Promise((done) => setTimeout(done, 250 * wait));
      pen.drawImage(image, 0, 0, width, height);
      const pixels = pen.getImageData(0, 0, width, height);
      if (pixels.data[3]) return pixels;
    }
    throw new Error('The poster could not be drawn.');
  };
  return pickPoster(own, others, async (poster) =>
    isPoor(await copy(poster, 60, 90)) || hasLetters(await copy(poster, 240, 360), breathe),
  async (poster) => isTwin(await copy(own, 60, 90), await copy(poster, 60, 90)));
}

/** Reads a poster's colours and shapes from two small copies of it. */
export async function readLook(poster: string): Promise<Look> {
  const image = await load(poster);
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d', { willReadFrequently: true })!;
  const copy = (from: CanvasImageSource, width: number, height: number) => {
    const small = document.createElement('canvas');
    small.width = width; small.height = height;
    const g = small.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(from, 0, 0, width, height);
    canvas.width = width; canvas.height = height;
    pen.drawImage(small, 0, 0);
    const { data } = pen.getImageData(0, 0, width, height);
    if (!data[3]) return null; // nothing was drawn, and black pixels would give greys
    const rows = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => [...data.slice((y * width + x) * 4, (y * width + x) * 4 + 3)]));
    return { small, rows };
  };
  // A phone can say a picture is ready and still draw nothing, so it is given a moment and asked again.
  for (let wait = 0; wait < 4; wait++) {
    if (wait) await new Promise((done) => setTimeout(done, 250 * wait));
    const large = copy(image, 180, 270), little = large && copy(large.small, 40, 60);
    if (large && little) return look(poster, large.rows, little.rows);
  }
  throw new Error('The poster could not be drawn.');
}
function look(poster: string, rows: number[][][], few: number[][][]): Look {
  const colours = palette(rows.flat());
  return { read: READ, poster, fade: fadeOf(rows, colours), colours, hills: hills(few) };
}
