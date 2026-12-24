export type Spoiler = 'none' | 'light' | 'full';

export interface Source {
  id: string;
  person: string;
  role: 'filmmaker' | 'critic' | 'scholar';
  job?: string;
  outlet: string;
  year: number;
  url: string;
  access: 'first-hand' | 'second-hand';
  quotedBy?: string;
}
export interface PackNote {
  text: string;
  theme: string;
  quote?: { text: string; source: string };
  spoiler: Spoiler;
  sources: string[];
}
export interface Cue {
  trigger: string;
  notice: string;
  theme: string;
  lens: string;
  spoiler: Spoiler;
  sources: string[];
  timestamp?: { at: string; source: string };
}
export interface Reading {
  title: string;
  author: string;
  outlet: string;
  year: number;
  kind: string;
  minutes: number;
  spoiler: Spoiler;
  url: string;
  covers: string;
  paywalled?: boolean;
  sources: string[];
}
export interface Pack {
  film: { title: string; year: number; director: string; runtime: number; letterboxd: string; tmdbId: number };
  sources: Source[];
  themes: { name: string; words: string[] }[];
  before: PackNote[];
  during: Cue[];
  after: { question: string; notes: PackNote[] }[];
  reading: Reading[];
  drewOn: { title: string; year: number; letterboxd?: string; tmdbId?: number; sources: string[] }[];
  terms: { term: string; definition: string; sources: string[] }[];
}

/** The sources an item may be shown with. An item with none is not shown. */
export function sourcesFor(pack: Pack, item: { sources: string[] }): Source[] {
  return item.sources.flatMap((id) => pack.sources.find((s) => s.id === id && s.person && s.url) ?? []);
}

/** How many different people stand behind something. The same person in two places counts once, and people interviewed together count as one voice. */
export function voices(pack: Pack, ids: string[]): number {
  const heard: string[] = [];
  let count = 0;
  for (const id of new Set(ids)) {
    const names = pack.sources.find((s) => s.id === id)?.person.split(/, | and /) ?? [];
    if (names.length && !names.some((n) => heard.includes(n))) count += 1;
    heard.push(...names);
  }
  return count;
}

/** Every source that speaks to a theme, across the whole pack. */
export const themeSources = (pack: Pack, theme: string): string[] =>
  [...new Set([...pack.before, ...pack.during, ...pack.after.flatMap((group) => group.notes)].filter((item) => item.theme === theme).flatMap((item) => item.sources))];
