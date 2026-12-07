import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/rules.js';
import { HEROES, ENEMIES, STAGES, FLOOR } from '../src/config.js';
import { MOVES, RELAY } from '../src/moves.js';
import { readFileSync } from 'node:fs';

const team = () => [{ id: 'a', hp: 50, max: 100 }, { id: 'b', hp: 0, max: 90 }, { id: 'c', hp: 80, max: 80 }];

test('depthScale grandit vers le premier plan et reste borné', () => {
  assert.ok(R.depthScale(FLOOR.bottom) > R.depthScale(FLOOR.top));
  assert.equal(R.depthScale(-999), R.depthScale(FLOOR.top));
  assert.equal(R.depthScale(9999), R.depthScale(FLOOR.bottom));
});

test('inReach : devant seulement, sauf attaque des deux côtés', () => {
  const att = { x: 100, y: 400, dir: 1 };
  assert.equal(R.inReach(att, { x: 180, y: 410 }, 100, 26), true);
  assert.equal(R.inReach(att, { x: 20, y: 400 }, 100, 26), false);
  assert.equal(R.inReach(att, { x: 20, y: 400 }, 100, 26, true), true);
  assert.equal(R.inReach(att, { x: 180, y: 440 }, 100, 26), false);
  assert.equal(R.inReach({ ...att, dir: -1 }, { x: 20, y: 400 }, 100, 26), true);
  assert.equal(R.inReach(att, { x: 201, y: 400 }, 100, 26), false);
});

test('comboNext enchaîne 1-2-3 puis repart, et se remet à 1 hors fenêtre', () => {
  assert.equal(R.comboNext(0, 0), 1);
  assert.equal(R.comboNext(1, 0.2), 2);
  assert.equal(R.comboNext(2, 0.2), 3);
  assert.equal(R.comboNext(3, 0.2), 1);
  assert.equal(R.comboNext(2, 5), 1);
});

test('dégâts : le 3e coup frappe plus fort, la vie ne passe jamais sous 0', () => {
  assert.equal(R.hitDamage(10, MOVES.jab.mult), 10);
  assert.equal(R.hitDamage(10, MOVES.finisher.mult), 18);
  assert.equal(R.applyDamage(5, 9), 0);
  assert.equal(R.applyDamage(5, -3), 5);
  assert.equal(R.gainSuper(98, 6), 100);
  assert.equal(R.comboBonus(0), 1);
  assert.equal(R.comboBonus(500), 3);
});

test('nextAlive saute les K.-O. et renvoie -1 si plus personne', () => {
  assert.equal(R.nextAlive(team(), 0), 2);
  assert.equal(R.nextAlive(team(), 2), 0);
  assert.equal(R.nextAlive([{ hp: 0 }, { hp: 0 }], 0), -1);
  assert.equal(R.nextAlive([{ hp: 10 }, { hp: 0 }], 0), -1);
});

test('canSwapTo refuse soi-même, les K.-O. et les indices invalides', () => {
  assert.equal(R.canSwapTo(team(), 0, 2), true);
  assert.equal(R.canSwapTo(team(), 0, 0), false);
  assert.equal(R.canSwapTo(team(), 0, 1), false);
  assert.equal(R.canSwapTo(team(), 0, 7), false);
  assert.equal(R.canSwapTo(team(), 0, 'x'), false);
});

test('tickTeam : le banc récupère seulement après le délai de repos, sans muter, ni l’actif ni les K.-O.', () => {
  const t = [{ hp: 50, max: 100, out: 0 }, { hp: 0, max: 90, out: 9 }, { hp: 70, max: 80, out: 0 }];
  const a = R.tickTeam(t, 0, 1);
  assert.equal(a[2].hp, 70); assert.equal(a[2].out, 1);
  let b = t; for (let i = 0; i < 5; i++) b = R.tickTeam(b, 0, 1);
  assert.ok(b[2].hp > 70 && b[2].hp <= 80);
  assert.equal(b[0].hp, 50); assert.equal(b[1].hp, 0);
  assert.equal(t[2].hp, 70);
  assert.equal(R.tickTeam(b, 2, 0.1)[2].out, 0);
  assert.equal(RELAY.benchDelay, 4);
});

test('relais et détresse : changement seulement en garde ou en marche ; la détresse ne tue jamais', () => {
  assert.equal(R.canRequestSwap('idle'), true);
  assert.equal(R.canRequestSwap('walk'), true);
  for (const s of ['atk', 'super', 'hurt', 'ko', 'desp', 'enter']) assert.equal(R.canRequestSwap(s), false, s);
  assert.equal(R.canDesperate(9, 8), true);
  assert.equal(R.canDesperate(8, 8), false);
  assert.equal(R.comboBonus(3, 0.5), 1.8);
  assert.ok(R.musicIntensity(0, false) >= 0.2 && R.musicIntensity(9, true) === 1);
});

test('damageMember / healMember / restTeam sont immuables et bornés', () => {
  const t = team();
  assert.equal(R.damageMember(t, 0, 70)[0].hp, 0);
  assert.equal(R.healMember(t, 0, 500)[0].hp, 100);
  assert.equal(t[0].hp, 50);
  assert.deepEqual(R.restTeam(t, 0.25).map((m) => m.hp), [75, 36, 80]);
  assert.ok(R.restTeam(t).every((m) => m.out === 0));
  assert.equal(R.stageBonus(t), 650);
});

test('heroPose suit l’état du joueur', () => {
  assert.equal(R.heroPose({ state: 'idle' }), 'garde');
  assert.equal(R.heroPose({ state: 'atk', kind: 'j' }), 'pg');
  assert.equal(R.heroPose({ state: 'atk', kind: 'k' }), 'pd');
  assert.equal(R.heroPose({ state: 'super', t: 0.1 }), 'super1');
  assert.equal(R.heroPose({ state: 'super', t: 0.4 }), 'super2');
  assert.equal(R.heroPose({ state: 'super', t: 0.7 }), 'super3');
  assert.equal(R.heroPose({ state: 'walk', step: 0 }), 'marche1');
  assert.equal(R.heroPose({ state: 'walk', step: 27 * 4 }), 'marche1');
});

test('heroFrame : variante gauche si disponible, sinon miroir', () => {
  const full = { garde_r: 1, garde_l: 1, super_r2: 1, super_l2: 1 };
  assert.deepEqual(R.heroFrame('garde', -1, full), { key: 'garde_l', flip: false });
  assert.deepEqual(R.heroFrame('garde', -1, { garde_r: 1 }), { key: 'garde_r', flip: true });
  assert.deepEqual(R.heroFrame('garde', 1, full), { key: 'garde_r', flip: false });
  assert.deepEqual(R.heroFrame('super2', -1, full), { key: 'super_l2', flip: false });
  assert.deepEqual(R.heroFrame('marche3', -1, full), { key: 'marche3', flip: true });
});

test('enemyPose', () => {
  assert.equal(R.enemyPose({ state: 'strike' }), 'frappe');
  assert.equal(R.enemyPose({ state: 'walk', moving: true, step: 31 }), 'marche2');
  assert.equal(R.enemyPose({ state: 'walk', moving: false, step: 0 }), 'marche1');
  assert.equal(R.enemyPose({ state: 'hurt' }), 'marche1');
  assert.equal(R.enemyPose({ state: 'prep' }), 'prep');
  assert.equal(R.enemyPose({ state: 'alert' }), 'prep');
});

test('config cohérente : héros, ennemis, niveaux et boss', () => {
  assert.equal(HEROES.length, 7);
  assert.equal(new Set(HEROES.map((h) => h.id)).size, 7);
  for (const s of STAGES) {
    assert.ok(ENEMIES[s.boss.type]);
    let bosses = 0, prev = -1;
    for (const seg of s.segments) {
      assert.ok(seg.x > prev); prev = seg.x;
      for (const w of seg.waves) for (const k of w) { if (k === 'BOSS') bosses++; else assert.ok(ENEMIES[k], k); }
    }
    assert.equal(bosses, 1);
  }
});

test('records : validation à la lecture, insertion triée, 10 au plus, lettres qui bouclent', () => {
  const ids = HEROES.map((h) => h.id);
  const bad = R.normalizeRecords({ copains: [{ name: 'xx', score: 5, hero: 'yo' }, { name: 'ZZZ', score: -1, hero: 'yo' }, { name: 'OK.', score: 9, hero: 'yo' }], arcade: 'n/importe' }, ids);
  assert.deepEqual(bad.copains, [{ name: 'OK.', score: 9, hero: 'yo' }]);
  assert.equal(bad.arcade.length, 7);
  assert.equal(R.normalizeRecords(null, ids).copains[0].name, 'SAL');
  let list = R.normalizeRecords(null, ids).copains;
  for (let i = 0; i < 5; i++) list = R.insertRecord(list, { name: 'AAA', score: 1000 + i, hero: 'yo' }).list;
  assert.equal(list.length, 10);
  assert.equal(R.qualifies(list, 999), false); assert.equal(R.qualifies(list, 999999), true); assert.equal(R.qualifies(list, 0), false);
  assert.equal(R.insertRecord(list, { name: 'TOP', score: 99999, hero: 'max' }).rank, 0);
  assert.equal(R.cycleLetter('A', -1), '.'); assert.equal(R.cycleLetter('.', 1), 'A');
});

test('S2-T1 J5 : sept par construction (chaque héros a ses images, son motif, son record par défaut ; plus aucun « 1-6 »)', () => {
  const atlas = JSON.parse(readFileSync(new URL('../dist/assets/atlas.json', import.meta.url)));
  const music = readFileSync(new URL('../src/music.js', import.meta.url), 'utf8');
  const defaults = R.normalizeRecords(null, HEROES.map((h) => h.id)).copains.map((r) => r.hero);
  for (const h of HEROES) {
    assert.ok(atlas[h.id]?.garde_r && atlas[h.id].marche1 && atlas[h.id].super_r2, `images de ${h.id}`);
    assert.ok(atlas.faces[h.id] && atlas.portraits[h.id], `portrait de ${h.id}`);
    assert.ok(music.includes(`'hero:${h.id}'`), `motif de ${h.id}`);
    assert.ok(defaults.includes(h.id), `record par défaut de ${h.id}`);
  }
  for (const id of Object.keys(ENEMIES)) assert.ok(atlas[id]?.prep && atlas[id].frappe, `images de ${id}`);
  for (const f of ['screens', 'hud', 'game']) assert.ok(!/1-6/.test(readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8')), `« 1-6 » dans ${f}.js`);
});

test('S2-T2 J5 : fiche étalée sur cinq cases et phrase d’atout tirées des données', async () => {
  const { HEROES } = await import('../src/config.js');
  const F = [(h) => h.hp, (h) => h.speed, (h) => h.power, (h) => h.sup.range];
  const fiche = (id) => F.map((f) => R.pips(HEROES, f, HEROES.find((h) => h.id === id))).join('-');
  assert.equal(fiche('salva'), '3-3-2-2'); assert.equal(fiche('yo'), '5-1-4-2'); assert.equal(fiche('laurence'), '3-2-3-1');
  for (const h of HEROES) for (const f of F) { const n = R.pips(HEROES, f, h); assert.ok(n >= 1 && n <= 5); }
  assert.equal(R.atout(HEROES, HEROES.find((h) => h.id === 'laurence')), 'PROJETTE 1,6× PLUS LOIN');
});

test('S2-T3 J8 : sept atouts distincts', async () => {
  const { HEROES } = await import('../src/config.js');
  assert.equal(new Set(HEROES.map((h) => R.atout(HEROES, h))).size, HEROES.length);
});
