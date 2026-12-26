import type { Pixels } from './pick.ts';
import { work, type Task } from './reader.ts';

/** Asked of the page: a copy of a poster. Told to it: what came of a task. */
export type Told = { task: number; done: unknown } | { task: number; failed: string } | { task: number; copy: number; poster: string; size: 'small' | 'large' };
export type Asked = { task: number; does: Task } | { copy: number; pixels: Pixels | null };

const tell = (told: Told) => (self as unknown as { postMessage(told: Told): void }).postMessage(told);
const waiting = new Map<number, (pixels: Pixels | null) => void>();
let count = 0;

self.addEventListener('message', ({ data }: MessageEvent<Asked>) => {
  if ('copy' in data) {
    const take = waiting.get(data.copy);
    waiting.delete(data.copy);
    if (typeof take === 'function') take(data.pixels);
    return;
  }
  const { task } = data;
  const get = (poster: string, size: 'small' | 'large') => new Promise<Pixels>((done, fail) => {
    const copy = ++count;
    waiting.set(copy, (pixels) => (pixels ? done(pixels) : fail(new Error('This poster could not be loaded.'))));
    tell({ task, copy, poster, size });
  });
  work(data.does, get, async () => {}).then((done) => tell({ task, done }), (error) => tell({ task, failed: String(error) }));
});
