// The Guide's drawings and texts are most of the app, and the first pages do without them. So the app starts without them, and fetches them as soon as it stands.
import { fetchQuestions } from './ask.ts';
import { fetchGuide } from './lessons.ts';
import type { Pen } from './scene.ts';

const all = () => Promise.all([import('./scenes.ts'), import('./ideas.ts'), import('./acts.ts')]);
let got: Awaited<ReturnType<typeof all>> | undefined, asked: Promise<void> | undefined, failed = false;

/** Fetches them once. Where they cannot be had, their pages open with the words alone, and the next page that needs them asks again. */
const fetchDrawings = (): Promise<void> => (asked ??= all().then((them) => { got = them; }, () => { failed = true; asked = undefined; }));

let read = false, unread = false;
/** Fetches the texts once: the Guide's, and the questions over a note. */
const fetchTexts = (): Promise<void> => Promise.all([fetchGuide(), fetchQuestions()]).then(() => { read = true; unread = false; }, () => { unread = true; });
/** Whether the texts are there. A film's page does without them, but the Guide cannot. */
export const hasTexts = () => read;
/** Whether they are still on their way. */
export const lacksTexts = () => !read && !unread;

const DRAWN = /^(guide(\/|$)|tour\/guide$)/, WRITTEN = /^(guide|film|notebook)(\/|$)/;
/** Whether a page has to wait a moment, so that its picture and its words are there from the start. */
export const isWaiting = (to: string) => (!got && !failed && DRAWN.test(to)) || (lacksTexts() && WRITTEN.test(to));
/** Fetches whatever is missing. It never fails: a page opens without what cannot be had, and the next one asks again. */
export const fetchRest = (): Promise<void> => Promise.all([fetchDrawings(), fetchTexts()]).then(() => {});

export function drawScene(name: string, g: Pen, t: number, near = false) { got?.[0].drawScene(name, g, t, near); }
export function drawIdea(name: string, g: Pen, t: number) { got?.[1].drawIdea(name, g, t); }
/** How high a drawing is, and where its words stand. */
export const ideaOf = (name: string) => got?.[1].IDEAS[name];
/** The stage of the Glossary, on which each term is acted out, and the term that follows another there. */
export const stage = () => got?.[2].newStage();
export const weigh = (now: string, names: string[]) => got?.[2].weigh(now, names);
export const follower = (now: string, names: string[], past?: string[]) => got?.[2].follower(now, names, past);
