// S2-T2 (musique-b) : budget d'impact, mix petit haut-parleur, sons d'affiche, retour haptique. À déposer dans tests/.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeWindow, voices, phoneShare } from './audio-fake.js';
import { createAudio } from '../src/audio.js';

function setup(opts = {}) {
  const win = fakeWindow(opts), buzz = [];
  if (opts.vibrate !== false) win.navigator = { vibrate: (p) => { buzz.push(p); return true; } };
  if (opts.reduced) win.matchMedia = (q) => ({ matches: /coarse|reduced-motion/.test(q) });
  globalThis.window = win;
  const audio = createAudio(); audio.unlock();
  return { audio, ctx: win.made[0], buzz };
}
const subs = (vs) => vs.filter((v) => v.kind === 'osc' && v.type === 'sine' && v.f0 < 200);
const knocks = (vs) => vs.filter((v) => v.kind === 'noise' && v.filter === 'bandpass' && v.d === 0.035);

test('budget d’impact : un seul grave et un seul claquement par fenêtre de 60 ms, tous bruitages confondus', () => {
  const { audio, ctx } = setup();
  const burst = voices(ctx, () => { for (const n of ['superHit', 'land', 'stomp', 'heavy', 'hit', 'thud']) audio.sfx(n, 1); });
  assert.equal(subs(burst).length, 1); assert.equal(knocks(burst).length, 1);
  assert.equal(subs(burst)[0].v, 0.65, 'le premier arrivé (superHit) garde son grave entier');
  ctx.currentTime += 0.07;
  assert.equal(subs(voices(ctx, () => audio.sfx('hit', 1))).length, 1, 'fenêtre close : le coup suivant retrouve son grave');
  // une onde différée (Kickbass, 150 ms plus tard) ne prive pas de grave le coup donné maintenant
  ctx.currentTime += 1;
  const vs = voices(ctx, () => { audio.sfxAt('stomp', ctx.currentTime + 0.15, 1); audio.sfx('hit', 1); });
  assert.equal(subs(vs).length, 2);
});

test('petit haut-parleur : grave à moitié, claquement × 1,5 ; bureau inchangé', () => {
  const of = (coarse) => { const { audio, ctx } = setup({ coarse }); return voices(ctx, () => audio.sfx('hit', 1)); };
  const desk = of(false), phone = of(true);
  assert.equal(subs(desk)[0].v, 0.5); assert.equal(subs(phone)[0].v, 0.25);
  assert.ok(Math.abs(knocks(phone)[0].v / knocks(desk)[0].v - 1.5) < 1e-9);
  assert.ok(phoneShare(phone).high / phoneShare(phone).total > phoneShare(desk).high / phoneShare(desk).total);
});

test('deny, charge, hover, print : l’essentiel au-dessus de 400 Hz ; print = raclette puis deux clacs décalés de 35 ms', () => {
  const { audio, ctx } = setup();
  const of = (n) => { ctx.currentTime += 1; return voices(ctx, () => audio.sfx(n, 1)); };
  for (const n of ['deny', 'hover', 'print']) { const ps = phoneShare(of(n)); assert.ok(ps.high / ps.total >= 0.9, `${n} : ${ps.high}/${ps.total}`); }
  assert.ok(of('charge').some((v) => v.kind === 'osc' && v.f0 >= 400), 'charge : une voix dans la bande du téléphone');
  const pr = of('print'), clacs = pr.filter((v) => v.kind === 'osc').map((v) => v.at);
  assert.deepEqual(clacs, [0.2, 0.235]);
  assert.ok(Math.max(...pr.map((v) => v.at + v.d)) <= 0.3, 'print tient en 0,3 s');
  assert.ok(Math.max(...of('hover').map((v) => v.at + v.d)) <= 0.05);
  assert.notEqual(JSON.stringify(of('deny')), JSON.stringify(of('ok')));
});

test('haptique : seulement au pointeur tactile, sur les événements de la table, jamais sur le jab qui touche', () => {
  const { audio, ctx, buzz } = setup({ coarse: true });
  const of = (n) => { ctx.currentTime += 1; buzz.length = 0; audio.sfx(n, 1); return [...buzz]; };
  assert.equal(audio.haptics, true);
  assert.deepEqual(of('hurt'), [40]); assert.deepEqual(of('whoosh'), [8]); assert.deepEqual(of('superHit:laurence'), [[20, 30, 50]]);
  assert.deepEqual(of('deny'), [[12, 40, 12]]); assert.deepEqual(of('print'), [[15, 20, 25]]);
  for (const n of ['hit', 'move', 'hover', 'alert', 'canprep', 'ewhoosh']) assert.deepEqual(of(n), [], n);
  // doublon fusionné : pas de seconde vibration ; vibration longue en cours : pas hachée par une courte
  ctx.currentTime += 1; buzz.length = 0; audio.sfx('heavy'); audio.sfx('heavy'); assert.equal(buzz.length, 1);
  ctx.currentTime += 1; buzz.length = 0; audio.sfx('ko'); audio.sfx('whoosh'); assert.deepEqual(buzz, [[80, 60, 160]]);
  ctx.currentTime += 0.31; audio.sfx('whoosh'); assert.equal(buzz.length, 2, 'la vibration longue finie, la courte repasse');
});

test('haptique : se coupe (setHaptics(false), onglet caché), respecte « mouvement réduit », muet au bureau et sans navigator.vibrate', () => {
  { const { audio, ctx, buzz } = setup({ coarse: true });
    audio.setHaptics(false); assert.deepEqual(buzz, [0], 'couper arrête la vibration en cours'); assert.equal(audio.haptics, false);
    audio.sfx('hurt'); assert.equal(buzz.length, 1);
    audio.setHaptics(null); ctx.currentTime += 1; audio.sfx('hurt'); assert.deepEqual(buzz.at(-1), 40);
    audio.toggleMute(); ctx.currentTime += 1; audio.sfx('hurt'); assert.equal(buzz.length, 3, 'son coupé : la vibration reste (réglages indépendants)');
    audio.suspend(true); assert.equal(buzz.at(-1), 0); }
  { const { audio, buzz } = setup(); audio.sfx('hurt'); assert.deepEqual(buzz, []); assert.equal(audio.haptics, false);
    audio.setHaptics(true); audio.sfx('ko'); assert.equal(buzz.length, 1); }
  { const { audio, buzz } = setup({ coarse: true, reduced: true }); audio.sfx('hurt'); assert.deepEqual(buzz, []); }
  { const { audio } = setup({ coarse: true, vibrate: false }); assert.equal(audio.haptics, false); audio.sfx('hurt'); audio.setHaptics(false); audio.suspend(true); }
});
