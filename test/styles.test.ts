import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EACH, EASE, GOES, LARGE } from '../src/motion.ts';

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
  assert.deepEqual([says('ease'), says('goes'), says('comes'), says('large')], [EASE, `${GOES}ms`, `${EACH}ms`, `${LARGE}ms`]);
});
