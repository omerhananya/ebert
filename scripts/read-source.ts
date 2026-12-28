// Saves a page's text to .pack/sources/<id>.txt, for the pack author to read and for check-sources.ts to compare quotes with.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', mdash: '—', ndash: '–', hellip: '…', eacute: 'é' };

const UNREAD = /^(script|style|noscript|svg|nav|footer|form)$/i, LINES = /^(p|br|div|li|h[1-6]|tr|blockquote|title|section|article)$/i;

/** Without its tags. Every "<" begins a piece, and none is kept, so nothing that is taken out can leave a tag behind. */
function untagged(html: string): string {
  let text = '', at = 0;
  for (let from = html.indexOf('<'); from >= 0; from = html.indexOf('<', at)) {
    text += html.slice(at, from);
    const name = /^\/?([a-z][a-z0-9]*)/i.exec(html.slice(from + 1, from + 20))?.[1] ?? '', closed = html.indexOf('>', from) + 1;
    at = closed || html.length;
    if (html.startsWith('<!--', from)) { const end = html.indexOf('-->', from); if (end > 0) at = end + 3; }
    else if (UNREAD.test(name) && html[from + 1] !== '/') {
      const end = new RegExp(`</${name}\\s*>`, 'gi');
      end.lastIndex = at;
      if (end.test(html)) { at = end.lastIndex; text += ' '; }
    } else if (LINES.test(name)) text += '\n';
  }
  return text + html.slice(at);
}

export const toText = (html: string) =>
  untagged(html)
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, dec, hex, name) =>
      name ? entities[name] ?? all : String.fromCodePoint(Math.min(dec ? Number(dec) : parseInt(hex, 16), 0x10ffff)))
    .split('\n').map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');

const SAVED = '.pack/sources';
/** Opens a page once and saves its text. Gives back what went wrong, in plain words, or null. */
export async function openSource(id: string, link: string): Promise<string | null> {
  if (!/^[a-z0-9-]+$/.test(id) || !/^https:\/\/([a-z0-9-]+\.)+[a-z]{2,}(\/|$)/i.test(link)) return 'It needs an id in small letters, and an https link.';
  const response = await fetch(link, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; reader)' }, signal: AbortSignal.timeout(30_000) }).catch((error: Error) => error);
  if (response instanceof Error) return `Could not open it: ${response.message}`;
  if (!response.ok) return `The site answered ${response.status}. Use another source; do not try to get around it.`;
  const bytes = Buffer.from(await response.arrayBuffer());
  const text = bytes.subarray(0, 4).toString() === '%PDF'
    ? execFileSync('pdftotext', ['-layout', '-', '-'], { input: bytes, encoding: 'utf8', maxBuffer: 1e8 })
    : toText(bytes.toString('utf8'));
  mkdirSync(SAVED, { recursive: true });
  writeFileSync(`${SAVED}/${id}.txt`, text);
  writeFileSync(`${SAVED}/${id}.links`, [...new Set([link, response.url])].join('\n') + '\n'); // what check-sources.ts compares the pack's links with
  return null;
}

if (import.meta.main) {
  const [id = '', link = ''] = process.argv.slice(2), problem = await openSource(id, link);
  console.log(problem ?? `Saved ${SAVED}/${id}.txt. Read all of it before using it.`);
  process.exitCode = problem ? 1 : 0;
}
