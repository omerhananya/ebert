// Writes the JSON Schemas in schemas/. Run: npm run schemas
import { writeFileSync } from 'node:fs';

const text = { type: 'string', pattern: '\\S' };
const https = { type: 'string', pattern: '^https://[^\\s]+$' };
const id = { type: 'string', pattern: '^[a-z0-9][a-z0-9-]*$' };
const year = { type: 'integer', minimum: 1800, maximum: 2200 };
const cited = { type: 'array', items: id, minItems: 1, uniqueItems: true };
const lens = { enum: ['staging', 'camera', 'light', 'sound', 'editing', 'performance', 'design', 'context'] };
const mild = { enum: ['none', 'light'] };
const anySpoiler = { enum: ['none', 'light', 'full'] };
const letterboxd = { type: 'string', pattern: '^https://letterboxd\\.com/film/[a-z0-9-]+/$' };
const object = (required: Record<string, unknown>, optional: Record<string, unknown> = {}) => ({
  type: 'object', additionalProperties: false, required: Object.keys(required), properties: { ...required, ...optional },
});
const list = (items: unknown, minItems = 0, maxItems?: number) => ({ type: 'array', items, minItems, ...(maxItems && { maxItems }) });
const note = (spoiler: unknown) => object({ text, spoiler, sources: cited }, { quote: object({ text, source: id }) });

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
    before: list(note(mild), 5, 8),
    during: list(object({ trigger: text, notice: text, lens, spoiler: mild, sources: cited }, { timestamp: object({ at: { type: 'string', pattern: '^\\d{1,2}:\\d{2}(:\\d{2})?$' }, source: id }) }), 6, 10),
    after: list(object({ question: text, notes: list(note(anySpoiler), 1) }), 1),
    reading: list(object(
      { title: text, author: text, outlet: text, year, kind: { enum: ['interview', 'review', 'essay', 'book chapter', 'talk'] }, minutes: { type: 'integer', minimum: 1 }, spoiler: anySpoiler, url: https, covers: text, sources: cited },
      { paywalled: { type: 'boolean' } },
    ), 6, 12),
    drewOn: list(object({ title: text, year, sources: cited }, { letterboxd, tmdbId: { type: 'integer', minimum: 1 } })),
    terms: list(object({ term: text, definition: text, sources: cited })),
    leftOut: list(object({ what: text, why: text })),
  }),
};
const questions = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'Question bank',
  ...list(object({
    id, text, lens, phase: { enum: ['before', 'after', 'rewatch'] },
    source: { ...object({ author: text, title: text, year }, { page: text, url: https }), anyOf: [{ required: ['page'] }, { required: ['url'] }] },
  })),
};
for (const [name, schema] of Object.entries({ pack, questions }))
  writeFileSync(new URL(`../schemas/${name}.schema.json`, import.meta.url), JSON.stringify(schema, null, 2) + '\n');
