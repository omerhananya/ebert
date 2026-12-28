// The built app in the iPhone's browser engine. The Guide and its Glossary, and the ways into them. Run with `npm run screens`, after a build.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Page } from 'playwright';
import { FILM, kept, until, phone, visit, move, at } from './help/phone.ts';

test('the bar in the Guide has a full bead for the open chapter, and names only under a finger', async () => {
  const { page, phone: own } = await phone();
  await visit(page, 'guide/crosscutting');
  const seen = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.rail a')].filter((a) => (a.children[1] as HTMLElement).style.clipPath !== 'inset(0px 50%)').map((a) => a.ariaLabel));
  assert.deepEqual(await seen(), []);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.rail a')].filter((a) => (a.children[0] as HTMLElement).style.getPropertyValue('--full') === '1').map((a) => a.ariaLabel)), ['Crosscutting']);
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
    // Further down the slip stays at the foot, right over the tabs, and most of the page is left for the list.
    await page.evaluate(() => scrollTo(0, 1500));
    await page.waitForTimeout(100);
    const kept = await page.evaluate(() => { const at = (one: string) => document.querySelector(one)!.getBoundingClientRect(), slip = at('.acted > .slip'); return { gap: at('.tabs').top - slip.bottom, list: slip.top - at('.stage h1').bottom, hit: document.elementFromPoint(slip.left + 40, slip.top + slip.height / 2)!.closest('.acted') !== null }; });
    assert.ok(kept.gap > 8 && kept.gap < 40 && kept.hit, JSON.stringify(kept));
    assert.ok(kept.list > 150, `only ${kept.list} are left for the list`);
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
    // Open, it is the only card there, its lower edge is where the slip's was, and the page has not moved.
    const lies = () => page.locator('.acted > .slip').first().evaluate((slip) => getComputedStyle(slip).opacity);
    await until('the card has unfolded', () => page.evaluate(() => { const at = (one: string) => document.querySelector(one)!.getBoundingClientRect(), card = at('.term-card .card'); return Math.abs(card.bottom - at('.acted > .slip').bottom) < 1 && card.height > 150; }));
    assert.equal(await lies(), '0');
    assert.equal(await page.evaluate(() => scrollY), 1500);
    assert.ok(await page.evaluate(() => parseFloat(document.querySelector<HTMLElement>('.term-card')!.style.getPropertyValue('--clear')) >= document.querySelector('.stage h1')!.getBoundingClientRect().bottom), 'the name and the drawing stay bright');
    await page.keyboard.press('Escape');
    await page.locator('.term-card').waitFor({ state: 'detached' });
    // A word in the list unfolds the same slip.
    const bridge = page.locator('.every-word button[data-term="Sound bridge"]');
    await bridge.evaluate((el) => scrollTo(0, scrollY + el.getBoundingClientRect().top - 420));
    await bridge.tap();
    await page.locator('.term-card.off-pile.on').waitFor();
    assert.equal(await page.locator('.acted').getAttribute('aria-label'), 'Sound bridge');
    assert.equal(await lies(), '0');
    await page.keyboard.press('Escape');
    await page.locator('.term-card').waitFor({ state: 'detached' });
    for (let i = 0; i < 3; i++) { await visit(page, 'guide/glossary'); await listed.first().waitFor(); await page.waitForTimeout(300); await move(page, 'guide'); await page.locator('.every-word').waitFor({ state: 'detached' }); await page.waitForTimeout(300); }
    assert.deepEqual(errors, []);
    await own.close();
  }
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
    await page.addStyleTag({ content: 'body, .library { min-height: 3000px }' }); // the list itself is long, so its top stays as it does on a phone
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

test('a genre under a film’s name leads to the Guide, and back to the film', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, `film/${FILM}`);
  await page.getByRole('link', { name: 'Drama', exact: true }).tap();
  await until('the chapter is open', async () => await at(page) === `guide/drama/${FILM}`);
  await page.getByRole('heading', { name: 'Drama and romance', exact: true }).waitFor();
  await page.getByRole('link', { name: 'Back to There Will Be Blood' }).tap();
  await until('it is back at the film', async () => await at(page) === `film/${FILM}`);
  assert.deepEqual(errors, []);
  await own.close();
});

test('the first pages open without the Guide’s texts, and without them the Guide says so', async () => {
  const { page, phone: own, errors } = await phone();
  let held = true;
  await own.route(/\/assets\/guide-/, async (route) => { while (held) await new Promise((done) => setTimeout(done, 20)); return route.continue(); });
  await visit(page, 'films');
  await page.getByRole('heading', { name: 'Films' }).waitFor();
  await move(page, 'guide');
  held = false;
  await page.locator('main .pinned h1', { hasText: 'Guide' }).waitFor();
  await page.getByText('Telling', { exact: true }).first().waitFor();
  // Opened from a link, a chapter still knows the part it is in.
  await visit(page, 'guide/light');
  await page.getByRole('link', { name: 'Back to Looking' }).or(page.getByRole('link', { name: 'Back to Showing' })).waitFor();
  // Out of reach: a film’s page is there, and the Guide opens once its texts can be had.
  await own.route(/\/assets\/guide-/, (route) => route.abort());
  await visit(page, `film/${FILM}`);
  await page.getByRole('link', { name: 'Camera' }).first().waitFor();
  await move(page, 'guide/light');
  await page.getByRole('heading', { name: 'It did not open.' }).waitFor();
  await own.unroute(/\/assets\/guide-/);
  await page.getByRole('link', { name: 'Tonight', exact: true }).first().tap();
  await until('Tonight is open', async () => await at(page) === '');
  assert.deepEqual(errors, []);
  await own.close();
});
