// The Guide's drawings are a fifth of the app, and only the Guide and one page of the tour show them. So the app starts without them, and fetches them as soon as it stands.
import type { Pen } from './scene.ts';

const all = () => Promise.all([import('./scenes.ts'), import('./ideas.ts'), import('./acts.ts')]);
let got: Awaited<ReturnType<typeof all>> | undefined, asked: Promise<void> | undefined, failed = false;

/** Fetches them once. Where they cannot be had, their pages open with the words alone, and the next page that needs them asks again. */
export const fetchDrawings = (): Promise<void> => (asked ??= all().then((them) => { got = them; }, () => { failed = true; asked = undefined; }));

/** Whether a page has to wait a moment, so that its picture is there from the start. */
export const isWaiting = (to: string) => !got && !failed && /^(guide(\/|$)|tour\/guide$)/.test(to);

export function drawScene(name: string, g: Pen, t: number, near = false) { got?.[0].drawScene(name, g, t, near); }
export function drawIdea(name: string, g: Pen, t: number) { got?.[1].drawIdea(name, g, t); }
/** How high a drawing is, and where its words stand. */
export const ideaOf = (name: string) => got?.[1].IDEAS[name];
/** The stage of the page of terms, on which each is acted out. */
export const stage = () => got?.[2].newStage();
