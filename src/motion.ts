// How long things take to change, and how, for the whole app. app.css has the same as variables, and a test compares them.
// The curves are those of IBM's Carbon design system for expressive motion. The times are steps of Material Design's scale, or Carbon's own.
// Nielsen Norman Group's advice holds them together: 100 to 400 ms, longer to come than to go, and what comes slows down as it arrives.

/** For what stays in sight: it sets off softly and comes to rest softly. */
export const EASE = 'cubic-bezier(.4, .14, .3, 1)';
/** For what comes in, or follows a finger: there at once, and slower as it arrives. */
export const EASE_COMES = 'cubic-bezier(0, 0, .3, 1)';
/** For what leaves the screen. */
export const EASE_GOES = 'cubic-bezier(.4, .14, 1, 1)';

/** A small answer to a touch, in ms. */
export const QUICK = 150;
/** What leaves. It is gone before anything comes in its place. */
export const GOES = 240;
/** What comes, or moves from one place to another. */
export const EACH = 400;
/** One film becoming another on Tonight, the only change that takes its time. */
export const LARGE = 800;
/** When the first words follow a picture there, and how long after each other they come, in the order they are read. */
export const FOLLOWS = 300, STEP = 70;
/** When the line in place `n` begins to come, counted from 0. */
export const turn = (n: number) => FOLLOWS + STEP * n;
/** Beside a picture that moves, words wait so long and then take GOES, so that they are whole as it lands. */
export const WITH = EACH - GOES;
/** On a page that a poster flies to, its lines come so long after each other. */
export const LINES = 40;
