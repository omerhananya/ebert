// The films that the Guide and the packs name, and which version of the rules for posters there is.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';

export interface NamedFilm { title: string; year: number; tmdbId: number | null }
const read = (file: URL) => JSON.parse(readFileSync(file, 'utf8'));

export function namedIn(root: URL): NamedFilm[] {
  const all = new Map<string, NamedFilm>(), add = ({ title, year, tmdbId }: { title: string; year: number; tmdbId?: number }) => { all.set(String(tmdbId ?? `${title}, ${year}`), { title, year, tmdbId: tmdbId ?? null }); };
  for (const chapter of read(new URL('content/guide.json', root)).chapters) for (const film of chapter.films ?? []) add(film);
  for (const file of readdirSync(new URL('packs/', root)).filter((f) => f.endsWith('.json')).sort()) {
    const pack = read(new URL(`packs/${file}`, root));
    [pack.film, ...pack.drewOn].forEach(add);
  }
  return [...all.values()];
}
export const rulesOf = (root: URL) => createHash('sha256').update(readFileSync(new URL('src/pick.ts', root))).digest('hex').slice(0, 12);
