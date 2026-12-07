// TR3 (agent musique) — vérifications hors navigateur des finitions sonores v2.3.
// node tests/music-v23.check.mjs
import assert from 'node:assert/strict';
import { createMusic, SONGS, STINGERS, compileSong, mtof } from '../src/music.js';
import { createGame } from '../src/game.js';
import { BOSS, ARCADE } from '../src/moves.js';

function fakeContext() {
  const ctx = { currentTime: 0, sampleRate: 22050, starts: [], destination: { connect() {} } };
  const param = (value = 0) => ({ value, setValueAtTime(v) { if (this.v0 == null) this.v0 = v; }, linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
  const node = (kind, params = []) => {
    const n = { kind, connect: (d) => d, disconnect() {}, start(t = 0) { ctx.starts.push({ kind, t, at: ctx.currentTime, type: n.type, f: n.frequency?.v0 }); }, stop() {} };
    for (const p of params) n[p] = param(p === 'gain' ? 1 : 0);
    return n;
  };
  ctx.createGain = () => node('gain', ['gain']);
  ctx.createOscillator = () => node('osc', ['frequency', 'detune']);
  ctx.createBiquadFilter = () => node('filter', ['frequency', 'Q']);
  ctx.createBufferSource = () => node('noise', []);
  ctx.createWaveShaper = () => node('shaper', []);
  ctx.createDynamicsCompressor = () => node('comp', ['threshold', 'knee', 'ratio', 'attack', 'release']);
  ctx.createBuffer = (c, len) => ({ getChannelData: () => new Float32Array(len) });
  return ctx;
}
const out = [];
const ok = (label, cond, info = '') => { out.push(`${cond ? 'OK  ' : 'ÉCHEC'} ${label}${info ? ' — ' + info : ''}`); return cond; };
const pc = (f) => ((Math.round(12 * Math.log2(f / 440)) % 12) + 12 + 9) % 12; // classe de hauteur, do = 0
const advance = (ctx, m, to) => { while (ctx.currentTime < to) { ctx.currentTime = Math.min(to, ctx.currentTime + 0.016); m.renderTo(ctx.currentTime + 0.2); } };

{ // 1. « Dernière Chance » : 10,0 s, 120 BPM, une grosse caisse sur chaque seconde
  const c = compileSong('continue', SONGS.continue), len = c.sections.A.steps.length * c.stepDur;
  ok('Dernière Chance dure 10,0 s', Math.abs(len - 10) < 1e-9, `${len} s`);
  const ctx = fakeContext(), m = createMusic(ctx, ctx.destination, { timer: false });
  m.play('continue'); advance(ctx, m, 9.9);
  const kicks = ctx.starts.filter((s) => s.type === 'sine' && s.f === 150).map((s) => +(s.t - 0.05).toFixed(4));
  const secs = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  ok('grosse caisse sur chaque seconde du compte', secs.every((k) => kicks.some((t) => Math.abs(t - k) < 1e-6)), JSON.stringify(kicks));
}
{ // 2. tic : non accordé, toujours sur une seconde du morceau, même appelé 0 à 60 ms en retard ou 20 ms en avance
  const ctx = fakeContext(), m = createMusic(ctx, ctx.destination, { timer: false });
  m.play('continue'); const anchor = ctx.currentTime + 0.05;
  const at = [];
  for (let k = 1; k <= 9; k++) {
    advance(ctx, m, anchor + k - 0.02 + ((k * 37) % 8) * 0.01); // -20 … +50 ms autour de la seconde
    const n = ctx.starts.length; m.stinger('tick');
    const s = ctx.starts.slice(n);
    assert.ok(s.every((x) => x.kind !== 'osc' || x.type === 'square'), 'tic');
    at.push(Math.min(...s.map((x) => x.t)) - anchor);
  }
  const err = at.map((t, i) => Math.round(1000 * (t - (i + 1))));
  ok('tic à ±60 ms de chaque seconde (et donc d\'un temps)', err.every((e) => e >= -1 && e <= 60), `écarts ms ${JSON.stringify(err)}`);
  ok('tic non accordé (bruit + tôle, pas de note de pluck)', STINGERS.tick.tracks.pluck === undefined && /F/.test(STINGERS.tick.tracks.dr));
}
{ // 3. « record » : sans tierce, transposé dans la tonalité ; mis en file derrière un autre stinger différable
  const ctx = fakeContext(), m = createMusic(ctx, ctx.destination, { timer: false });
  m.play('stage1'); advance(ctx, m, 3);
  let n = ctx.starts.length; m.stinger('record');
  const rec = ctx.starts.slice(n).filter((s) => s.kind === 'osc' && s.type === 'square' && s.f > 300);
  const classes = new Set(rec.map((s) => pc(s.f)));
  ok('record en mi (stage1) : seulement mi et si', [...classes].every((c) => c === 4 || c === 11), JSON.stringify([...classes]));
  const recEnd = Math.max(...rec.map((s) => s.t));
  n = ctx.starts.length; m.stinger('go');
  const go = ctx.starts.slice(n).filter((s) => s.kind === 'osc');
  ok('go joué après record (plus de superposition)', go.length > 0 && Math.min(...go.map((s) => s.t)) > recEnd, `${Math.min(...go.map((s) => s.t)).toFixed(2)} > ${recEnd.toFixed(2)}`);
  n = ctx.starts.length; m.stinger('hero:max');
  ok('stinger de héros jamais retardé', Math.min(...ctx.starts.slice(n).map((s) => s.t)) - ctx.currentTime < 0.3);
}
{ // 4. untilBeat : multiple de 2 temps du morceau « boss » (140 BPM)
  const ctx = fakeContext(), m = createMusic(ctx, ctx.destination, { timer: false });
  m.play('boss'); const anchor = 0.05, g2 = 2 * 60 / 140;
  let worst = 0;
  for (const t of [0.3, 1.234, 7.77, 19.01]) {
    advance(ctx, m, t);
    for (const min of [0, 0.43, 0.6]) {
      const u = m.untilBeat(2, min), k = (ctx.currentTime + u - anchor) / g2;
      worst = Math.max(worst, Math.abs(k - Math.round(k)));
      assert.ok(u >= min - 1e-9 && u < min + g2 + 1e-9, `untilBeat hors bornes ${u}`);
    }
  }
  ok('untilBeat tombe sur la grille des 2 temps', worst < 1e-6, `${worst}`);
  m.stop(); ok('untilBeat sans morceau = null', m.untilBeat(2) === null);
}
// Faux audio pour le jeu : journal + horloge musicale fictive (morceau boss lancé à t = 0, 140 BPM)
function harness({ beat = true } = {}) {
  const calls = []; let clock = 0;
  const audio = { muted: false, unlock() {}, suspend() {}, toggleMute() {},
    sfx: (n, k) => calls.push(['sfx', n, k, clock]), music: (id) => calls.push(['music', id, clock]), stinger: (n) => calls.push(['stinger', n, clock]),
    setPaused: (p) => calls.push(['setPaused', p, clock]), setIntensity: (x) => calls.push(['setIntensity', x, clock]), setDanger() {} };
  if (beat) {
    audio.untilBeat = (n, min = 0) => { const g = n * 60 / 140; return Math.ceil((clock + min) / g - 1e-6) * g - clock; };
    audio.now = () => clock; audio.sfxAt = (n, when, k) => calls.push(['sfx', n, k, when, clock]);
  }
  const g = createGame({ audio, storage: { load: () => 0, save() {} }, seed: 11 });
  const inp = { hit: () => false, digit: () => -1, press() {}, endFrame() {}, clear() {}, axisX: () => 0, axisY: () => 0 };
  const step = (n = 1) => { for (let i = 0; i < n; i++) { clock += 1 / 60; g.update(1 / 60, inp); } };
  return { g, calls, step, now: () => clock };
}
{ // 5. ondes de DJ Kickbass sur le temps (à l'image près) ; sans horloge musicale : valeur fixe à 140 BPM
  for (const beat of [true, false]) {
    const { g, calls, step } = harness({ beat });
    g.debug.newRun(0); g.debug.startStage(2); g.stageCard = null; step(10);
    g.queue = []; g.enemies = []; g.locked = true;
    const b = g.__factory('BOSS'); b.x = g.player.x + 420; b.y = g.player.y; b.specialCd = 0; b.cool = 0; g.enemies.push(b);
    g.player.inv = 99; const n = calls.length;
    for (let f = 0; f < 60 * 8 && !calls.slice(n).filter((c) => c[1] === 'stomp').length; f++) { step(); g.team[g.active].hp = g.team[g.active].max; }
    step(60 * 3);
    const st = calls.slice(n).filter((c) => c[1] === 'stomp').map((c) => c[3]);
    const g2 = 2 * 60 / 140;
    const err = st.map((t) => Math.round(1000 * Math.abs(t - Math.round(t / g2) * g2)));
    const gaps = st.slice(1).map((t, i) => +(t - st[i]).toFixed(3));
    const early = calls.slice(n).filter((c) => c[1] === 'stomp' && c[4] != null).map((c) => Math.round(1000 * (c[3] - c[4])));
    if (beat) ok('Kickbass : son « stomp » programmé pile sur un « 2 temps », onde ≤ 34 ms avant', st.length >= 3 && err.every((e) => e <= 1) && early.every((x) => x >= 0 && x <= 34), `écarts ms ${JSON.stringify(err)}, avance de l'onde ms ${JSON.stringify(early)}`);
    else ok('Kickbass sans son : ondes espacées de 2 temps à 140 BPM', st.length >= 3 && gaps.slice(0, 2).every((x) => Math.abs(x - BOSS.beatWaves.beat) < 0.02), JSON.stringify(gaps));
  }
}
{ // 6. CONTINUER : musique en clair (pas de passe-bas) ; boss : couche @2 réservée à la phase 2
  const { g, calls, step } = harness();
  g.debug.newRun(0); g.stageCard = null; step(20);
  g.debug.offerContinue(); step(5);
  const lastPaused = [...calls].reverse().find((c) => c[0] === 'setPaused');
  ok('CONTINUER : « Dernière Chance » non filtrée', g.mode === 'continue' && (!lastPaused || lastPaused[1] === false), JSON.stringify(lastPaused));
  const ticks = []; for (let f = 0; f < 600; f++) { const n = calls.length; step(); if (calls.slice(n).some((c) => c[1] === 'tick')) ticks.push(f); }
  ok('CONTINUER : 9 tics puis game over', ticks.length === 9 && g.mode === 'gameover', `${ticks.length} tics, mode ${g.mode}`);
}
{
  const { g, calls, step } = harness();
  g.debug.newRun(0); g.debug.startStage(2); g.stageCard = null; step(10);
  g.queue = []; g.enemies = []; g.locked = true;
  const b = g.__factory('BOSS'); b.x = g.player.x + 500; g.enemies.push(b);
  for (const k of ['ENFORCER', 'BLEU', 'KICK']) { try { const e = g.__factory(k); if (e) g.enemies.push(e); } catch { /* type absent */ } }
  while (g.enemies.length < 4) g.enemies.push(g.__factory('BOSS')), g.enemies[g.enemies.length - 1].boss = false;
  g.player.inv = 99; const n = calls.length; step(30);
  const before = calls.slice(n).filter((c) => c[0] === 'setIntensity').map((c) => c[1]);
  b.hp = Math.floor(b.max / 2); const n2 = calls.length; step(5);
  const after = calls.slice(n2).filter((c) => c[0] === 'setIntensity').map((c) => c[1]);
  ok('boss avant phase 2 : intensité ≤ 0,6 même à 4 ennemis', Math.max(...before) <= ARCADE.bossCalm, `max ${Math.max(...before)}`);
  ok('phase 2 : stinger « phase » et intensité 1', calls.slice(n2).some((c) => c[1] === 'phase') && after.at(-1) === 1);
}
{ // 7. chope : préparation propre, prise, dégagement qui monte, libération
  const { g, calls, step } = harness();
  g.debug.newRun(0); g.debug.startStage(1); g.stageCard = null; step(10);
  g.queue = []; g.enemies = []; g.locked = true; g.player.inv = 0; g.player.state = 'idle';
  const b = g.__factory('BOSS'); b.x = g.player.x + 70; b.y = g.player.y; b.dir = -1; b.state = 'grabPrep'; b.t = 0.01; g.enemies.push(b);
  const n = calls.length; step(2);
  const inp2 = { hit: (a) => a === 'a1', digit: () => -1, press() {}, endFrame() {}, clear() {}, axisX: () => 0, axisY: () => 0 };
  for (let f = 0; f < 40 && g.player.state === 'held'; f++) g.update(1 / 60, f % 4 ? { ...inp2, hit: () => false } : inp2);
  const s = calls.slice(n).filter((c) => c[0] === 'sfx').map((c) => c[1]);
  const mk = calls.slice(n).filter((c) => c[1] === 'mash').map((c) => c[2]);
  ok('chope : grab puis mash (hauteur croissante) puis free', s.includes('grab') && s.includes('free') && mk.length >= 3 && mk.every((k, i) => !i || k > mk[i - 1]), JSON.stringify(s));
}
console.log(out.join('\n'));
if (out.some((l) => l.startsWith('ÉCHEC'))) process.exit(1);
