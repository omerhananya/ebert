export interface FeedEntry {
  id: string;
  title: string;
  year: number | null;
  watchedDate: string | null;
  rating: number | null;
  liked: boolean;
  rewatch: boolean;
  review: string | null;
  /** The diary entry on Letterboxd. */
  link: string;
  /** The film's own page, used to match films. */
  filmLink: string | null;
  tmdbId: number | null;
}

export interface Feed {
  /** When the entries last changed, not when they were last checked. */
  changedAt: string;
  entries: FeedEntry[];
}

/** Entry links look like /oh16/film/dune-2021/1/. The film's own link is /film/dune-2021/. */
export function filmLink(entryLink: string): string | null {
  const slug = /\/film\/([^/]+)/.exec(entryLink)?.[1];
  return slug ? `https://letterboxd.com/film/${slug}/` : null;
}
