// S2-T5 (musique-b) : audit final — fuites MUSIQUE 0 / BRUITAGES 0, cœur sur BRUITAGES, mode attraction, sons d'interface.
// Réglages et son final (S2-T5 J5). Tourne sans carte son (tests/audio-fake.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeWindow, voices } from './audio-fake.js';
import { createAudio } from '../src/audio.js';
import { createMusic } from '../src/music.js';
import { DEFAUT, appliquerSon } from '../src/reglages.js';

function setup(opts = {}) {
  const win = fakeWindow(opts), buzz = [];
  win.navigator = { vibrate: (p) => { buzz.push(p); return true; } };
  globalThis.window = win;
  const audio = createAudio(); opts.before?.(audio); if (opts.unlock !== false) audio.unlock();
  const ctx = () => win.made[0], gains = () => ctx().log.filter((n) => n.kind === 'gain');
  return { win, audio, ctx, buzz, bus: () => { const [master, sfx, music] = gains(); return { master, sfx, music }; } };
}
const targets = (p) => p.events.filter((e) => e.op === 'target');
const lastTarget = (p) => targets(p).at(-1)?.v ?? p.value;
const near = (a, b) => Math.abs(a - b) < 1e-9;

test('S2-T5 : MUSIQUE 0 et BRUITAGES 0 relus du stockage — morceau et signaux naissent muets (aucune rampe depuis 1)', () => {
  const { audio } = setup({ before: (a) => appliquerSon(a, { ...DEFAUT, musique: 0, bruitages: 0 }) }), L = audio.musicLevels;
  assert.equal(L.bed.value, 0, 'morceau muet dès la création'); assert.equal(L.stings.value, 0, 'GO, tic, K.-O. muets dès la création');
  assert.equal(targets(L.bed).length, 0, 'aucun glissement 1 → 0 (fuite de -35 dBFS mesurée en v3.4)'); assert.equal(targets(L.stings).length, 0);
  const { audio: b } = setup(); assert.equal(b.musicLevels.bed.value, 1); assert.equal(b.musicLevels.stings.value, 1, 'défauts inchangés');
  const { audio: c } = setup({ before: (a) => { a.setVolume('music', 0.5); a.setVolume('sfx', 0.7); } });
  assert.ok(near(c.musicLevels.bed.value, 0.25)); assert.ok(near(c.musicLevels.stings.value, 0.49));
});

test('S2-T5 : le cœur « danger » est un signal de jeu — il passe par les signaux (BRUITAGES), pas par le morceau ; muet en pause', () => {
  const win = fakeWindow(); globalThis.window = win; const ctx = new win.AudioContext();
  const m = createMusic(ctx, ctx.destination, { timer: false });
  const sting = ctx.log.find((n) => n.gain === m.levels.stings), into = () => ctx.log.filter((n) => n.to.includes(sting)).length;
  m.play('boss'); m.setBed(0); const n0 = into(); m.setDanger(true); m.renderTo(ctx.currentTime + 4);
  assert.ok(into() > n0, 'MUSIQUE 0 : le cœur part quand même, sur le bus des signaux');
  m.setPaused(true); ctx.currentTime += 4; const n1 = into(); m.renderTo(ctx.currentTime + 4);
  assert.equal(into(), n1, 'en pause, pas de cœur');
});

test('S2-T5 : mode attraction — bruitages -12 dB, aucune vibration, retour au réglage du joueur ; jamais de son sans geste', () => {
  { const { win, audio } = setup({ unlock: false }); audio.setDemo(true); audio.music('title'); audio.sfx('ko');
    assert.equal(win.made.length, 0, 'aucun AudioContext sans geste : la démo ne déverrouille jamais'); }
  const { audio, ctx, buzz, bus } = setup({ coarse: true }), b = bus();
  audio.setVolume('sfx', 0.5); assert.equal(audio.setDemo(true), true);
  assert.ok(near(lastTarget(b.sfx.gain), 0.62 * 0.25 * 0.25), 'réglage du joueur × 0,25');
  for (const n of ['hit', 'heavy', 'hurt', 'ko', 'superHit']) { ctx().currentTime += 1; audio.sfx(n, 1); }
  assert.deepEqual(buzz, [0], 'le téléphone posé ne vibre pas pendant la démo (seul l\'arrêt 0)');
  audio.setDemo(false); assert.ok(near(lastTarget(b.sfx.gain), 0.62 * 0.25)); ctx().currentTime += 1; audio.sfx('hurt'); assert.deepEqual(buzz, [0, 40]);
  assert.equal(audio.settings.sfx, 0.5, 'la démo ne touche pas au réglage mémorisé');
});

test('S2-T5 : sons d\'interface — une famille (carré 392-990 Hz, sans grave) ; retour descend, ok monte ; hover au niveau de move', () => {
  const { audio, ctx } = setup(), peakOf = (n) => { ctx().currentTime += 1; return Math.max(...voices(ctx(), () => audio.sfx(n, 1)).map((v) => v.v)); };
  for (const n of ['move', 'up', 'down', 'ok', 'deny', 'pause', 'resume', 'back', 'hover']) assert.ok(audio.sfxNames.includes(n), n);
  const f = (n) => { ctx().currentTime += 1; return voices(ctx(), () => audio.sfx(n, 1)).filter((v) => v.kind === 'osc').map((v) => v.f0); };
  const back = f('back'), ok = f('ok');
  assert.ok(back[0] > back[1], 'retour : deux notes qui descendent'); assert.ok(ok[0] < ok[1], 'ok : deux notes qui montent');
  for (const n of ['move', 'up', 'down', 'ok', 'deny', 'pause', 'resume', 'back']) for (const x of f(n)) assert.ok(x >= 392 && x <= 990, `${n} ${x} Hz`);
  assert.ok(peakOf('hover') <= 0.18, 'survol -9 dB sous la v3.4 (0,5) : au niveau de move en crête rendue, cf. mesure-t5.mjs C');
});
