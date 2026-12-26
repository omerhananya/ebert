// What a touch on the five beads of a score means. `along` is how far across the ribbon it is, from 0 to 1.

/** The score after a touch: the bead whole, then half of it, then none at all. */
export function tapped(score: number, along: number): number {
  const whole = Math.min(5, Math.max(1, Math.floor(along * 5) + 1));
  return score === whole ? whole - 0.5 : score === whole - 0.5 ? 0 : whole;
}
/** The score under a finger that slides. At the very start there is none. */
export const slidTo = (along: number): number => (along < 0.02 ? 0 : Math.min(5, Math.max(0.5, Math.round((along * 5 + 0.5) * 2) / 2)));
