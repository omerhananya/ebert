// The built app in the iPhone's browser engine: what a long press brings up. Run with `npm run screens`, after a build.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Page } from 'playwright';
import { API } from '../src/api.ts';
import { at, FILM, kept, META, phone, press, until, visit } from './help/phone.ts';

const menu = (page: Page) => page.locator('dialog.long-press[open]');
const row = (page: Page, name: string) => menu(page).getByRole('button', { name, exact: true });
const gone = (page: Page) => menu(page).waitFor({ state: 'detached' });

test('a long press on a film changes what is true of it, and the page stays', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, 'films');
  const heat = page.locator('.band[data-film="heat-1995"]');
  await press(heat);
  assert.equal(await row(page, 'Watchlist').getAttribute('aria-pressed'), 'true');
  await row(page, 'Tonight').tap();
  await gone(page);
  assert.equal(await at(page), 'films');
  await until('it is chosen for tonight', async () => (await kept(page, 'library')).pinned === 'heat-1995');
  // One word for tonight: the same touch takes it off again.
  await press(heat);
  assert.equal(await row(page, 'Tonight').getAttribute('aria-pressed'), 'true');
  await row(page, 'Tonight').tap();
  await gone(page);
  await until('it is not', async () => (await kept(page, 'library')).pinned === null);
  await press(heat);
  await row(page, 'Watchlist').tap();
  await gone(page);
  await until('it is off the watchlist', async () => (await kept(page, 'library')).watchlist.every((w: { filmId: string }) => w.filmId !== 'heat-1995'));
  // A touch beside the menu changes nothing.
  await press(page.locator('.band[data-film="ran-1985"]'));
  await menu(page).locator('.haze').tap({ position: { x: 370, y: 20 } });
  await gone(page);
  assert.equal((await kept(page, 'library')).watchlist.length, 1);
  assert.deepEqual(errors, []);
  await own.close();
});

test('a short touch opens the film, and a finger that slides brings nothing up', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, 'films');
  const heat = page.locator('.band[data-film="heat-1995"]');
  await press(heat, 100);
  await until('its page is open', async () => await at(page) === 'film/heat-1995');
  await visit(page, 'films');
  await press(heat, 700, 30);
  assert.equal(await menu(page).count(), 0);
  assert.deepEqual(errors, []);
  await own.close();
});

test('a film that was seen has its score and a note, and one that is not on the phone comes onto it', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, `film/${FILM}`);
  await press(page.locator('.opening [data-hold]'));
  await menu(page).locator('.score').waitFor();
  assert.equal(await row(page, 'Request a pack').count(), 0); // it has one
  await row(page, 'Write a note').tap();
  await until('the paper is open', async () => await at(page) === `film/${FILM}/write`);
  await visit(page, 'guide/light');
  const stranger = page.locator('button[data-named]').first(), { title } = JSON.parse((await stranger.getAttribute('data-named'))!);
  await press(stranger);
  await menu(page).getByRole('heading').waitFor();
  await row(page, 'Watchlist').tap();
  await gone(page);
  assert.equal(await at(page), 'guide/light');
  const library = await until('it is kept', async () => { const l = await kept(page, 'library'); return l.watchlist.length === 3 && l; });
  const added = library.films.find((f: { title: string }) => f.title === title);
  assert.ok(added && library.watchlist.some((w: { filmId: string }) => w.filmId === added.id));
  assert.deepEqual(errors, []);
  await own.close();
});

test('a long press on a note offers to change it, and takes it away after asking', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, `film/${FILM}/write`);
  await page.locator('textarea').first().fill('The train comes in from the left.');
  await page.getByRole('button', { name: 'Save' }).tap();
  await until('it is kept', async () => (await kept(page, 'library')).notes.length === 1);
  await visit(page, 'notebook');
  const note = page.locator('a.words-of');
  await press(note);
  await row(page, 'Edit').tap();
  await until('it is open', async () => /\/edit-/.test(await at(page)));
  await visit(page, 'notebook');
  await press(note);
  await row(page, 'Delete').tap();
  await row(page, 'Delete it for good').waitFor();
  assert.equal((await kept(page, 'library')).notes.length, 1);
  await new Promise((done) => setTimeout(done, 650)); // a second touch by accident does not count
  await row(page, 'Delete it for good').tap();
  await until('it is gone', async () => (await kept(page, 'library')).notes.length === 0);
  assert.deepEqual(errors, []);
  await own.close();
});

test('the menu opens just below the finger, and is always whole', async () => {
  const { page, phone: own } = await phone();
  await visit(page, 'films');
  const film = page.locator('.band[data-film="heat-1995"]');
  const finger = (await film.boundingBox())!.y + 30;
  await press(film);
  await menu(page).waitFor();
  const place = () => page.locator('.held').evaluate((el) => { const { top, bottom } = el.getBoundingClientRect(); return { top, below: innerHeight - bottom }; });
  assert.ok(Math.abs((await place()).top - finger - 16) <= 1, `${(await place()).top} for a finger at ${finger}`);
  await page.keyboard.press('Escape'); await gone(page);
  await visit(page, '');
  await page.locator('.shelf button').first().waitFor();
  await press(page.locator('.shelf button')); // at the foot of the screen
  await menu(page).waitFor();
  assert.ok(Math.abs((await place()).below - 44) <= 1, `${(await place()).below} below`);
  await own.close();
});

test('asking for a pack in the menu fills the same ribbon as on the page of the film', async () => {
  const { page, phone: own } = await phone();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const open = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' };
  await page.route(`${API}/films**`, (route) => route.fulfill({ headers: open, json: { film: { ...META, tmdbId: 949 } } }));
  let free = () => {}, asked = 0;
  await page.route(`${API}/requests`, async (route) => { asked++; await new Promise<void>((done) => { free = done; }); await route.fulfill({ headers: open, json: { url: 'https://example.com/1' } }); });
  const ribbon = (of: string) => page.locator(`${of} > .fills`).evaluate((el) => { const { clipPath, transitionDuration, transitionTimingFunction } = getComputedStyle(el, '::after'); return { open: clipPath, transitionDuration, transitionTimingFunction }; });
  await visit(page, 'film/heat-1995');
  await page.locator('.request').waitFor();
  const there = await ribbon('.request');
  await visit(page, 'films');
  await press(page.locator('.band[data-film="heat-1995"]'));
  const ask = menu(page).locator('.held-row', { hasText: 'Request a pack' });
  await ask.waitFor();
  assert.deepEqual(await ribbon('.held-row[data-sent=no]:last-of-type'), there);
  await ask.tap();
  await until('it is on its way', async () => asked === 1 && await ask.getAttribute('data-sent') === 'going');
  const part = () => ask.locator('.fills').evaluate((el) => Number(/([\d.]+)%/.exec(getComputedStyle(el, '::after').clipPath)?.[1] ?? 0));
  const early = await part(); await page.waitForTimeout(300);
  assert.ok(await part() < early, 'it does not fill'); // what is still cut off on the right
  free();
  await gone(page);
  await own.close();
});

test('a pack can be asked for from the menu of a film that is not on the phone, once it is out', async () => {
  const { page, phone: own, errors } = await phone();
  const open = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' }, year = new Date().getFullYear();
  const films = [{ title: 'Zodiac', year: 2007, released: '2007-03-02' }, { title: 'Zodiac Now', year, released: `${year}-01-01` }, { title: 'Zodiac Later', year: year + 1, released: `${year + 1}-06-01` }].map((film, i) => ({ ...film, tmdbId: 990001 + i, poster: null }));
  await page.route(/\/films\?search=/, (route) => route.fulfill({ headers: open, json: { films, people: [] } }));
  const asked: { title: string; tmdbId: number }[] = [];
  await page.route(`${API}/requests`, (route) => { if (route.request().method() === 'POST') asked.push(route.request().postDataJSON()); return route.fulfill({ headers: open, json: { url: 'https://example.com/1' } }); });
  await visit(page, 'films');
  await page.locator('.find').first().tap();
  await page.getByRole('searchbox').fill('zodiac');
  const named = (title: string) => page.locator(`button[data-named*='"title":"${title}"']`);
  await named('Zodiac Later').waitFor();
  await press(named('Zodiac Later'));
  await row(page, 'Watchlist').waitFor();
  assert.equal(await menu(page).getByText('Request a pack').count(), 0);
  await page.keyboard.press('Escape'); await gone(page);
  await press(named('Zodiac Now'));
  await menu(page).getByText('Request a pack').waitFor();
  await page.keyboard.press('Escape'); await gone(page);
  await press(named('Zodiac'));
  await menu(page).getByText('Request a pack').tap();
  await gone(page);
  assert.deepEqual(asked.map((a) => [a.title, a.tmdbId]), [['Zodiac', 990001]]);
  const film = await until('it is on the phone', async () => (await kept(page, 'library')).films.find((f: { tmdbId: number }) => f.tmdbId === 990001));
  assert.ok((await kept(page, 'requested'))[film.id], 'the request is not known as its own');
  assert.equal((await kept(page, 'library')).watchlist.some((w: { filmId: string }) => w.filmId === film.id), false);
  await visit(page, `film/${film.id}`);
  await page.locator('.request[data-sent=yes]').waitFor();
  assert.deepEqual(errors, []);
  await own.close();
});

test('the ribbons in the menu have the colour of the film, also for one that is not on the phone, wherever it is found', async () => {
  const { page, phone: own } = await phone();
  await visit(page, 'films');
  const ribbon = () => page.locator('.held-row .fills').first().evaluate((el) => getComputedStyle(el).getPropertyValue('--lit').trim());
  await press(page.locator(`.band[data-film="heat-1995"]`));
  await row(page, 'Tonight').waitFor();
  const grey = await ribbon();
  await page.keyboard.press('Escape'); await gone(page);
  await page.evaluate(() => {
    const film = document.createElement('div');
    film.id = 'found'; film.dataset.named = JSON.stringify({ title: 'Zodiac', year: 2007, tmdbId: 990001, poster: '/drawnposter.jpg' });
    film.style.cssText = '--own: rgb(1, 2, 3); position: fixed; top: 200px; left: 0; width: 200px; height: 60px; z-index: 9'; // as on a page with a colour of its own
    document.querySelector('main')!.append(film);
  });
  await press(page.locator('#found'));
  await row(page, 'Tonight').waitFor();
  const colour = await until('its poster is read', async () => { const now = await ribbon(); return now !== grey ? now : ''; });
  const [r, g, b] = colour.match(/\d+/g)!.map(Number);
  assert.ok(r > g && g > b && r > 150, `${colour} is not the orange of the poster`);
  await own.close();
});

test('resting on a film in the row of Tonight brings up its own menu, and the film shown stays', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, '');
  await page.locator('.shelf button').first().waitFor();
  await page.evaluate(() => { Element.prototype.setPointerCapture = () => {}; }); // the finger here is made up
  const names = () => page.locator('.shelf button').evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')));
  const large = () => page.locator('.tonight .large').getAttribute('data-hold');
  const row = await names(), shown = await large();
  await press(page.locator('.shelf button'));
  await menu(page).waitFor();
  assert.equal(await menu(page).getAttribute('aria-label'), row[0]);
  assert.deepEqual([await names(), await large()], [row, shown]);
  await page.keyboard.press('Escape'); await gone(page);
  assert.deepEqual([await names(), await large()], [row, shown]);
  await press(page.locator('.shelf button'), 80); // a touch
  await until('the film is shown', async () => (await large()) !== shown);
  assert.notEqual((await names())[0], row[0]);
  assert.deepEqual(errors, []);
  await own.close();
});

test('the menu is swiped away in any direction, a small pull brings it back, and nothing is picked', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, 'films');
  await page.evaluate(() => { Element.prototype.setPointerCapture = () => {}; }); // the finger here is made up
  const film = page.locator('.band[data-film="heat-1995"]'), before = await kept(page, 'library');
  const swipe = (x: number, y: number) => row(page, 'Tonight').evaluate(async (el, [x, y]) => {
    const how = (part: number) => ({ bubbles: true, cancelable: true, clientX: 200 + x * part, clientY: 500 + y * part, pointerId: 9, isPrimary: true, pointerType: 'touch' });
    el.dispatchEvent(new PointerEvent('pointerdown', how(0)));
    for (const part of [.3, .6, 1]) { await new Promise((next) => setTimeout(next, 30)); el.dispatchEvent(new PointerEvent('pointermove', how(part))); }
    await new Promise((next) => setTimeout(next, 120)); // it rests before it is let go
    el.dispatchEvent(new PointerEvent('pointerup', how(1)));
    el.dispatchEvent(new MouseEvent('click', how(1)));
  }, [x, y]);
  for (const [x, y] of [[0, 90], [0, -90], [90, 0], [-90, 0]]) {
    await press(film); await menu(page).waitFor();
    await swipe(x / 3, y / 3);
    await page.waitForTimeout(300);
    assert.equal(await menu(page).count(), 1);
    await swipe(x, y); await gone(page);
  }
  assert.deepEqual(await kept(page, 'library'), before);
  assert.deepEqual(errors, []);
  await own.close();
});
