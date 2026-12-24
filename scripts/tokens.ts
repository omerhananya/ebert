// Turns the design system's tokens into the stylesheet the app loads.
import { readFileSync, writeFileSync } from 'node:fs';

const dir = '../design/project/';
const tokens = JSON.parse(readFileSync(new URL(dir + 'tokens.json', import.meta.url), 'utf8'));

const vars = [
  ...['color', 'spacing', 'radius'].flatMap((family) =>
    tokens[family].tokens.map((t: any) => `--${t.name}: ${t.value};`)),
  ...Object.entries(tokens.type.families).map(([key, stack]) => `--font-${key}: ${stack};`),
];
const fonts = tokens.type.fonts.map((f: any) =>
  `@font-face { font-family: "${f.family}"; src: url("${dir}${f.file}") format("woff2"); font-weight: ${f.weight}; font-display: swap; }`);
const styles = tokens.type.groups.flatMap((g: any) => g.styles.map((s: any) =>
  `.${s.name} { font-family: var(--font-${g.family}); font-size: ${s.fontSize}; line-height: ${s.lineHeight}; font-weight: ${s.fontWeight}; letter-spacing: ${s.letterSpacing ?? 'normal'}; }`));

writeFileSync(new URL('../src/tokens.css', import.meta.url),
  ['/* Generated from design/project/tokens.json */', `:root {\n  ${vars.join('\n  ')}\n}`, ...fonts, ...styles].join('\n') + '\n');
