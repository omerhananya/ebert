// Fetches the public Letterboxd feed and rewrites public/data/feed.json only when its entries changed.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { Feed } from '../src/feed.ts';
import { parseFeed } from './parse-feed.ts';

const FEED = 'https://letterboxd.com/oh16/rss/';
const file = new URL('../public/data/feed.json', import.meta.url);

const response = await fetch(FEED, { headers: { 'user-agent': 'feed-sync/1.0' } });
const body = await response.text();
if (!response.ok) {
  console.error(`Letterboxd answered ${response.status} ${response.statusText}`);
  console.error(`server: ${response.headers.get('server')}, cf-mitigated: ${response.headers.get('cf-mitigated')}`);
  console.error(body.slice(0, 500));
  process.exit(1);
}

const entries = parseFeed(body);
const old: Feed | null = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
if (old && JSON.stringify(old.entries) === JSON.stringify(entries)) {
  console.log(`No change (${entries.length} entries)`);
} else {
  const feed: Feed = { changedAt: new Date().toISOString(), entries };
  writeFileSync(file, JSON.stringify(feed, null, 1) + '\n');
  console.log(`Updated (${entries.length} entries)`);
}
