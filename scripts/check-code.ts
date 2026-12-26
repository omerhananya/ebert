import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

interface Rule { id: string; properties?: { 'security-severity'?: string } }
interface Run { tool: { driver: { rules?: Rule[] }; extensions?: { rules?: Rule[] }[] }; results?: { ruleId?: string; rule?: { id?: string } }[] }

/** How many of CodeQL's findings are serious: 7 or more of 10, which GitHub calls high or critical. */
export function serious(report: { runs: Run[] }): number {
  return report.runs.reduce((sum, { tool, results = [] }) => {
    const grade = new Map([tool.driver, ...(tool.extensions ?? [])].flatMap((t) => t.rules ?? []).map((r) => [r.id, Number(r.properties?.['security-severity'] ?? 0)]));
    return sum + results.filter((r) => (grade.get(r.ruleId ?? r.rule?.id ?? '') ?? 0) >= 7).length;
  }, 0);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const folder = process.argv[2], files = folder ? readdirSync(folder).filter((f) => f.endsWith('.sarif')) : [];
  if (!files.length) { console.error('CodeQL left no report to read.'); process.exit(1); }
  const found = files.reduce((sum, f) => sum + serious(JSON.parse(readFileSync(join(folder, f), 'utf8'))), 0);
  if (found) { console.error(`${found} serious finding${found === 1 ? '' : 's'}. See the Security tab, under Code scanning.`); process.exit(1); }
  console.log(`Nothing serious, in ${files.length} report${files.length === 1 ? '' : 's'}.`);
}
