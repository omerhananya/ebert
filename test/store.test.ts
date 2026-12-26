// What is written has to reach the phone, whatever else happens.
import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from '../src/db.ts';
import type { Library } from '../src/library.ts';

const at = '2026-12-26T00:00:00.000Z', note = (id: string) => ({ id, filmId: 'heat-1995', text: id, createdAt: at, updatedAt: at });
const film = { id: 'heat-1995', title: 'Heat', year: 1995, filmLink: null, tmdbId: null, shortLink: null, seen: true, markedWatched: null, rating: null };
// Node would wait for ever for word from another tab.
const Channel = globalThis.BroadcastChannel;
globalThis.BroadcastChannel = class extends Channel { constructor(name: string) { super(name); (this as unknown as { unref(): void }).unref(); } };
type Tab = typeof import('../src/store.ts');
let opened = 0;
/** Ebert in a tab of its own: the same storage, and a memory of its own. */
const tab = async (): Promise<Tab> => { const own = await import(`../src/store.ts?tab=${opened++}`) as Tab; await own.start(); return own; };
const saved = async (): Promise<Library> => (await load(['library'])).library;
const texts = (library: Library) => library.notes.map((n) => n.text).sort();
/** Everything the phone is asked to keep is refused while `work` runs. */
async function full(work: () => Promise<void>) {
  const { put } = IDBObjectStore.prototype;
  IDBObjectStore.prototype.put = () => { throw new DOMException('full', 'QuotaExceededError'); };
  try { await work(); } finally { IDBObjectStore.prototype.put = put; }
}
const a = await tab(), b = await tab();
await a.setLibrary((l) => ({ ...l, films: [film] }));

test('two tabs: neither loses what the other wrote', async () => {
  await a.edit((l) => { l.notes.push(note('from a')); });
  await b.edit((l) => { l.notes.push(note('from b')); });
  await Promise.all([a.edit((l) => { l.notes.push(note('a again')); }), b.draft((u) => { u.x = 'half'; }), a.draft((u) => { u.y = 'other half'; }), b.edit((l) => { l.notes.push(note('b again')); })]);
  const now = await saved();
  assert.deepEqual(texts(now), ['a again', 'b again', 'from a', 'from b']);
  assert.deepEqual(now.unsaved, { x: 'half', y: 'other half' });
});

test('many changes at once are each kept once', async () => {
  const before = (await saved()).notes.length;
  assert.deepEqual(await Promise.all(Array.from({ length: 20 }, (_, i) => a.edit((l) => { l.notes.push(note(`many ${i}`)); }))), Array(20).fill(true));
  assert.equal((await saved()).notes.length, before + 20);
});

test('a save that fails says so and puts the words back', async () => {
  await a.draft((u) => { u.z = 'a thought'; });
  const before = texts(a.state.library);
  await full(async () => {
    assert.equal(await a.draft((u) => { u.z = 'a longer thought'; }), false);
    assert.equal(await a.edit((l) => { l.notes.push(note(l.unsaved.z)); delete l.unsaved.z; }), false);
    assert.equal(a.state.library.unsaved.z, 'a longer thought');
    assert.deepEqual(texts(a.state.library), before);
    assert.match(a.state.problem!, /could not be saved/);
  });
  // Once there is room again, everything goes through and the warning is gone.
  assert.equal(await a.edit((l) => { l.notes.push(note(l.unsaved.z)); delete l.unsaved.z; }), true);
  assert.equal(a.state.problem, null);
  assert.ok(texts(await saved()).includes('a longer thought') && !('z' in (await saved()).unsaved));
});

test('a dropped connection is opened again', async () => {
  const { transaction } = IDBDatabase.prototype;
  let failed = false;
  IDBDatabase.prototype.transaction = function (...all) { if (!failed) { failed = true; throw new DOMException('lost', 'InvalidStateError'); } return transaction.apply(this, all as never); };
  try { assert.equal(await a.edit((l) => { l.notes.push(note('after')); }), true); } finally { IDBDatabase.prototype.transaction = transaction; }
  assert.ok(texts(await saved()).includes('after'));
});

test('another tab catches up when it is looked at', async () => {
  await a.edit((l) => { l.notes.push(note('newest')); });
  await b.refresh();
  await new Promise((done) => setTimeout(done, 20));
  assert.ok(texts(b.state.library).includes('newest'));
});
