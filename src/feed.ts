import { API } from './api.ts';

export interface FeedEntry {
  id: string;
  title: string;
  year: number | null;
  watchedDate: string | null;
  /** The moment it was logged. */
  logged?: string | null;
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

/** What was typed as a member name: the name itself, or a link to the profile. */
export const memberName = (text: string): string | null =>
  /^(?:(?:https?:\/\/)?(?:www\.)?letterboxd\.com\/|@)?([a-z0-9_]{2,15})\/?$/.exec(text.trim().toLowerCase())?.[1] ?? null;

export async function readDiary(member: string): Promise<FeedEntry[]> {
  const response = await fetch(`${API}/diary/${member}`);
  const answer = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(answer?.entries)) throw new Error(answer?.error ?? 'Your diary could not be read. Try again later.');
  return answer.entries;
}
