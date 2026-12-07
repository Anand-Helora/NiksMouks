// S2-T3 (musique-b) : bruitages du verbe (dash, dashOk, dashMiss), tic d'ouverture (tell), budget des télégraphes. À déposer dans tests/.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeWindow, voices, phoneShare } from './audio-fake.js';
import { createAudio } from '../src/audio.js';

function setup(opts = {}) {
  const win = fakeWindow(opts), buzz = [];
  if (opts.vibrate !== false) win.navigator = { vibrate: (p) => { buzz.push(p); return true; } };
  globalThis.window = win;
  const audio = createAudio(); audio.unlock();
  return { audio, ctx: win.made[0], buzz };
}
const subs = (vs) => vs.filter((v) => v.kind === 'osc' && v.type === 'sine' && v.f0 < 200);
const knocks = (vs) => vs.filter((v) => v.kind === 'noise' && v.filter === 'bandpass' && v.d === 0.035);
const top = (vs) => Math.max(...vs.map((v) => v.v));

test('verbe : dash, dashOk, dashMiss tout au téléphone, sans grave ni claquement, et distincts entre eux', () => {
  const { audio, ctx } = setup();
  const of = (n) => { ctx.currentTime += 1; return voices(ctx, () => audio.sfx(n, 1)); };
  for (const n of ['dash', 'dashOk', 'dashMiss', 'tell']) {
    const vs = of(n), ps = phoneShare(vs, 350);
    assert.ok(ps.high / ps.total >= 0.9, `${n} : ${ps.high}/${ps.total}`);
    assert.equal(subs(vs).length + knocks(vs).length, 0, `${n} ne prend pas le budget d’impact`);
    assert.ok(Math.max(...vs.map((v) => v.at + v.d)) <= 0.18, `${n} tient en 0,18 s`);
  }
  const ds = of('dash'), dm = of('dashMiss');
  assert.ok(ds.find((v) => v.kind === 'osc').f1 > ds.find((v) => v.kind === 'osc').f0, 'dash monte');
  assert.ok(dm.find((v) => v.kind === 'osc').f1 < dm.find((v) => v.kind === 'osc').f0, 'dashMiss retombe');
  assert.notEqual(JSON.stringify(of('dashOk')), JSON.stringify(of('ok')));
  assert.ok(of('tell').every((v) => v.d <= 0.03), 'le tic est un tic (≤ 30 ms)');
});

test('tic : hauteur fixe, 2e tic à moins de 90 ms une quinte plus haut, 3e ignoré ; jamais fusionné à moitié', () => {
  const { audio, ctx } = setup();
  const vs = voices(ctx, () => { audio.sfx('tell'); audio.sfx('tell', 0.9); audio.sfx('tell'); });
  const f = vs.filter((v) => v.kind === 'osc').map((v) => v.f0);
  assert.deepEqual(f, [2400, 3600]);
  assert.equal(vs.filter((v) => v.kind === 'osc')[1].v, vs.filter((v) => v.kind === 'osc')[0].v, 'le 2e tic garde son niveau');
  ctx.currentTime += 0.1;
  assert.deepEqual(voices(ctx, () => audio.sfx('tell')).filter((v) => v.kind === 'osc').map((v) => v.f0), [2400], 'fenêtre close : retour à 2,4 kHz');
});

test('tic : la musique retient son souffle 50 ms (seul télégraphe qui efface la musique)', () => {
  const { audio, ctx } = setup();
  const musicBus = ctx.log.filter((n) => n.kind === 'gain')[2];
  audio.sfx('tell');
  const ev = musicBus.gain.events.filter((e) => e.op === 'target');
  assert.deepEqual(ev.map((e) => e.v), [0.7, 1]);
  assert.ok(Math.abs(ev[1].t - ev[0].t - 0.05) < 1e-9);
  ctx.currentTime += 1; musicBus.gain.events.length = 0;
  for (const n of ['windup', 'alert', 'canprep', 'dash', 'dashOk']) audio.sfx(n, 1);
  assert.equal(musicBus.gain.events.length, 0);
});

test('budget des télégraphes : au plus 3 par 250 ms à plein niveau, la suite à 40 %', () => {
  const { audio, ctx } = setup();
  const lv = ['windup', 'alert', 'canprep', 'grabwind'].map((n) => { const vs = voices(ctx, () => audio.sfx(n, 1)); ctx.currentTime += 0.02; return vs; });
  assert.ok(Math.abs(top(lv[3]) / 0.2 - 0.4) < 1e-9, `4e télégraphe : ${top(lv[3])}`); // grabwind : bruit 0,2
  ctx.currentTime += 0.3;
  assert.equal(top(voices(ctx, () => audio.sfx('windup', 1))), 0.16, 'fenêtre close : plein niveau');
  ctx.currentTime += 1;
  const coups = voices(ctx, () => { for (const n of ['windup', 'windup', 'alert']) audio.sfx(n, 1); audio.sfx('hit', 1); });
  assert.equal(subs(coups)[0].v, 0.5, 'les coups ne sont pas comptés dans le budget des télégraphes');
});

test('le verbe cède à l’impact : dans les 60 ms d’un grave, dash × 0,35, dashOk × 0,5, tell × 0,5', () => {
  const { audio, ctx } = setup();
  const alone = (n) => { ctx.currentTime += 1; return top(voices(ctx, () => audio.sfx(n, 1))); };
  const after = (n) => { ctx.currentTime += 1; audio.sfx('hit', 1); return top(voices(ctx, () => audio.sfx(n, 1))); };
  for (const [n, k] of [['dash', 0.35], ['dashMiss', 0.35], ['dashOk', 0.5], ['tell', 0.5]]) assert.ok(Math.abs(after(n) / alone(n) - k) < 1e-9, n);
});

test('haptique du verbe : départ 10 ms, esquive pile [12, 20, 24] ; raté et tic ne vibrent pas', () => {
  const { audio, ctx, buzz } = setup({ coarse: true });
  const of = (n) => { ctx.currentTime += 1; buzz.length = 0; audio.sfx(n, 1); return [...buzz]; };
  assert.deepEqual(of('dash'), [10]); assert.deepEqual(of('dashOk'), [[12, 20, 24]]);
  assert.deepEqual(of('dashMiss'), []); assert.deepEqual(of('tell'), []);
  ctx.currentTime += 1; buzz.length = 0; audio.sfx('dash'); audio.sfx('dashOk'); assert.deepEqual(buzz, [10, [12, 20, 24]], 'l’esquive pile n’est pas mangée par le départ');
});
