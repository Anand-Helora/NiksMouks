// S2-T1 (musique-a) — vérifications hors navigateur : un motif par héros, refrains fredonnables, motif du Quai.
// node tests/music-s2.check.mjs (aussi lancé à la fin de tests/music.check.mjs)
import assert from 'node:assert/strict';
import { createMusic, SONGS, STINGERS, compileSong, compileStinger } from '../src/music.js';
import { HEROES } from '../src/config.js';

function fakeContext() {
  const ctx = { currentTime: 0, sampleRate: 22050, starts: [], destination: { connect() {} } };
  const param = (value = 0) => ({ value, setValueAtTime(v) { if (this.v0 == null) this.v0 = v; }, linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
  const node = (kind, params = []) => {
    const n = { kind, connect: (d) => d, disconnect() {}, start(t = 0) { ctx.starts.push({ kind, t, type: n.type, f: n.frequency?.v0 }); }, stop() {} };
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
const pc = (f) => ((Math.round(12 * Math.log2(f / 440)) % 12) + 12 + 9) % 12; // classe de hauteur, do = 0
/** Mesures de lead d'une section : [{ at (0-15), dur, note }] par mesure. */
function lead(id, name) {
  const sec = compileSong(id, SONGS[id]).sections[name];
  const bars = Array.from({ length: sec.bars }, () => []);
  sec.steps.forEach((st, i) => st.forEach((e) => e.voice === 'lead' && bars[i >> 4].push({ at: i & 15, dur: e.dur, note: e.notes[0] })));
  return bars;
}
const rhythm = (bar) => bar.map((e) => `${e.at}:${e.dur}`).join(' ');
const steps = (bar) => bar.slice(1).map((e, i) => e.note - bar[i].note);

// 1. Chaque héros de config.js a son motif, court, distinct des autres, joué sans erreur dans chaque morceau
{
  const ids = HEROES.map((h) => h.id);
  assert.equal(ids.length, 7, 'sept héros');
  for (const id of ids) assert.ok(STINGERS[`hero:${id}`], `motif manquant : hero:${id}`);
  const sigs = ids.map((id) => JSON.stringify(STINGERS[`hero:${id}`].tracks));
  assert.equal(new Set(sigs).size, ids.length, 'deux héros partagent le même motif');
  for (const song of Object.keys(SONGS)) {
    const ctx = fakeContext(), m = createMusic(ctx, ctx.destination, { timer: false });
    m.play(song); ctx.currentTime = 1; m.renderTo(1.2);
    for (const id of ids) { const d = m.stinger(`hero:${id}`); assert.ok(d > 0.5 && d < 3.5, `hero:${id} dans ${song} : ${d} s`); }
  }
  const l = compileStinger('hero:laurence', STINGERS['hero:laurence']);
  const glides = l.steps.flat().filter((e) => e.voice === 'lead' && e.glide).length;
  assert.ok(glides >= 4, 'Laurence : le ressort (glissandos) doit rebondir au moins 4 fois');
  assert.ok(l.steps.flat().some((e) => e.voice === 'stab' && e.notes.length === 2 && e.notes[1] - e.notes[0] === 5), 'Laurence : klaxon en quarte');
  console.log(`motifs de héros : ${ids.join(', ')} — tous présents et distincts ; Laurence ${l.len} pas, ${glides} glissandos`);
}
// 2. « renvoi » : sans tierce, dans la tonalité du morceau, calé sur la croche, ne baisse pas la musique
{
  const ctx = fakeContext(), m = createMusic(ctx, ctx.destination, { timer: false });
  m.play('stage2'); ctx.currentTime = 2.013; m.renderTo(2.3);
  const n = ctx.starts.length, d = m.stinger('renvoi');
  const notes = ctx.starts.slice(n).filter((s) => s.kind === 'osc' && s.type === 'square' && s.f > 400 && s.f < 1500 && [5, 0].includes(pc(s.f)));
  const first = Math.min(...ctx.starts.slice(n).map((s) => s.t)), sd = 60 / 122 / 4, k = (first - 0.05) / (2 * sd);
  assert.ok(d > 0.1 && d < 0.8, `renvoi : ${d} s`);
  assert.equal(notes.length, 3, 'renvoi en fa (stage2) : fa, do, fa');
  assert.ok(Math.abs(k - Math.round(k)) * 2 * sd < 0.09 && first - 2.013 < 0.3, 'renvoi à plus de 90 ms de la croche ou en retard');
  assert.ok(STINGERS.renvoi.snap > 0, 'renvoi : snap (pas de duck)');
  console.log(`renvoi : fa-do-fa sur « Tôle et Néon », ${Math.round(1000 * (first - 2.013))} ms après l'appel, à ${Math.round(1000 * Math.abs(k - Math.round(k)) * 2 * sd)} ms de la croche`);
}
// 3. Refrains fredonnables : cellule rythmique reprise (mesures 1 et 3), densité, peu de rondes
for (const [id, name] of [['stage3', 'A'], ['stage3', 'A2'], ['boss', 'A'], ['boss', 'A2']]) {
  const bars = lead(id, name), all = bars.flat();
  assert.equal(rhythm(bars[0]), rhythm(bars[2]), `${id}.${name} : la mesure 3 doit reprendre le rythme de la mesure 1`);
  assert.ok(all.length / bars.length >= 5, `${id}.${name} : ${all.length / bars.length} notes par mesure (≥ 5 attendu)`);
  assert.ok(all.filter((e) => e.dur >= 6).length / all.length <= 0.15, `${id}.${name} : trop de notes tenues`);
  const lo = Math.min(...all.map((e) => e.note)), hi = Math.max(...all.map((e) => e.note));
  assert.ok(hi - lo <= 19 && steps(all).every((s) => Math.abs(s) <= 12), `${id}.${name} : ambitus ${hi - lo}, saut > octave`);
}
assert.equal(rhythm(lead('boss', 'A')[0]), rhythm(lead('boss', 'A')[1]), 'boss.A : question-réponse sur le même rythme');
// 4. Motif du Quai : même rythme et mêmes intervalles (quinte montante, descente, broderie) au titre et au refrain du toit ;
//    même rythme et même contour dans la victoire (en majeur).
{
  const t = lead('title', 'A')[0], r = lead('stage3', 'B'), v = lead('victoire', 'A')[0];
  assert.deepEqual(steps(t), [7, -2, -2, -1, 1]);
  for (const bar of [r[0], r[2]]) { assert.equal(rhythm(bar), rhythm(t)); assert.equal(steps(bar)[0], 7); assert.deepEqual(steps(bar).map(Math.sign), steps(t).map(Math.sign)); }
  assert.deepEqual(steps(r[0]), steps(t), 'stage3.B mesure 1 = motif du titre transposé');
  assert.equal(rhythm(v), rhythm(t)); assert.deepEqual(steps(v).map(Math.sign), steps(t).map(Math.sign));
  console.log('motif du Quai : titre = refrain du toit (do mineur puis dominante) = victoire (majeur) ; refrains toit et boss : cellule rythmique reprise');
}
