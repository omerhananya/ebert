import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EACH, EASE, EASE_COMES, EASE_GOES, GOES, LARGE, QUICK } from '../src/motion.ts';

test('no style name is defined twice, so that a new part of one page never changes another', () => {
  const css = readFileSync(new URL('../src/app.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const found = new Set<string>(), twice: string[] = [];
  let depth = 0;
  for (const line of css.split('\n')) {
    const name = depth === 0 && /^(\.[a-z][\w-]*) \{/.exec(line)?.[1];
    if (name) { if (found.has(name)) twice.push(name); found.add(name); }
    depth += line.split('{').length - line.split('}').length;
  }
  assert.ok(found.size > 100);
  assert.deepEqual(twice, []);
});

test('the styles and the code move things at the same pace', () => {
  const css = readFileSync(new URL('../src/app.css', import.meta.url), 'utf8'), says = (name: string) => new RegExp(`--${name}: ([^;]+);`).exec(css)?.[1];
  assert.deepEqual(['ease', 'ease-comes', 'ease-goes', 'quick', 'goes', 'comes', 'large'].map(says), [EASE, EASE_COMES, EASE_GOES, ...[QUICK, GOES, EACH, LARGE].map((ms) => `${ms}ms`)]);
  // No other curve anywhere.
  const root = css.replace(/--ease[\w-]*: [^;]+;/g, '');
  assert.doesNotMatch(root, /cubic-bezier|ease-(in|out)\b/);
  const from = new URL('../src/', import.meta.url);
  for (const file of readdirSync(from).filter((name) => /\.tsx?$/.test(name) && name !== 'motion.ts')) assert.doesNotMatch(readFileSync(new URL(file, from), 'utf8'), /cubic-bezier|'ease-/, file);
});
