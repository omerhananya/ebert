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
  entries: FeedEntry[];
}

export const API = 'https://api.ebert-app.workers.dev';

/** What he typed as a member name: the name itself, or a link to the profile. */
export const memberName = (text: string): string | null =>
  /^(?:(?:https?:\/\/)?(?:www\.)?letterboxd\.com\/|@)?([a-z0-9_]{2,15})\/?$/.exec(text.trim().toLowerCase())?.[1] ?? null;

export async function fetchFeed(member: string): Promise<Feed> {
  const response = await fetch(`${API}/feed/${member}`);
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? 'Your diary could not be read. Try again later.');
  return response.json();
}

/** Entry links look like /oh16/film/dune-2021/1/. The film's own link is /film/dune-2021/. */
export function filmLink(entryLink: string): string | null {
  const slug = /\/film\/([^/]+)/.exec(entryLink)?.[1];
  return slug ? `https://letterboxd.com/film/${slug}/` : null;
}
