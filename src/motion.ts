// How long things take to change, for the whole app. What app.css needs of it is given there as variables of the same names, and a test compares them.

/** One curve: it sets off softly and comes to rest softly. */
export const EASE = 'cubic-bezier(.37, 0, .3, 1)';
/** What leaves, in ms. It is gone before anything comes in its place. */
export const GOES = 240;
/** A line of words, or a colour. */
export const EACH = 420;
/** A picture as large as the screen, and whatever changes along with it. */
export const LARGE = 800;
/** When the first words follow a picture, and how long after each other they come, in the order they are read. */
export const FOLLOWS = 300, STEP = 70;
/** When the line in place `n` begins to come, counted from 0. */
export const turn = (n: number) => FOLLOWS + STEP * n;
