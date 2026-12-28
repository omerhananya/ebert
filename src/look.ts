import type { Look } from './art.ts';
import type { Pixels } from './pick.ts';
import { work, type Copies, type Fetch, type Task } from './reader.ts';
import type { Asked, Told } from './reader.worker.ts';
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

// Posters are read beside the page, so that it never stands still for one. The page only makes the copies.
let reader: Worker | null | undefined, tasks = 0;
const open = new Map<number, { task: Task; get: Fetch; done: (answer: never) => void; fail: (error: Error) => void }>();
/** Without it, as on a phone that is too old, they are read here as before. */
const here = ({ task, get, done, fail }: NonNullable<ReturnType<typeof open.get>>) => work(task, get, breathe).then((answer) => done(answer as never), fail);
function start(): Worker | null {
  try {
    const worker = new Worker(new URL('./reader.worker.ts', import.meta.url), { type: 'module' }), ask = (asked: Asked) => worker.postMessage(asked);
    worker.onmessage = ({ data }: MessageEvent<Told>) => {
      const one = open.get(data.task);
      if ('copy' in data) { const { copy } = data; if (one) one.get(data.poster, data.size).then((pixels) => ask({ copy, pixels }), () => ask({ copy, pixels: null })); return; }
      open.delete(data.task);
      if ('done' in data) one?.done(data.done as never); else one?.fail(new Error(data.failed));
    };
    worker.onerror = () => { reader = null; const left = [...open.values()]; open.clear(); worker.terminate(); left.forEach(here); };
    return worker;
  } catch { return null; }
}
const ask = <T,>(task: Task, get: Fetch) => new Promise<T>((done, fail) => {
  if (reader === undefined) reader = start();
  const one = { task, get, done, fail };
  if (!reader) return void here(one);
  open.set(++tasks, one);
  reader.postMessage({ task: tasks, does: task } satisfies Asked);
});

/** The poster a film is shown with, by the rules in docs/RULES.md, and whether it is still the film's own picture. It is not `settled` when a copy could not be loaded. */
export async function choosePoster(own: string, others: string[]): Promise<{ poster: string; twin: boolean; settled: boolean }> {
  let settled = true;
  const kept = new Map<string, Promise<unknown>>();
  const once = <T,>(key: string, make: () => Promise<T>) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key) as Promise<T>; };
  const get = (poster: string, width?: 154) => load(poster, width).catch((error) => { settled = false; throw error; });
  const large = (poster: string) => once(`large ${poster}`, () => get(poster));
  // The others are first compared by their smallest copies, because there can be twenty.
  const picked = await ask<{ poster: string; twin: boolean }>({ does: 'pick', own, others }, (poster, size) => (size === 'large'
    ? once(`240 ${poster}`, async () => copy(await large(poster), 240, 360))
    : once(`60 ${poster}`, async () => copy(await (poster === own ? large(own) : get(poster, 154)), 60, 90))));
  return { ...picked, settled };
}

/** Lets go of the pictures that were only compared. The one that was chosen stays on the phone. */
export async function dropCopies(chosen: string, all: string[]): Promise<void> {
  if (!('caches' in globalThis)) return;
  for (const name of await caches.keys()) {
    if (!name.startsWith('posters')) continue;
    const cache = await caches.open(name);
    for (const poster of all) if (poster !== chosen) await cache.delete(posterUrl(poster, 342), { ignoreVary: true });
  }
}

/**
 * Reads a poster's colours and shapes, and which part of it a band shows. The colours come from `own` where that is given, because a film's own poster
 * can have its best colour in its title. `clean` when the poster is said to have no lettering.
 */
export async function readLook(poster: string, { own, clean = false, place = true }: { own?: string; clean?: boolean; place?: boolean } = {}): Promise<Look> {
  const image = await load(poster), source = own && own !== poster ? await load(own).catch(() => image) : image;
  const copies: Copies = { large: await copy(image, 180, 270), tiny: await copy(image, 40, 60) };
  if (source !== image) copies.source = await copy(source, 180, 270);
  if (place) copies.band = { small: await copy(image, 60, 90), large: await copy(image, 240, 360) };
  return ask<Look>({ does: 'look', poster, clean, copies }, () => Promise.reject(new Error('Its copies are there already.')));
}
