// Questions to write about, each from a published book.
import bank from '../content/questions.json' with { type: 'json' };
import { seed } from './art.ts';
import type { Pillar } from './pack.ts';

export interface Question { id: string; text: string; pillar?: Pillar; phase: 'before' | 'after' | 'rewatch'; source: { author: string; title: string; year: number; page?: string; /** A part of the book that has no page numbers. */ part?: string; url?: string } }
export const QUESTIONS = bank as Question[];

/** The questions about any of these pillars, or without one about the whole film, in this film's own order. Those already answered on it come last. */
export function questionsFor(film: string, pillars: Pillar[], answered: string[]): Question[] {
  const place = (q: Question) => seed(`${film}/${q.id}`), done = (q: Question) => Number(answered.includes(q.text));
  return QUESTIONS.filter((q) => (q.pillar ? pillars.includes(q.pillar) : !pillars.length)).sort((a, b) => done(a) - done(b) || place(a) - place(b) || a.id.localeCompare(b.id));
}
export const placeOf = ({ source: { title, page, part } }: Question) => [title.split(':')[0], part ?? (page && `page ${page}`)].filter(Boolean).join(', ');
