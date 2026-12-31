// Writes content/essential.json: what the Guide can say of a film in a few words, for the Films page. Run it after a change to the Guide's films: npm run essential
import { readFileSync, writeFileSync } from 'node:fs';
import { essentials } from '../src/essential.ts';

const at = (path: string) => new URL(`../content/${path}`, import.meta.url), lines = essentials(JSON.parse(readFileSync(at('guide.json'), 'utf8')));
writeFileSync(at('essential.json'), `{\n${Object.entries(lines).map(([id, line]) => `  "${id}": ${JSON.stringify(line)}`).join(',\n')}\n}\n`);
console.log(`${Object.keys(lines).length} films`);
