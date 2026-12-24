// Saves a page's text to .pack/sources/<id>.txt, for the pack author to read and for check-sources.ts to compare quotes with.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', mdash: '—', ndash: '–', hellip: '…', eacute: 'é' };

export const toText = (html: string) =>
  html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|noscript|svg|nav|footer|form)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<\/?(p|br|div|li|h[1-6]|tr|blockquote|title|section|article)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, dec, hex, name) =>
      name ? entities[name] ?? all : String.fromCodePoint(Math.min(dec ? Number(dec) : parseInt(hex, 16), 0x10ffff)))
    .split('\n').map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');

if (import.meta.main) {
  const [id, link] = process.argv.slice(2);
  if (!/^[a-z0-9-]+$/.test(id ?? '') || !/^https:\/\/([a-z0-9-]+\.)+[a-z]{2,}(\/|$)/i.test(link ?? '')) {
    console.error('Usage: node scripts/read-source.ts <source-id> <https link>');
    process.exit(2);
  }
  const response = await fetch(link, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; reader)' }, signal: AbortSignal.timeout(30_000) }).catch((error) => { console.error(`Could not open it: ${error.message}`); process.exit(1); });
  if (!response.ok) { console.error(`The site answered ${response.status}. Use another source; do not try to get around it.`); process.exit(1); }
  const bytes = Buffer.from(await response.arrayBuffer());
  const text = bytes.subarray(0, 4).toString() === '%PDF'
    ? execFileSync('pdftotext', ['-layout', '-', '-'], { input: bytes, encoding: 'utf8', maxBuffer: 1e8 })
    : toText(bytes.toString('utf8'));
  mkdirSync('.pack/sources', { recursive: true });
  writeFileSync(`.pack/sources/${id}.txt`, text);
  console.log(`Saved .pack/sources/${id}.txt, ${text.split(/\s+/).length} words. Read all of it before using it.`);
}
