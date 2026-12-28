// The built app in the iPhone's browser engine. Every page, on every kind of phone. Run with `npm run screens`, after a build.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FILM, phone, visit, at } from './help/phone.ts';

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
