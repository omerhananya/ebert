// Turns the design system's tokens into the stylesheet the app loads, and gives the design system's previews the app's own styles and pictures,
// so that neither can fall behind the other.
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

const dir = '../design/project/';
interface Style { name: string; fontSize: string; lineHeight: string | number; fontWeight: number; letterSpacing?: string }
type Family = { tokens: { name: string; value: string }[] };
interface Tokens { color: Family; spacing: Family; radius: Family; type: { families: Record<string, string>; fonts: { family: string; file: string; weight: string }[]; groups: { family: string; styles: Style[] }[] } }
const tokens: Tokens = JSON.parse(readFileSync(new URL(dir + 'tokens.json', import.meta.url), 'utf8'));

const vars = [
  ...(['color', 'spacing', 'radius'] as const).flatMap((family) =>
    tokens[family].tokens.map((t) => `--${t.name}: ${t.value};`)),
  ...Object.entries(tokens.type.families).map(([key, stack]) => `--font-${key}: ${stack};`),
];
const fonts = tokens.type.fonts.map((f) =>
  `@font-face { font-family: "${f.family}"; src: url("${dir}${f.file}") format("woff2"); font-weight: ${f.weight}; font-display: swap; }`);
const styles = tokens.type.groups.flatMap((g) => g.styles.map((s) =>
  `.${s.name} { font-family: var(--font-${g.family}); font-size: ${s.fontSize}; line-height: ${s.lineHeight}; font-weight: ${s.fontWeight}; letter-spacing: ${s.letterSpacing ?? 'normal'}; }`));

writeFileSync(new URL('../src/tokens.css', import.meta.url),
  ['/* Generated from design/project/tokens.json */', `:root {\n  ${vars.join('\n  ')}\n}`, ...fonts, ...styles].join('\n') + '\n');

const plain = (file: string) => stripTypeScriptTypes(source(file)).replace(/^import .*$/gm, '');
const source = (file: string) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
const names: string[] = [];
const art = plain('art.ts')
  .replace(/^export ((?:const|function) (\w+))/gm, (_, what: string, name: string) => { names.push(name); return what; }).replace(/^export /gm, '');
const bare = (...files: string[]) => files.map(plain).join('').replace(/^export /gm, '');
/** A file with only one name to give. The others stay inside, where two files may use the same one. */
const closed = (file: string, name: string) => `const ${name} = (() => {\n${bare(file)}\nreturn ${name};\n})();\n`;
const parts = new URL(`${dir}components/`, import.meta.url);
writeFileSync(new URL('app.css', parts), `/* Generated from src/app.css */\n${source('app.css')}`);
writeFileSync(new URL('bundle.js', parts), `/* Generated from src/art.ts, the scenes and ideas in src, and scripts/preview.js */\nwindow.Ebert = (() => {\n${art}\nconst { drawScene, WAVES, drawIdea } = (() => {\n${bare('scene.ts', 'scene-parts.ts')}\n${closed('scenes-craft.ts', 'CRAFT')}${closed('scenes-films.ts', 'WHOLE')}${closed('ideas-craft.ts', 'CRAFT_IDEAS')}${closed('ideas-films.ts', 'FILM_IDEAS')}${closed('scenes.ts', 'drawScene')}${closed('ideas.ts', 'drawIdea')}return { drawScene, WAVES, drawIdea };\n})();\n${readFileSync(new URL('preview.js', import.meta.url), 'utf8')}\nreturn { ${names.join(', ')}, scene, drawScene, drawIdea, WAVES, play, page };\n})();\n`);
