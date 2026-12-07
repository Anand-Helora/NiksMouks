// Vérification hors navigateur de music.js : faux AudioContext qui enregistre chaque nœud et chaque départ.
// node tests/<ce fichier> → compile, simule l'ordonnanceur (gigue, onglet caché), compte les notes.
import assert from 'node:assert/strict';
import { createMusic, SONGS, compileSong } from '../src/music.js';

function fakeContext() {
  const ctx = { currentTime: 0, sampleRate: 22050, starts: [], nodes: 0, destination: { connect() {} } };
  const ok = (t, what) => { if (!Number.isFinite(t) || t < 0) throw new Error(`${what} : temps invalide ${t}`); };
  const param = (value = 0) => ({
    value,
    setValueAtTime(v, t) { ok(t, 'set'); if (!Number.isFinite(v)) throw new Error('valeur NaN'); },
    linearRampToValueAtTime(v, t) { ok(t, 'lin'); if (!Number.isFinite(v)) throw new Error('valeur NaN'); },
    exponentialRampToValueAtTime(v, t) { ok(t, 'exp'); if (!(v > 0)) throw new Error(`rampe expo vers ${v}`); },
    setTargetAtTime(v, t, tc) { ok(t, 'target'); if (!(tc > 0)) throw new Error(`constante de temps ${tc}`); },
    cancelScheduledValues(t) { ok(t, 'cancel'); },
  });
  const node = (kind, params = []) => {
    ctx.nodes++;
    const n = { kind, connect: (d) => d, disconnect() {},
      start(t = 0) { ok(t, 'start'); ctx.starts.push({ kind, t, at: ctx.currentTime, f: n.frequency?.value0 }); },
      stop(t) { ok(t, 'stop'); } };
    for (const p of params) n[p] = param(p === 'gain' ? 1 : 0);
    return n;
  };
  ctx.createGain = () => node('gain', ['gain']);
  ctx.createOscillator = () => {
    const o = node('osc', ['frequency', 'detune']);
    const set = o.frequency.setValueAtTime;
    o.frequency.setValueAtTime = (v, t) => { if (o.frequency.value0 == null) o.frequency.value0 = v; set(v, t); };
    return o;
  };
  ctx.createBiquadFilter = () => node('filter', ['frequency', 'Q']);
  ctx.createBufferSource = () => node('noise', []);
  ctx.createWaveShaper = () => node('shaper', []);
  ctx.createDynamicsCompressor = () => node('comp', ['threshold', 'knee', 'ratio', 'attack', 'release']);
  ctx.createBuffer = (c, len) => ({ getChannelData: () => new Float32Array(len) });
  return ctx;
}

let seed = 3;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const ids = Object.keys(SONGS);

/** Fait avancer l'horloge comme un vrai navigateur : réveils irréguliers, quelques gels du fil principal. */
function run(ctx, music, seconds, { gap = () => 0.01 + rand() * 0.05 } = {}) {
  while (ctx.currentTime < seconds) {
    ctx.currentTime += gap();
    const before = ctx.starts.length;
    music.renderTo(ctx.currentTime + 0.2);
    for (const s of ctx.starts.slice(before)) assert.ok(s.t >= s.at - 0.011, `note programmée dans le passé (${s.t} < ${s.at})`);
  }
}

// 1. Compilation, durée de boucle, densité, grille
console.log('morceau     bpm  boucle  notes/min (intensité 0 / 0,5 / 1)  nœuds/s(max)  hors grille');
for (const id of ids) {
  const c = compileSong(id, SONGS[id]);
  const loopBars = c.form.slice(c.loop ?? 0).reduce((n, s) => n + c.sections[s].bars, 0);
  const counts = [];
  let nodesPerSec = 0, offGrid = 0;
  for (const x of [0, 0.5, 1]) {
    const ctx = fakeContext(), m = createMusic(ctx, ctx.destination, { timer: false });
    m.setIntensity(x); m.play(id);
    const anchor = 0.05, sd = c.stepDur, sw = (c.swing || 0) * sd;
    run(ctx, m, 120);
    const total = Object.values(m.stats.notes).reduce((a, b) => a + b, 0);
    counts.push(Math.round(total / 2));
    nodesPerSec = Math.max(nodesPerSec, Math.round(ctx.nodes / 120));
    for (const s of ctx.starts) {
      const k = (s.t - anchor) / sd, n = Math.round(k), n2 = Math.round((s.t - anchor - sw) / sd);
      if (Math.abs(k - n) > 1e-6 && !(n2 % 2 && Math.abs((s.t - anchor - sw) / sd - n2) < 1e-6)) offGrid++;
    }
  }
  if (id !== 'gameover') assert.ok(counts[0] < counts[2], `${id} : l'intensité doit ajouter des couches`);
  console.log(`${id.padEnd(10)} ${String(c.bpm).padStart(4)}  ${(loopBars * 16 * c.stepDur).toFixed(1).padStart(5)} s  ${counts.join(' / ').padEnd(37)} ${String(nodesPerSec).padStart(6)}  ${offGrid}`);
  assert.equal(offGrid, 0, `${id} : notes hors grille`);
}

// 2. Onglet caché : réveils toutes les secondes → pas sautés, aucune rafale
{
  const ctx = fakeContext(), m = createMusic(ctx, ctx.destination, { timer: false });
  m.play('stage1'); run(ctx, m, 5); const n0 = ctx.starts.length;
  run(ctx, m, 25, { gap: () => 1 });
  const kicks = ctx.starts.filter((s) => s.f === 150).map((s) => s.t).sort((a, b) => a - b);
  let burst = 0;
  for (let i = 1; i < kicks.length; i++) if (kicks[i] - kicks[i - 1] < 0.05) burst++;
  assert.equal(burst, 0, 'rafale de grosses caisses');
  assert.ok(m.stats.skipped > 0);
  console.log(`\nonglet caché (réveil 1 s) : ${m.stats.skipped} pas sautés, ${ctx.starts.length - n0} départs, aucune rafale`);
}

// 3. Stingers : calés sur la croche, transposés, et changements de morceau
{
  const ctx = fakeContext(), m = createMusic(ctx, ctx.destination, { timer: false });
  m.play('stage1'); run(ctx, m, 3.37);
  const sd = 60 / 112 / 4, before = ctx.starts.length;
  const dur = m.stinger('hero:salva');
  const first = ctx.starts.slice(before).sort((a, b) => a.t - b.t)[0];
  const k = (first.t - 0.05) / (2 * sd);
  assert.ok(Math.abs(k - Math.round(k)) < 1e-6, 'stinger hors croche');
  assert.ok(Math.abs(first.f - 440 * 2 ** ((52 - 69) / 12)) < 0.01, `slap transposé en mi (${first.f})`);
  for (const h of ['salva', 'alban', 'pilou', 'yo', 'choco', 'max']) assert.ok(m.stinger('hero:' + h) > 0.5);
  for (const n of ['boss', 'clear', 'go', 'ko']) assert.ok(m.stinger(n) > 0.3);
  assert.equal(m.stinger('inconnu'), 0);
  m.play('stage1'); assert.equal(m.current, 'stage1');
  m.play('boss'); assert.equal(m.current, 'boss'); run(ctx, m, 10);
  m.setDanger(true); m.setPaused(true); run(ctx, m, 14); m.setPaused(false);
  m.stop(); const n = ctx.starts.length; run(ctx, m, 20); assert.equal(ctx.starts.length, n, 'stop() doit tout arrêter');
  console.log(`stingers : calés sur la croche, slap de Salva transposé en mi (${first.f.toFixed(1)} Hz), durée ${dur.toFixed(2)} s`);
  console.log('play/stop/pause/danger : OK');
}
// 4. Le game over se termine sur une boucle douce ; aucun morceau ne s'arrête seul
{
  const ctx = fakeContext(), m = createMusic(ctx, ctx.destination, { timer: false });
  for (const id of ids) { m.play(id); run(ctx, m, ctx.currentTime + 200); assert.equal(m.current, id); }
  console.log('200 s par morceau sans arrêt ni erreur : OK');
}
// S2-T1 (musique-a) : motifs des sept héros, refrains, motif du Quai
await import('./music-s2.check.mjs');
