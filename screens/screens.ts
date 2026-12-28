// The built app in the iPhone's browser engine: what the other tests cannot see. Run with `npm run screens`, after a build.
// Nothing is asked of the Worker: films and a drawn poster come from here.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { webkit, type Browser, type BrowserContext, type Page } from 'playwright';
import { preview, type PreviewServer } from 'vite';
import { QUESTIONS } from '../src/ask.ts';
import { API } from '../src/api.ts';
import type { Film, Library } from '../src/library.ts';
import type { Pack } from '../src/pack.ts';

const FILM = 'there-will-be-blood-2007';
const POSTER = '<svg xmlns="http://www.w3.org/2000/svg" width="342" height="513"><rect width="342" height="513" fill="#10131c"/><circle cx="171" cy="180" r="110" fill="#d8622a"/><rect y="330" width="342" height="60" fill="#2f8f83"/></svg>';
const META = { tmdbId: 7345, poster: '/drawnposter.jpg', others: [], runtime: 158, genres: ['Drama'], crew: [{ name: 'Paul Thomas Anderson', job: 'Director' }, { name: 'Paul Thomas Anderson', job: 'Screenplay' }, { name: 'Robert Elswit', job: 'Director of Photography' }, { name: 'Dylan Tichenor', job: 'Editor' }, { name: 'Jack Fisk', job: 'Production Design' }, { name: 'Jonny Greenwood', job: 'Original Music Composer' }], cast: ['Daniel Day-Lewis', 'Paul Dano', 'Kevin J. O’Connor'], billed: [], ids: { 'Paul Thomas Anderson': 4762, 'Robert Elswit': 4, 'Jack Fisk': 5, 'Jonny Greenwood': 6, 'Daniel Day-Lewis': 11856, 'Paul Dano': 17142, 'Kevin J. O’Connor': 7 }, imdb: null, tomatoes: null, trailer: null };

let server: PreviewServer, browser: Browser, home = '';
before(async () => {
  server = await preview({ preview: { port: 4310, strictPort: false }, logLevel: 'error' });
  home = server.resolvedUrls!.local[0];
  browser = await webkit.launch();
});
after(async () => { await browser?.close(); await server?.close(); });

/** What is saved on the phone under a name. `waitForFunction` cannot ask for it: it takes a promise for a yes. */
const kept = (page: Page, name: string) => page.evaluate((name) => new Promise<any>((done) => { const asked = indexedDB.open('ebert', 1); asked.onsuccess = () => { const got = asked.result.transaction('kv').objectStore('kv').get(name); got.onsuccess = () => { asked.result.close(); done(got.result); }; }; }), name);

/** Asks again until there is an answer, for 8 seconds at most. */
async function until<T>(what: string, ask: () => T | Promise<T>): Promise<NonNullable<T>> {
  for (const end = Date.now() + 8000; Date.now() < end; await new Promise((done) => setTimeout(done, 20))) { const answer = await ask(); if (answer) return answer; }
  throw new Error(`Waited too long until ${what}.`);
}

/** A phone of its own, with the films of someone who has used the app for a while. `online` false leaves the Worker out of reach. */
async function phone({ width = 393, height = 852, online = true, largeText = false, workers = true } = {}): Promise<{ page: Page; phone: BrowserContext; errors: string[] }> {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block', reducedMotion: 'reduce' });
  const page = await context.newPage(), errors: string[] = [], open = { 'access-control-allow-origin': '*' };
  page.setDefaultTimeout(8000);
  page.on('pageerror', (error) => errors.push(error.message));
  await context.route(`${API}/**`, (route) => {
    if (!online) return route.abort();
    const url = new URL(route.request().url());
    if (url.pathname.startsWith('/posters/')) return route.fulfill({ headers: open, contentType: 'image/svg+xml', body: POSTER });
    return route.fulfill({ headers: open, json: url.searchParams.has('search') ? { films: [], people: [] } : { film: /Blood/.test(url.searchParams.get('title') ?? '') || url.searchParams.get('id') === '7345' ? META : null, person: null } });
  });
  if (!workers) await context.addInitScript(() => { delete (window as { Worker?: unknown }).Worker; });
  if (largeText) await context.addInitScript(() => addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '28px'; }));
  await page.goto(home);
  await until('the packs are saved', async () => await kept(page, 'packFiles') && await kept(page, 'library'));
  const film = (id: string, title: string, year: number, seen: boolean): Film => ({ id, title, year, filmLink: null, tmdbId: null, shortLink: `https://boxd.it/${id}`, seen, markedWatched: seen ? '2026-12-20' : null, rating: null });
  const mine: Library = {
    films: [film(FILM, 'There Will Be Blood', 2007, true), film('heat-1995', 'Heat', 1995, false), film('ran-1985', 'Ran', 1985, false)], viewings: [],
    watchlist: [{ filmId: 'heat-1995', added: '2026-12-01' }, { filmId: 'ran-1985', added: '2026-11-01' }], notes: [], unsaved: {}, marks: {}, pinned: null, sitting: null, lastImport: null, lastBackup: null,
  };
  await page.evaluate((library) => new Promise<void>((done) => { const asked = indexedDB.open('ebert', 1); asked.onsuccess = () => { const all = asked.result.transaction('kv', 'readwrite'); all.objectStore('kv').put(library, 'library'); all.objectStore('kv').put('from the test', 'version'); all.oncomplete = () => { asked.result.close(); done(); }; }; }), mine);
  return { page, phone: context, errors };
}
/** Opens a page of the app from nothing, as a link would. */
async function visit(page: Page, to: string) {
  await page.goto('about:blank'); // not a reload, which can come while the app is still laying its way back
  await page.goto(`${home}#/${to}`);
  await page.locator('main').waitFor();
  await page.evaluate(() => document.fonts.ready);
}
/** Goes to another page of the app while it is open. */
const move = (page: Page, to: string) => page.evaluate((hash) => { location.hash = hash; }, `#/${to}`);
const at = (page: Page) => page.evaluate(() => location.hash.replace(/^#\/?/, ''));

const PAGES = ['', 'films', 'guide', 'notebook', 'settings', 'settings/pictures', 'settings/backup', `film/${FILM}`, ...['story', 'acting', 'staging', 'camera', 'sound', 'theme-1', 'debate', 'stories', 'lineage', 'reading', 'notes', 'before', 'watch', 'finished', 'moments', 'stayed', 'review', 'noticed'].map((page) => `film/${FILM}/${page}`), 'film/heat-1995', 'guide/expressionism'];
for (const [name, how] of [['an iPhone', {}], ['a narrow phone', { width: 320, height: 568 }], ['very large text', { largeText: true }], ['no connection to the Worker', { online: false }]] as const)
  test(`every page opens, says its name, and is no wider than the screen: ${name}`, async () => {
    const { page, phone: own, errors } = await phone(how);
    for (const to of PAGES) {
      await visit(page, to);
      assert.equal(await page.locator('.lost-page').count(), 0, `${to} could not be drawn`);
      assert.equal(await at(page), to);
      assert.match(await page.title(), to ? /^.+ \| Ebert$/ : /Ebert$/, `${to} has no name`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${to} is wider than the screen`);
      assert.ok(await page.evaluate(() => (document.querySelector('main')?.textContent ?? '').trim().length > 3), `${to} is empty`);
    }
    assert.deepEqual(errors, []);
    await own.close();
  });

test('every title from a pack or the Guide stands on one line', async () => {
  const { page, phone: own } = await phone({ width: 375, height: 667 });
  const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')), guide = read('../content/guide.json');
  const packs: Pack[] = readdirSync(new URL('../packs/', import.meta.url)).filter((name) => name.endsWith('.json')).map((name) => read(`../packs/${name}`));
  // Each is set in the place it stands in, one after the other.
  for (const [to, place, lines] of [
    [`film/${FILM}/camera`, '.idea', packs.flatMap((p) => Object.values(p.pillars).map((of) => of.title))],
    [`film/${FILM}/debate`, '.asked .idea', packs.flatMap((p) => p.reactions.map((r) => r.question))],
    ['guide/looking', '.idea', guide.parts.map((p: { idea: string }) => p.idea)],
    ['guide/cut', '.idea > :last-child', guide.chapters.map((c: { ask: string }) => c.ask)],
  ] as [string, string, string[]][]) {
    await visit(page, to);
    const wrapped = await page.locator(place).first().evaluate(async (e, all) => {
      await document.fonts.ready;
      const height = (text: string) => { e.textContent = text; return e.getBoundingClientRect().height; }, one = height('A');
      return all.filter((text) => height(text) > one + 2);
    }, lines);
    assert.deepEqual(wrapped, [], to);
  }
  await own.close();
});

test('the credits of one pillar never run into the next', async () => {
  for (const how of [{}, { width: 320, height: 568 }, { largeText: true }]) {
    const { page, phone: own, errors } = await phone(how);
    await visit(page, `film/${FILM}`);
    await page.locator('.part .who').getByText('Kevin').waitFor(); // everyone's name is there
    assert.deepEqual(await page.locator('.part', { hasText: 'Camera' }).locator('.caption').allTextContents(), ['Shot by Robert Elswit', 'Edited by Dylan Tichenor']);
    const gaps = await page.evaluate(() => { const parts = [...document.querySelectorAll('.part')], foot = (part: Element) => Math.max(...[part, ...part.querySelectorAll('*')].map((e) => e.getBoundingClientRect().bottom)); return parts.slice(1).map((next, i) => next.getBoundingClientRect().top - foot(parts[i])); }); // the words, which can be taller than their part
    assert.equal(gaps.length, 4);
    assert.ok(gaps.every((gap) => gap >= 0), `${JSON.stringify(how)}: ${gaps.map(Math.round)}`);
    // Every name is large enough to read, is on one line, and has its own place to touch.
    const names = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.part .who')].map((who) => {
      who.scrollIntoView({ block: 'center' });
      const boxes = who.getClientRects(), { left, top, width, height } = boxes[0];
      return { name: who.textContent, size: parseFloat(getComputedStyle(who).fontSize), lines: boxes.length, height, own: [3, height / 2, height - 3].every((y) => document.elementFromPoint(left + width / 2, top + y) === who) };
    }));
    assert.ok(names.length > 1);
    for (const { name, size, lines, height, own } of names) assert.ok(size >= 15 && lines === 1 && height >= 27 && own, `${JSON.stringify(how)}: ${name} ${size} ${lines} ${height} ${own}`);
    // The credits can change their size later, as when the font arrives. The ribbons follow them down.
    const before = await page.evaluate(() => document.querySelector<HTMLElement>('.weave')!.offsetHeight);
    await page.addStyleTag({ content: '.part .caption { padding-bottom: 20px; }' });
    await page.waitForFunction((was) => { const end = document.querySelector<HTMLElement>('.weave')!.offsetHeight; return end >= was + 60 && document.querySelector<HTMLElement>('.own-ribbons')!.offsetTop - 32 === end; }, before);
    assert.deepEqual(errors, []);
    await own.close();
  }
});

test('a film without a pack opens on whom its reader already knows, or else on the ring', async () => {
  const { page, phone: own } = await phone();
  await page.route(`${API}/films**`, (route) => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { film: /Heat/.test(route.request().url()) ? { ...META, tmdbId: 949, cast: [], crew: [{ name: 'Robert Elswit', job: 'Director of Photography' }] } : /Blood|7345/.test(route.request().url()) ? META : null } }));
  await visit(page, `film/${FILM}`);
  await page.locator('.part .who').getByText('Kevin').waitFor();
  await move(page, 'film/heat-1995');
  await page.getByText('Robert Elswit').first().waitFor();
  await page.getByRole('heading', { name: 'Heat' }).waitFor();
  await move(page, 'film/heat-1995/before');
  await page.getByText('Shot by Robert Elswit, who also shot There Will Be Blood.').waitFor();
  assert.equal(await page.locator('.pages section').count(), 1);
  await page.getByRole('link', { name: 'The film has started' }).tap();
  await page.waitForFunction(() => location.hash === '#/film/heat-1995/watch');
  await move(page, 'film/ran-1985/before'); // nobody is known from it
  await page.getByRole('heading', { name: 'Ran' }).waitFor();
  assert.equal(await page.locator('.primer').count(), 0);
  await own.close();
});

test('asking for a pack answers in its own line, and nothing moves', async () => {
  const { page, phone: own } = await phone();
  await page.route(`${API}/films**`, (route) => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { film: { ...META, tmdbId: 949 } } }));
  const answers = [() => ({ status: 503, json: { error: 'The queue is full. Try again tomorrow.' } }), () => ({ status: 200, json: { url: 'https://example.com/1' } })];
  let asked = 0, free = () => {};
  await page.route(`${API}/requests`, async (route) => { asked++; await new Promise<void>((done) => { free = done; }); await route.fulfill({ headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' }, ...answers.shift()!() }); });
  await visit(page, 'film/heat-1995');
  const ask = page.locator('.request'), state = (is: string) => page.locator(`.request[data-sent=${is}]`).waitFor();
  const places = () => page.evaluate(() => JSON.stringify(['.request', '.request i', '.own-beads', '.sites'].map((name) => { const { top, left, width } = document.querySelector(name)!.getBoundingClientRect(); return [top, left, width]; })));
  await ask.waitFor();
  await page.getByRole('button', { name: 'Watchlist' }).waitFor();
  const before = await places(), sent = (times: number) => until('it is sent', () => asked >= times);
  await ask.tap(); await state('going');
  assert.equal(await places(), before);
  await sent(1); free(); await page.getByText('The queue is full. Try again tomorrow.').waitFor();
  await state('no');
  await ask.tap(); await state('going');
  await ask.tap({ force: true }); // a second tap sends nothing
  await sent(2); free(); await state('yes');
  assert.equal(await places(), before);
  assert.equal(await page.getByRole('button', { name: 'Pack requested' }).count(), 1);
  assert.equal(asked, 2);
  await own.close();
});

test('a pack cannot be asked for before the film is out', async () => {
  const { page, phone: own } = await phone();
  const released = '2099-03-12';
  await page.route(`${API}/films**`, (route) => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { film: { ...META, tmdbId: 949, released } } }));
  await visit(page, 'film/heat-1995');
  await page.getByText(/^Out .*2099/).waitFor();
  assert.equal(await page.locator('.request').count(), 0);
  await own.close();
});

test('sorting sits before the search, fits on a narrow phone, and says what is chosen', async () => {
  const { page, phone: own } = await phone({ width: 320, height: 568 });
  await page.evaluate(() => new Promise<void>((done) => { const asked = indexedDB.open('ebert', 1); asked.onsuccess = () => { const all = asked.result.transaction('kv', 'readwrite'), kv = all.objectStore('kv'), got = kv.get('library'); got.onsuccess = () => {
    Object.assign(got.result.films.find((f: Film) => f.id === 'ran-1985'), { markedWatched: '2026-12-21', seen: true }); // two watched films, so that they have an order
    kv.put(got.result, 'library'); kv.put('from the sorting test', 'version');
  }; all.oncomplete = () => { asked.result.close(); done(); }; }; }));
  await visit(page, 'films');
  const sort = page.locator('.sort > button'), find = page.getByRole('button', { name: 'Find a film, an actor, or a director' });
  await sort.waitFor();
  const [watched, a, b] = await Promise.all([page.getByRole('button', { name: 'Watched', exact: true }), sort, find].map(async (one) => (await one.boundingBox())!));
  assert.ok(watched.x + watched.width <= a.x && a.x + a.width <= b.x && b.x + b.width <= 320, 'the row does not fit');
  assert.ok(Math.abs(a.y + a.height / 2 - b.y - b.height / 2) <= 1, 'the icons are not on one line');
  assert.ok(await page.evaluate(() => [...document.querySelectorAll('.two > button')].slice(0, 2).every((b) => { const line = document.createRange(); line.selectNodeContents(b); return line.getClientRects().length === 1; })), 'a list is not on one line');
  await sort.tap();
  assert.equal(await page.getByRole('menuitemradio', { checked: true }).count(), 0); // each film leads to the next, and that is not in the menu
  await page.waitForTimeout(350); // it unfolds
  const menu = (await page.getByRole('menu').boundingBox())!, bar = (await page.locator('.tabs').boundingBox())!;
  assert.ok(menu.x >= 0 && menu.x + menu.width <= 320 && menu.y + menu.height <= bar.y, 'the menu does not fit');
  const films = () => page.locator('.band-name').evaluateAll((all) => all.map((one) => one.firstChild!.textContent));
  const title = page.locator('.choices [data-name="Title"]'), own1 = await films();
  await title.tap(); await page.getByRole('menuitemradio', { name: 'Title, A to Z', checked: true }).waitFor();
  const first = await films();
  await title.tap(); await page.getByRole('menuitemradio', { name: 'Title, Z to A', checked: true }).waitFor(); // the menu stays open
  const second = await films();
  assert.ok(first[0]! < second[0]!, `${first[0]} comes before ${second[0]}`);
  await title.tap(); await page.getByRole('menuitemradio', { checked: true }).waitFor({ state: 'detached' });
  assert.deepEqual(await films(), own1);
  await page.touchscreen.tap(8, 400); // beside the menu, on a film
  await page.getByRole('menu').waitFor({ state: 'detached' });
  assert.equal(await at(page), 'films'); // it only closed the menu
  // No choice is cut off, in either list, with either way beside it.
  const cut = () => page.evaluate(() => [...document.querySelectorAll('.choices button, .choices small')].filter((one) => { const { left, right } = one.getBoundingClientRect(); return left < 0 || right > innerWidth || one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== 'inline'; }).map((one) => one.textContent));
  for (const list of ['Watchlist', 'Watched']) {
    await page.getByRole('button', { name: list, exact: true }).tap();
    if (!await sort.count()) continue; // one film needs no order
    await sort.tap();
    for (const choice of await page.getByRole('menuitemradio').all()) for (let i = 0; i < 2; i++) { await choice.tap(); await page.waitForTimeout(60); assert.deepEqual(await cut(), []); }
    await page.touchscreen.tap(8, 400);
  }
  await own.close();
});

test('the bar in the Guide has a full bead for the open chapter, and names only under a finger', async () => {
  const { page, phone: own } = await phone();
  await visit(page, 'guide/crosscutting');
  const seen = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.rail a')].filter((a) => (a.children[1] as HTMLElement).style.clipPath !== 'inset(0px 50%)').map((a) => a.ariaLabel));
  assert.deepEqual(await seen(), []);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.rail a')].filter((a) => (a.children[0] as HTMLElement).style.getPropertyValue('--full') === '1').map((a) => a.ariaLabel)), ['Crosscutting']);
  await own.close();
});

test('Settings fits the screen, on a small one too, and its picture stays where it is on every page under it', async () => {
  for (const [width, height] of [[375, 553], [402, 714], [393, 852]]) {
    const { page, phone: own } = await phone({ width, height });
    for (const to of ['settings', 'settings/letterboxd', 'settings/backup']) {
      await visit(page, to);
      await until(`${to} fits ${width} by ${height}`, () => page.evaluate(() => document.documentElement.scrollHeight <= innerHeight));
    }
    const tops: number[] = [];
    for (const to of ['settings', 'settings/letterboxd', 'settings/backup', 'settings/pictures']) { await visit(page, to); tops.push((await page.locator('.pinned canvas').first().boundingBox())!.y); }
    assert.deepEqual(tops, tops.map(() => tops[0]), `${width} by ${height}`);
    await own.close();
  }
});

test('Settings chooses every poster again, and what is shown changes without leaving the app', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, `film/${FILM}`);
  await until('the film is known', async () => (await kept(page, `meta/${FILM}`))?.poster);
  // An older version has left another poster, and pictures that are out of date.
  await page.evaluate((id) => new Promise<void>((done) => { const asked = indexedDB.open('ebert', 1); asked.onsuccess = () => { const all = asked.result.transaction('kv', 'readwrite'), store = all.objectStore('kv'), got = store.get(id); got.onsuccess = () => store.put({ ...got.result, poster: '/anolderposter.jpg' }, id); all.oncomplete = () => { asked.result.close(); done(); }; }; }), `meta/${FILM}`);
  await page.evaluate(async () => { await (await caches.open('posters-2')).put('/old', new Response('old')); });
  await visit(page, 'settings/backup');
  const top = async () => (await page.getByRole('button', { name: 'New posters' }).boundingBox())!.y, was = await top();
  await page.getByRole('button', { name: 'New posters' }).tap();
  await page.getByText('All chosen again').waitFor();
  assert.equal(await top(), was);
  assert.notEqual((await kept(page, `meta/${FILM}`)).poster, '/anolderposter.jpg');
  assert.equal(await page.evaluate(() => caches.has('posters-2')), false);
  assert.deepEqual(errors, []);
  await own.close();
});

test('a pillar’s page: a note is written from a bead on its ribbon, and stands on it afterwards', async () => {
  const { page, phone: own } = await phone();
  await visit(page, `film/${FILM}`);
  await page.locator('.own-bead', { hasText: 'Watched' }).tap();
  await move(page, `film/${FILM}/sound`);
  await page.locator('.yours a', { hasText: 'Write a note' }).tap();
  await page.locator('textarea').fill('Oil, and strings.');
  await page.getByRole('button', { name: 'Save' }).tap();
  await page.waitForFunction(() => location.hash.endsWith('/sound'));
  assert.match((await page.locator('.yours li').first().textContent())!, /^You, .*Oil, and strings\.$/);
  await own.close();
});

test('in Debate the question that goes passes behind the name, never over it', async () => {
  const { page, phone: own } = await phone();
  await visit(page, `film/${FILM}`);
  await page.locator('.own-bead', { hasText: 'Watched' }).tap();
  await move(page, `film/${FILM}/debate`);
  await page.locator('.asked').nth(1).waitFor();
  const over = await page.evaluate(async () => {
    const banner = document.querySelector<HTMLElement>('.banner')!, question = document.querySelector<HTMLElement>('.asked .idea')!, frame = () => new Promise(requestAnimationFrame);
    let met = 0, wrong = 0;
    for (const part of document.querySelectorAll<HTMLElement>('.banner, .banner *')) part.style.pointerEvents = 'auto'; // so that it can be asked what lies on top
    document.querySelector<HTMLElement>('.top > i')!.style.pointerEvents = 'none'; // it takes touches there, and shows nothing
    for (let y = 0; y < document.documentElement.scrollHeight; y += 20) {
      scrollTo(0, y); await frame();
      const edge = banner.getBoundingClientRect().bottom, { top, bottom } = question.getBoundingClientRect(), at = Math.min(edge, bottom) - 6;
      if (top < edge - 12 && bottom > 0 && at > 0) { met++; if (!banner.contains(document.elementFromPoint(innerWidth / 2, at))) wrong++; }
    }
    return { met, wrong };
  });
  assert.ok(over.met > 0 && over.wrong === 0, JSON.stringify(over));
  await own.close();
});

test('Tonight never scrolls', async () => {
  const { page, phone: own } = await phone();
  await visit(page, '');
  assert.ok(await page.evaluate(() => { scrollTo(0, 500); return scrollY === 0 && document.querySelector('.tonight')!.scrollHeight <= document.querySelector('.tonight')!.clientHeight + 1; }));
  await own.close();
});

test('Tonight says something else each time a film comes round', async () => {
  const { page, phone: own } = await phone();
  await visit(page, '');
  const shelf = page.locator('.shelf button'), said = page.locator('.words-of:not([inert]) .line-of span:first-child');
  await said.waitFor();
  const at = await page.evaluate(() => [...document.querySelectorAll('.shelf button')].findIndex((b) => b.getAttribute('aria-current')));
  const heard = [await said.textContent()], beside = shelf.nth(at === 0 ? 1 : 0), name = (await shelf.nth(at).getAttribute('aria-label'))!;
  for (let i = 0; i < 2; i++) {
    await beside.evaluate((b) => (b as HTMLElement).click());
    await until('the other film is shown', async () => (await beside.getAttribute('aria-current')) === 'true');
    await page.getByRole('button', { name, exact: true }).evaluate((b) => (b as HTMLElement).click());
    await until('the film is back', async () => (await shelf.nth(at).getAttribute('aria-current')) === 'true');
    await said.waitFor();
    heard.push(await said.textContent());
  }
  assert.equal(new Set(heard).size, 3, heard.join(' '));
  await own.close();
});

test('Tonight waits with a film until it is out, and finds out by itself', async () => {
  const { page, phone: own } = await phone();
  const year = new Date().getFullYear() + 1; // to the end of a year that has not ended
  await page.route(`${API}/films**`, (route) => {
    const asked = new URL(route.request().url()).searchParams, early = asked.get('title') === 'Early' || asked.get('id') === '1', later = asked.get('title') === 'Later' || asked.get('id') === '2';
    return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { film: early || later ? { ...META, tmdbId: early ? 1 : 2, released: early ? '2020-01-01' : `${year + 1}-01-01` } : null } });
  });
  await page.evaluate((year) => new Promise<void>((done) => { const asked = indexedDB.open('ebert', 1); asked.onsuccess = () => { const all = asked.result.transaction('kv', 'readwrite'), kv = all.objectStore('kv'), got = kv.get('library'); got.onsuccess = () => {
    for (const title of ['Early', 'Later']) { const id = `${title.toLowerCase()}-${year}`; got.result.films.push({ id, title, year, filmLink: null, tmdbId: null, shortLink: null, seen: false, markedWatched: null, rating: null }); got.result.watchlist.push({ filmId: id, added: '2026-12-02' }); }
    kv.put(got.result, 'library'); kv.put('from the test of days', 'version');
  }; all.oncomplete = () => { asked.result.close(); done(); }; }; }), year);
  await visit(page, '');
  const there = () => page.evaluate(() => document.querySelector('main')!.innerHTML);
  await until('the film that is out is there', async () => (await there()).includes('Early'));
  await until('the day of the other is known', async () => (await kept(page, `meta/later-${year}`))?.released);
  assert.ok(!(await there()).includes('Later'));
  await visit(page, 'films');
  await page.locator('.band-name', { hasText: 'Later' }).waitFor({ state: 'attached' }); // it stays on the watchlist
  await own.close();
});

test('the Letterboxd page fits the screen, and its line sends the name', async () => {
  const { page, phone: own } = await phone();
  await page.setViewportSize({ width: 402, height: 714 }); // an iPhone 17 with the bars of its browser
  await visit(page, 'settings/letterboxd');
  assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), 'it scrolls');
  const send = page.getByRole('button', { name: 'Follow' });
  assert.ok(await send.isDisabled());
  await page.getByLabel('Letterboxd username').fill('a b');
  await send.tap();
  await page.getByText('Type your username').waitFor();
  await own.close();
});

/** Every page that is swiped ends on the screen. They are measured again a frame after the typeface has arrived, so this waits for it. */
const fitted = (page: Page, otherwise: string) => page.waitForFunction(() => [...document.querySelectorAll('.pages section')].every((s) => s.scrollHeight <= s.clientHeight + 1), undefined, { timeout: 4000 }).catch(() => assert.fail(otherwise));

test('an evening: the primer, two moments, and what they were', async () => {
  const { page, phone: own, errors } = await phone();
  // Only this film has a pack here, whichever there are, so nothing is tied to it.
  await page.route('**/packs/2/index.json', async (route) => { const all = await (await route.fetch()).json(); await route.fulfill({ json: all.filter(({ slug }: { slug: string }) => FILM.startsWith(slug)) }); });
  await visit(page, `film/${FILM}`);
  await page.getByRole('button', { name: 'Tonight', exact: true }).tap();
  await page.getByRole('link', { name: 'Tonight', exact: true }).tap();
  await page.getByRole('link', { name: 'Start watching' }).tap();
  await page.locator('.primer .reading').first().waitFor();
  assert.equal(await page.locator('.pages section').count(), 5);
  await fitted(page, 'a page of the primer does not fit');
  await page.getByRole('link', { name: 'The film has started' }).tap();
  const ring = page.getByRole('button', { name: 'Keep this moment' });
  await page.getByText('Touch when something strikes you.').waitFor();
  await ring.tap();
  await page.getByText('Kept, 0:00').waitFor();
  await page.getByLabel('A word to remember it by').fill('The wind');
  await page.waitForTimeout(5300); // it does not go away while a word is being typed
  await page.getByRole('button', { name: 'Save' }).tap();
  assert.equal(await page.getByText('Touch when something strikes you.').count(), 0);
  await ring.tap();
  await page.getByText('Kept, 0:00').waitFor({ state: 'detached', timeout: 7000 }); // left alone, it goes by itself
  await ring.tap();
  await page.getByRole('button', { name: 'Undo' }).tap();
  assert.equal(await page.locator('.so-far i').count(), 2);
  await page.reload(); // the phone may close the app during a film
  await page.getByRole('button', { name: 'The film is over' }).waitFor();
  assert.equal(await page.locator('.so-far i').count(), 2);
  await visit(page, '');
  await page.getByRole('link', { name: 'Back to the film' }).tap();
  await page.getByRole('button', { name: 'The film is over' }).tap();
  await page.getByRole('button', { name: 'Yes, I watched it' }).tap();
  await page.getByRole('heading', { name: 'What was it?' }).waitFor();
  assert.deepEqual(await page.locator('.moments li .title').allTextContents(), ['The wind', 'Say what it was']);
  await page.getByText('Say what it was').tap();
  await page.locator('textarea').fill('A match, and then the well.');
  await page.getByRole('button', { name: 'Save' }).tap();
  await page.waitForFunction(() => location.hash.endsWith('/moments'));
  await page.getByText('A match, and then the well.').waitFor();
  await page.getByRole('link', { name: 'Impressions' }).tap();
  await page.locator('textarea').fill('It never lets go.');
  const beads = (await page.locator('.score').boundingBox())!;
  await page.touchscreen.tap(beads.x + beads.width * 0.7, beads.y + 26);
  await page.waitForFunction(() => document.querySelector<HTMLInputElement>('.score input')?.value === '4');
  await page.getByRole('button', { name: 'Save' }).tap();
  await page.locator('.pages section').first().waitFor();
  assert.equal(await page.locator('.pages section').count(), 5);
  await fitted(page, 'a page of what others noticed does not fit');
  await page.locator('.primer > .btn').tap();
  await page.waitForFunction(() => location.hash.endsWith('/next'));
  await page.getByRole('link', { name: 'Composition' }).waitFor(); // the chapter that names this film. No other film is tied to it here
  await page.getByRole('link', { name: 'Done for tonight' }).tap();
  await page.waitForFunction((film) => location.hash === `#/film/${film}`, FILM);
  assert.deepEqual(errors, []);
  await own.close();
});

test('a film that has been seen is scored on its page, and the score is there on its Notes', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, 'film/sicario-2015');
  assert.equal(await page.locator('.score').count(), 0); // not before it has been seen
  await page.locator('.own-bead', { hasText: 'Watched' }).tap();
  await page.locator('.score').waitFor();
  await page.evaluate(() => scrollTo(0, 0));
  const score = page.locator('.score input'), is = (value: string) => page.waitForFunction((v) => document.querySelector<HTMLInputElement>('.score input')?.value === v, value);
  const tap = async () => { const box = (await page.locator('.score').boundingBox())!; await page.touchscreen.tap(box.x + box.width * 0.9, box.y + 26); };
  await tap(); await is('5');
  await tap(); await is('4.5');
  assert.equal(await score.getAttribute('aria-valuetext'), '4½ of 5');
  await visit(page, 'film/sicario-2015/notes');
  await is('4.5');
  await page.getByRole('link', { name: 'Say what you thought' }).tap();
  await page.locator('textarea').fill('It never lets go.');
  await page.getByRole('button', { name: 'Save' }).tap();
  await page.locator('.all-words').first().getByText('It never lets go.').waitFor();
  assert.equal(await page.getByText('Say what you thought').count(), 0);
  await tap(); await is('0');
  assert.deepEqual(errors, []);
  await own.close();
});

test('a question lies on the paper: a swipe turns to the next sheet, the cross gives a blank one, and words keep theirs', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, `film/${FILM}/write-sound`);
  const asked = page.locator('.top-sheet .paper-question'), words = page.locator('.top-sheet textarea'), is = () => asked.innerText();
  await asked.waitFor();
  const first = await is(), blank = page.getByRole('button', { name: 'Write without a question' });
  // This browser's mouse misses a phone's page, so the finger's events are sent to the paper itself.
  const swipe = (from: number, to: number) => page.evaluate(([from, to]) => {
    const paper = document.querySelector<HTMLElement>('.top-sheet textarea')!, { left, top, width, height } = paper.getBoundingClientRect();
    Element.prototype.setPointerCapture = () => {};
    const send = (kind: string, at: number) => paper.dispatchEvent(new PointerEvent(kind, { bubbles: true, isPrimary: true, pointerId: 1, pointerType: 'touch', clientX: left + width * at, clientY: top + height / 2 }));
    send('pointerdown', from);
    for (let i = 1; i <= 6; i++) send('pointermove', from + ((to - from) * i) / 6);
    send('pointerup', to);
  }, [from, to]);
  await swipe(0.8, 0.2);
  await page.waitForFunction((was) => { const now = document.querySelector<HTMLElement>('.top-sheet .paper-question'); return now && now.innerText !== was; }, first);
  await page.waitForFunction(() => !document.querySelector<HTMLElement>('.top-sheet')!.style.transform);
  await swipe(0.2, 0.8);
  await page.waitForFunction((was) => document.querySelector<HTMLElement>('.top-sheet .paper-question')?.innerText === was, first);
  await blank.tap(); await asked.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Ask me a question' }).tap(); await asked.waitFor();
  assert.equal(await is(), first, 'the same question comes back');
  await page.getByRole('button', { name: 'Next question' }).tap();
  await page.waitForFunction((was) => { const now = document.querySelector<HTMLElement>('.top-sheet .paper-question'); return now && now.innerText !== was; }, first);
  const answered = await is();
  await words.fill('The oil under the ground.');
  await page.getByRole('button', { name: 'Next question' }).waitFor({ state: 'detached' });
  await swipe(0.8, 0.2);
  assert.equal(await is(), answered);
  assert.equal(await words.inputValue(), 'The oil under the ground.');
  await page.getByRole('button', { name: 'Save' }).tap();
  await page.locator('.writing').waitFor({ state: 'detached' });
  await visit(page, `film/${FILM}/notes`);
  await page.getByText(answered).first().waitFor();
  assert.deepEqual(errors, []);
  await own.close();
});

test('every question fits on its paper, on a narrow phone too, with room to write', async () => {
  const { page, phone: own } = await phone({ width: 320, height: 568 });
  await visit(page, `film/${FILM}/write`);
  await page.locator('.paper-question').first().waitFor();
  const tight = await page.evaluate((all) => {
    const asks = document.querySelector<HTMLElement>('.top-sheet .paper-question')!, words = document.querySelector<HTMLElement>('.top-sheet textarea')!;
    return all.filter((text) => { asks.textContent = text; return words.clientHeight < 90 || asks.scrollWidth > asks.clientWidth; });
  }, QUESTIONS.map((q) => q.text));
  assert.deepEqual(tight, []);
  await own.close();
});

test('no page of a film ends on a Next', async () => {
  const { page, phone: own } = await phone();
  for (const part of ['sound', 'theme-1', 'theme-2', 'theme-3', 'debate']) { await visit(page, `film/${FILM}/${part}`); assert.equal(await page.getByText(/^Next:/).count(), 0, part); }
  await own.close();
});

test('the end of an evening leads on, and back again', async () => {
  const { page, phone: own, errors } = await phone();
  await page.evaluate(() => new Promise<void>((done, fail) => { const asked = indexedDB.open('ebert', 1); asked.onsuccess = () => { const all = asked.result.transaction('kv', 'readwrite'), kv = all.objectStore('kv'), got = kv.get('library'); got.onsuccess = () => {
    const library = got.result, film = (id: string, title: string, tmdbId: number, markedWatched: string | null) => ({ id, title, year: 2007, filmLink: null, tmdbId, shortLink: null, seen: false, markedWatched, rating: null });
    // The open page may have added the film by now.
    library.films = library.films.filter((f: { id: string }) => f.id !== 'no-country-for-old-men-2007');
    library.films.push(film('no-country-for-old-men-2007', 'No Country for Old Men', 6977, '2026-12-26'), film('zodiac-2007', 'Zodiac', 1949, null));
    library.watchlist.push({ filmId: 'zodiac-2007', added: '2026-10-01' });
    library.notes.push({ id: 'one', filmId: 'no-country-for-old-men-2007', text: 'The phone downstairs', pillar: 'sound', moment: 'during', at: 2460, createdAt: '2026-12-26T20:41:00.000Z', updatedAt: '2026-12-26T20:41:00.000Z' });
    kv.put(library, 'library'); kv.put('from the second test', 'version');
  }; all.oncomplete = () => { asked.result.close(); done(); }; all.onabort = () => fail(all.error); }; }));
  await visit(page, 'film/no-country-for-old-men-2007/noticed');
  await page.getByRole('link', { name: 'Where next' }).tap();
  await page.getByText('The phone downstairs').waitFor();
  await page.getByText('In the same chapter, and on your watchlist').waitFor();
  await page.getByText('Sound off screen').tap();
  await page.waitForFunction(() => location.hash.startsWith('#/guide/sound-off-screen'));
  await page.locator('.top .back').first().tap();
  await page.waitForFunction(() => location.hash.endsWith('/next'));
  await visit(page, 'film/no-country-for-old-men-2007/sound');
  await page.getByText('You, at 0:41').waitFor();
  await visit(page, 'guide/sound-off-screen');
  await page.getByText('Your moment, 0:41').tap();
  await page.waitForFunction(() => location.hash === '#/film/no-country-for-old-men-2007/edit-one');
  await visit(page, 'film/dog-day-afternoon-1975/theme-1');
  await page.getByRole('link', { name: 'You Can See Everything' }).tap(); // the ribbon of Truth leads to its own page, and back is the theme
  await page.waitForFunction(() => location.hash === '#/film/you-can-see-everything-2026');
  await page.goBack();
  await page.waitForFunction(() => location.hash === '#/film/dog-day-afternoon-1975/theme-1');
  await visit(page, '');
  assert.equal(await page.locator('.tonight h1').first().textContent(), 'Zodiac'); // it stands first tonight
  assert.deepEqual(errors, []);
  await own.close();
});

test('back goes up one level, by the ribbon and by the phone', async () => {
  const { page, phone: own } = await phone();
  await visit(page, 'films');
  const go = async (to: string) => { await page.evaluate((to) => { const link = document.createElement('a'); link.href = `#/${to}`; document.body.append(link); link.click(); link.remove(); }, to); await page.waitForFunction((to) => location.hash === `#/${to}`, to); };
  await go(`film/${FILM}`);
  await page.locator('a[data-part="story"], a:has([data-part="story"])').first().tap();
  await page.waitForFunction(() => location.hash.endsWith('/story'));
  await go(`film/${FILM}/sound`); // from pillar to pillar is the same level
  await page.locator('.top .back').first().tap();
  await page.waitForFunction((film) => location.hash === `#/film/${film}`, FILM);
  await go(`film/${FILM}/camera`);
  await page.goBack();
  await page.waitForFunction((film) => location.hash === `#/film/${film}`, FILM);
  await page.goBack();
  await page.waitForFunction(() => location.hash === '#/films');
  await own.close();
});

test('on the way back up a name comes back with the page, and a picture does not jump', async () => {
  const { page, phone: own } = await phone();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, `film/${FILM}`);
  await page.locator('.weave .threads').waitFor();
  const seen = await page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame), name = document.querySelectorAll<HTMLElement>('.part .word')[2], ribbons = document.querySelector<HTMLCanvasElement>('.threads')!;
    document.body.style.paddingBottom = '2000px';
    const foot = () => ribbons.getBoundingClientRect().bottom + scrollY, end = document.querySelector<HTMLElement>('.top')!.offsetHeight - 44, steps: { goal: number; is: number }[] = [];
    // Every step is looked at in the very next frame, so nothing that needs time can have finished.
    for (const above of [-10, 8, 15, 22, 60]) {
      scrollBy(0, name.getBoundingClientRect().top - end - above); await frame(); await frame();
      steps.push({ goal: Math.max(0, Math.min(1, (name.getBoundingClientRect().top - end) / 30)), is: Number(getComputedStyle(name).opacity) });
    }
    const pen = ribbons.getContext('2d')!, look = () => pen.getImageData(0, 0, ribbons.width, ribbons.height).data.join();
    scrollTo(0, foot() + 200); await new Promise((done) => setTimeout(done, 400));
    const was = look(); await new Promise((done) => setTimeout(done, 400));
    return { steps, goesOn: look() !== was };
  });
  assert.ok(seen.steps.every(({ goal, is }) => Math.abs(goal - is) < 0.03) && seen.steps.some(({ is }) => is > 0.1 && is < 0.9), JSON.stringify(seen.steps));
  assert.ok(seen.goesOn); // it is still off the screen, and up to date when it comes back
  await own.close();
});

test('on Tonight the button stays from film to film, and its colour goes over', async () => {
  const { page, phone: own } = await phone();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, '');
  await page.locator('.shelf button').nth(1).waitFor();
  const seen = await page.evaluate(async () => {
    const act = document.querySelector<HTMLElement>('.act')!, button = act.querySelector('.btn')!, { top, left } = button.getBoundingClientRect(), wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
    const colours = () => [getComputedStyle(button, '::after').backgroundColor, getComputedStyle(button.querySelector('i')!).backgroundColor].join(' ');
    act.style.setProperty('--accent', '#ff0000'); await wait(900);
    const before = colours(), name = document.querySelector('.tonight h1')!.textContent;
    act.style.setProperty('--accent', '#0000ff'); await wait(200);
    const between = colours(); await wait(900);
    const after = colours();
    document.querySelectorAll<HTMLElement>('.shelf button')[1].click();
    let least = 1, moved = 0;
    for (let i = 0; i < 20; i++) { await wait(50); least = Math.min(least, Number(getComputedStyle(button).opacity)); const now = button.getBoundingClientRect(); moved = Math.max(moved, Math.abs(now.top - top), Math.abs(now.left - left)); }
    return { before, between, after, name, now: [...document.querySelectorAll('.tonight h1')].at(-1)!.textContent, same: document.querySelector('.act .btn') === button, buttons: document.querySelectorAll('.tonight section .btn').length, least, moved };
  });
  assert.notEqual(seen.now, seen.name);
  assert.ok(seen.same && seen.buttons === 1 && seen.least === 1 && seen.moved < 1, JSON.stringify(seen));
  assert.ok(seen.between !== seen.before && seen.between !== seen.after, JSON.stringify(seen)); // on its way
  await own.close();
});

test('the last evening is large in the Notebook, with its poster at the very top', async () => {
  const { page, phone: own } = await phone();
  await visit(page, `film/${FILM}/write`);
  await page.locator('textarea').fill('Oil, and milk.');
  await page.getByRole('button', { name: 'Save' }).tap();
  await page.waitForFunction(() => location.hash.endsWith('/notes'));
  await visit(page, 'notebook');
  await page.locator('.evenings .over').waitFor();
  assert.ok(await page.evaluate(() => document.querySelector('.evenings .opening')!.getBoundingClientRect().height > innerHeight * 0.5 && document.querySelector('.evenings .over')!.getBoundingClientRect().top <= 0));
  assert.equal(await page.locator('.evenings h1 a').getAttribute('href'), `#/film/${FILM}`);
  assert.equal(await page.locator('.evening .small-poster').count(), 0); // only the evenings before it have a small one
  await own.close();
});

test('a note can be about several pillars, and stands under each of them', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, `film/${FILM}/write-camera`);
  const full = () => page.locator('.stops [aria-pressed=true]').allTextContents(), bead = (name: string) => page.locator('.stops button', { hasText: name });
  assert.deepEqual(await full(), ['Camera']);
  await bead('Sound').tap();
  await bead('Story').tap();
  await until('three are chosen', async () => (await full()).length === 3);
  await bead('Story').tap();
  await until('one is let go', async () => (await full()).length === 2);
  await page.locator('textarea').fill('Far away, and loud.');
  await page.getByRole('button', { name: 'Save' }).tap();
  await page.waitForFunction(() => location.hash.endsWith('/camera')); // back to where it was begun
  await visit(page, `film/${FILM}/notes`);
  await page.getByText(/^Note, Camera and Sound, /).waitFor();
  await visit(page, 'notebook');
  await page.locator('.turns .sort > button').tap();
  await page.locator('.choices button', { hasText: 'Film' }).tap();
  await page.locator('.strip').first().waitFor();
  assert.deepEqual(await page.locator('.strip h2').allTextContents(), ['Camera', 'Sound']);
  assert.match((await page.locator('.book .words-of').allTextContents()).join(' '), /Note, also Sound, .*Note, also Camera, /);
  await page.locator('.book .words-of').first().tap();
  await until('both are still chosen', async () => (await full()).join() === 'Camera,Sound');
  assert.deepEqual(errors, []);
  await own.close();
});

test('a note is still there after the app is closed, and so are words not saved yet', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, `film/${FILM}/write`);
  await page.locator('textarea').fill('Oil, and milk.');
  await page.getByRole('button', { name: 'Save' }).tap();
  await page.waitForFunction(() => location.hash.endsWith('/notes'));
  await visit(page, 'notebook');
  await page.getByText('Oil, and milk.').first().waitFor();
  assert.equal(await page.locator('.evening').count(), 1); // it opens by evening
  const seen: Record<string, string> = { Film: '.row-of', Pillar: '.stops', Date: '.evening' };
  for (const way of Object.keys(seen)) {
    await page.locator('.turns .sort > button').tap();
    await page.locator('.choices button', { hasText: way }).tap();
    await page.locator(seen[way]).first().waitFor();
    assert.equal(await page.locator('.choices').count(), 0); // it closes, for there is no order to turn around
    assert.equal(await page.locator('.turns .sort > button').getAttribute('aria-label'), `Sort by: ${way}`);
  }
  await visit(page, `film/${FILM}`); // the note is behind its icon, never on the film's own page
  await page.locator('.marks-of a[aria-label=Notes]').waitFor();
  assert.equal(await page.getByText('Oil, and milk.').count(), 0);
  await visit(page, 'film/heat-1995/write');
  await page.locator('textarea').fill('Half a thou');
  await page.waitForTimeout(300);
  await visit(page, 'film/heat-1995/write');
  assert.equal(await page.locator('textarea').inputValue(), 'Half a thou');
  assert.deepEqual(errors, []);
  await own.close();
});

test('a poster is read beside the page, and on it where that cannot be done, with the same result', async () => {
  const read = async (workers: boolean) => {
    const { page, phone: own } = await phone({ workers });
    await visit(page, `film/${FILM}`);
    const look = await until('the poster is read', () => kept(page, `looks/${FILM}`));
    const answer = { look, workers: page.workers().length };
    await own.close();
    return answer;
  };
  const beside = await read(true), here = await read(false);
  assert.ok(beside.workers > 0);
  assert.equal(here.workers, 0);
  assert.deepEqual(beside.look, here.look);
});

test('a touch on a search can be typed after at once, in Films and in the Notebook', async () => {
  const { page, phone: own } = await phone();
  await visit(page, `film/${FILM}/write`); // the Notebook has a search once something is written
  await page.locator('textarea').fill('Oil, and milk.');
  await page.getByRole('button', { name: 'Save' }).tap();
  await page.waitForFunction(() => location.hash.endsWith('/notes'));
  for (const to of ['films', 'notebook']) {
    await move(page, to);
    await page.locator('.find').waitFor();
    // The iPhone brings its keyboard only for a box that gets the cursor while the touch is still being answered.
    assert.equal(await page.evaluate(() => { document.querySelector<HTMLElement>('.find')!.click(); return (document.activeElement as HTMLInputElement).type; }), 'search', to);
    await page.keyboard.type('oil');
    assert.equal(await page.locator('input[type=search]').inputValue(), 'oil');
  }
  await own.close();
});

test('the Guide is whole when it opens: at once, from a link, and with its words alone when its drawings cannot be had', async () => {
  const drawn = (page: Page, which: string) => page.evaluate((which) => [...document.querySelectorAll<HTMLCanvasElement>(which)].map((c) => c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.some((v) => v > 0)), which);
  const { page, phone: own, errors } = await phone();
  for (const to of ['guide', 'guide/light', 'tour/guide']) {
    await visit(page, to);
    await until(`the picture of ${to} is there`, async () => (await drawn(page, 'main .pinned canvas, .tour canvas'))[0]);
  }
  await visit(page, '');
  await move(page, 'guide');
  await page.locator('main .pinned h1', { hasText: 'Guide' }).waitFor();
  await until('its picture is there', async () => (await drawn(page, 'main .pinned canvas'))[0]);
  // Out of reach: the words are there all the same.
  await own.route(/\/assets\/(scenes|ideas|acts)-/, (route) => route.abort());
  await visit(page, 'guide/light');
  await page.locator('main .prose').first().waitFor();
  assert.equal(await page.locator('.shows').count(), 0);
  await move(page, 'guide/colour');
  await page.locator('main .pinned h1', { hasText: 'Colour' }).waitFor();
  assert.deepEqual(errors, []);
  await own.close();
});

test('every touch counts: twice on the shelf, a finger that strays, the words, and a card that still turns', async () => {
  const { page, phone: own, errors } = await phone();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  /** A finger on whatever is at the middle of `what`, with the click that a phone adds. */
  const touch = (what: string, strays = 0) => page.evaluate(async ([what, strays]) => {
    Element.prototype.setPointerCapture = () => {}; Element.prototype.hasPointerCapture = () => true;
    const box = document.querySelector(what as string)!.getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2, to = x + Number(strays), on = document.elementFromPoint(x, y)!;
    const how = (clientX: number) => ({ bubbles: true, clientX, clientY: y, pointerId: 1, isPrimary: true, pointerType: 'touch' });
    on.dispatchEvent(new PointerEvent('pointerdown', how(x)));
    await new Promise((done) => setTimeout(done, 40));
    if (strays) on.dispatchEvent(new PointerEvent('pointermove', how(to)));
    on.dispatchEvent(new PointerEvent('pointerup', how(to)));
    if (Math.abs(Number(strays)) < 10) on.dispatchEvent(new MouseEvent('click', { ...how(to), detail: 1, cancelable: true }));
  }, [what, strays]);
  const tonight = async () => { await visit(page, ''); await page.locator('.shelf button').nth(1).waitFor(); };
  for (const rest of [0, 150, 500]) {
    await tonight();
    const name = await page.locator('.shelf button').nth(1).getAttribute('aria-label');
    await touch('.shelf button:nth-child(2)');
    await page.waitForTimeout(rest);
    await touch('.shelf button:nth-child(2)');
    await until(`the film opens after ${rest} ms`, async () => /^film\/[^/]+$/.test(await at(page)));
    await page.locator('main h1', { hasText: name! }).first().waitFor();
  }
  for (const strays of [0, 12, 20]) { await tonight(); await touch('.large', strays); await until(`the film opens though the finger strayed ${strays}`, async () => (await at(page)).startsWith('film/')); }
  // As far as this it is a swipe, and one that was too short: nothing opens.
  await tonight(); await touch('.large', 28); await page.waitForTimeout(400);
  assert.equal(await at(page), '');
  await tonight(); await touch('.tonight .words-of'); await until('the film opens from its words', async () => (await at(page)).startsWith('film/'));
  // Two quick touches on the anecdotes turn two cards, and on the paper two sheets.
  await visit(page, `film/${FILM}/stories`);
  const card = async () => Number(/\d+/.exec(await page.locator('.stack-of').getAttribute('aria-label') ?? '')![0]);
  assert.equal(await card(), 1);
  /** Two touches in one breath, before anything has been drawn. */
  const twice = (what: string) => page.evaluate((what) => { const on = document.querySelector<HTMLElement>(what)!; on.click(); on.click(); }, what);
  await twice('.stack-of');
  await until('two cards are turned', async () => await card() === 3);
  await visit(page, `film/${FILM}/write`);
  await page.locator('.next-sheet').waitFor();
  await page.evaluate(() => { const on = document.querySelector('.top-sheet [aria-live]')!, seen = ((window as any).asked = [on.textContent]); new MutationObserver(() => { if (seen.at(-1) !== on.textContent) seen.push(on.textContent); }).observe(on, { subtree: true, childList: true, characterData: true }); });
  await twice('.next-sheet');
  await until('two sheets are turned', async () => await page.evaluate(() => (window as any).asked.length) === 3);
  await page.waitForTimeout(600);
  await touch('.next-sheet'); await page.waitForTimeout(150); await touch('.next-sheet'); // and while it turns
  await until('two more are turned', async () => await page.evaluate(() => (window as any).asked.length) === 5);
  assert.deepEqual(errors, []);
  await own.close();
});

test('back from another film leads to the very page it was opened from, where that was left', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, '');
  /** As a touch on a link to it. */
  const open = async (to: string) => { await page.evaluate((to) => { const link = document.createElement('a'); link.href = `#/${to}`; document.body.append(link); link.click(); link.remove(); }, to); await until(to, async () => await at(page) === to); };
  for (const to of [`film/${FILM}`, `film/${FILM}/camera`]) await open(to);
  await page.evaluate(() => scrollTo(0, 260));
  await until('it is scrolled', async () => await page.evaluate(() => scrollY) === 260);
  for (const to of ['film/heat-1995', 'film/heat-1995/lineage', 'film/ran-1985']) await open(to);
  for (const [to, named] of [['film/heat-1995/lineage', 'Lineage'], ['film/heat-1995', 'Heat'], [`film/${FILM}/camera`, 'Camera'], [`film/${FILM}`, 'There Will Be Blood'], ['', 'Tonight']]) {
    await page.getByRole('link', { name: `Back to ${named}` }).evaluate((link: HTMLElement) => link.click()); // Playwright's mouse misses it on some machines
    await until(`back at ${to || 'Tonight'}`, async () => await at(page) === to);
    if (to.endsWith('/camera')) await until('it is where it was left', async () => await page.evaluate(() => scrollY) === 260);
  }
  assert.deepEqual(errors, []);
  await own.close();
});

test('at the foot of a film’s page every pillar and theme is either whole or gone', async () => {
  for (const [height, top] of [[874, 62], [874, 0], [778, 0], [700, 20], [667, 20], [568, 0]]) {
    const { page, phone: own } = await phone({ width: 402, height });
    await visit(page, `film/${FILM}`);
    await page.locator('.part .who').getByText('Kevin').waitFor();
    await page.addStyleTag({ content: `.screen { --top: ${top}px !important; } :root { --base: ${top ? 22 : 0}px !important; }` });
    const words = await page.evaluate(async () => {
      scrollTo(0, 99999);
      await new Promise((done) => setTimeout(done, 150));
      return [...document.querySelectorAll<HTMLElement>('.part > *, .bands-of a > span')].map((word) => ({ name: word.textContent, top: Math.round(word.getBoundingClientRect().top), strong: Number(getComputedStyle(word).opacity) }));
    });
    const name = top + 54;
    for (const word of words) assert.equal(word.strong, word.top >= name ? 1 : 0, `${height} high: ${JSON.stringify(word)}`);
    await own.close();
  }
});

test('a touch on Tonight fills Watchlist too, and a second one takes both back', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, 'film/no-country-for-old-men-2007'); // not seen, and on no list
  const bead = (word: string) => page.locator('.own-bead', { hasText: word }), on = async () => [await bead('Tonight').getAttribute('aria-pressed'), await bead('Watchlist').getAttribute('aria-pressed')];
  await bead('Watchlist').waitFor();
  const before = await on();
  await bead('Tonight').tap();
  await until('both are full', async () => (await on()).join() === 'true,true');
  await bead('Tonight').tap();
  await until('both are as before', async () => (await on()).join() === before.join());
  assert.equal(before.join(), 'false,false');
  assert.deepEqual(errors, []);
  await own.close();
});

test('on a film’s page nothing that is written ever runs through the name at the top', async () => {
  const { page, phone: own, errors } = await phone();
  for (const to of [`film/${FILM}`, 'film/heat-1995']) { // with a pack, and with the request for one
    await visit(page, to);
    await page.locator('.part').first().waitFor();
    await page.addStyleTag({ content: '.screen { --top: 59px !important; }' });
    const through = await page.evaluate(async () => {
      const found: string[] = [], bar = document.querySelector<HTMLElement>('.top')!;
      for (let y = 0; y < document.documentElement.scrollHeight - innerHeight; y += 12) {
        scrollTo(0, y);
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        if (!bar.classList.contains('on')) continue;
        const name = bar.querySelector('.called')!.getBoundingClientRect();
        const strong = (e: Element | null): number => (e ? Number(getComputedStyle(e).opacity) * strong(e.parentElement) : 1);
        const texts = document.createTreeWalker(document.querySelector('.opening')!, NodeFilter.SHOW_TEXT);
        for (let text = texts.nextNode(); text; text = texts.nextNode()) {
          const range = document.createRange(); range.selectNodeContents(text);
          const { top, bottom, width } = range.getBoundingClientRect();
          if (width && text.textContent!.trim() && top < name.bottom - 6 && bottom > name.top && strong(text.parentElement) > 0.05) found.push(`${y}: ${text.textContent}`);
        }
      }
      return found;
    });
    assert.deepEqual(through, [], to);
  }
  assert.deepEqual(errors, []);
  await own.close();
});

test('on someone’s page a bead is full for a film seen, half full for one on the watchlist, and open otherwise', async () => {
  const { page, phone: own, errors } = await phone();
  const film = (tmdbId: number, title: string, year: number) => ({ tmdbId, title, year, released: `${year}-06-01`, poster: null, works: ['camera'], votes: 5000, minutes: 120, called: ['Cinematographer'] });
  await page.route(/\/(person|people)\b/, (route) => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { person: { id: 4, name: 'Robert Elswit', photo: null, known: 'camera', films: [film(7345, 'There Will Be Blood', 2007), film(949, 'Heat', 1995), film(1, 'Another Film', 2001)] } } }));
  await visit(page, `film/${FILM}/person-4-camera`);
  await page.locator('.made li').nth(2).waitFor();
  const beads = await page.locator('.made li').evaluateAll((all) => all.map((row) => [row.querySelector('.voice')!.textContent, row.querySelector('.reach')!.className, row.querySelector('.unseen')?.textContent ?? '']));
  assert.deepEqual(beads, [['Heat', 'reach half', ', on the watchlist'], ['Another Film', 'reach', ''], ['There Will Be Blood', 'reach full', ', seen']]);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, fullPage: true });
  assert.deepEqual(errors, []);
  await own.close();
});

test('a film term in a pack has a line under it even if the pack does not explain it, and leads to the Guide', async () => {
  const { page, phone: own, errors } = await phone();
  await page.evaluate(() => new Promise<void>((done) => { const asked = indexedDB.open('ebert', 1); asked.onsuccess = () => { const all = asked.result.transaction('kv', 'readwrite'), kv = all.objectStore('kv'), got = kv.get('library'); got.onsuccess = () => {
    const library = got.result; library.films = library.films.filter((f: { id: string }) => f.id !== 'memento-2000' && f.id !== 'memento');
    library.films.push({ id: 'memento', title: 'Memento', year: 2000, filmLink: null, tmdbId: 77, shortLink: null, seen: true, markedWatched: '2026-12-20', rating: null }); kv.put(library, 'library'); };
    all.oncomplete = () => { asked.result.close(); done(); }; }; }));
  await visit(page, 'film/memento/staging');
  await page.getByRole('button', { name: 'film noir' }).first().tap();
  await page.locator('.term-card').getByText('Film Art').waitFor();
  assert.equal(await page.locator('.term-card').getAttribute('aria-label'), 'Film noir');
  assert.deepEqual(errors, []);
  await own.close();
});

test('the Glossary: the menu leaves only what was chosen, All brings the rest back, and each term has a card', async () => {
  for (const width of [320, 393]) {
    const { page, phone: own, errors } = await phone({ width }), listed = page.locator('.every-word button'), on = page.locator('.every-word .on');
    await visit(page, 'guide/glossary');
    await listed.first().waitFor();
    const all = await listed.count();
    assert.ok(all > 100);
    assert.equal(await on.count(), 1);
    const menu = page.getByRole('button', { name: /^Show only/ }), about = async (name: string) => { await menu.tap(); await page.getByRole('menuitemradio', { name, exact: true }).tap(); await page.getByRole('menu').waitFor({ state: 'detached' }); };
    // All of the menu can be seen, above the bar.
    await menu.tap();
    const { left, right, bottom, bar } = await page.getByRole('menu').evaluate((el) => { const { left, right, bottom } = el.getBoundingClientRect(); return { left, right, bottom, bar: document.querySelector('.tabs')!.getBoundingClientRect().top }; });
    assert.ok(left >= 0 && right <= width && bottom <= bar, JSON.stringify({ left, right, bottom, bar }));
    await page.getByRole('menuitemradio', { name: 'Sound', exact: true }).tap();
    await until('only those about sound are left', async () => (await listed.count()) < 20);
    assert.equal(await menu.getAttribute('aria-label'), 'Show only: Sound');
    const drawn = () => page.evaluate(() => { const c = document.querySelector<HTMLCanvasElement>('.stage canvas')!; return c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.reduce((sum, v, i) => (sum * 31 + v * (i % 7)) % 1000003, 0); });
    // Chance chose what is on the stage now, so another term is put there first.
    const row = (term: string) => page.locator(`.every-word [data-term="${term}"]`);
    await row('Diegetic sound').tap();
    await page.locator('.term-card').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.term-card').waitFor({ state: 'detached' });
    const before = await until('the stage is drawn', drawn);
    await row('Sound bridge').tap();
    await page.locator('.term-card').getByText('Film Art').waitFor();
    assert.equal(await on.textContent(), 'Sound bridge');
    assert.equal(await page.locator('.acted').getAttribute('aria-label'), 'Sound bridge');
    await until('the stage shows it', async () => (await drawn()) !== before);
    await page.keyboard.press('Escape');
    await page.locator('.term-card').waitFor({ state: 'detached' });
    // The slip with the term on the stage opens its card too, wherever it stands in the list.
    await page.locator('.acted').tap();
    await page.locator('.term-card').waitFor();
    assert.equal(await page.locator('.term-card').getAttribute('aria-label'), 'Sound bridge');
    await page.keyboard.press('Escape');
    await page.locator('.term-card').waitFor({ state: 'detached' });
    // A finger takes the slip away from the next one. Too short a way brings it back, and a swipe the other way goes to the one before.
    const swipe = (by: number) => page.locator('.acted').evaluate(async (el, by) => {
      const send = (type: string, x: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 1, clientX: x })), rest = () => new Promise((r) => setTimeout(r, 60));
      el.setPointerCapture = () => {};
      send('pointerdown', 160); await rest();
      for (const part of [0.3, 0.6, 1]) { send('pointermove', 160 + by * part); await rest(); }
      const seen = [...el.querySelectorAll('.slip')].map((slip) => slip.getBoundingClientRect().left);
      await new Promise((r) => setTimeout(r, 200)); send('pointerup', 160 + by); (el as HTMLElement).click();
      return seen;
    }, by);
    const name = () => page.locator('.acted').getAttribute('aria-label');
    const [here, next] = await swipe(-120);
    assert.equal(Math.round(next - here), 120);
    const after = await until('the next term', async () => { const n = await name(); return n !== 'Sound bridge' && n; });
    await page.waitForTimeout(100); await swipe(-30); await page.waitForTimeout(100);
    assert.equal(await name(), after);
    await swipe(120);
    await until('the one before', async () => (await name()) === 'Sound bridge');
    assert.equal(await page.locator('.term-card').count(), 0);
    await about('All');
    await until('all are back', async () => (await listed.count()) === all);
    // Left in the middle of a drawing that moves. The slips lie in one place, and the list below stays where it is.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await visit(page, 'guide/glossary');
    await listed.first().waitFor();
    const top = () => listed.first().evaluate((row) => row.getBoundingClientRect().top), stood = await top();
    const lines = await until('one slip goes and the next one lies there', () => page.evaluate(() => { const both = [...document.querySelectorAll<HTMLElement>('.acted > .slip')]; return both.length === 2 ? both.map((slip) => slip.offsetTop) : null; }));
    assert.equal(new Set(lines).size, 1);
    assert.equal(await top(), stood);
    // Further down the slip stays under the page's name, and what it names is acted out.
    await page.evaluate(() => scrollTo(0, 1500));
    await page.waitForTimeout(100);
    const kept = await page.evaluate(() => { const at = (one: string) => document.querySelector(one)!.getBoundingClientRect(), slip = at('.acted > .slip'); return { gap: slip.top - at('.stage h1').bottom, foot: slip.bottom, bar: at('.tabs').top, hit: document.elementFromPoint(slip.left + 40, slip.top + slip.height / 2)!.closest('.acted') !== null }; });
    assert.ok(kept.gap > -10 && kept.gap < 40 && kept.hit, JSON.stringify(kept));
    assert.ok(kept.bar - kept.foot > 150, `only ${kept.bar - kept.foot} are left for the list`);
    // The card begins where the slip lies, as high as the slip, and can be seen from the first moment.
    const begins = await page.locator('.acted').evaluate(async (el) => {
      const lay = el.querySelector('.slip')!.getBoundingClientRect(); (el as HTMLElement).click(); await new Promise((r) => setTimeout(r));
      for (const a of document.getAnimations()) if ((a.effect as KeyframeEffect).target!.closest('.term-card')) { a.pause(); a.currentTime = 0; }
      const card = document.querySelector<HTMLElement>('.term-card .card')!, folded = parseFloat(getComputedStyle(card, '::before').bottom), now = card.getBoundingClientRect();
      const seen = [document.querySelector('.term-card')!, card].map((e) => getComputedStyle(e).opacity);
      document.getAnimations().forEach((a) => a.play());
      return { top: Math.abs(now.top - lay.top), foot: Math.abs(now.bottom - folded - lay.bottom), seen };
    });
    assert.ok(begins.top < 1 && begins.foot < 1, JSON.stringify(begins));
    assert.deepEqual(begins.seen, ['1', '1']);
    await page.keyboard.press('Escape');
    await page.locator('.term-card').waitFor({ state: 'detached' });
    for (let i = 0; i < 3; i++) { await visit(page, 'guide/glossary'); await listed.first().waitFor(); await page.waitForTimeout(300); await move(page, 'guide'); await page.locator('.every-word').waitFor({ state: 'detached' }); await page.waitForTimeout(300); }
    assert.deepEqual(errors, []);
    await own.close();
  }
});

test('a phone turned on its side is asked to stand, and then the page is where it was', async () => {
  const { page, phone: own, errors } = await phone();
  /** The browser turns by itself when it is wider than high; the side is only told for the other way round. */
  const turn = async (side: number) => {
    await page.evaluate((side) => Object.defineProperty(window, 'orientation', { value: side, configurable: true }), side);
    await page.setViewportSize(side ? { width: 852, height: 393 } : { width: 393, height: 852 });
  };
  await visit(page, `film/${FILM}/camera`);
  await page.getByText('Shot by').first().waitFor(); // it comes in above the text, which then stays in its place and is further down the page
  await page.evaluate(() => scrollTo(0, 260));
  await until('it is scrolled', async () => await page.evaluate(() => scrollY) === 260);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))); // so that the app has heard of it
  for (const side of [90, -90]) {
    await turn(side);
    const asks = page.getByText('Turn your phone upright');
    await asks.waitFor();
    const box = (await asks.boundingBox())!;
    assert.ok(box.x > 0 && box.x + box.width < 852 && box.height < 60, 'the words stand on one line');
    assert.equal(await page.locator('main h1').first().isVisible(), false);
    await turn(0);
    await asks.waitFor({ state: 'detached' });
    await until('the page is where it was', async () => await page.evaluate(() => scrollY) === 260);
    assert.ok(await page.locator('main h1').first().isVisible());
  }
  // Even a turn that nothing tells of ends the layer.
  await turn(90);
  await page.locator('.turn').waitFor();
  await page.evaluate(() => Object.defineProperty(window, 'orientation', { value: 0, configurable: true }));
  await page.locator('.turn').waitFor({ state: 'detached' });
  await turn(0);
  // A keyboard leaves less height than width too, but nothing was turned.
  await page.setViewportSize({ width: 393, height: 340 });
  assert.equal(await page.locator('.turn').count(), 0);
  assert.deepEqual(errors, []);
  await own.close();
});

test('a chapter on a whole film opens once the film has been seen, or when it is asked to', async () => {
  const { page, phone: own, errors } = await phone();
  const told = page.getByRole('heading', { name: 'What it does to you' }), waits = page.getByText('This has spoilers.');
  await visit(page, 'guide/tokyo-story');
  await waits.waitFor();
  assert.equal(await told.count(), 0);
  assert.equal(await page.getByText('The shots between the scenes.').count(), 0);
  await page.getByRole('button', { name: 'Read it anyway' }).evaluate((b: HTMLElement) => b.click());
  await told.waitFor();
  assert.equal(await waits.count(), 0);
  await visit(page, 'guide/suspense'); // an idea gives no film away
  await told.waitFor();
  // Once it is watched, nothing waits.
  await page.evaluate(() => new Promise<void>((done) => { const asked = indexedDB.open('ebert', 1); asked.onsuccess = () => { const all = asked.result.transaction('kv', 'readwrite'), kv = all.objectStore('kv'), got = kv.get('library'); got.onsuccess = () => {
    got.result.films.push({ ...got.result.films[0], id: 'tokyo-story-1953', title: 'Tokyo Story', year: 1953, shortLink: 'https://boxd.it/ts', seen: true });
    kv.put(got.result, 'library'); kv.put('from the chapter test', 'version');
  }; all.oncomplete = () => { asked.result.close(); done(); }; }; }));
  await visit(page, 'guide/tokyo-story');
  await told.waitFor();
  assert.equal(await waits.count(), 0);
  assert.deepEqual(errors, []);
  await own.close();
});

test('back from a chapter leads to the term it was opened from, in the Glossary as it was left', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, 'guide/glossary');
  const row = page.locator('.every-word button[data-term="Long take"]');
  await row.waitFor();
  await page.evaluate(() => scrollTo(0, 900));
  await until('it is scrolled', async () => await page.evaluate(() => scrollY) === 900);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const press = (where: ReturnType<Page['locator']>) => where.evaluate((el: HTMLElement) => el.click());
  await press(row);
  await press(page.locator('.term-card .onto'));
  await until('the chapter is open', async () => /^guide\/(?!glossary)/.test(await at(page)));
  await press(page.getByRole('link', { name: 'Back to Glossary' }));
  await until('the Glossary is back', async () => await at(page) === 'guide/glossary');
  await until('it is where it was left', async () => await page.evaluate(() => scrollY) === 900);
  // From one chapter to another, and back to the first.
  await visit(page, 'guide/moonrise-kingdom');
  await press(page.getByRole('button', { name: 'Read it anyway' }));
  await press(page.locator('.lesson [aria-haspopup="dialog"]').filter({ hasText: 'shoulder' }).first());
  await press(page.locator('.term-card .onto'));
  await until('the other chapter is open', async () => await at(page) !== 'guide/moonrise-kingdom');
  await press(page.getByRole('link', { name: 'Back to Moonrise Kingdom' }));
  await until('the first is back', async () => await at(page) === 'guide/moonrise-kingdom');
  assert.deepEqual(errors, []);
  await own.close();
});

test('a whole name in the search brings the person, whose page leads back to it', async () => {
  const { page, phone: own, errors } = await phone();
  const some = (id: number, title: string, year: number) => ({ tmdbId: id, title, year, poster: null, released: `${year}-01-01`, votes: 900, works: ['acting'], called: ['Actor'] });
  await page.route(`${API}/films?search**`, (route) => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { films: [], people: [{ id: 1158, name: 'Al Pacino', known: ['Heat'] }] } }));
  await page.route(`${API}/people**`, (route) => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { person: { id: 1158, name: 'Al Pacino', photo: null, known: 'acting', films: [some(240, 'The Godfather Part II', 1974), some(949, 'Heat', 1995)] } } }));
  await visit(page, 'films');
  const press = (where: ReturnType<Page['locator']>) => where.evaluate((el: HTMLElement) => el.click());
  await press(page.locator('button.find'));
  const field = page.getByRole('searchbox');
  // In a search a film shows where the reader stands with it, and in the lists it does not.
  assert.equal(await page.locator('.band > .reach').count(), 0);
  for (const [name, id, stands] of [['blood', FILM, 'full'], ['heat', 'heat-1995', 'half']]) {
    await field.fill(name);
    await page.locator(`.band[data-film="${id}"] > .reach.${stands}`).waitFor();
  }
  await field.fill('pacino');
  await press(page.getByRole('button', { name: 'Al Pacino' })); // the name first, and then the person
  await press(page.getByRole('link', { name: /^Al Pacino/ }));
  await page.getByRole('heading', { name: 'Al Pacino' }).waitFor();
  assert.equal(await at(page), 'person/1158');
  assert.equal(await page.title(), 'Al Pacino | Ebert');
  await press(page.locator('.made a, .made button').filter({ hasText: 'Heat' }));
  await until('the film is open', async () => (await at(page)).startsWith('film/heat'));
  await press(page.getByRole('link', { name: 'Back to Al Pacino' }));
  await until('the person is back', async () => await at(page) === 'person/1158');
  await press(page.getByRole('link', { name: 'Back to Films' }));
  await field.waitFor();
  assert.equal(await field.inputValue(), 'Al Pacino');
  assert.deepEqual(errors, []);
  await own.close();
});

test('in the Notebook a film’s name opens the film, and back goes to the Notebook as it was', async () => {
  const { page, phone: own, errors } = await phone();
  const now = '2026-12-02T20:00:00.000Z';
  await page.evaluate((note) => new Promise<void>((done) => { const asked = indexedDB.open('ebert', 1); asked.onsuccess = () => { const all = asked.result.transaction('kv', 'readwrite'), kv = all.objectStore('kv'), had = kv.get('library'); had.onsuccess = () => { had.result.notes.push(note); kv.put(had.result, 'library'); kv.put('with a note', 'version'); }; all.oncomplete = () => { asked.result.close(); done(); }; }; }), { id: 'one', filmId: FILM, text: 'The silence', pillars: ['sound'], createdAt: now, updatedAt: now });
  await page.reload();
  await visit(page, 'notebook');
  const press = (where: ReturnType<Page['locator']>) => where.first().evaluate((el: HTMLElement) => el.click());
  for (const way of ['Film', 'Pillar']) {
    await press(page.locator('.sort > button'));
    await press(page.locator('.sort button', { hasText: way }).last());
    for (const [link, to] of [[way === 'Film' ? '.opening h1 a' : '.chapter-of', `film/${FILM}`], ['.words-of', `film/${FILM}/edit-one`]]) {
      await press(page.locator(link));
      await until(`${link} is open`, async () => await at(page) === to);
      await press(page.getByRole('link', { name: 'Back to Notebook' }));
      await until('the Notebook is back', async () => await at(page) === 'notebook');
      await page.locator(link).first().waitFor(); // still sorted the same way
    }
  }
  assert.deepEqual(errors, []);
  await own.close();
});

test('after a longer way than a browser remembers, the bar and the way back still lead on', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, '');
  // From film to film, each a step further, more of them than WebKit keeps.
  await page.evaluate(async () => {
    for (let i = 0; i < 115; i++) {
      const link = document.createElement('a');
      link.href = `#/film/${i % 2 ? 'heat-1995' : 'ran-1985'}`;
      document.body.append(link); link.click(); link.remove();
      await new Promise((done) => setTimeout(done, 12));
    }
  });
  const bar = async (name: string, to: string) => { await page.getByRole('link', { name, exact: true }).first().evaluate((link: HTMLElement) => link.click()); await until(name, async () => await at(page) === to); };
  await bar('Notebook', 'notebook');
  await bar('Films', 'films');
  await bar('Tonight', '');
  assert.deepEqual(errors, []);
  await own.close();
});

test('impressions begun after a film and left are on its Notes, and a film marked as watched leaves Tonight', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, `film/${FILM}/stayed`);
  await page.locator('textarea').fill('It never lets go');
  await until('it is kept', async () => Object.values((await kept(page, 'library')).unsaved).includes('It never lets go'));
  await visit(page, `film/${FILM}/review`);
  assert.equal(await page.locator('textarea').inputValue(), 'It never lets go');
  // An older version kept them apart.
  await page.evaluate((film) => new Promise<void>((done) => { const asked = indexedDB.open('ebert', 1); asked.onsuccess = () => { const all = asked.result.transaction('kv', 'readwrite'), store = all.objectStore('kv'), got = store.get('library'); got.onsuccess = () => store.put({ ...got.result, unsaved: { [`${film} stayed`]: 'From before' } }, 'library'); all.oncomplete = () => { asked.result.close(); done(); }; }; }), FILM);
  await page.reload();
  await until('the older ones are there', async () => await page.locator('textarea').inputValue() === 'From before');
  await visit(page, 'film/no-country-for-old-men-2007');
  await page.getByRole('button', { name: 'Tonight', exact: true }).tap();
  await until('it is chosen', async () => (await kept(page, 'library')).pinned === 'no-country-for-old-men-2007');
  await page.getByRole('button', { name: 'Watched', exact: true }).tap();
  await until('Tonight is open again', async () => (await kept(page, 'library')).pinned === null);
  assert.deepEqual(errors, []);
  await own.close();
});

test('a touch on what stays at the top leads to the top of the page, and never through it', async () => {
  const { page, phone: own, errors } = await phone();
  const down = async (by: number) => { await page.evaluate((by) => scrollTo(0, by), by); await until('it is scrolled', async () => await page.evaluate(() => scrollY) > 200); await page.waitForTimeout(150); };
  const isUp = () => until('it is at the top', async () => await page.evaluate(() => scrollY) === 0);
  for (const to of ['guide', 'guide/looking', 'guide/close-up', `film/${FILM}`, `film/${FILM}/camera`, `film/${FILM}/reading`]) {
    await visit(page, to);
    await until('the page is long enough', async () => await page.evaluate(() => document.documentElement.scrollHeight - innerHeight) > 250);
    for (const y of to.startsWith('film') ? [30] : [30, 120]) {
      await down(700);
      await page.touchscreen.tap(230, y);
      await isUp();
      assert.equal(await at(page), to);
    }
  }
  // The lists of films, and the Notebook, where the buttons beside the name keep their own touch.
  await visit(page, `film/${FILM}/write`); // the Notebook has a search once something is written
  await page.locator('textarea').fill('Oil, and milk.');
  await page.getByRole('button', { name: 'Save' }).tap();
  await page.waitForFunction(() => location.hash.endsWith('/notes'));
  for (const [to, open, x, y] of [['films', 'Watched', 60, 60], ['notebook', 'Find in your notes', 60, 34]] as const) {
    await visit(page, to);
    await page.evaluate(() => { document.body.style.minHeight = '3000px'; });
    await down(700);
    await page.getByRole('button', { name: open }).tap();
    await page.waitForTimeout(500);
    if (to === 'films') assert.ok(await page.evaluate(() => scrollY) > 0, 'a button there does its own work');
    else await page.getByRole('button', { name: 'Leave the search' }).tap();
    await down(700);
    await page.touchscreen.tap(x, y);
    await isUp();
    assert.equal(await at(page), to);
  }
  await page.evaluate(() => { document.body.style.minHeight = ''; });
  await visit(page, 'guide/glossary');
  await down(500);
  const word = (await page.locator('.pinned h1 span').boundingBox())!, card = page.locator('dialog[open]');
  await page.touchscreen.tap(word.x + word.width / 2, word.y + word.height * 0.75); // its foot, right over the slip
  await isUp();
  assert.equal(await card.count(), 0);
  await down(500);
  const slip = (await page.locator('.acted .slip:not([aria-hidden="true"])').boundingBox())!;
  await page.touchscreen.tap(slip.x + slip.width / 2, slip.y + slip.height / 2);
  await card.waitFor();
  assert.deepEqual(errors, []);
  await own.close();
});

test('a passage that gives a film away waits for that film, and the rest of its chapter does not', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, 'guide/speed');
  const passage = page.locator('section, .told, div').filter({ has: page.getByRole('heading', { name: 'The last picture' }) }).last();
  await passage.getByText('This has spoilers.').waitFor();
  assert.equal(await page.getByText('This has spoilers.').count(), 1);
  await page.getByRole('heading', { name: 'Slow, then fast' }).waitFor();
  const before = (await page.locator('main').innerText()).length;
  await page.getByRole('button', { name: 'Read it anyway' }).tap();
  await until('it is open', async () => await page.getByText('This has spoilers.').count() === 0);
  assert.ok((await page.locator('main').innerText()).length > before + 100);
  assert.deepEqual(errors, []);
  await own.close();
});

test('the genre in the line under a film’s name leads to the Guide, and back to the film', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, `film/${FILM}`);
  await page.getByRole('link', { name: 'drama', exact: true }).tap();
  await until('the chapter is open', async () => await at(page) === `guide/drama/${FILM}`);
  await page.getByRole('heading', { name: 'Drama', exact: true }).waitFor();
  await page.getByRole('link', { name: 'Back to There Will Be Blood' }).tap();
  await until('it is back at the film', async () => await at(page) === `film/${FILM}`);
  assert.deepEqual(errors, []);
  await own.close();
});
