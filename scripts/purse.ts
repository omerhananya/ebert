// What a pack may cost, all stages together. A stage gets what is left, less what the stages after it need.
/** US dollars for one pack, whatever happens. */
export const MOST = 10;
/** A run stops only after the answer that went over its limit, so a little is held back for that. */
const SLACK = 0.4;
/** What has to be left when a stage begins, for those after it. */
const AFTER = { gather: 6, author: 3.4, review: 1.2, repair: 0.4, again: 0 } as const;
export type Stage = keyof typeof AFTER;

export function limitFor(stage: Stage, spent: number, most = MOST): number {
  const left = Math.floor((most - SLACK - spent - AFTER[stage] * (most / MOST)) * 100) / 100;
  if (left < 0.2) throw new Error(`Only $${Math.max(0, most - spent).toFixed(2)} of the $${most} for this pack is left.`);
  return left;
}

/** The smaller one gathers, and code counts whether there is enough. Whoever writes sees only the passages: carrying every opened page through every turn cost more than all the rest. */
export const MODEL: Record<Stage, string> = { gather: 'claude-sonnet-5-6', author: 'claude-opus-5-6', review: 'claude-opus-5-6', repair: 'claude-sonnet-5-6', again: 'claude-opus-5-6' };

/** US dollars for a million tokens: read, written to the cache, read from it, and answered. https://platform.claude.com/docs/en/about-claude/pricing */
const PRICE: Record<string, [number, number, number, number]> = { 'claude-opus-5-6': [4, 5, 0.2, 20], 'claude-sonnet-5-6': [2, 2.5, 0.1, 10] };
export interface Usage { input_tokens?: number; cache_creation_input_tokens?: number | null; cache_read_input_tokens?: number | null; output_tokens?: number }
/** About what one answer cost. The run itself keeps the exact sum, and tells it only at the end. */
export const costOf = (model: string, u: Usage, letters = 0) => {
  const [read, write, again, out] = PRICE[model] ?? PRICE['claude-opus-5-6'];
  return ((u.input_tokens ?? 0) * read + (u.cache_creation_input_tokens ?? 0) * write + (u.cache_read_input_tokens ?? 0) * again + Math.max(u.output_tokens ?? 0, letters / 3) * out) / 1e6;
};
