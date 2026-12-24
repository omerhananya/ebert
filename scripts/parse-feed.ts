import { XMLParser } from 'fast-xml-parser';
import { filmLink, type FeedEntry } from '../src/feed.ts';

const parser = new XMLParser({
  parseTagValue: false,
  ignoreAttributes: true,
  isArray: (name) => name === 'item',
});

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decode(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, code: string) => {
    if (code[0] !== '#') return ENTITIES[code.toLowerCase()] ?? whole;
    const point = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return point <= 0x10ffff ? String.fromCodePoint(point) : whole;
  });
}

/** The description holds a poster, then either "Watched on ..." or the review's paragraphs. */
export function reviewText(html: string): string | null {
  const paragraphs = html
    .replace(/<br\s*\/?>/gi, '\n')
    .split(/<\/p>/i)
    .map((p) => decode(p.replace(/<[^>]*>/g, '')).trim())
    .filter((p) => p && !/^Watched on \w+day \w+ \d{1,2}, \d{4}\.$/.test(p));
  return paragraphs.join('\n\n') || null;
}

const number = (value: string | undefined) => (value ? Number(value) : null);

export function parseFeed(xml: string): FeedEntry[] {
  const channel = parser.parse(xml)?.rss?.channel;
  if (channel === undefined) throw new Error('This is not a Letterboxd feed: no channel found');
  return (channel.item ?? []) // an empty channel parses to ''
    .filter((item: any) => item['letterboxd:filmTitle']) // the feed can also hold lists
    .map((item: any): FeedEntry => ({
      id: item.guid,
      title: decode(item['letterboxd:filmTitle']),
      year: number(item['letterboxd:filmYear']),
      watchedDate: item['letterboxd:watchedDate'] || null,
      rating: number(item['letterboxd:memberRating']),
      liked: item['letterboxd:memberLike'] === 'Yes',
      rewatch: item['letterboxd:rewatch'] === 'Yes',
      review: reviewText(item.description ?? ''),
      link: item.link,
      filmLink: filmLink(item.link),
      tmdbId: number(item['tmdb:movieId']),
    }));
}
