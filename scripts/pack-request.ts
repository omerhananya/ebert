// Reads a pack request issue for the research workflow.
import { appendFileSync, existsSync } from 'node:fs';
import { readRequest, type PackRequest } from '../src/request.ts';

/** Letterboxd sends /tmdb/<id>/ on to the film's page. */
async function findSlug(tmdbId: number): Promise<string> {
  const response = await fetch(`https://letterboxd.com/tmdb/${tmdbId}/`, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(20_000) }).catch(() => null);
  const slug = response?.headers.get('location')?.match(/^(?:https:\/\/letterboxd\.com)?\/film\/([a-z0-9-]{1,120})\/$/)?.[1];
  if (!slug) throw new Error('Letterboxd did not say which film this is. Edit the request to use the film\'s own Letterboxd page.');
  return slug;
}

if (import.meta.main) {
  let request: PackRequest;
  try {
    request = readRequest(process.env.BODY ?? '');
    request.slug ??= await findSlug(request.tmdbId!);
    if (existsSync(new URL(`../packs/${request.slug}.json`, import.meta.url))) throw new Error('This film already has a pack.');
  } catch (error) {
    appendFileSync(process.env.GITHUB_OUTPUT!, `problem=${(error as Error).message}\n`);
    process.exit(0);
  }
  appendFileSync(process.env.GITHUB_OUTPUT!, Object.entries(request).map(([key, value]) => `${key}=${value ?? ''}\n`).join(''));
}
