import { isPale, hills, palette, topOf, type Look } from './art.ts';
import { posterUrl } from './tmdb.ts';

/** Reads a poster's colours and shapes from two small copies of it. */
export async function readLook(poster: string): Promise<Look> {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = posterUrl(poster, 342);
  await image.decode();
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
    const rows = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => [...data.slice((y * width + x) * 4, (y * width + x) * 4 + 3)]));
    return { small, rows };
  };
  const { small, rows } = copy(image, 180, 270);
  return { poster, pale: isPale(rows), top: topOf(rows), colours: palette(rows.flat()), hills: hills(copy(small, 40, 60).rows) };
}
