// S2-T4 (musique-b) : réglages son et vibration — volumes séparés, coupure, vibration, petit haut-parleur, mémorisation.
// Tout tourne sans carte son (tests/audio-fake.js). À déposer dans tests/ avec src/audio.js (v3.4) et src/reglages.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeWindow, voices } from './audio-fake.js';
import { createAudio } from '../src/audio.js';
import { KEY, DEFAUT, CLES, lire, ecrire, propre, suivant, appliquerSon } from '../src/reglages.js';

function setup(opts = {}) {
  const win = fakeWindow(opts), buzz = [];
  if (opts.vibrate !== false) win.navigator = { vibrate: (p) => { buzz.push(p); return true; } };
  if (opts.reduced) win.matchMedia = (q) => ({ matches: (opts.coarse && /coarse/.test(q)) || /reduced-motion/.test(q) });
  globalThis.window = win;
  const audio = createAudio(); if (opts.unlock !== false) audio.unlock();
  const ctx = () => win.made[0], gains = () => ctx().log.filter((n) => n.kind === 'gain');
  return { audio, ctx, buzz, bus: () => { const [master, sfx, music, musicVol] = gains(); return { master, sfx, music, musicVol }; },
    hp: () => ctx().log.filter((n) => n.kind === 'filter')[0] };
}
const lastTarget = (p) => p.events.filter((e) => e.op === 'target').at(-1)?.v ?? p.value;
const near = (a, b) => Math.abs(a - b) < 1e-9;
const store = (init = {}) => { const m = { ...init }; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m }; };

test('défauts : le mix ne bouge pas (bruitages 0,62, morceau 1, signaux 1)', () => {
  const { audio, bus } = setup(), b = bus(), L = audio.musicLevels;
  assert.deepEqual(audio.settings, { music: 1, sfx: 1, muted: false, haptics: null, small: null });
  assert.equal(b.sfx.gain.value, 0.62); assert.equal(b.musicVol.gain.value, 1); assert.equal(lastTarget(L.bed), 1); assert.equal(lastTarget(L.stings), 1);
});

test('S2-T4 J3 : MUSIQUE règle le morceau seul ; GO, tic et K.-O. suivent BRUITAGES', () => {
  const { audio, bus } = setup(), b = bus(), L = audio.musicLevels;
  assert.equal(audio.setVolume('music', 0), 0);
  assert.equal(lastTarget(L.bed), 0, 'morceau muet'); assert.equal(lastTarget(L.stings), 1, 'signaux intacts'); assert.equal(b.musicVol.gain.value, 1);
  assert.equal(audio.setVolume('sfx', 0.5), 0.5); assert.ok(near(lastTarget(b.sfx.gain), 0.155)); assert.ok(near(lastTarget(L.stings), 0.25));
  assert.equal(audio.setVolume('sfx', 0.43), 0.4); assert.equal(audio.setVolume('sfx', 1.7), 1); assert.equal(audio.setVolume('music', -1), 0);
  assert.equal(audio.setVolume('music', NaN), 0); assert.equal(audio.setVolume('boss', 0.3), undefined);
});

test('l’effacement (DUCK) n’écrase pas le volume musique ; les niveaux des voix ne changent pas', () => {
  const { audio, ctx, bus } = setup(), b = bus(), L = audio.musicLevels;
  const ref = voices(ctx(), () => audio.sfx('hit', 1));
  audio.setVolume('music', 0.3); ctx().currentTime += 1;
  audio.sfx('tell');
  assert.ok(near(lastTarget(L.bed), 0.09), 'réglage conservé');
  ctx().currentTime += 1;
  assert.deepEqual(voices(ctx(), () => audio.sfx('hit', 1)), ref, 'le volume se règle au bus, pas voix par voix');
  for (const n of audio.sfxNames) { ctx().currentTime += 1; audio.sfx(n, 1); }
});

test('réglages posés avant le déverrouillage du son : appliqués à unlock (coupure comprise)', () => {
  const { audio, bus } = setup({ unlock: false });
  audio.setVolume('music', 0.5); audio.setVolume('sfx', 0.7); assert.equal(audio.setMuted(true), true);
  audio.unlock(); const b = bus();
  assert.ok(near(lastTarget(audio.musicLevels.bed), 0.25)); assert.ok(near(b.sfx.gain.value, 0.62 * 0.49)); assert.equal(b.master.gain.value, 0);
  assert.equal(audio.setMuted(false), false); assert.equal(lastTarget(b.master.gain), 0.8); assert.equal(audio.muted, false);
});

test('vibration : automatique = tactile sans « mouvement réduit » ; un choix explicite l’emporte ; indépendante du son', () => {
  { const { audio, buzz } = setup({ coarse: true, reduced: true }); audio.sfx('hurt'); assert.deepEqual(buzz, []); assert.equal(audio.haptics, false);
    audio.setHaptics(true); audio.sfx('ko'); assert.deepEqual(buzz, [[80, 60, 160]], 'OUI choisi au menu : vibre malgré mouvement réduit'); }
  { const { audio, ctx, buzz } = setup({ coarse: true }); audio.setMuted(true); audio.setVolume('sfx', 0); audio.sfx('hurt'); assert.deepEqual(buzz, [40]);
    audio.setHaptics(false); ctx().currentTime += 1; audio.sfx('hurt'); assert.deepEqual(buzz, [40, 0]); assert.equal(audio.settings.haptics, false); }
});

test('petit haut-parleur : automatique au tactile, forcé dans les deux sens', () => {
  { const { audio, hp } = setup({ coarse: true }); assert.equal(hp().frequency.value, 120); audio.setSmallSpeaker(false); assert.equal(hp().frequency.value, 30); }
  { const { audio, hp } = setup(); assert.equal(hp().frequency.value, 30); audio.setSmallSpeaker(true); assert.equal(hp().frequency.value, 120);
    audio.setSmallSpeaker(null); assert.equal(hp().frequency.value, 30); assert.equal(audio.settings.small, null); }
});

test('S2-T4 J3 : un seul objet de réglages — défauts, liste blanche, JSON abîmé, stockage refusé, crans', () => {
  assert.deepEqual(lire(store()), DEFAUT); assert.deepEqual(lire(null), DEFAUT); assert.deepEqual(lire(store({ [KEY]: '{oups' })), DEFAUT);
  const sale = propre({ musique: '9', bruitages: 4, son: false, vibration: 'oui', effets: 'flou', boutons: 7, opacite: 2, gaucher: 1, degats: 0, attackers: 1 });
  assert.deepEqual(Object.keys(sale), CLES, 'liste blanche : aucune clé étrangère (degats, attackers…) ne passe');
  assert.deepEqual(sale, { ...DEFAUT, bruitages: 4, son: false, opacite: 2 });
  const st = store(); let r = suivant(DEFAUT, 'musique'); assert.equal(r.musique, 7); r = suivant(suivant(suivant(r, 'musique'), 'musique'), 'musique'); assert.equal(r.musique, 10);
  assert.equal(suivant(DEFAUT, 'vibration').vibration, false); assert.equal(suivant(DEFAUT, 'effets').effets, 'reduits');
  assert.equal(ecrire(st, { ...DEFAUT, musique: 0 }), true); assert.equal(lire(st).musique, 0);
  assert.equal(ecrire({ setItem() { throw new Error('privé'); } }, DEFAUT), false);
  const { audio } = setup(); appliquerSon(audio, { ...DEFAUT, musique: 0, son: false, vibration: false });
  assert.deepEqual(audio.settings, { music: 0, sfx: 1, muted: true, haptics: false, small: null });
});
