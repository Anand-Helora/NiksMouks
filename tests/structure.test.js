// Garde-fous de structure (S2-T2 J2) : le procédé d'affiche ne peut pas entrer en combat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const files = readdirSync(new URL('../src/', import.meta.url)).filter((f) => f.endsWith('.js'));

test('S2-T2 J2 : render.js et hud.js n’importent pas print.js', () => {
  for (const f of ['render.js', 'hud.js', 'fx.js', 'backdrops.js']) assert.doesNotMatch(src(f), /print\.js/, f);
});

test('S2-T2 J2 : createPattern et getImageData n’existent que dans print.js (et jamais getImageData)', () => {
  for (const f of files) {
    if (f !== 'print.js') assert.doesNotMatch(src(f), /createPattern/, f);
    assert.doesNotMatch(src(f), /getImageData/, f);
  }
});

test('S2-T2 J4 : un seul vecteur de décalage d’encre, défini dans print.js', () => {
  assert.match(src('tokens.js'), /export const CALAGE = \{ dx: 5, dy: 4 \}/); // S2-T5 : la source unique est dans les jetons
  for (const f of files) if (f !== 'tokens.js') assert.doesNotMatch(src(f), /CALAGE\s*=/, f);
});

test('S2-T2 J9 : écrans sans code couleur littéral ni texte de 16 u ; aucun flou hors combat', () => {
  const s = src('screens.js');
  assert.doesNotMatch(s, /#[0-9a-fA-F]{3,8}\b/);
  assert.doesNotMatch(s, /shadowBlur/);
  for (const f of files) assert.doesNotMatch(src(f), /BODY\(1[0-7][,)]/, f);
});

test('S2-T2 J3 : plus de bandeau de niveau peint en combat', () => {
  for (const f of files) assert.doesNotMatch(src(f), /g\.banner/, f);
});

test('S2-T4 J5 : en JS, prefers-reduced-motion n’est lu que dans tokens.js ; les effets réduits passent par motion()', () => {
  for (const f of files) if (f !== 'tokens.js') assert.doesNotMatch(src(f).replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, ''), /prefers-reduced-motion/, f);
  assert.match(src('render.js'), /g\.shake \* motion\(\)\.shake/);
});
