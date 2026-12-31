// The built app in the iPhone's browser engine. What the pages show, and that they fit. Run with `npm run screens`, after a build.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Page } from 'playwright';
import { API } from '../src/api.ts';
import type { Pack } from '../src/pack.ts';
import { FILM, META, kept, until, phone, visit, move, at } from './help/phone.ts';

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

test('in Debate the question stands on the wave under the name, and everything else goes under that wave', async () => {
  for (const size of [{}, { width: 320, height: 568 }]) {
    const { page, phone: own, errors } = await phone(size);
    await visit(page, `film/${FILM}`);
    await page.locator('.own-bead', { hasText: 'Watched' }).tap();
    await move(page, `film/${FILM}/debate`);
    await page.locator('.asked').nth(1).waitFor();
    const seen = await page.evaluate(async () => {
      const banner = document.querySelector<HTMLElement>('.banner')!, name = banner.querySelector('h1 span')!, questions = [...document.querySelectorAll<HTMLElement>('.asked .idea')], frame = () => new Promise(requestAnimationFrame);
      const wrong: string[] = [], stood = new Set<number>();
      for (const part of document.querySelectorAll<HTMLElement>('.banner, .banner *')) part.style.pointerEvents = 'auto'; // so that it can be asked what lies on top
      for (let y = 0; y < document.documentElement.scrollHeight - innerHeight; y += 10) {
        scrollTo(0, y); await frame(); await frame();
        const foot = banner.getBoundingClientRect().bottom, feet = name.getBoundingClientRect().bottom - name.getBoundingClientRect().height * 0.21; // of its letters
        const here = questions.map((q, i) => ({ i, ...q.getBoundingClientRect().toJSON() as DOMRect, seen: Number(getComputedStyle(q).opacity) })).filter((q) => q.seen > 0 && q.top < foot - 40 && q.bottom > 0);
        for (const q of here) { stood.add(q.i); if (q.top < feet && q.seen > 0.1) wrong.push(`${y}: over the name`); }
        if (here.filter((q) => q.seen > 0.5).length > 1) wrong.push(`${y}: two questions`);
        if (foot < innerHeight && !banner.contains(document.elementFromPoint(innerWidth / 2, foot - 45))) wrong.push(`${y}: something over the wave`);
      }
      return { wrong, stood: stood.size, all: questions.length };
    });
    assert.deepEqual(seen.wrong, []);
    assert.equal(seen.stood, seen.all);
    assert.deepEqual(errors, []);
    await own.close();
  }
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

test('no page of a film ends on a Next', async () => {
  const { page, phone: own } = await phone();
  for (const part of ['sound', 'theme-1', 'theme-2', 'theme-3', 'debate']) { await visit(page, `film/${FILM}/${part}`); assert.equal(await page.getByText(/^Next:/).count(), 0, part); }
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

test('a name in the search brings the person, whose page leads back to it', async () => {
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
  assert.equal(await field.inputValue(), 'pacino');
  assert.deepEqual(errors, []);
  await own.close();
});
