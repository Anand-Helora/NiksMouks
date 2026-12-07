// Assemble dist/index.html : bundle esbuild + atlas.json injectés dans le gabarit.
import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';

const out = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020' });
const atlas = await readFile('dist/assets/atlas.json', 'utf8');
// Polices embarquées (licence SIL OFL 1.1) : le jeu ne dépend d'aucun service externe.
const FONTS = [
  ['Bangers', 400, '@fontsource/bangers/files/bangers-latin-400-normal.woff2'],
  ['Barlow Condensed', 600, '@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff2'],
  ['Barlow Condensed', 700, '@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2'],
];
const fontCss = (await Promise.all(FONTS.map(async ([family, weight, file]) => {
  const b64 = (await readFile(`node_modules/${file}`)).toString('base64');
  return `@font-face{font-family:"${family}";font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${b64}) format("woff2")}`;
}))).join('');
const html = (await readFile('src/index.html', 'utf8'))
  .replace('/*FONTS*/', () => fontCss)
  .replace('/*ATLAS*/', () => atlas.trim())
  .replace('/*BUNDLE*/', () => out.outputFiles[0].text.replace(/<\/script/g, '<\\/script'));
await writeFile('dist/index.html', html);
console.log(`dist/index.html — ${(html.length / 1024).toFixed(1)} Ko`);
