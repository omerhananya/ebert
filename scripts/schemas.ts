// Writes the JSON Schemas in schemas/. Run: npm run schemas
import { writeFileSync } from 'node:fs';
import { TOPICS } from '../src/lessons.ts';
import { ACTING_WORDS, PILLARS, SOUND_WORDS } from '../src/pack.ts';

const text = { type: 'string', pattern: '\\S' };
/** Stands on one line of a phone. */
const oneLine = { type: 'string', pattern: '^\\S.{0,28}\\S$' };
const https = { type: 'string', pattern: '^https://[^\\s]+$' };
const id = { type: 'string', pattern: '^[a-z0-9][a-z0-9-]*$' };
const year = { type: 'integer', minimum: 1800, maximum: 2200 };
const cited = { type: 'array', items: id, minItems: 1, uniqueItems: true };
const pillar = { enum: PILLARS };
const mild = { enum: ['none', 'light'] };
const anySpoiler = { enum: ['none', 'light', 'full'] };
const letterboxd = { type: 'string', pattern: '^https://letterboxd\\.com/film/[a-z0-9-]+/$' };
const object = (required: Record<string, unknown>, optional: Record<string, unknown> = {}) => ({
  type: 'object', additionalProperties: false, required: Object.keys(required), properties: { ...required, ...optional },
});
const list = (items: unknown, minItems = 0, maxItems?: number) => ({ type: 'array', items, minItems, ...(maxItems && { maxItems }) });
const note = (spoiler: unknown) => object({ text, spoiler, sources: cited }, { quote: object({ text, source: id }) });
const page = object({ title: oneLine, notes: list(note(mild), 2, 3) }, { after: note(anySpoiler) });

const pack = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'Film pack',
  ...object({
    film: object({ title: text, year, director: text, runtime: { type: 'integer', minimum: 1 }, letterboxd, tmdbId: { type: 'integer', minimum: 1 } }),
    sources: list({
      ...object(
        { id, person: text, role: { enum: ['filmmaker', 'critic', 'scholar'] }, outlet: text, year, url: https, access: { enum: ['first-hand', 'second-hand'] } },
        { job: text, quotedBy: text },
      ),
      if: { properties: { access: { const: 'second-hand' } } },
      then: { required: ['quotedBy'] },
    }, 1),
    lines: list(object({ text, person: text, source: id }), 3, 6),
    pillars: object(Object.fromEntries(PILLARS.map((p) => [p, page]))),
    // Words are what a source has to contain to count as talking about the theme.
    themes: list(object({
      name: { type: 'string', pattern: '^[A-Z][A-Za-z-]{1,19}$' }, // one word
      words: { ...list(text, 1, 8), uniqueItems: true },
      links: list(object({ pillar, text, spoiler: anySpoiler, sources: cited }), 3, 5),
    }), 2, 3),
    during: list(object({ trigger: oneLine, notice: text, pillar, spoiler: mild, sources: cited }, { timestamp: object({ at: { type: 'string', pattern: '^\\d{1,2}:\\d{2}(:\\d{2})?$' }, source: id }) }), 4, 6),
    reactions: list(object({ question: oneLine, views: list(note(anySpoiler), 2, 4) }), 1, 3),
    anecdotes: list(note(anySpoiler), 2, 4),
    // What the pictures are drawn from. Anything not published is left out.
    facts: object({}, {
      frame: object({ ratio: { type: 'number', minimum: 1, maximum: 4 }, url: https }),
      shotSeconds: object({ value: { type: 'number', exclusiveMinimum: 0 }, sources: cited }),
      musicMinutes: object({ value: { type: 'number', minimum: 0 }, sources: cited }),
      sound: list(object({ word: { enum: Object.keys(SOUND_WORDS) }, sources: cited }), 0, 4),
      acting: list(object({ word: { enum: Object.keys(ACTING_WORDS) }, sources: cited }), 0, 2),
    }),
    reading: list(object(
      { title: text, author: text, outlet: text, year, kind: { enum: ['interview', 'review', 'essay', 'book chapter', 'talk'] }, minutes: { type: 'integer', minimum: 1 }, spoiler: anySpoiler, url: https, covers: text, sources: cited },
      { paywalled: { type: 'boolean' } },
    ), 3, 5),
    drewOn: list(object({ title: text, year, sources: cited }, { letterboxd, tmdbId: { type: 'integer', minimum: 1 } })),
    terms: list(object({ term: text, definition: text, sources: cited }, { said: list(text, 1) })),
    leftOut: list(object({ what: text, why: text })),
  }),
};
const questions = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'Question bank',
  ...list(object({
    id, text, phase: { enum: ['before', 'after', 'rewatch'] },
    source: { ...object({ author: text, title: text, year }, { page: text, part: text, url: https }), anyOf: [{ required: ['page'] }, { required: ['part'] }, { required: ['url'] }] },
  }, { pillar })), // without a pillar it is about the whole film
};
const told = object({ name: text, text: list(text, 1) }), shown = { title: text, year, tmdbId: { type: 'integer', minimum: 1 } };
const guide = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'The Guide',
  ...object({
    sources: list(object({ id, person: text, title: text, year }, { url: https }), 1),
    parts: list(object({ id, name: text, idea: oneLine, chapters: cited }), 1),
    chapters: list(object({ id, name: text, ask: oneLine, source: id, at: text, words: { ...list(text, 1), uniqueItems: true }, is: list(text, 1), does: text, drawing: object({ by: { enum: ['is', 'does', 'more'] } }, { says: list(text, 1) }) }, {
      when: text, pillar, ways: object({ each: list(object({ name: text, text }), 2) }, { film: object(shown) }),
      more: list(object({ name: text, text: list(text, 1) }, { spoils: object(shown) }), 1), films: list(object({ ...shown, text }), 1), after: told,
    }), 1),
    terms: list(object({ term: text, text, source: id, at: text, topic: { enum: TOPICS } }), 1),
  }),
};
for (const [name, schema] of Object.entries({ pack, questions, guide }))
  writeFileSync(new URL(`../schemas/${name}.schema.json`, import.meta.url), JSON.stringify(schema, null, 2) + '\n');
