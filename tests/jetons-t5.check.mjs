// T5 design-b : garde le système. node jetons-t5.check.mjs [racine]  (à placer en tests/jetons-t5.check.mjs, racine '..')
// 1) hud.js : zéro littéral couleur ; 2) index.html : hex seulement dans :root (+ meta theme-color), chaque --var = son jeton ;
// 3) plancher : TYPE.body.s × 375/540 ≥ 15 et aucune police CSS < 15 px ; 4) plafonds par fichier (le compte ne peut que baisser).
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const root = process.argv[2] ?? new URL('..', import.meta.url).pathname;
const src = (f) => readFileSync(`${root}/src/${f}`, 'utf8');
const { C, TYPE } = await import(pathToFileURL(`${root}/src/tokens.js`));
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(`${c ? 'ok ' : 'KO '} ${m}`); };
const lits = (s) => (s.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\([^)]*\)/g) ?? []);
const code = (s) => s.split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
ok(lits(code(src('hud.js'))).length === 0, `hud.js sans littéral couleur (${lits(code(src('hud.js'))).length})`);
const html = src('index.html'), rootBlock = html.match(/:root\{([^}]*)\}/)?.[1] ?? '';
const css = html.replace(/:root\{[^}]*\}/, '').replace(/<meta name="theme-color"[^>]*>/, '');
ok(rootBlock && (css.match(/#[0-9a-fA-F]{3,6}\b/g) ?? []).length === 0, `index.html : hex hors :root = ${(css.match(/#[0-9a-fA-F]{3,6}\b/g) ?? []).join(' ') || 0}`);
const want = { ink: C.ink, s0: C.surface[0], s1: C.surface[1], s3: C.surface[3], hi: '#fff', accent: C.accent, paper: C.paper, idle: C.idle };
for (const [k, v] of Object.entries(want)) ok(new RegExp(`--${k}:${v}(;|$)`, 'i').test(rootBlock), `--${k} = ${v}`);
ok(html.includes(`theme-color" content="${C.surface[0]}"`), 'theme-color = surface 0');
const px = TYPE.body.s * 375 / 540; ok(px >= 15, `plancher ${TYPE.body.s} u = ${px.toFixed(1)} px CSS au 667×375`);
const small = [...css.matchAll(/(\d+)px(\/| )[^;{}]*(Barlow|Arial|Bangers)|font-size:(\d+)px/g)].map((m) => +(m[1] ?? m[4])).filter((n) => n < 15);
ok(small.length === 0, `polices CSS < 15 px : ${small.join(' ') || 'aucune'}`);
ok(!/BODY\((1[0-9]|2[01])\)/.test(src('hud.js')), 'ATH : aucun BODY sous le plancher en dur');
const CAP = { 'render.js': 59, 'backdrops.js': 66, 'fx.js': 1, 'draw.js': 10, 'print.js': 11, 'screens.js': 0 }; // v3.4, T5
for (const [f, n] of Object.entries(CAP)) { const k = lits(code(src(f))).length; ok(k <= n, `${f} : ${k} littéraux (plafond ${n})`); }
process.exit(bad ? 1 : 0);
