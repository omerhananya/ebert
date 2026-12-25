import { fadeOf, hills, palette, READ, type Look } from './art.ts';
import { hasLetters, isPoor, pickPoster } from './pick.ts';
import { posterUrl } from './tmdb.ts';

async function load(poster: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = posterUrl(poster, 342);
  await image.decode();
  return image;
}

/** The poster a film is shown with, by the rules in docs/RULES.md. Posters are looked at only as far as the first good one. */
export const choosePoster = (own: string, others: string[]) => pickPoster(own, others, async (poster) => {
  const image = await load(poster);
  const copy = async (width: number, height: number) => {
    const canvas = document.createElement('canvas');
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
  return isPoor(await copy(60, 90)) || hasLetters(await copy(240, 360), () => new Promise((done) => setTimeout(done, 0)));
});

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
