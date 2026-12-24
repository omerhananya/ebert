// The text of a pack request issue, written by the Worker or GitHub's form and read by the research workflow.
export const REPO = 'omerhananya/ebert';

export interface PackRequest { title: string; year: number; /** Null until Letterboxd is asked which film the TMDB id is. */ slug: string | null; tmdbId: number | null }

/** The same shape GitHub gives an answered issue form. */
export const writeRequest = (film: string, link: string, tmdbId: number | null, member: string | null) =>
  [['Film', film], ['Letterboxd link', link], ['TMDB id', tmdbId], ['Requested by', member && `[${member}](https://letterboxd.com/${member}/) on Letterboxd, as entered in Ebert`]]
    .map(([label, answer]) => `### ${label}\n\n${answer || '_No response_'}`).join('\n\n');

/** Its text comes from strangers, so only values of the expected shape get through. */
export function readRequest(body: string): PackRequest {
  const answers = new Map(body.replaceAll('\r', '').split(/^### /m).slice(1).map((part) => {
    const [label, ...rest] = part.split('\n');
    const answer = rest.join('\n').trim();
    return [label.trim(), answer === '_No response_' ? '' : answer];
  }));
  const film = answers.get('Film')?.match(/^([^\n`<>{}$\\@]{1,150}?) \((\d{4})\)$/);
  if (!film || /\/\/|www\./i.test(film[1])) throw new Error('Film should be a title and year, such as There Will Be Blood (2007).');
  const link = answers.get('Letterboxd link')?.match(/^https:\/\/letterboxd\.com\/(?:film\/([a-z0-9-]{1,120})|tmdb\/(\d{1,9}))\/?$/);
  if (!link) throw new Error('The Letterboxd link should be the film\'s own page, such as https://letterboxd.com/film/there-will-be-blood/.');
  const tmdb = answers.get('TMDB id') ?? '';
  if (!/^\d{0,9}$/.test(tmdb)) throw new Error('The TMDB id should be a number.');
  return { title: film[1], year: Number(film[2]), slug: link[1] ?? null, tmdbId: Number(link[2] ?? tmdb) || null };
}

export const sameFilm = (a: PackRequest, b: PackRequest) =>
  (a.slug !== null && a.slug === b.slug) || (a.tmdbId !== null && a.tmdbId === b.tmdbId);
