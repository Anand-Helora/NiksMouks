// S2-T1 (musique-b) : bruitages de Vert Acide et de Laurence, menus différenciés, effacement de la musique, petit haut-parleur.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fakeWindow, voices, phoneShare } from './audio-fake.js';
import { startGame, dummy } from './helpers.js';
import { HEROES } from '../src/config.js';
import { createAudio } from '../src/audio.js';

function setup(opts) {
  const win = fakeWindow(opts); globalThis.window = win;
  const audio = createAudio(); audio.unlock();
  const ctx = win.made[0], bus = ctx.log.filter((n) => n.kind === 'gain');
  return { audio, ctx, musicBus: bus[2], filters: ctx.log.filter((n) => n.kind === 'filter').slice(0, 2) };
}
const sig = (vs) => JSON.stringify(vs);
const NEW = ['canprep', 'can', 'reflect', 'canhit', 'superHit:laurence', 'up', 'down', 'pause', 'resume', 'relay'];

test('tout bruitage appelé par le jeu existe dans audio.js', () => {
  const { audio } = setup();
  const dir = new URL('../src/', import.meta.url), used = new Set();
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js'))) {
    const src = readFileSync(new URL(f, dir), 'utf8');
    for (const m of src.matchAll(/sfx(?:At)?\(\s*[`']([\w-]+)/g)) used.add(m[1]);
    for (const m of src.matchAll(/\bsfx: '([\w-]+)'/g)) used.add(m[1]);
    for (const m of src.matchAll(/\? '(\w+)' : '(\w+)'\)/g)) if (/audio\.sfx\(mode/.test(src)) { used.add(m[1]); used.add(m[2]); }
  }
  assert.ok(used.size >= 30, `${used.size} noms trouvés`);
  const missing = [...used].filter((n) => !audio.sfxNames.includes(n));
  assert.deepEqual(missing, []);
});

test('nouveaux bruitages : des voix valides, audibles sur petit haut-parleur (≥ 400 Hz)', () => {
  const { audio, ctx } = setup();
  for (const name of NEW) {
    ctx.currentTime += 1;
    const vs = voices(ctx, () => audio.sfx(name, 1)), ps = phoneShare(vs);
    assert.ok(vs.length >= 1, `${name} : aucune voix`);
    assert.ok(ps.high >= 0.1, `${name} : ${ps.high} au-dessus de 400 Hz`);
    assert.ok(Math.max(...vs.map((v) => v.at + v.d)) <= 0.55, `${name} trop long`);
  }
});

test('Vert Acide et Laurence ont leurs sons ; un héros sans super propre retombe sur superHit', () => {
  const { audio, ctx } = setup();
  const of = (name) => { ctx.currentTime += 1; return sig(voices(ctx, () => audio.sfx(name, 1))); };
  for (const [a, b] of [['canprep', 'windup'], ['can', 'ewhoosh'], ['canhit', 'heavy'], ['reflect', 'hit'], ['superHit:laurence', 'superHit'],
    ['up', 'move'], ['down', 'move'], ['up', 'down'], ['pause', 'resume'], ['relay', 'swap']]) assert.notEqual(of(a), of(b), `${a} = ${b}`);
  assert.equal(of('superHit:salva'), of('superHit'));
  assert.equal(of('inconnu:x'), '[]');
});

test('la musique s’efface sous les trois gros impacts seulement (verdict S2-T1), pas sous les alertes, les menus ni les coups', () => {
  const { audio, ctx, musicBus } = setup();
  const ducks = (name) => { ctx.currentTime += 1; const n = musicBus.gain.events.length; audio.sfx(name); return musicBus.gain.events.slice(n).filter((e) => e.op === 'target'); };
  for (const name of ['land', 'superHit', 'superHit:laurence', 'stomp']) {
    const ev = ducks(name);
    assert.equal(ev.length, 2, name);
    assert.ok(ev[0].v >= 0.55 && ev[0].v < 1 && ev[1].v === 1 && ev[1].t - ev[0].t <= 0.2, `${name} : ${JSON.stringify(ev)}`);
  }
  for (const name of ['move', 'hit', 'whoosh', 'can', 'mash', 'heavy', 'alert', 'canprep']) assert.equal(ducks(name).length, 0, name);
  // rafale : le doublon fusionné (joué à moitié) ne relance pas l'effacement
  ctx.currentTime += 1; const n = musicBus.gain.events.length; audio.sfx('stomp'); audio.sfx('stomp'); audio.sfx('stomp');
  assert.equal(musicBus.gain.events.slice(n).filter((e) => e.op === 'target').length, 2);
  // un impact différé (onde de Kickbass sur le temps) efface la musique à l'instant de l'impact
  ctx.currentTime += 1; const m = musicBus.gain.events.length; audio.sfxAt('stomp', ctx.currentTime + 0.15);
  assert.ok(Math.abs(musicBus.gain.events.slice(m).find((e) => e.op === 'target').t - (ctx.currentTime + 0.15)) < 1e-9);
});

test('petit haut-parleur : passe-haut 120 Hz et présence +3 dB sur pointeur tactile, neutre ailleurs', () => {
  const desk = setup().filters, phone = setup({ coarse: true });
  assert.deepEqual([desk[0].type, desk[0].frequency.value, desk[1].type, desk[1].gain.value], ['highpass', 30, 'peaking', 0]);
  assert.deepEqual([phone.filters[0].frequency.value, phone.filters[1].gain.value], [120, 3]);
  phone.audio.setSmallSpeaker(false);
  assert.deepEqual([phone.filters[0].frequency.value, phone.filters[1].gain.value], [30, 0]);
  phone.audio.setSmallSpeaker(null);
  assert.equal(phone.filters[0].frequency.value, 120);
});

test('en jeu : Vert Acide secoue (canprep) puis lance (can) ; renvoi = reflect puis canhit', () => {
  { const { g, step, audio } = startGame({ seed: 5 });
    g.queue = []; g.enemies = []; g.locked = true; step(5);
    const e = g.__factory('vert-acide'); e.x = g.player.x + 400; e.y = g.player.y; g.enemies.push(e);
    audio.log.length = 0;
    for (let f = 0; f < 60 * 8; f++) { g.player.inv = 1; step(); }
    const log = audio.log.filter((n) => n === 'canprep' || n === 'can'); // il garde aussi son poing (windup, ewhoosh)
    assert.ok(log.length >= 4 && log.every((n, i) => n === (i % 2 ? 'can' : 'canprep')), log.join(' ')); }
  { const { g, inp, step, audio } = startGame(); g.queue = []; g.enemies = []; g.locked = true; step(80); g.player.inv = 0;
    dummy(g, 'vert-acide', 300); g.shots.push({ x: g.player.x + 260, y: g.player.y, dir: -1, dmg: 7, life: 3, back: false, spin: 0 });
    audio.log.length = 0;
    for (let f = 0; f < 90; f++) { if (g.shots[0] && !g.shots[0].back && g.shots[0].x - g.player.x < 110) inp.press('a1'); step(); }
    const i = audio.log.indexOf('reflect'), j = audio.log.indexOf('canhit');
    assert.ok(i >= 0 && j > i, audio.log.join(' ')); }
});

test('en jeu : super de Laurence = superHit:laurence ; pause, reprise, relais et lettres ont leur son', () => {
  const li = HEROES.findIndex((h) => h.id === 'laurence');
  { const { g, inp, step, audio } = startGame({ hero: li }); g.queue = []; g.enemies = []; g.locked = true; step(80);
    dummy(g, 'bloc-noir', 80); g.sup = 100; audio.log.length = 0; inp.press('super'); step(40);
    assert.ok(audio.log.includes('superHit:laurence'), audio.log.join(' ')); }
  { const { g, inp, step, audio } = startGame(); g.queue = []; g.enemies = []; g.locked = true; step(80); audio.log.length = 0;
    inp.press('pause'); step(2); inp.press('pause'); step(2); inp.press('swap'); step(2); inp.press('swap'); step(2);
    assert.deepEqual(audio.log.filter((n) => !n.includes(':')), ['pause', 'resume', 'relay', 'resume']); }
});
