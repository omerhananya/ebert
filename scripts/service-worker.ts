// Writes dist/sw.js: caches every built file, and keeps the last feed it saw for offline use.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const dist = new URL('../dist/', import.meta.url);
const files = (readdirSync(dist, { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile())
  .map((f) => `${f.parentPath}/${f.name}`.replaceAll('//', '/').split('/dist/')[1])
  .filter((f) => f !== 'sw.js' && f !== 'data/feed.json')
  .sort();
const hash = createHash('sha256');
for (const file of files) hash.update(file).update(readFileSync(new URL(file, dist)));

writeFileSync(new URL('sw.js', dist), `const SHELL = 'shell-${hash.digest('hex').slice(0, 12)}';
const DATA = 'data';
const FILES = ${JSON.stringify(['./', ...files])};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL)
    .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith('shell-') && key !== SHELL).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

async function freshFirst(request) {
  const cache = await caches.open(DATA);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const saved = await cache.match(request, { ignoreVary: true });
    if (saved) return saved;
    throw error;
  }
}

async function savedFirst(request) {
  const cache = await caches.open(SHELL);
  const saved = await cache.match(request.mode === 'navigate' ? './' : request, { ignoreVary: true });
  return saved || fetch(request);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  event.respondWith(url.pathname.endsWith('/data/feed.json') ? freshFirst(request) : savedFirst(request));
});
`);
console.log(`sw.js caches ${files.length} files`);
