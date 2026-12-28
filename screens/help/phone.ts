// What the tests in screens/ share: the built app in the iPhone's browser engine, and a phone with some films on it.
// Nothing is asked of the Worker: films and a drawn poster come from here.
import { after, before } from 'node:test';
import { webkit, type Browser, type BrowserContext, type Locator, type Page } from 'playwright';
import { preview, type PreviewServer } from 'vite';
import { API } from '../../src/api.ts';
import type { Film, Library } from '../../src/library.ts';

export const FILM = 'there-will-be-blood-2007';
export const POSTER = '<svg xmlns="http://www.w3.org/2000/svg" width="342" height="513"><rect width="342" height="513" fill="#10131c"/><circle cx="171" cy="180" r="110" fill="#d8622a"/><rect y="330" width="342" height="60" fill="#2f8f83"/></svg>';
export const META = { tmdbId: 7345, poster: '/drawnposter.jpg', others: [], runtime: 158, genres: ['Drama'], crew: [{ name: 'Paul Thomas Anderson', job: 'Director' }, { name: 'Paul Thomas Anderson', job: 'Screenplay' }, { name: 'Robert Elswit', job: 'Director of Photography' }, { name: 'Dylan Tichenor', job: 'Editor' }, { name: 'Jack Fisk', job: 'Production Design' }, { name: 'Jonny Greenwood', job: 'Original Music Composer' }], cast: ['Daniel Day-Lewis', 'Paul Dano', 'Kevin J. O’Connor'], billed: [], ids: { 'Paul Thomas Anderson': 4762, 'Robert Elswit': 4, 'Jack Fisk': 5, 'Jonny Greenwood': 6, 'Daniel Day-Lewis': 11856, 'Paul Dano': 17142, 'Kevin J. O’Connor': 7 }, imdb: null, tomatoes: null, trailer: null };

export let server: PreviewServer, browser: Browser, home = '';
before(async () => {
  server = await preview({ preview: { port: 4310, strictPort: false }, logLevel: 'error' });
  home = server.resolvedUrls!.local[0];
  browser = await webkit.launch();
});
after(async () => { await browser?.close(); await server?.close(); });

/** What is saved on the phone under a name. `waitForFunction` cannot ask for it: it takes a promise for a yes. */
export const kept = (page: Page, name: string) => page.evaluate((name) => new Promise<any>((done) => { const asked = indexedDB.open('ebert', 1); asked.onsuccess = () => { const got = asked.result.transaction('kv').objectStore('kv').get(name); got.onsuccess = () => { asked.result.close(); done(got.result); }; }; }), name);

/** Asks again until there is an answer, for 8 seconds at most. */
export async function until<T>(what: string, ask: () => T | Promise<T>): Promise<NonNullable<T>> {
  for (const end = Date.now() + 8000; Date.now() < end; await new Promise((done) => setTimeout(done, 20))) { const answer = await ask(); if (answer) return answer; }
  throw new Error(`Waited too long until ${what}.`);
}

/** A phone of its own, with the films of someone who has used the app for a while. `online` false leaves the Worker out of reach. */
export async function phone({ width = 393, height = 852, online = true, largeText = false, workers = true } = {}): Promise<{ page: Page; phone: BrowserContext; errors: string[] }> {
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
export async function visit(page: Page, to: string) {
  await page.goto('about:blank'); // not a reload, which can come while the app is still laying its way back
  await page.goto(`${home}#/${to}`);
  await page.locator('main').waitFor();
  await page.evaluate(() => document.fonts.ready);
}
/** Goes to another page of the app while it is open. */
export const move = (page: Page, to: string) => page.evaluate((hash) => { location.hash = hash; }, `#/${to}`);
export const at = (page: Page) => page.evaluate(() => location.hash.replace(/^#\/?/, ''));
/** A finger that comes down on something, stays `long` ms, maybe slides a little, and is lifted. */
export const press = (what: Locator, long = 600, slides = 0) => what.first().evaluate((el, [long, slides]) => new Promise<void>((done) => {
  const box = el.getBoundingClientRect(), how = { bubbles: true, cancelable: true, clientX: box.left + 30, clientY: box.top + 30, pointerId: 7, isPrimary: true, pointerType: 'touch' };
  el.setPointerCapture = () => {};
  el.dispatchEvent(new PointerEvent('pointerdown', how));
  if (slides) el.dispatchEvent(new PointerEvent('pointermove', { ...how, clientY: how.clientY + slides }));
  setTimeout(() => { el.dispatchEvent(new PointerEvent('pointerup', how)); el.dispatchEvent(new MouseEvent('click', how)); done(); }, long);
}), [long, slides]);
