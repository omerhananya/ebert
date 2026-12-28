// Nothing in the code may be of any type at all: what comes from outside is unknown until it has been looked at, or says what it is taken for.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../', import.meta.url);

test('no value goes without a type', () => {
  for (const folder of ['src/', 'worker/', 'scripts/', 'research/']) for (const file of readdirSync(new URL(folder, root)).filter((name) => /\.tsx?$/.test(name))) {
    const code = readFileSync(new URL(folder + file, root), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/ .*$/gm, '');
    assert.doesNotMatch(code, /(:|<|,|\||\bas)\s*any\b(?=\s*[>,;|)=[{\]])|@ts-(ignore|nocheck|expect-error)/, folder + file);
  }
});
