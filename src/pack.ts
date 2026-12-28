export const PILLARS = ['story', 'acting', 'staging', 'camera', 'sound'] as const;
export type Pillar = (typeof PILLARS)[number];
export const pillarName = (pillar: Pillar) => pillar[0].toUpperCase() + pillar.slice(1);

/** How people describe the sound of a film, sorted by the movement each kind of word gives the Sound picture. */
export const SOUND_WORDS = {
  buzz: ['buzz', 'locust', 'cicada', 'swarm', 'insect', 'drone', 'droning', 'hum ', 'humming'],
  clash: ['clash', 'discordant', 'dissonant', 'dissonance', 'atonal', 'jarring'],
  build: ['crescendo', 'swell', 'mounting', 'builds'],
  quiet: ['quiet', 'silence', 'silent', 'near-silent', 'sparse', 'featureless'],
  pulse: ['pulse', 'pulsing', 'pulsating', 'throb', 'heartbeat'],
  pluck: ['pluck', 'banjo', 'zither', 'cimbalom', 'balalaika', 'mandolin'],
  groove: ['groove', 'funk', 'jazzy'],
  voices: ['all at once', 'over one another', 'over each other', 'overlapping', 'shriek', 'babbling'],
  unscored: ['no score', 'score-free', 'no music', 'without a score'],
};
/** How people describe the acting in it, sorted by how each kind of word lays the rings of the Acting picture. */
export const ACTING_WORDS = {
  still: ['still', 'silent', 'silence', 'minimalist', 'unblinking', 'understated', 'restrained'],
  deadpan: ['deadpan', 'expressionless', 'affectless'],
  large: ['larger than life', 'over the top', 'operatic', 'theatrical', 'caricature', 'dominates the film'],
  loose: ['loose', 'improvis', 'natural', 'spontan', 'casual', 'instinct'],
  wild: ['wild', 'lunatic', 'manic', 'frenzied', 'hysterical', 'explosive'],
};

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
  quote?: { text: string; source: string };
  spoiler: Spoiler;
  sources: string[];
}
export interface Cue {
  trigger: string;
  notice: string;
  pillar: Pillar;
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
  /** Under the film's name on Tonight stands one of these, another each time the film comes round: words of people who made it. A pack kept on the phone from before has none. */
  lines?: { text: string; person: string; source: string }[];
  pillars: Record<Pillar, { title: string; notes: PackNote[]; after?: PackNote }>;
  themes: { name: string; words: string[]; links: { pillar: Pillar; text: string; spoiler: Spoiler; sources: string[] }[] }[];
  during: Cue[];
  reactions: { question: string; views: PackNote[] }[];
  anecdotes: PackNote[];
  facts: {
    frame?: { ratio: number; url: string };
    shotSeconds?: { value: number; sources: string[] };
    musicMinutes?: { value: number; sources: string[] };
    sound?: { word: keyof typeof SOUND_WORDS; sources: string[] }[];
    acting?: { word: keyof typeof ACTING_WORDS; sources: string[] }[];
  };
  reading: Reading[];
  drewOn: { title: string; year: number; letterboxd?: string; tmdbId?: number; sources: string[] }[];
  /** `said` holds the pack's own words for a term, when they are not its name. Only those then lead to it. */
  terms: { term: string; said?: string[]; definition: string; sources: string[] }[];
}

/** The sources an item may be shown with. An item with none is not shown. */
export function sourcesFor(pack: Pack, item: { sources: string[] }): Source[] {
  return item.sources.flatMap((id) => pack.sources.find((s) => s.id === id && s.person && s.url) ?? []);
}

/** What is read before the film: for each pillar the shortest of its notes that spoil nothing. */
export function primerOf(pack: Pack): { pillar: Pillar; note: PackNote }[] {
  return PILLARS.flatMap((pillar) => {
    const [note] = pack.pillars[pillar].notes.filter((n) => n.spoiler === 'none' && sourcesFor(pack, n).length).sort((a, b) => a.text.length - b.text.length);
    return note ? [{ pillar, note }] : [];
  });
}

/** How many different people stand behind something. The same person in two places counts once, and people interviewed together count as one voice. */
export function voices(pack: Pack, ids: string[]): number {
  const heard: string[] = [];
  let count = 0;
  for (const id of new Set(ids)) {
    const names = pack.sources.find((s) => s.id === id)?.person.split(/, and |, | and /) ?? [];
    if (names.length && !names.some((n) => heard.includes(n))) count += 1;
    heard.push(...names);
  }
  return count;
}

export type Term = Pack['terms'][number];
const phrasesOf = (term: Term) => [...term.said ?? [term.term]].sort((a, b) => b.length - a.length);
/**
 * Cuts a paragraph where it uses a craft term the pack explains, each term once, where it comes first. Capitals do not matter, a hyphen counts
 * as a space, and a plural counts too. A term inside a longer one is left to the longer one.
 */
export function withTerms(text: string, terms: Term[]): (string | { said: string; term: Term })[] {
  for (const term of [...terms].sort((a, b) => phrasesOf(b)[0].length - phrasesOf(a)[0].length)) {
    const named = phrasesOf(term).map((phrase) => phrase.trim().split(/[\s-]+/).map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s-]+')).join('|');
    const found = new RegExp(`(^|[^\\p{L}\\p{N}])((?:${named})(?:e?s)?)(?![\\p{L}\\p{N}])`, 'iu').exec(text);
    if (!found) continue;
    const at = found.index + found[1].length, rest = terms.filter((t) => t !== term);
    return [...withTerms(text.slice(0, at), rest), { said: found[2], term }, ...withTerms(text.slice(at + found[2].length), rest)].filter((part) => part !== '');
  }
  return [text];
}
