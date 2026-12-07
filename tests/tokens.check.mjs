// Vérifie les jetons : contrastes des rôles, grille, ligne de 7 cartes. Usage : node check.mjs
import { C, GRID, UI, DECOR, TYPE, colX, colW, contrast } from '../src/tokens.js';
import { readFileSync } from 'node:fs';
const HEROES = [...readFileSync(new URL('../src/config.js', import.meta.url), 'utf8').matchAll(/id: '(\w+)'.*?color: '(#\w+)'/g)].map((m) => [m[1], m[2]]);
let bad = 0; const ok = (name, v, min) => { const p = v >= min; if (!p) bad++; console.log(`${p ? 'ok ' : 'KO '} ${name} ${v.toFixed(2)} (min ${min})`); };
for (const k of ['hi', 'mid', 'low', 'off']) ok(`texte ${k} / carte`, contrast(C.text[k], C.surface[2]), k === 'off' ? 4 : 4.5);
ok('encre / accent (bouton)', contrast(C.ink, C.accent), 7);
ok('texte / bouton secondaire', contrast(C.text.hi, C.surface[3]), 7);
for (const k of ['life', 'danger', 'dangerText', 'info', 'ok', 'wave', 'accent']) ok(`${k} / surface 1`, contrast(C[k], C.surface[1]), 4.5);
for (const [id, c] of HEROES) ok(`héros ${id} / carte`, contrast(c, C.surface[2]), 3) /* grand texte d'affichage */;
for (const c of DECOR.containers) ok(`contour danger / conteneur ${c}`, contrast(C.danger, c), 2.2);
ok('contour danger / ancien conteneur #b8402f (référence, doit échouer)', contrast('#ff3a1f', '#b8402f'), 2.2); bad--;
const right = colX(GRID.cols - 1) + GRID.col; console.log(right === GRID.w - GRID.margin ? 'ok  grille : 12 colonnes tombent à 940' : (bad++, 'KO grille ' + right));
const fc = UI.fighterCard, end = fc.x0 + 7 * fc.w + 6 * fc.gap; console.log(end === GRID.w - fc.x0 ? 'ok  7 cartes : 22 → 938' : (bad++, 'KO cartes ' + end));
console.log(`plancher texte ${TYPE.body.s} u = ${(TYPE.body.s * 390 / 540).toFixed(1)} px CSS (844×390) ; bouton ${UI.button.h} u = ${(UI.button.h * 390 / 540).toFixed(1)} px CSS ; col(4) = ${colW(4)} u`);
process.exit(bad ? 1 : 0);
