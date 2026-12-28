import assert from 'node:assert/strict';
import { test } from 'node:test';
import { above, plan, up } from '../src/way.ts';
import { fetchGuide } from '../src/lessons.ts';

await fetchGuide(); // a chapter lies under its part

const walk = (...to: string[]) => to.reduce<string[]>((path, next) => plan(path, next).path, []);

test('back goes from a page to its film to the tab, however he moved sideways', () => {
  const path = walk('films', 'film/heat', 'film/heat/story', 'film/heat/sound', 'film/heat/theme-1');
  assert.deepEqual(path, ['films', 'film/heat', 'film/heat/theme-1']);
  assert.equal(up(path), 'film/heat');
  assert.equal(up(walk('films', 'film/heat')), 'films');
});

test('a film opened from Tonight goes back to Tonight', () => {
  const path = walk('', 'film/heat', 'film/heat/story');
  assert.equal(up(path), 'film/heat');
  assert.equal(up(path.slice(0, 2)), '');
});

test('changing tabs never makes the path longer', () => {
  assert.deepEqual(walk('', 'films', '', 'films'), ['films']);
  assert.deepEqual(plan(['', 'film/heat', 'film/heat/story'], 'films'), { back: 2, add: false, path: ['films'] });
});

test('another film leads back to the very page it was opened from, and on from there', () => {
  let path = walk('', 'film/heat', 'film/heat/person-638-acting', 'film/ran', 'film/ran/camera', 'film/ran/person-5-camera', 'film/dune');
  assert.deepEqual(path, ['', 'film/heat', 'film/heat/person-638-acting', 'film/ran', 'film/ran/camera', 'film/ran/person-5-camera', 'film/dune']);
  const seen = [];
  while (path.length > 1) { const to = up(path), then = plan(path, to); assert.equal(then.back, 1); path = then.path; seen.push(path.at(-1)); }
  assert.deepEqual(seen, ['film/ran/person-5-camera', 'film/ran/camera', 'film/ran', 'film/heat/person-638-acting', 'film/heat', '']);
});

test('a page of another film goes back to where it was opened, also after moving sideways there', () => {
  const path = walk('films', 'film/heat', 'film/heat/theme-1', 'film/ran/theme-2', 'film/ran/theme-1');
  assert.deepEqual(path, ['films', 'film/heat', 'film/heat/theme-1', 'film/ran/theme-1']);
  assert.equal(up(path), 'film/heat/theme-1');
});

test('a film met again on the way is one more step, and a tab ends the way', () => {
  const path = walk('', 'film/heat', 'film/heat/person-1', 'film/ran', 'film/ran/person-1', 'film/heat');
  assert.equal(path.length, 6);
  assert.equal(up(path), 'film/ran/person-1');
  assert.deepEqual(walk(...path, 'notebook'), ['notebook']);
});

test('a chapter opened from a film leads back to it, and a film named there leads back to the chapter', () => {
  const path = walk('films', 'film/heat', 'film/heat/camera', 'guide/close-up/heat/camera', 'film/ran');
  assert.equal(up(path), 'guide/close-up/heat/camera');
  assert.equal(up(plan(path, up(path)).path), 'film/heat/camera');
});

test('a chapter opened from a term leads back to the very page the term was on', () => {
  const glossary = [...walk('guide', 'guide/glossary')], opened = plan(glossary, 'guide/suspense', true).path;
  assert.equal(up(opened), 'guide/glossary');
  // Moving along the bar changes nothing about that.
  assert.equal(up(plan(opened, 'guide/time').path), 'guide/glossary');
  assert.deepEqual(plan(opened, 'guide/glossary'), { back: 1, add: false, path: glossary });
  // From chapter to chapter, one after the other, and then to the part they began in.
  let path = plan(plan(walk('guide', 'guide/telling', 'guide/suspense'), 'guide/cut', true).path, 'guide/close-up', true).path;
  const seen = [];
  while (path.length > 1) { const then = plan(path, up(path)); assert.equal(then.back, 1); path = then.path; seen.push(path.at(-1)); }
  assert.deepEqual(seen, ['guide/cut', 'guide/suspense', 'guide/telling', 'guide']);
  // The same for one that a film led to.
  const film = plan(walk('films', 'film/heat', 'film/heat/camera', 'guide/close-up/heat/camera'), 'guide/cut/heat/camera', true).path;
  assert.equal(up(film), 'guide/close-up/heat/camera');
  // Without a term in between, a chapter leads back to its part.
  assert.equal(up(walk('guide', 'guide/telling', 'guide/suspense', 'guide/time')), 'guide/telling');
});

test('someone found in the search goes back to it, and one of their films goes back to them', () => {
  const path = walk('films', 'person/1158', 'film/heat', 'film/heat/camera');
  assert.deepEqual(path, ['films', 'person/1158', 'film/heat', 'film/heat/camera']);
  const seen = [];
  for (let at = path; at.length > 1;) { at = plan(at, up(at)).path; seen.push(at.at(-1)); }
  assert.deepEqual(seen, ['film/heat', 'person/1158', 'films']);
  assert.deepEqual(above('person/1158'), ['films']);
});

test('watching from Tonight ends on the film, one step from Tonight', () => {
  const path = walk('', 'film/heat/before', 'film/heat/watch', 'film/heat/finished', 'film/heat/moments', 'film/heat');
  assert.deepEqual(path, ['', 'film/heat']);
});

test('a page that nothing led to goes back to the one over it', () => {
  assert.equal(up(['film/heat/watch']), 'film/heat');
  assert.equal(up(['', 'film/heat/watch']), '');
  assert.deepEqual(above('settings/pictures'), ['settings']);
  assert.deepEqual(walk('', 'tour/ebert', 'tour/films', 'tour/guide'), ['', 'tour/guide']);
  assert.equal(up(['', 'tour/guide']), '');
  assert.equal(up(['settings', 'tour/guide']), 'settings');
  assert.deepEqual(above('film/heat/write-camera'), ['films', 'film/heat', 'film/heat/camera']);
  assert.equal(up(['settings', 'settings/pictures']), 'settings');
});

test('writing leads back to the notes, and the Notebook is a tab', () => {
  assert.equal(up(walk('films', 'film/heat', 'film/heat/notes', 'film/heat/write')), 'film/heat/notes');
  assert.equal(up(walk('films', 'film/heat', 'film/heat/reading', 'film/heat/line-2')), 'film/heat/reading');
  assert.equal(up(walk('notebook', 'film/heat/notes', 'film/heat')), 'notebook');
  assert.deepEqual(walk('films', 'film/heat', 'notebook'), ['notebook']);
});

test('someone who made the film goes back to the page that named them, and one of their films goes back to them', () => {
  const path = walk('films', 'film/heat', 'film/heat/camera', 'film/heat/person-638-directing');
  assert.equal(up(path), 'film/heat/camera');
  assert.deepEqual(plan(path, 'film/ran').path, ['films', 'film/heat', 'film/heat/camera', 'film/heat/person-638-directing', 'film/ran']);
});

test('back takes the last page off, wherever it was opened from', () => {
  const film = 'film/heat';
  for (const way of [
    ['notebook', `${film}/edit-1`], ['notebook', `${film}/notes`], ['notebook', film], ['notebook', 'guide/suspense'], ['', `${film}/watch`],
    ['films', film, `${film}/camera`, `${film}/person-1-camera`], ['films', film, `${film}/lineage`, `${film}/person-1-directing`, 'film/ran'],
    ['films', film, `${film}/camera`, `${film}/edit-1`], ['films', film, `${film}/reading`, `${film}/edit-1`], ['', `${film}/moments`, `${film}/edit-1`],
    ['guide', 'guide/looking', 'guide/close-up', `${film}/edit-1`], ['guide', 'guide/looking', 'guide/close-up', film, `${film}/camera`],
  ]) {
    let path = walk(...way);
    assert.deepEqual(path, way);
    for (const before of way.slice(0, -1).reverse()) { const then = plan(path, up(path)); assert.equal(then.back, 1); path = then.path; assert.equal(path.at(-1), before); }
    assert.deepEqual(walk(...way, 'settings'), ['settings']); // one of the five pages in the bar begins anew
  }
});
