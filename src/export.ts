import { strFromU8, unzipSync } from 'fflate';
import type { ExportRow, ExportViewing, LetterboxdExport } from './library.ts';

/** Reads CSV as Letterboxd writes it: quoted fields may hold commas, quotes and line breaks. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const source = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (source[i + 1] === '"') { field += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { rows.push([...row, field]); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field || row.length) rows.push([...row, field]);
  const [head, ...body] = rows;
  return body.filter((r) => r.some(Boolean)).map((r) => Object.fromEntries(head.map((name, i) => [name, r[i] ?? ''])));
}

const REQUIRED = ['watchlist.csv', 'diary.csv', 'ratings.csv', 'reviews.csv', 'watched.csv'];

export function readExport(zip: Uint8Array): LetterboxdExport {
  let files: Record<string, Uint8Array>;
  try {
    // Only the top level: the zip also has deleted/ and orphaned/ copies of the same names.
    files = unzipSync(zip, { filter: (f) => REQUIRED.includes(f.name) || f.name === 'likes/films.csv' });
  } catch {
    throw new Error('This file is not a zip. Choose the export exactly as Letterboxd gave it to you.');
  }
  const missing = REQUIRED.filter((name) => !files[name]);
  if (missing.length) throw new Error(`This does not look like a Letterboxd export. Missing: ${missing.join(', ')}.`);

  const read = (name: string) => (files[name] ? parseCsv(strFromU8(files[name])) : []).filter((r) => r.Name);
  const number = (text: string) => (text ? Number(text) : null);
  const row = (r: Record<string, string>): ExportRow => ({
    title: r.Name, year: number(r.Year), link: r['Letterboxd URI'], added: r.Date,
  });
  const viewing = (r: Record<string, string>): ExportViewing => ({
    ...row(r), date: r['Watched Date'] || null, rating: number(r.Rating), rewatch: r.Rewatch === 'Yes', review: r.Review || null,
  });
  return {
    watchlist: read('watchlist.csv').map(row),
    watched: read('watched.csv').map(row),
    ratings: read('ratings.csv').map((r) => ({ ...row(r), rating: number(r.Rating) })),
    liked: read('likes/films.csv').map(row),
    diary: read('diary.csv').map(viewing),
    reviews: read('reviews.csv').map(viewing),
  };
}
