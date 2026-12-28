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
  // It is read again in the background, which takes longer on a busy machine.
  for (let i = 0; i < 100 && !texts(b.state.library).includes('newest'); i++) await new Promise((done) => setTimeout(done, 20));
  assert.ok(texts(b.state.library).includes('newest'));
});

test('one pack that cannot be read holds up no other', async () => {
  const index = (hash: string) => ['a', 'b'].map((slug) => ({ slug, hash })), read = (broken: string) => async (slug: string) => { if (slug === broken) throw new Error('500'); return {} as never; };
  const names = (files: { slug: string; hash: string }[]) => files.map((f) => f.slug + f.hash);
  const first = await a.gatherPacks(index('1'), [], read('b')), then = await a.gatherPacks(index('1'), first, read(''));
  assert.deepEqual([names(first), names(then)], [['a1'], ['a1', 'b1']]);
  assert.deepEqual(names(await a.gatherPacks(index('2'), then, read('a'))), ['a1', 'b2']); // the older version stays until the new one can be read
});

test('a film entered twice is one when the app is next opened, and is saved so', async () => {
  await a.setLibrary((l) => ({ ...l, films: [{ ...film, shortLink: 'https://boxd.it/h', tmdbId: 949 }, { ...film, id: 'heat-1996', year: 1996, seen: false, filmLink: 'https://letterboxd.com/film/heat-1995/', tmdbId: 949 }], notes: [note('kept')].map((n) => ({ ...n, filmId: 'heat-1996' })) }));
  const c = await tab();
  await c.edit(() => {});
  const now = await saved();
  assert.deepEqual(now.films.filter((f) => f.title === 'Heat').map((f) => f.id), ['heat-1995']);
  assert.equal(now.notes[0].filmId, 'heat-1995');
});

/** The Worker's answers, for as long as `work` runs. */
async function answering(answer: (link: string, how?: RequestInit) => Response, work: () => Promise<void>) {
  const { fetch } = globalThis;
  globalThis.fetch = (async (link: string, how?: RequestInit) => answer(link, how)) as typeof globalThis.fetch;
  try { await work(); } finally { globalThis.fetch = fetch; }
}
const entry = { id: 'letterboxd-1', title: 'Ran', year: 1985, watchedDate: '2026-12-20', rating: 4.5, liked: false, rewatch: false, review: null, link: 'https://letterboxd.com/x/film/ran/', filmLink: 'https://letterboxd.com/film/ran/', tmdbId: 11645 };

test('a diary is followed only once it could be read, and its name stays until it is taken away', async () => {
  await answering(() => Response.json({ error: 'Letterboxd has no member by that name.' }, { status: 404 }), async () => { await assert.rejects(a.follow('nobody'), /no member/); });
  assert.equal(a.state.member, '');
  await answering(() => Response.json({ entries: [entry] }), async () => { assert.equal(await a.follow('someone'), true); });
  assert.ok((await saved()).viewings.some((v) => v.feedId === 'letterboxd-1' && v.rating === 4.5));
  const again = await tab();
  assert.equal(again.state.member, 'someone');
  await answering(() => Response.json({ entries: [entry] }), async () => { await again.refresh(); });
  assert.equal((await saved()).viewings.filter((v) => v.feedId === 'letterboxd-1').length, 1); // read twice, there once
  await again.forgetMember();
  assert.equal((await tab()).state.member, '');
  assert.ok((await saved()).viewings.length); // what it brought stays
});

test('a request that went out is remembered, and one that did not says why', async () => {
  const heat = a.state.library.films[0];
  await answering(() => Response.json({ error: 'TMDB does not know this film, so nobody could look it up.' }, { status: 400 }), async () => { await assert.rejects(a.requestPack(heat, 'https://letterboxd.com/film/heat/', null), /does not know/); });
  await answering(() => new Response('<html>', { status: 502 }), async () => { await assert.rejects(a.requestPack(heat, '', null), /could not be sent/); });
  assert.equal(a.state.requested[heat.id], undefined);
  let sent: Record<string, unknown> = {};
  await answering((_link, how) => { sent = JSON.parse(String(how?.body)); return Response.json({ url: 'https://github.com/x/1' }); }, async () => { await a.requestPack(heat, 'https://letterboxd.com/film/heat/', 'someone'); });
  assert.deepEqual([sent.title, sent.year, sent.member], ['Heat', heat.year, 'someone']);
  assert.equal((await tab()).state.requested[heat.id], 'https://github.com/x/1');
});

test('the order of a list and whether pictures move are found again', async () => {
  await a.setSort('watched', 'title');
  await a.setMotion(false);
  const { state } = await tab();
  assert.deepEqual([state.sorted.watched, state.motion], ['title', false]);
});

test('Tonight counts a visit when someone comes back, and not under a finger', async () => {
  const one = await tab(), films = one.state.library.films.slice(0, 1), id = films[0].id;
  one.offer(films);
  assert.equal(one.state.turns[id], undefined);
  one.comeBack();
  assert.deepEqual([one.state.turns[id], one.state.visit], [1, 1]);
  await new Promise((done) => setTimeout(done, 20));
  assert.equal((await tab()).state.turns[id], 1);
  await one.edit((l) => { l.pinned = id; });
  await one.passOver(films[0]);
  assert.equal(one.state.library.pinned, null);
  assert.ok(one.state.passed.has(id));
});

test('the first visit is known by there being nothing on the phone', async () => {
  assert.equal((await tab()).state.first, false);
  await new Promise<void>((done) => { const asked = indexedDB.open('ebert', 1); asked.onsuccess = () => { const all = asked.result.transaction('kv', 'readwrite'); all.objectStore('kv').clear(); all.oncomplete = () => { asked.result.close(); done(); }; }; });
  assert.equal((await tab()).state.first, true);
});
