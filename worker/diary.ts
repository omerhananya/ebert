// Reads a member's public Letterboxd diary feed. Letterboxd does not let web pages read it, so the Worker does.
import type { FeedEntry } from '../src/feed.ts';

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

const decode = (text: string): string => text.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|\w{2,6});/gi, (whole, code: string) => {
  if (code[0] !== '#') return ENTITIES[code.toLowerCase()] ?? whole;
  const point = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1));
  return point <= 0x10ffff ? String.fromCodePoint(point) : whole;
});

/** The words inside one tag, or null when it is missing or empty. */
function inside(item: string, tag: string): string | null {
  const from = item.indexOf(`<${tag}`), start = from < 0 ? -1 : item.indexOf('>', from) + 1, end = item.indexOf(`</${tag}>`, start);
  if (start < 1 || end < 0) return null;
  const text = item.slice(start, end).trim(), raw = /^<!\[CDATA\[([\s\S]*)\]\]>$/.exec(text);
  return (raw ? raw[1] : decode(text)).trim() || null;
}

/** Without its tags. Every "<" begins a piece, and none is kept, so nothing that is taken out can leave a tag behind. */
const untagged = (html: string) => html.split('<').map((piece, i) => (i ? piece.slice(piece.indexOf('>') + 1 || piece.length) : piece)).join('');

/** The description holds a poster, then either "Watched on ..." or the review's paragraphs. */
export function reviewText(html: string): string | null {
  const paragraphs = html
    .replace(/<br\s*\/?>/gi, '\n')
    .split(/<\/p>/i)
    .map((p) => decode(untagged(p)).trim())
    .filter((p) => p && !/^Watched on \w+day \w+ \d{1,2}, \d{4}\.$/.test(p));
  return paragraphs.join('\n\n') || null;
}

/** Entry links look like /oh16/film/dune-2021/1/. The film's own link is /film/dune-2021/. */
const LINK = /^https:\/\/letterboxd\.com\/\w+\/film\/([\w-]+)\/(?:\d+\/)?$/;
const number = (value: string | null) => (value && Number.isFinite(Number(value)) ? Number(value) : null);

export function parseDiary(xml: string): FeedEntry[] {
  if (!/<rss[\s>]/.test(xml) || !/<channel[\s>]/.test(xml)) throw new Error('This is not a Letterboxd feed');
  return xml.split('<item>').slice(1).flatMap((item): FeedEntry[] => {
    const get = (tag: string) => inside(item, tag), title = get('letterboxd:filmTitle'), id = get('guid'), link = get('link'), slug = link && LINK.exec(link)?.[1];
    if (!title || !id || !link || !slug) return []; // the feed can also hold lists
    const date = get('letterboxd:watchedDate'), logged = Date.parse(get('pubDate') ?? '');
    return [{
      id, title, link, year: number(get('letterboxd:filmYear')),
      watchedDate: date && /^\d{4}-\d\d-\d\d$/.test(date) ? date : null,
      logged: Number.isNaN(logged) ? null : new Date(logged).toISOString(),
      rating: number(get('letterboxd:memberRating')),
      liked: get('letterboxd:memberLike') === 'Yes',
      rewatch: get('letterboxd:rewatch') === 'Yes',
      review: reviewText(get('description') ?? ''),
      filmLink: `https://letterboxd.com/film/${slug}/`,
      tmdbId: number(get('tmdb:movieId')),
    }];
  });
}
