import assert from 'node:assert/strict';
import { test } from 'node:test';
import { above, plan, up } from '../src/way.ts';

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

test('another film takes the place of the one it was opened from', () => {
  assert.deepEqual(walk('films', 'film/heat', 'film/heat/story', 'film/ran'), ['films', 'film/ran']);
});

test('watching from Tonight ends on the film, one step from Tonight', () => {
  const path = walk('', 'film/heat/watch', 'film/heat/finished', 'film/heat/stayed', 'film/heat');
  assert.deepEqual(path, ['', 'film/heat']);
});

test('a page over a missing film still leads to it', () => {
  assert.equal(up(['', 'film/heat/watch']), 'film/heat');
  assert.deepEqual(above('film/heat/pair-1'), ['films', 'film/heat', 'film/heat/lineage']);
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
  assert.equal(up(['notebook', 'film/heat/edit-1']), 'film/heat/notes');
  assert.equal(up(walk('notebook', 'film/heat/notes', 'film/heat')), 'notebook');
  assert.deepEqual(walk('films', 'film/heat', 'notebook'), ['notebook']);
});

test('someone who made the film goes back to the film, and one of their films takes its place', () => {
  const path = walk('films', 'film/heat', 'film/heat/camera', 'film/heat/person-638-directing');
  assert.equal(up(path), 'film/heat');
  assert.deepEqual(plan(path, 'film/ran').path, ['films', 'film/ran']);
});
