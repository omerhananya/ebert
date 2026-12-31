// The built app in the iPhone's browser engine. Going from page to page, Tonight, and the lists. Run with `npm run screens`, after a build.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Page } from 'playwright';
import { API } from '../src/api.ts';
import type { Film } from '../src/library.ts';
import { FILM, META, kept, until, phone, visit, move, at } from './help/phone.ts';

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
  const shown = () => page.locator('.words-of:not([inert]) h1').textContent(), row = () => shelf.evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')!)), plain = (name: string) => name.replaceAll("'", '’');
  const heard = [await said.textContent()], first = (await shown())!, stood = await row(), beside = shelf.nth(0);
  assert.ok(!stood.map(plain).includes(first), 'the film that is shown is not on the shelf as well');
  for (let i = 0; i < 2; i++) {
    await beside.evaluate((b) => (b as HTMLElement).click());
    await until('the other film is shown', async () => await shown() === plain(stood[0]));
    const now = await row();
    assert.deepEqual([plain(now[0]), ...now.slice(1)], [first, ...stood.slice(1)], 'the two have changed places, and nothing else has moved');
    await beside.evaluate((b) => (b as HTMLElement).click());
    await until('the film is back', async () => await shown() === first);
    assert.deepEqual(await row(), stood);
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
    act.style.setProperty('--accent', '#ff0000'); await wait(1100);
    const before = colours(), name = document.querySelector('.tonight h1')!.textContent;
    act.style.setProperty('--accent', '#0000ff'); await wait(650); // it comes after the words
    const between = colours(); await wait(700);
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

test('the first film begins in a straight line, and the line of the search lies right on it', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, 'films');
  const tops = () => page.evaluate(() => { const at = (s: string) => document.querySelector(s)!.getBoundingClientRect(); return { row: at('.stays').bottom, first: at('.bands').top }; });
  const { row, first } = await tops();
  assert.ok(Math.abs(row - first) < 1, `${first - row} px apart`);
  assert.deepEqual(await page.locator('.band').evaluateAll((all) => all.slice(0, 2).map((b) => b.querySelectorAll('.seam').length)), [0, 1]);
  await page.locator('button.find').tap();
  const line = (await page.locator('.rule').boundingBox())!, now = await tops();
  assert.ok(line.y < now.first && line.y + line.height >= now.first && line.y + line.height < now.first + 2, 'the line is not on the edge');
  assert.deepEqual([line.x, line.width], [0, 393]);
  assert.deepEqual(errors, []);
  await own.close();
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
  await page.getByText('Shot by').first().waitFor(); // it comes in above the text and moves it down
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

test('every film on Films has a line of its own or one it shares, and the line fits', async () => {
  const { page, phone: own, errors } = await phone({ width: 375, height: 667 });
  const known: Record<string, object> = { Heat: { ...META, tmdbId: 949, cast: ['Al Pacino'], ids: {}, crew: [] }, Ran: { ...META, tmdbId: 11645, cast: ['Tatsuya Nakadai'], ids: {}, crew: [] } };
  await page.route((url) => url.href.startsWith(API) && !url.pathname.startsWith('/posters/'), (route) => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { film: known[new URL(route.request().url()).searchParams.get('title') ?? ''] ?? META, person: null } }));
  await visit(page, 'films');
  const lines = () => page.locator('.band-name .caption').allTextContents();
  await until('both have their line', async () => (await lines()).slice(0, 2).join() === '1995, essential thriller,1985, starring Tatsuya Nakadai');
  assert.ok((await page.locator('.band-name .caption').evaluateAll((all) => (all as HTMLElement[]).map((one) => one.offsetHeight / parseFloat(getComputedStyle(one).lineHeight)))).every((rows) => rows < 1.5), 'a line is broken in two');
  await page.getByRole('button', { name: 'Watched', exact: true }).tap();
  await until('the watched one too', async () => (await lines()).some((line) => line.endsWith('starring Daniel Day-Lewis')));
  assert.deepEqual(errors, []);
  await own.close();
});

test('a poster on Tonight never shows its bare edge, also when the phone draws nothing at first', async () => {
  const { page, phone: own, errors } = await phone();
  // Every film here has a poster of its own.
  let ids = 9000;
  await page.route((url) => url.href.startsWith(API) && !url.pathname.startsWith('/posters/'), (route) => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { film: { ...META, tmdbId: ++ids, poster: `/drawn${ids}.jpg` }, person: null } }));
  await page.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.drawImage as (...all: unknown[]) => void, asked = new Map<string, number>();
    // The first tries with every copy of a poster draw nothing, as on a phone.
    CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...all: unknown[]) {
      const image = all[0];
      if (image instanceof HTMLImageElement) { const n = asked.get(image.src) ?? 0; asked.set(image.src, n + 1); if (n < 8) return; }
      draw.apply(this, all);
    } as typeof CanvasRenderingContext2D.prototype.drawImage;
    const bare: string[] = (window as unknown as { bare: string[] }).bare = [];
    const look = () => {
      for (const poster of document.querySelectorAll<HTMLElement>('.cover .poster')) {
        const sink = poster.querySelector<HTMLCanvasElement>('.sink-of'), image = poster.querySelector('img');
        if (!sink || !image?.complete || getComputedStyle(poster).opacity === '0') continue;
        (window as unknown as { seen: boolean }).seen = true;
        if (!sink.width || !sink.getContext('2d')!.getImageData(sink.width >> 1, sink.height - 4, 1, 1).data[3]) bare.push(image.src);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await visit(page, '');
  await page.locator('.shelf button').nth(1).waitFor();
  await until('a poster is there', () => page.evaluate(() => (window as unknown as { seen?: boolean }).seen));
  await page.locator('.shelf button').nth(1).tap();
  await page.waitForTimeout(1200);
  assert.deepEqual(await page.evaluate(() => (window as unknown as { bare: string[] }).bare), []);
  assert.deepEqual(errors, []);
  await own.close();
});

test('a poster on Tonight reaches down to the words, also when its title begins far above them', async () => {
  for (const height of [667, 852]) {
    const { page, phone: own, errors } = await phone({ height });
    const ids: Record<string, number> = { Heat: 9001, Ran: 9002 };
    let answers = true;
    await page.route((url) => url.href.startsWith(API), (route) => {
      const headers = { 'access-control-allow-origin': '*' };
      if (new URL(route.request().url()).pathname.startsWith('/posters/')) return route.fulfill({ headers, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="342" height="513"><rect width="342" height="513" fill="#e8c040"/><circle cx="171" cy="150" r="90" fill="#a02818"/></svg>' });
      if (!answers) return route.abort(); // or the posters would be read again
      const id = ids[new URL(route.request().url()).searchParams.get('title') ?? ''];
      return route.fulfill({ headers, json: { film: id ? { ...META, tmdbId: id, poster: `/drawn${id}.jpg` } : null, person: null } });
    });
    /** Says at which row the title of every poster begins, once all of them have been read. */
    const titled = (stop: number) => page.evaluate((stop) => new Promise<boolean>((done) => {
      const asked = indexedDB.open('ebert', 1);
      asked.onsuccess = () => {
        const all = asked.result.transaction('kv', 'readwrite'), cursor = all.objectStore('kv').openCursor();
        let read = 0;
        cursor.onsuccess = () => { const c = cursor.result; if (!c) return; if (['looks/heat-1995', 'looks/ran-1985'].includes(String(c.key)) && c.value?.place) { read++; c.update({ ...c.value, place: { ...c.value.place, stop, empty: 0 } }); } c.continue(); };
        all.oncomplete = () => { asked.result.close(); done(read === 2); };
      };
    }), stop);
    const reaches: number[] = [];
    await visit(page, '');
    for (const stop of [80, 52]) {
      await until('the posters have been read', () => titled(stop));
      answers = false;
      await visit(page, '');
      await page.locator('.cover .sink-of[data-drawn]').first().waitFor();
      await page.waitForTimeout(500);
      // How far down the poster can still be seen, at its left edge.
      const strip = (await page.screenshot({ clip: { x: 4, y: 0, width: 2, height } })).toString('base64');
      reaches.push(await page.evaluate(async (strip) => {
        const image = new Image(); image.src = `data:image/png;base64,${strip}`; await image.decode();
        const c = document.createElement('canvas'); c.width = 1; c.height = image.height;
        const g = c.getContext('2d')!; g.drawImage(image, 0, 0);
        const { data } = g.getImageData(0, 0, 1, c.height);
        let y = 0;
        while (y < c.height && data[y * 4] > 60) y++;
        return y / 2;
      }, strip));
    }
    assert.ok(reaches[0] > 150 && Math.abs(reaches[0] - reaches[1]) < 20, `on a page ${height} high one ends at ${reaches[0]}, and one with a high title at ${reaches[1]}`);
    assert.deepEqual(errors, []);
    await own.close();
  }
});

test('no line of the poster is left under its fade while one film becomes another', async () => {
  const { page, phone: own, errors } = await phone();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let ids = 9000;
  await page.route((url) => url.href.startsWith(API), (route) => { // white posters, on which such a line is seen best
    if (new URL(route.request().url()).pathname.startsWith('/posters/')) return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="342" height="513"><rect width="342" height="513" fill="#fff"/></svg>' });
    return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { film: { ...META, tmdbId: ++ids, poster: `/white${ids}.jpg` }, person: null } });
  });
  await visit(page, '');
  await page.locator('.cover .sink-of[data-drawn]').first().waitFor();
  await page.waitForTimeout(600);
  await page.locator('.shelf button').nth(1).tap();
  await until('the next one has its fade', () => page.evaluate(() => document.querySelectorAll('.cover .sink-of[data-drawn]').length === 2));
  for (const t of [200, 300, 400, 500, 600]) {
    const foot = await page.evaluate((t) => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = t; } return document.querySelector('.cover:last-child')!.getBoundingClientRect().bottom; }, t);
    const strip = (await page.screenshot({ clip: { x: 0, y: Math.floor(foot) - 6, width: 393, height: 12 } })).toString('base64');
    const lightest = await page.evaluate(async (strip) => {
      const image = new Image(); image.src = `data:image/png;base64,${strip}`; await image.decode();
      const c = document.createElement('canvas'); c.width = image.width; c.height = image.height;
      const g = c.getContext('2d')!; g.drawImage(image, 0, 0);
      const { data } = g.getImageData(c.width * 0.9, 0, 30, c.height); // beside the words
      return Math.max(...data.filter((_, i) => i % 4 !== 3));
    }, strip);
    assert.ok(lightest < 30, `a line as light as ${lightest} after ${t} ms`);
  }
  assert.deepEqual(errors, []);
  await own.close();
});

test('without a connection the names on the shelf stand clear of the dark at its foot', async () => {
  const { page, phone: own } = await phone({ online: false });
  await visit(page, '');
  const names = page.locator('.shelf .voice');
  await names.first().waitFor();
  const seen = await names.evaluateAll((all) => all.map((one) => { const words = document.createRange(); words.selectNodeContents(one); const { top, bottom, right } = words.getBoundingClientRect(), place = one.closest('button')!.getBoundingClientRect(); return { name: one.textContent, high: (top - place.top) / place.height, low: (bottom - place.top) / place.height, fits: right <= place.right }; }));
  for (const one of seen) assert.ok(one.high < 0.15 && one.low < 0.75 && one.fits, JSON.stringify(one));
  await own.close();
});

test('without a connection a film on the Films page is its name, large and whole, and with one its poster', async () => {
  for (const online of [false, true]) {
    const { page, phone: own, errors } = await phone({ online });
    await visit(page, 'films');
    if (online) {
      await page.getByRole('button', { name: 'Watched', exact: true }).tap();
      await page.locator('.band .put img').first().waitFor(); await page.waitForTimeout(900);
      assert.equal(await page.locator('.band:has(.put img) > .as-card').count(), 0);
    } else {
      await page.locator('.as-card').nth(1).waitFor();
      const names = await page.locator('.as-card').evaluateAll((all) => all.map((one) => { const { left, right, top } = one.firstElementChild!.getBoundingClientRect(); return { name: one.textContent, size: parseFloat(getComputedStyle(one).fontSize), fits: left >= 0 && right <= innerWidth && top >= one.parentElement!.getBoundingClientRect().top }; }));
      for (const one of names) assert.ok(one.size > 46 && one.fits, JSON.stringify(one));
    }
    assert.deepEqual(errors, []);
    await own.close();
  }
});

test('an empty Notebook leads to a first note, on the last film seen', async () => {
  const { page, phone: own } = await phone();
  await visit(page, 'notebook');
  const write = page.getByRole('link', { name: 'Write a note' });
  const box = (await write.boundingBox())!, bar = (await page.locator('.tabs').boundingBox())!;
  assert.ok(box.height >= 44 && box.y + box.height < bar.y);
  await write.tap();
  await page.locator('textarea').waitFor();
  assert.equal(await at(page), `film/${FILM}/write`);
  await own.close();
});

test('the director and the genre are as large as a finger, and so is a source that stands alone', async () => {
  const { page, phone: own } = await phone();
  const high = (which: string) => page.locator(which).evaluateAll((all) => all.map((one) => Math.min(...[...one.getClientRects()].map((r) => r.height))));
  await visit(page, `film/${FILM}`);
  await page.locator('.opening .facts .who').nth(1).waitFor();
  for (const h of await high('.opening .facts .who')) assert.ok(h >= 44, `${h}`);
  await visit(page, `film/${FILM}/story`);
  await page.locator('.by > span:only-child a').first().waitFor();
  for (const h of await high('.by > span:only-child a')) assert.ok(h >= 43, `${h}`);
  await own.close();
});

test('in a search what is found on the phone stands high and never moves, and scrolling puts the keyboard away', async () => {
  const { page, phone: own, errors } = await phone();
  let free = () => {}, asked = 0;
  await page.route(`${API}/films?search**`, async (route) => { asked++; await new Promise<void>((done) => { free = done; }); await route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { films: [{ tmdbId: 1, title: 'Heat Wave', year: 1990, poster: null }], people: [{ id: 5, name: 'Heat Someone', known: ['A Film'] }, { id: 6, name: 'Another Heat', known: ['A Film'] }] } }); });
  await visit(page, 'films');
  await page.locator('button.find').tap();
  await page.getByRole('searchbox').fill('heat');
  const film = page.locator('.band[data-film="heat-1995"]'), top = async () => (await film.boundingBox())!.y;
  await film.waitFor();
  await until('it is asked for', () => asked);
  const before = await top();
  assert.ok(before < 200, `it begins at ${before}`);
  free();
  await page.getByText('Heat Wave').waitFor();
  assert.equal(await top(), before);
  const focused = () => page.evaluate(() => document.activeElement?.tagName);
  assert.equal(await focused(), 'INPUT');
  await film.evaluate((el) => { const touch = (kind: string, y: number) => { const e = new Event(kind, { bubbles: true }); Object.defineProperty(e, 'touches', { value: [{ clientY: y }] }); el.dispatchEvent(e); }; touch('touchstart', 300); touch('touchmove', 296); });
  assert.equal(await focused(), 'INPUT'); // a finger that only strays
  await film.evaluate((el) => { const e = new Event('touchmove', { bubbles: true }); Object.defineProperty(e, 'touches', { value: [{ clientY: 260 }] }); el.dispatchEvent(e); });
  assert.notEqual(await focused(), 'INPUT');
  assert.deepEqual(errors, []);
  await own.close();
});

/** A finger on the page that slides sideways in steps, and is lifted. `look` is asked while it is still down. */
const slide = (page: Page, on: string, by: number, { y = 0, x = 200, fast = false } = {}) => page.locator(on).first().evaluate(async (el, [by, y, x, fast]) => {
  const send = (kind: string, dx: number, dy: number) => { const touch = { identifier: 1, clientX: x + dx, clientY: 500 + dy, target: el }; const e = new Event(kind, { bubbles: true, cancelable: true }); Object.assign(e, { touches: kind === 'touchend' ? [] : [touch], changedTouches: [touch] }); el.dispatchEvent(e); };
  const frame = () => new Promise((done) => setTimeout(done, fast ? 8 : 24));
  send('touchstart', 0, 0);
  const steps = fast ? 4 : 8; // few and large ones stay a flick on a slow computer too
  for (let i = 1; i <= steps; i++) { await frame(); send('touchmove', by * i / steps, y * i / steps); }
  if (!fast) { await new Promise((done) => setTimeout(done, 120)); send('touchmove', by, y); await new Promise((done) => setTimeout(done, 100)); }
  const part = document.querySelector<HTMLElement>('.tinted > :not(.top, .shade)');
  const seen = { moved: part?.style.transform ?? '', standing: document.querySelectorAll('.standing').length };
  send('touchend', by, y);
  return seen;
}, [by, y, x, fast] as [number, number, number, boolean]);

test('a swipe on a page with beads goes to the one beside it, from the first one back, and after the last nowhere', async () => {
  for (const motion of ['no-preference', 'reduce'] as const) {
    const { page, phone: own, errors } = await phone();
    await page.emulateMedia({ reducedMotion: motion });
    const main = 'main.sideways', still = async (to: string) => { await page.waitForTimeout(450); assert.equal(await at(page), to); assert.equal(await page.locator('.standing').count(), 0); assert.ok(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.tinted > *')].every((el) => !el.style.transform && !el.style.opacity)), 'the page is not back in its place'); };
    const to = (where: string) => page.waitForFunction((hash) => location.hash === hash, `#/${where}`);
    await visit(page, `film/${FILM}`);
    await move(page, `film/${FILM}/story`);
    await page.locator(main).waitFor();
    await page.waitForTimeout(500);
    const seen = await slide(page, main, -190);
    assert.equal(seen.moved, motion === 'reduce' ? '' : 'translate3d(-190px, 0px, 0px)');
    await to(`film/${FILM}/acting`);
    await still(`film/${FILM}/acting`);
    await page.locator('.rail [aria-current=page][aria-label=Acting]').waitFor();
    await slide(page, main, -60); await still(`film/${FILM}/acting`); // too short a way
    await slide(page, main, -60, { y: 90 }); await still(`film/${FILM}/acting`); // read, not swiped
    await slide(page, main, -120, { fast: true }); await to(`film/${FILM}/staging`); await still(`film/${FILM}/staging`);
    await slide(page, main, 190); await to(`film/${FILM}/acting`); await still(`film/${FILM}/acting`);
    await slide(page, main, 190); await to(`film/${FILM}/story`); await still(`film/${FILM}/story`);
    // A swipe that begins at the very edge does the same, and only on the first page leads back to where it was opened from.
    await slide(page, main, -190); await to(`film/${FILM}/acting`); await still(`film/${FILM}/acting`);
    assert.equal((await slide(page, main, 190, { x: 8 })).standing, 0); await to(`film/${FILM}/story`); await still(`film/${FILM}/story`);
    // From the first the whole page goes, and the one it was opened from lies under it.
    assert.equal((await slide(page, main, 190)).standing, motion === 'reduce' ? 0 : 2);
    await to(`film/${FILM}`);
    await page.waitForFunction(() => !document.querySelector('.standing'));
    await move(page, `film/${FILM}/sound`);
    await page.locator('.rail [aria-current=page][aria-label=Sound]').waitFor();
    await slide(page, main, -190); await still(`film/${FILM}/sound`);
    // The Guide's chapters are the same, and the cards of Anecdotes keep their own swipe.
    await visit(page, 'guide/crosscutting');
    const names = await page.locator('.rail a').evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).hash));
    const next = names[names.indexOf('#/guide/crosscutting') + 1] ?? names.at(-2)!;
    await slide(page, main, names.at(-1) === '#/guide/crosscutting' ? 190 : -190);
    await page.waitForFunction((hash) => location.hash === hash, next);
    await visit(page, 'guide');
    const [first, second] = names;
    await move(page, first.slice(2)); await page.waitForTimeout(500);
    for (const x of [8, 200]) {
      await slide(page, main, -190); await to(second.slice(2)); await still(second.slice(2));
      await slide(page, main, 190, { x }); await to(first.slice(2)); await still(first.slice(2));
    }
    // The way back stays where it is on a theme too, whose page has a ground of its own.
    await visit(page, `film/${FILM}/theme-1`);
    const top = await page.locator('.top').first().elementHandle(), stands = page.evaluate((el) => new Promise<number>((done) => { let most = 0; const from = el!.getBoundingClientRect().left, look = () => { if (el!.isConnected) most = Math.max(most, Math.abs(el!.getBoundingClientRect().left - from)); }; const every = setInterval(look, 10); setTimeout(() => { clearInterval(every); done(most); }, 900); }), top);
    await slide(page, main, -190); await to(`film/${FILM}/theme-2`);
    assert.equal(await stands, 0);
    await visit(page, `film/${FILM}/stories`);
    await slide(page, '.stack-of', -190); await still(`film/${FILM}/stories`);
    assert.deepEqual(errors, []);
    await own.close();
  }
});
