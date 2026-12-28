// Chooses the poster of every film the Guide and the packs name, with the app's own code, and writes content/posters.json. So they are the same on
// every phone and on every page, and are there at once. Run it after a change to src/pick.ts, the Guide, or a pack: npm run posters
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { webkit } from 'playwright';
import { createServer } from 'vite';
import { API } from '../src/api.ts';
import { SHAPE } from '../src/tmdb.ts';
import { namedIn, rulesOf } from './named-films.ts';

const root = new URL('../', import.meta.url), kept = new URL('node_modules/.cache/posters/', root);
mkdirSync(kept, { recursive: true });
/** Pictures come from TMDB's own server, so that the Worker is left to the phones, and are kept for the next time. */
async function picture(path: string): Promise<Buffer> {
  const file = new URL(path.replaceAll('/', '-').slice(1), kept);
  if (existsSync(file)) return readFileSync(file);
  for (let turn = 0; ; turn++) {
    const response = await fetch(`https://image.tmdb.org/t/p${path}`, { headers: { 'user-agent': 'film-posters/1.0' } }).catch(() => null);
    if (response?.ok) { const body = Buffer.from(await response.arrayBuffer()); writeFileSync(file, body); return body; }
    if (turn === 3 || response?.status === 404) throw new Error(`${path}: ${response?.status ?? 'not reached'}`);
    await new Promise((done) => setTimeout(done, 1000 * (turn + 1)));
  }
}

// What was chosen by the rules of today stays, unless all is asked for: npm run posters -- --all
const file = new URL('content/posters.json', root), before = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
const goesOn = before?.rules === rulesOf(root) && before.number === SHAPE && !process.argv.includes('--all');
if (before && before.rules !== rulesOf(root) && before.number === SHAPE) { console.log('The rules in src/pick.ts have changed. Raise SHAPE in src/tmdb.ts first, so that every phone chooses again too.'); process.exit(1); }
const films = namedIn(root), numbers = new Set(films.map((f) => String(f.tmdbId)));
const out: Record<string, unknown[]> = goesOn ? Object.fromEntries(Object.entries(before.films as Record<string, unknown[]>).filter(([id]) => numbers.has(id))) : {};
const unknown: string[] = [], failed: string[] = [];
const server = await createServer({ root: root.pathname, base: '/', logLevel: 'error', server: { port: 4390 } });
await server.listen();
const browser = await webkit.launch(), context = await browser.newContext(), headers = { 'access-control-allow-origin': '*' };
await context.route(`${API}/posters/**`, async (route) => {
  try { await route.fulfill({ headers, contentType: 'image/jpeg', body: await picture(new URL(route.request().url()).pathname.replace('/posters', '')) }); } catch { await route.abort().catch(() => {}); }
});
await context.route(`${API}/films**`, async (route) => {
  let answer: Response | null = null;
  // The Worker takes only so many a minute, and is asked again after a while.
  for (let turn = 0; turn < 8; turn++) {
    answer = await fetch(route.request().url(), { headers: { origin: 'https://omerhananya.github.io', 'user-agent': 'film-posters/1.0' } }).catch(() => null);
    if (answer && answer.status !== 429 && answer.status < 500) break;
    await new Promise((done) => setTimeout(done, 10_000));
  }
  await route.fulfill({ status: answer?.status ?? 503, headers, contentType: 'application/json', body: (await answer?.text()) ?? '' }).catch(() => {});
});
await context.route('**/empty', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
const left = films.filter((f) => !out[String(f.tmdbId)]);
await Promise.all([1, 2, 3, 4].map(async () => {
  const page = await context.newPage();
  await page.goto(`${server.resolvedUrls!.local[0]}empty`);
  for (let film = left.shift(); film; film = left.shift()) {
    const found = await page.evaluate(async (film) => {
      const from = (file: string) => import(/* @vite-ignore */ file), { fetchMeta } = await from('/src/tmdb.ts'), { choosePoster, readLook } = await from('/src/look.ts');
      const meta = await fetchMeta(film, true);
      if (!meta?.poster) return null;
      const { poster, twin, settled } = await choosePoster(meta.poster, meta.others ?? []), look = await readLook(poster, { own: twin ? meta.poster : undefined, clean: poster !== meta.poster });
      if (!settled) throw new Error('not every poster could be read');
      return { id: meta.tmdbId, own: meta.poster, poster, twin, empty: look.place?.empty ?? 0 };
    }, film).catch((error) => { failed.push(`${film.title}, ${film.year}: ${String(error).split('\n')[0]}`); });
    if (found === undefined) continue;
    if (!found) unknown.push(`${film.title}, ${film.year}`);
    else out[found.id] = found.poster === found.own ? [found.poster, found.empty] : [found.poster, found.empty, found.own, Number(found.twin)];
  }
}));
await browser.close();
await server.close();
const lines = Object.entries(out).sort(([a], [b]) => Number(a) - Number(b)).map(([id, one]) => `    "${id}": ${JSON.stringify(one)}`);
writeFileSync(file, `{\n  "at": "${goesOn ? before.at : new Date().toISOString().slice(0, 10)}",\n  "rules": "${rulesOf(root)}",\n  "number": ${SHAPE},\n  "films": {\n${lines.join(',\n')}\n  }\n}\n`);
console.log(`${lines.length} of ${films.length} films, ${lines.filter((line) => line.split(',').length > 3).length} with another poster than TMDB's own`);
if (unknown.length) console.log(`Not known to TMDB, or without a poster: ${unknown.join('; ')}`);
if (failed.length) { console.log(`Failed, so run it again:\n${failed.join('\n')}`); process.exitCode = 1; }
