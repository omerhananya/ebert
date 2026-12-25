// Writes dist/sw.js: the app itself is cached on install, and posters as they are seen.
// The feed and packs are not cached here, because the app keeps them in its own storage.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { API } from '../src/feed.ts';

const dist = new URL('../dist/', import.meta.url);
const files = (readdirSync(dist, { recursive: true }) as string[])
  .filter((f) => /\.\w+$/.test(f) && f !== 'sw.js' && !/^(data|packs)\//.test(f))
  .sort();
const hash = createHash('sha256');
for (const file of files) hash.update(file).update(readFileSync(new URL(file, dist)));

writeFileSync(new URL('sw.js', dist), `const SHELL = 'shell-${hash.digest('hex').slice(0, 12)}';
const POSTERS = 'posters-2';
const KEPT = 150 * 24 * 3600 * 1000; // TMDB asks that nothing be kept longer than six months
const FILES = ${JSON.stringify(['./', ...files])};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL)
    .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key !== SHELL && key !== POSTERS).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

async function savedFirst(request) {
  const cache = await caches.open(SHELL);
  const saved = await cache.match(request.mode === 'navigate' ? './' : request, { ignoreVary: true });
  return saved || fetch(request);
}

async function poster(request) {
  const cache = await caches.open(POSTERS);
  const saved = await cache.match(request, { ignoreVary: true });
  if (saved && Date.now() - Date.parse(saved.headers.get('date')) < KEPT) return saved;
  const response = await fetch(request).catch((error) => { if (saved) return saved; throw error; });
  if (response.ok && response !== saved) await cache.put(request, response.clone()).catch(() => {});
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  // The smallest copies are only compared with each other, once, and are not kept.
  if (request.url.startsWith('${API}/posters/w154/')) return;
  if (request.url.startsWith('${API}/posters/')) return event.respondWith(poster(request));
  const { scope } = self.registration;
  if (!request.url.startsWith(scope) || /^(data|packs)\\//.test(request.url.slice(scope.length))) return;
  event.respondWith(savedFirst(request));
});
`);
console.log(`sw.js caches ${files.length} files`);
