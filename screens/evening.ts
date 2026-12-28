// The built app in the iPhone's browser engine. An evening with a film, and the words written about it. Run with `npm run screens`, after a build.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Page } from 'playwright';
import { fetchQuestions, QUESTIONS } from '../src/ask.ts';
import { FILM, kept, until, phone, press, visit, move, at } from './help/phone.ts';

await fetchQuestions();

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
  await page.getByText('Touch when something strikes you.', { exact: false }).waitFor();
  await ring.tap();
  await page.getByText('Kept, 0:00').waitFor();
  await page.getByLabel('A word to remember it by').fill('The wind');
  await page.waitForTimeout(5300); // it does not go away while a word is being typed
  await page.getByRole('button', { name: 'Save' }).tap();
  assert.equal(await page.getByText('Touch when something strikes you.', { exact: false }).count(), 0);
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
  await until('the score is saved', async () => (await kept(page, 'library')).films.some((f: { id: string; score?: number | null }) => f.id === 'sicario-2015' && f.score === 4.5)); // it is shown a moment before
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

test('a film is paused by holding the ring, and a pause that was forgotten is put right afterwards', async () => {
  const { page, phone: own, errors } = await phone();
  await visit(page, `film/${FILM}/watch`);
  const ring = page.getByRole('button', { name: 'Keep this moment' }), sitting = async () => (await kept(page, 'library')).sitting;
  await press(ring, 750);
  await page.getByText('Paused at 0:00').waitFor();
  await page.getByText('Hold to go on.').waitFor();
  assert.equal(await page.locator('.so-far i').count(), 0); // lifting the finger keeps nothing
  await page.reload();
  await page.getByText('Paused at 0:00').waitFor();
  await press(ring, 200); // a slow touch is still a touch
  await page.getByText('Kept, 0:00').waitFor();
  await press(ring, 750); // it goes on, even while a word is waited for
  await until('the film goes on', async () => !(await sitting()).paused);
  await page.getByText('Kept, 0:00').waitFor({ state: 'detached', timeout: 7000 });
  assert.equal(await page.getByText('Paused at').count(), 0);
  // An hour later, with twenty minutes of it in the kitchen.
  await page.evaluate(() => new Promise<void>((done) => { const asked = indexedDB.open('ebert', 1); asked.onsuccess = () => { const all = asked.result.transaction('kv', 'readwrite').objectStore('kv'), got = all.get('library'); got.onsuccess = () => {
    const library = got.result, note = library.notes[0];
    library.notes.push({ ...note, id: 'later', text: 'The fire', at: 3600 }, { ...note, id: 'last', text: 'The bowling', at: 4200 });
    all.put(library, 'library').onsuccess = () => { asked.result.close(); done(); };
  }; }; }));
  await visit(page, `film/${FILM}/moments`);
  const times = () => page.locator('.moments li a .caption').allTextContents();
  assert.deepEqual(await times(), ['0:00', '1:00', '1:10']);
  await page.getByText('Forgot to pause?').tap();
  await page.getByText('I paused here').first().tap();
  await page.getByPlaceholder('Minutes, 60 at most').fill('61');
  assert.equal(await page.getByRole('button', { name: 'Save' }).isDisabled(), true);
  await page.getByLabel('For how many minutes').fill('20');
  await page.getByRole('button', { name: 'Save' }).tap();
  await page.getByText('Paused, 20 min').waitFor();
  assert.deepEqual(await times(), ['0:00', '0:40', '0:50']);
  // A moment's own page, which says its time, leads there too.
  await visit(page, `film/${FILM}/edit-later`);
  await page.getByRole('heading', { name: 'At 0:40' }).waitFor();
  await page.getByRole('link', { name: 'Forgot to pause?' }).tap();
  await page.waitForFunction(() => location.hash.endsWith('/moments'));
  await page.getByText('Forgot to pause?').tap();
  await page.getByText('I paused here').nth(1).tap();
  await page.getByLabel('For how many minutes').fill('5');
  await page.getByRole('button', { name: 'Save' }).tap();
  await page.getByText('Paused, 5 min').waitFor();
  assert.deepEqual(await times(), ['0:00', '0:40', '0:45']);
  await page.getByText('Paused, 5 min').tap();
  await page.getByText('Paused, 5 min').waitFor({ state: 'detached' });
  assert.deepEqual(await times(), ['0:00', '0:40', '0:50']);
  assert.deepEqual(errors, []);
  await own.close();
});
