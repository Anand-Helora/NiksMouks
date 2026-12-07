// La borne sans navigateur (S2-T5 J6-J7). Usage : node tests/borne.check.mjs
// Vérifie : cycle AFFICHE 15 s → DÉMO → SCORES 8 s → AFFICHE ; interruption au premier geste (geste avalé, mode inchangé) ;
// démo déterministe (deux passages, même état) ; aucun appel à storage.save ; générique passable après 1 s sans REJOUER.
import assert from 'node:assert/strict';
const SRC = new URL('../src/', import.meta.url);
const { createGame } = await import(new URL('game.js', SRC));
const { createBorne, BORNE, GEN } = await import(new URL('attraction.js', SRC));
const { fakeInput, silentAudio } = await import(new URL('./helpers.js', import.meta.url));

let saves = 0;
const game = createGame({ audio: silentAudio(), storage: { load: () => null, save() { saves++; } }, seed: 5 });
const borne = createBorne({ createGame }), inp = fakeInput(), dt = 1 / 60;
const tick = () => { const i = borne.update(dt, inp, game); game.update(dt, i); inp.endFrame(); };
const seen = []; const trace = () => { if (seen.at(-1) !== borne.phase) seen.push(borne.phase); };
const sigs = [];
let last = -1, dur = 0;
for (let f = 0; f < 60 * 130; f++) {
  tick(); trace();
  if (borne.phase === 'demo') { dur = borne.t; const fr = borne.tape.frame(); if (fr >= 600 && last < 600) sigs.push(`${borne.demo.score}|${borne.demo.player.x.toFixed(2)}|${borne.demo.enemies.length}|${borne.demo.mode}`); last = fr; }
  else if (dur) { console.log('démo tenue', dur.toFixed(1), 's'); dur = 0; last = -1; }
}
console.log('phases :', seen.join(' → '));
assert.deepEqual(seen.slice(0, 7), ['affiche', 'demo', 'scores', 'affiche', 'demo', 'scores', 'affiche']);
// troisième démo = première bande : même état à 10 s
assert.equal(sigs.length >= 3, true); assert.equal(sigs[0], sigs[2]); console.log('démo à 10 s, passages 1 et 3 :', sigs[0], '=', sigs[2]);
// interruption
while (borne.phase !== 'demo') tick();
for (let f = 0; f < 120; f++) tick();
inp.press('ok'); tick();
assert.equal(borne.phase, 'affiche'); assert.equal(game.mode, 'title'); console.log('geste pendant la démo : affiche, mode', game.mode);
assert.equal(saves, 0); console.log('storage.save appelé :', saves, 'fois');
// générique
game.debug.newRun(0); game.stageCard = null; game.debug.startStage?.(2);
game.score = 1234; game.mode = 'victory'; game.modeT = 0;
tick(); assert.ok(borne.gen); for (let f = 0; f < 30; f++) tick(); inp.press('ok'); tick();
assert.ok(borne.gen, 'passable seulement après 1 s');
for (let f = 0; f < 40; f++) tick(); inp.press('ok'); tick();
assert.equal(borne.gen, null); assert.equal(game.mode, 'victory'); console.log('générique passé à', (71 / 60).toFixed(2), 's, mode', game.mode, '(pas de REJOUER)');
console.log('OK', { BORNE, GEN: GEN.total });
