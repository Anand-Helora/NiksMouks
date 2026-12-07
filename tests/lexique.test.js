// Lexique unique (S2-T5 J2) : rouge tant qu'une variante bannie reste dans un texte affiché.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BANNIES } from '../src/lexique.js';
const root = new URL('../', import.meta.url);
const FICHIERS = ['src/screens.js', 'src/hud.js', 'src/lecon.js', 'src/reglages.js', 'src/index.html', 'src/config.js', 'src/game.js', 'README.md'];
const lignes = (f) => readFileSync(new URL(f, root), 'utf8').split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => !/^\s*(\/\/|\/\*\*|\*)/.test(l));

test('un seul mot par chose (lexique ux-b T5)', () => {
  const fautes = [];
  for (const f of FICHIERS) for (const [n, l] of lignes(f)) for (const [re, bon] of BANNIES) if (re.test(l.replace(/\/\/.*$/, ''))) fautes.push(`${f}:${n} → ${bon}`);
  assert.deepEqual(fautes, []);
});
test('apostrophe typographique dans les textes visibles du DOM et du README', () => {
  const vus = [...lignes('src/index.html'), ...lignes('README.md')].filter(([, l]) => /content="[^"]*'|>[^<]*\w'\w|aria-label="[^"]*'|^[^`|]*\w'\w/.test(l) && !/<script|```/.test(l));
  assert.deepEqual(vus.map(([n]) => n), []);
});
test('la notice de pause nomme l’élan aux deux formats', () => {
  const s = readFileSync(new URL('src/screens.js', root), 'utf8'), p = s.slice(s.indexOf('function paintPause'), s.indexOf('// ─────────────── FINS'));
  assert.match(p, /J\+K/); assert.match(p, /MARCHE \+ POING|Marche \+ POING/);
});
