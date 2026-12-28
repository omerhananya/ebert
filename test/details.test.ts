// What is gathered about films and people: asked for once, kept each by itself, and never in front of the reader.
import type { Look } from '../src/art.ts';
import type { Person } from '../src/people.ts';
import type { Meta } from '../src/tmdb.ts';
import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { after, beforeEach, test } from 'node:test';
import { load, loadEach, one, save } from '../src/db.ts';
import type { Film } from '../src/library.ts';

const Channel = globalThis.BroadcastChannel;
globalThis.BroadcastChannel = class extends Channel { constructor(name: string) { super(name); (this as unknown as { unref(): void }).unref(); } };
const fake = (values: Record<string, unknown>) => { for (const [name, value] of Object.entries(values)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true }); };

/** The Worker, as a list of what it knows. `asked` is everything it was asked for, and `fail` leaves it out of reach. */
let asked: string[] = [], fail = false, broken = new Set<string>();
const crew = [{ name: 'Michael Mann', job: 'Director' }];
const FILMS: Record<string, object> = {
  Heat: { tmdbId: 949, poster: '/heat.jpg', others: [], runtime: 170, genres: [], crew, series: null },
  Ran: { tmdbId: 11645, poster: null, others: [], runtime: 160, genres: [], crew: [], series: null },
};
/** A phone's screen, on which every poster is one colour with a light stripe. */
class Picture {
  src = ''; crossOrigin = '';
  async decode() { if (broken.has(this.src.split('/').at(-1)!)) throw new Error('no picture'); }
}
const pen = { drawImage() {}, getImageData: (_x: number, _y: number, width: number, height: number) => ({ width, height, data: Uint8ClampedArray.from({ length: width * height * 4 }, (_, i) => [i % (width * 4) < width ? 230 : 40, 90, 60, 255][i % 4]) }) };
const page = { hidden: false, createElement: () => ({ getContext: () => pen }) };
fake({
  navigator: { onLine: true }, document: page, Image: Picture,
  fetch: async (link: string) => {
    asked.push(link);
    if (fail) throw new Error('no connection');
    const url = new URL(link), title = url.searchParams.get('title'), id = url.searchParams.get('id');
    if (url.pathname === '/people') return Response.json({ person: id === '1' ? { id: 1, name: 'Michael Mann', photo: null, known: 'Directing', films: [] } : null });
    return Response.json({ film: FILMS[title ?? ''] ?? Object.values(FILMS).find((f) => String((f as { tmdbId: number }).tmdbId) === id) ?? null });
  },
});
const film = (title: string, id = title.toLowerCase()): Film => ({ id, title, year: 1995, filmLink: null, tmdbId: null, shortLink: null, seen: false, markedWatched: null, rating: null });
const until = async (what: string, is: () => unknown) => { for (const end = Date.now() + 20_000; !await is(); await new Promise((done) => setTimeout(done, 5))) if (Date.now() > end) throw new Error(`Waited too long until ${what}.`); };

// As an older version left it: all of a kind together.
const recent = new Date().toISOString(), old = '2020-01-01T00:00:00.000Z';
await save({
  library: { films: [film('Heat'), film('Ran'), film('Lost'), film('Kept')], viewings: [], watchlist: [], notes: [], unsaved: {}, marks: {}, pinned: null, sitting: null, lastImport: null, lastBackup: null }, version: 'old',
  meta: { kept: { tmdbId: 5, poster: '/kept.jpg', at: recent }, gone: { tmdbId: 6 } }, looks: { kept: { poster: '/kept.jpg' } },
  people: { 7: { id: 7, name: 'Of now', at: recent }, 8: { id: 8, name: 'Of long ago', at: old } },
});
const { edit, start, state } = await import('../src/store.ts');
const details = await import('../src/details.ts');
await start();
beforeEach(() => { asked = []; fail = false; broken = new Set(); page.hidden = false; });
after(() => fake({ document: undefined }));

test('what an older version kept together is taken apart, and what is not needed goes', async () => {
  assert.equal(state.meta.kept.poster, '/kept.jpg');
  assert.deepEqual(Object.keys(state.people), ['7']);
  await until('the rest is gone', async () => !('gone' in (await loadEach<{ meta: Record<string, Meta> }>(['meta'])).meta));
  assert.deepEqual(await load(['meta', 'looks', 'people']), { meta: undefined, looks: undefined, people: undefined });
  const { meta, looks, people } = await loadEach(['meta', 'looks', 'people']);
  assert.deepEqual([Object.keys(meta), Object.keys(looks), Object.keys(people)], [['kept'], ['kept'], ['7']]);
});

test('a phone with no room keeps the older way, and loses nothing', async () => {
  await save({ shades: { a: '1' }, [one('shades', 'b')]: '2' });
  const { put } = IDBObjectStore.prototype;
  IDBObjectStore.prototype.put = () => { throw new DOMException('full', 'QuotaExceededError'); };
  try { assert.deepEqual(await loadEach(['shades']), { shades: { a: '1', b: '2' } }); } finally { IDBObjectStore.prototype.put = put; }
  assert.deepEqual((await load(['shades'])).shades, { a: '1' });
  assert.deepEqual(await loadEach(['shades']), { shades: { a: '1', b: '2' } });
  assert.equal((await load(['shades'])).shades, undefined);
});

test('a film is asked for once, arrives with its colours, and only it is saved', async () => {
  const saved: string[] = [], { put } = IDBObjectStore.prototype;
  IDBObjectStore.prototype.put = function (...all) { saved.push(String(all[1])); return put.apply(this, all as never); };
  try {
    details.wantMeta(film('Heat')); details.wantMeta(film('Heat'));
    await until('it is there', () => state.meta.heat);
    assert.ok(state.looks.heat.colours.length > 0); // at the same moment
    assert.ok(details.isRead(film('Heat')));
    await until('its number is saved', () => state.library.films.find((f) => f.id === 'heat')!.tmdbId === 949 && saved.includes('library'));
  } finally { IDBObjectStore.prototype.put = put; }
  assert.equal(asked.length, 1);
  assert.deepEqual(saved.filter((key) => key.includes('/')).sort(), ['looks/heat', 'meta/heat']);
  assert.equal((await loadEach<{ meta: Record<string, Meta> }>(['meta'])).meta.heat.runtime, 170);
});

test('a film TMDB does not know is lost, and one that could not be reached is asked for again', async () => {
  details.wantMeta(film('Lost'));
  await until('it is lost', () => state.lost.has('lost'));
  fail = true;
  details.wantMeta(film('Ran'));
  await until('it could not be reached', () => state.lost.has('ran'));
  fail = false;
  details.wantMeta(film('Ran'));
  await until('it is there', () => state.meta.ran);
  assert.equal(state.meta.ran.poster, null);
});

test('nothing is asked for without a connection', () => {
  fake({ navigator: { onLine: false } });
  details.wantMeta(film('Offline'));
  fake({ navigator: { onLine: true } });
  assert.deepEqual(asked, []);
});

test('a poster that cannot be read leaves what is known, and is read another day', async () => {
  FILMS.Dim = { tmdbId: 12, poster: '/dim.jpg', others: [], runtime: 90, genres: [], crew: [], series: null };
  await edit((l) => { l.films.push(film('Dim')); });
  broken.add('dim.jpg');
  details.wantMeta(film('Dim'));
  await until('it is there', () => state.meta.dim);
  assert.equal(state.looks.dim, undefined);
  broken.clear();
  await details.wantLook(film('Dim'));
  assert.ok(details.isRead(film('Dim')));
  assert.equal((await loadEach<{ looks: Record<string, Look> }>(['looks'])).looks.dim.poster, '/dim.jpg');
});

test('a film opened from a list keeps the poster it had there', async () => {
  const seen = film('Shown');
  FILMS.Shown = { tmdbId: 13, poster: '/shown.jpg', others: [], runtime: 91, genres: [], crew: [], series: null };
  await edit((l) => { l.films.push(seen); });
  details.shownAs(seen, '/shown.jpg');
  assert.equal(state.meta.shown.poster, '/shown.jpg'); // at once, before anything was asked for
  details.shownAs(seen, '/another.jpg');
  assert.equal(state.meta.shown.poster, '/shown.jpg');
  details.wantMeta(seen);
  await until('its details are there', () => state.meta.shown.runtime === 91);
  assert.equal(state.meta.shown.poster, '/shown.jpg');
});

test('a person is asked for once, and one who is not known is no failure of the app', async () => {
  assert.deepEqual(await Promise.all([details.wantPerson(1), details.wantPerson(1)]), [true, true]);
  assert.equal(asked.length, 1);
  assert.equal((await loadEach<{ people: Record<string, Person> }>(['people'])).people[1].name, 'Michael Mann');
  assert.equal(await details.wantPerson(2), false);
  fail = true;
  assert.equal(await details.wantPerson(3), false);
  assert.equal(await details.wantPerson(1), true); // kept since before
});

test('films that makers named are looked up together, and only the unknown ones', async () => {
  const named = [{ title: 'Heat', year: 1995 }, { title: 'Nowhere', year: 1901 }];
  await details.wantNamed(named);
  assert.equal(state.named['Heat, 1995'].poster, '/heat.jpg');
  assert.equal(state.named['Nowhere, 1901'], undefined);
  await details.wantNamed(named);
  assert.equal(asked.length, 3); // the one that was found is not asked for again
});

test('colours of posters that are not on this phone are read once', async () => {
  broken.add('torn.jpg');
  await details.wantShades(['/heat.jpg', '/torn.jpg']);
  assert.ok(state.shades['/heat.jpg']);
  assert.equal(state.shades['/torn.jpg'], undefined);
  await details.wantStrangers(['/heat.jpg', '/torn.jpg'], () => true);
  assert.equal(details.strangerLook('/heat.jpg')?.poster, '/heat.jpg');
  assert.equal(details.strangerLook('/torn.jpg'), undefined);
  await details.wantStrangers(['/ran.jpg'], () => false); // the page was left
  assert.equal(details.strangerLook('/ran.jpg'), undefined);
});

test('the poster of a film a page leads to is chosen ahead, once, and the film opens with it', async () => {
  const { chosenFor, isSettled } = await import('../src/chosen.ts');
  FILMS.Ahead = { tmdbId: 99999993, poster: '/ahead.jpg', others: [], runtime: 100, genres: [], crew, series: null };
  const ahead = { title: 'Ahead', year: 1995, tmdbId: 99999993, poster: '/ahead.jpg' };
  await details.wantChoices([ahead], () => false);
  assert.equal(asked.length, 0); // the page was left
  fail = true;
  await details.wantChoices([ahead], () => true);
  assert.equal(isSettled(99999993), false);
  fail = false; asked = [];
  await details.wantChoices([ahead, ahead], () => true); // tried again
  assert.equal(asked.length, 1);
  assert.ok(isSettled(99999993));
  assert.equal((await load(['choices'])).choices[99999993].poster, '/ahead.jpg');
  details.shownAs({ ...film('Ahead'), tmdbId: 99999993 }, chosenFor(99999993)!.poster);
  assert.equal(state.meta.ahead.poster, '/ahead.jpg');
  assert.equal(state.looks.ahead.poster, '/ahead.jpg');
});

test('all of them again: it says so when some could not be reached', async () => {
  fail = true;
  assert.equal(await details.chooseAgain(20), false);
  fail = false;
  assert.equal(await details.chooseAgain(20), true);
});

test('a page opened while another still gathers has its films gathered after it', async () => {
  const some = [film('First'), film('Second')];
  FILMS.First = { tmdbId: 21, poster: null, others: [], runtime: 90, genres: [], crew, series: null };
  FILMS.Second = { tmdbId: 22, poster: null, others: [], runtime: 90, genres: [], crew, series: null };
  let open = true;
  const one = details.wantAll([some[0], film('Never')], () => open);
  await details.wantAll([some[1]], () => true);
  open = false;
  await one;
  assert.deepEqual([state.meta.first?.tmdbId, state.meta.second?.tmdbId, state.meta.never], [21, 22, undefined]);
});

test('a number from the diary replaces what was found by title', async () => {
  FILMS.Twins = { tmdbId: 6, poster: null, others: [], runtime: 90, genres: [], crew, series: null };
  FILMS.Other = { tmdbId: 5, poster: null, others: [], runtime: 91, genres: [], crew, series: null };
  const twins = { ...film('Twins'), shortLink: 'https://boxd.it/t' };
  details.wantMeta(twins);
  await until('it is found by title', () => state.meta.twins?.tmdbId === 6);
  // The next time the app is opened.
  const now = { ...twins, filmLink: 'https://letterboxd.com/film/twins/', tmdbId: 5 };
  await details.chooseAgain(20);
  details.wantMeta(now);
  await until('it is the one from the diary', () => state.meta.twins?.tmdbId === 5);
});

test('the posters of the watchlist are saved ahead, each once, and only with a connection and a worker to keep them', async () => {
  const { saveAhead } = await import('../src/details.ts'), { state } = await import('../src/store.ts'), kept = new Set<string>(), mine = [film('One'), film('Two'), film('None')];
  const before = { navigator: globalThis.navigator, fetch: globalThis.fetch }, got: string[] = [];
  state.meta = { ...state.meta, ...Object.fromEntries(mine.map((f) => [f.id, { tmdbId: 1, poster: f.id === 'none' ? null : `/${f.id}.jpg`, runtime: null, genres: [], crew: [] } as unknown as Meta])) };
  let answers = true;
  const phone = (onLine: boolean, controller: object | null) => fake({ navigator: { onLine, serviceWorker: { controller } }, caches: { match: async (link: string) => (kept.has(link) ? {} : undefined) }, fetch: async (link: string) => { if (!answers) throw new Error('no connection'); got.push(link); kept.add(link); return new Response(''); } });
  try {
    phone(true, null); await saveAhead(() => mine, 0); assert.equal(got.length, 0);
    phone(false, {}); await saveAhead(() => mine, 0); assert.equal(got.length, 0);
    phone(true, {}); answers = false; await saveAhead(() => mine, 0); assert.equal(got.length, 0);
    answers = true; await saveAhead(() => mine, 0); // it goes on after a failure
    assert.deepEqual(got.map((link) => link.split('/').slice(-2).join('/')), ['w342/one.jpg', 'w342/two.jpg']);
    await saveAhead(() => mine, 0); assert.equal(got.length, 2);
  } finally { fake(before); }
});
