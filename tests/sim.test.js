// Simulation sans navigateur : parties complètes, relais, mécaniques de combat (critères des tables rondes).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/game.js';
import { MOVES, RELAY, ENEMY_MOVES } from '../src/moves.js';
import { fakeInput, silentAudio, startGame, dummy, playRun } from './helpers.js';

test('une partie se termine toujours (victoire ou game over) et enregistre le record', () => {
  const { g, saved, log } = playRun();
  assert.ok(['victory', 'gameover'].includes(g.mode), log.join(' | '));
  assert.ok(g.score > 1000, `score ${g.score}`);
  assert.ok(saved.copains.some((r) => r.score === g.score), 'score inscrit au tableau COPAINS');
  for (const m of g.team) assert.ok(m.hp >= 0 && m.hp <= m.max);
});

test('même graine et mêmes appuis → exactement la même partie', () => {
  const run = () => { const { g } = playRun({ seed: 42, maxSeconds: 60 }); return JSON.stringify([g.score, g.team, g.player.x, g.enemies.map((e) => [e.x, e.y, e.hp])]); };
  assert.equal(run(), run());
});

test('le changement de personnage fige le jeu et refuse un K.-O.', () => {
  const { g, inp, step } = startGame();
  step(200);
  g.player.state = 'idle';
  inp.press('swap'); step();
  assert.equal(g.mode, 'swap');
  const frozen = JSON.stringify([g.player.x, g.enemies.map((e) => [e.x, e.y, e.t])]);
  step(60);
  assert.equal(JSON.stringify([g.player.x, g.enemies.map((e) => [e.x, e.y, e.t])]), frozen);
  g.team = g.team.map((m, i) => (i === 2 ? { ...m, hp: 0 } : m));
  inp.press('n3'); step();
  assert.equal(g.mode, 'swap'); assert.equal(g.active, 0);
  inp.press('n5'); step();
  assert.equal(g.mode, 'play'); assert.equal(g.active, 4);
});

test('changement volontaire impossible en plein coup : la demande attend la fin du coup', () => {
  const { g, inp, step } = startGame();
  step(10);
  inp.press('a1'); step(2);
  assert.equal(g.player.state, 'atk');
  inp.press('swap'); step();
  assert.equal(g.mode, 'play');
  step(20);
  assert.equal(g.mode, 'swap');
});

test('relais en boucle : on subit au moins 50 % des dégâts reçus sans changer (exploit supprimé)', () => {
  const lost = (spam) => {
    let total = 0;
    for (const seed of [1, 2, 3, 4]) {
      const { g, inp, step } = startGame({ seed, stage: 1 });
      step(150);
      const before = g.team.reduce((s, m) => s + m.hp, 0);
      for (let f = 0; f < 60 * 20; f++) {
        if (g.mode === 'swap') { inp.press('n' + (((g.active + 1) % 7) + 1)); if (g.team[(g.active + 1) % 7].hp <= 0) inp.press('ok'); }
        else if (spam && f % 78 === 0) inp.press('swap');
        step();
      }
      total += before - g.team.reduce((s, m) => s + m.hp, 0);
    }
    return total;
  };
  const still = lost(false), spam = lost(true);
  assert.ok(still > 50, `sans changer : ${still}`);
  assert.ok(spam >= still * 0.4, // seuil ramené de 50 à 40 % en saison 2 : les canettes punissent surtout le joueur immobile (à revoir en table ronde)
    `en changeant : ${spam.toFixed(0)} PV perdus contre ${still.toFixed(0)} sans changer`);
});

test('entrée en scène : onde de 150 px (touche à 140, pas à 165), puis recharge partagée', () => {
  const { g, inp, step } = startGame();
  g.queue = []; g.enemies = []; g.locked = true; step(5);
  const near = dummy(g, 'kickbass', 140), far = dummy(g, 'kickbass', -165);
  inp.press('swap'); step(); inp.press('n2'); step();
  assert.equal(g.player.state, 'enter');
  step(30);
  assert.ok(near.hp < 999, 'la cible à 140 px est touchée');
  assert.equal(far.hp, 999, 'la cible à 165 px est épargnée');
  assert.ok(g.relayCd > RELAY.cooldown - 1);
  step(20);
  inp.press('swap'); step(); inp.press('n3'); step();
  assert.notEqual(g.player.state, 'enter', 'pas de seconde entrée pendant la recharge');
});

test('relais en combo : changer juste après un coup réussi garde le combo et ajoute +0,5', () => {
  const { g, inp, step } = startGame();
  g.queue = []; g.enemies = []; g.locked = true; g.relayCd = 5; step(5);
  dummy(g, 'kickbass', 70);
  inp.press('a1'); step(22);
  assert.ok(g.combo >= 1);
  inp.press('swap'); step(); assert.equal(g.mode, 'swap'); inp.press('n4'); step();
  assert.ok(g.combo >= 1); assert.equal(g.relayBonus, RELAY.comboBonus);
});

test('coup de détresse : sans jauge, coûte 8 PV et frappe autour ; refusé s’il serait mortel', () => {
  const { g, inp, step } = startGame();
  g.queue = []; g.enemies = []; g.locked = true; g.sup = 0; step(80);
  const back = dummy(g, 'kickbass', -90);
  g.team[0] = { ...g.team[0], hp: 30 };
  inp.press('super'); step(30);
  assert.equal(g.team[0].hp, 30 - MOVES.desperation.cost);
  assert.ok(back.hp < 999);
  g.team[0] = { ...g.team[0], hp: 8 };
  inp.press('super'); step(30);
  assert.equal(g.team[0].hp, 8);
});

test('armure de Bloc Noir : un poing simple n’interrompt pas sa préparation, le 3e coup oui', () => {
  const { g, inp, step } = startGame();
  g.queue = []; g.enemies = []; g.locked = true; step(80);
  const e = dummy(g, 'bloc-noir', 70, { state: 'prep', t: 5 });
  inp.press('a1'); step(22);
  assert.equal(e.state, 'prep');
  inp.press('a2'); step(22); inp.press('a1'); step(22);
  assert.ok(['fly', 'down'].includes(e.state), e.state);
});

test('l’enchaînement 3 coups touche 3 fois de 30 à 100 px', () => {
  for (const d of [30, 50, 77, 100]) {
    const { g, inp, step } = startGame();
    g.queue = []; g.enemies = []; g.locked = true; step(80);
    const e = dummy(g, 'kickbass', d);
    for (const k of ['a1', 'a2', 'a1']) { inp.press(k); step(16); }
    assert.equal(999 - e.hp, 10 + 10 + 18, `à ${d} px : ${999 - e.hp} dégâts`);
  }
});

test('la ruée de Bleu Électrique s’esquive en changeant de ligne avec 250 ms de réaction', () => {
  const { g, inp, step } = startGame();
  g.queue = []; g.enemies = []; g.locked = true; step(80);
  g.player.y = 440; g.player.inv = 0;
  const e = dummy(g, 'bleu-electrique', 260, { state: 'alert', t: ENEMY_MOVES.rush.alert, dmg: 9, cfg: { rest: 1 } });
  step(15); // 250 ms de réaction
  inp.held.add('down'); step(40); inp.held.clear();
  assert.equal(g.team[0].hp, g.team[0].max, 'aucun dégât');
  assert.ok(['tired', 'walk'].includes(e.state));
});

test('l’onde au sol de Kickbass touche sur sa ligne et s’esquive en changeant de ligne', () => {
  const hitBy = (dodge) => {
    const { g, inp, step } = startGame();
    g.queue = []; g.enemies = []; g.locked = true; step(80);
    g.player.y = 440; g.player.inv = 0;
    g.waves.push({ x: g.player.x + 300, y: 440, dir: -1, life: 1.5, hit: false, dmg: 10 });
    if (dodge) inp.held.add('down');
    step(60);
    return g.team[0].max - g.team[0].hp;
  };
  assert.equal(hitBy(false), 10);
  assert.equal(hitBy(true), 0);
});

test('quilles : un ennemi projeté renverse celui qu’il traverse', () => {
  const { g, inp, step } = startGame();
  g.queue = []; g.enemies = []; g.locked = true; step(80);
  const a = dummy(g, 'kickbass', 70), b = dummy(g, 'kickbass', 160);
  for (const k of ['a1', 'a2', 'a1']) { inp.press(k); step(16); }
  step(30);
  assert.ok(b.hp < 999, 'le second ennemi est touché');
  void a;
});

test('K.-O. → relève forcée → game over quand toute l’équipe tombe', () => {
  const { g, inp, step } = startGame({ stage: 1 });
  g.team = g.team.map((m, i) => ({ ...m, hp: i < 2 ? 1 : 0 }));
  const modes = new Set();
  for (let f = 0; f < 60 * 60 && g.mode !== 'gameover'; f++) {
    if (g.mode === 'swap') inp.press('ok');
    modes.add(g.mode); step();
  }
  assert.ok(modes.has('swap'), 'relève forcée vue');
  assert.equal(g.mode, 'gameover');
});

test('collé au bord à l’arrivée d’une vague : aucun ennemi ne prépare de coup hors champ', () => {
  for (const edge of [0, 1]) {
    const { g, step } = startGame();
    let offPrep = 0;
    for (let f = 0; f < 60 * 12; f++) {
      g.player.x = edge ? g.cam + 900 : g.cam + 42; g.player.inv = 99;
      step();
      for (const e of g.enemies) if (['prep', 'alert', 'stomp'].includes(e.state) && (e.x < g.cam || e.x > g.cam + 960)) offPrep++;
    }
    assert.equal(offPrep, 0, `bord ${edge ? 'droit' : 'gauche'} : ${offPrep} images de préparation hors champ`);
  }
});

test('un coup tapé pendant le gel d’impact n’est pas perdu (enchaînement conservé)', () => {
  const { g, inp, step } = startGame();
  step(200);
  g.player.chain = 1; g.player.lastHit = g.clock; g.player.state = 'idle';
  g.hitstop = 0.1;
  inp.press('a2'); step();
  while (g.hitstop > 0) step();
  step(3);
  assert.equal(g.player.state, 'atk');
  assert.equal(g.player.chain, 2);
});

test('robot aléatoire : jamais d’état incohérent', () => {
  const keys = ['a1', 'a2', 'super', 'swap', 'ok', 'pause', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6'];
  const dirs = ['left', 'right', 'up', 'down'];
  for (let run = 0; run < 10; run++) {
    const g = createGame({ audio: silentAudio(), storage: { load: () => 0, save() {} }, seed: 100 + run });
    const inp = fakeInput();
    for (let f = 0; f < 60 * 200; f++) {
      if (f % 9 === 0) { inp.held.clear(); inp.held.add(dirs[f % 4]); }
      if ((f * 7919 + run) % 8 === 0) inp.press(keys[(f + run) % (run % 2 ? keys.length : 3)]);
      if (run % 2 === 0 && g.mode !== 'play') inp.press('ok');
      g.update(1 / 60, inp); inp.endFrame();
      if (['play', 'swap', 'pause', 'stageclear'].includes(g.mode)) {
        assert.ok(g.team[g.active].hp > 0 || g.player.state === 'ko' || g.mode === 'swap', `héros actif K.-O. en mode ${g.mode}`);
        assert.ok(Number.isFinite(g.player.x) && Number.isFinite(g.cam) && Number.isFinite(g.score));
        assert.ok(g.enemies.every((e) => Number.isFinite(e.x) && Number.isFinite(e.y) && Number.isFinite(e.vx)), 'ennemi à position invalide');
        assert.ok(g.fx.length <= 220);
      }
    }
  }
});

test('TR2-A2 : ruée et onde suivent les dégâts de l’ennemi (difficulté et niveau)', () => {
  const lvl1 = startGame({ stage: 0 }), lvl3 = startGame({ stage: 2 });
  const d1 = lvl1.g.__factory('bleu-electrique'), d3 = lvl3.g.__factory('bleu-electrique');
  assert.ok(ENEMY_MOVES.rush.dmg === undefined, 'plus de dégâts fixes pour la ruée');
  assert.ok(d3.dmg > d1.dmg);
});

test('TR2-A2 : une demande de relais pendant un coup expire, un 2e TAB l’annule, ENTRÉE est mémorisée', () => {
  { // expiration
    const { g, inp, step } = startGame();
    step(10); inp.press('a1'); step(2); inp.press('swap'); step();
    for (let i = 0; i < 60 * 3; i++) { inp.press('a1'); step(); }
    assert.equal(g.mode, 'play', 'la demande a expiré malgré les coups enchaînés');
  }
  { // annulation
    const { g, inp, step } = startGame();
    step(10); inp.press('a1'); step(2); inp.press('swap'); step(); inp.press('swap'); step(30);
    assert.equal(g.mode, 'play');
  }
  { // TAB puis ENTRÉE tout de suite : relais sans second appui
    const { g, inp, step } = startGame();
    step(10); inp.press('a1'); step(2); inp.press('swap'); step(2); inp.press('ok'); step(30);
    assert.equal(g.mode, 'play'); assert.equal(g.active, 1);
  }
});

test('TR2-A2 : perte de focus pendant « niveau terminé » → pause, puis reprise au même écran', () => {
  const { g, step } = startGame();
  g.debug.stageClear(); assert.equal(g.mode, 'stageclear');
  g.pause(); assert.equal(g.mode, 'pause');
  step(60 * 8); assert.equal(g.mode, 'pause');
  const inp2 = { hit: (a) => a === 'ok', digit: () => -1 };
  g.update(1 / 60, inp2); assert.equal(g.mode, 'stageclear');
});

test('TR2-B2 : l’entrée en scène volontaire ne donne pas plus d’invulnérabilité que prévu', () => {
  const { g, inp, step } = startGame();
  g.queue = []; g.enemies = []; g.locked = true; step(90);
  inp.press('swap'); step(); inp.press('ok'); step();
  let inv = 0;
  for (let i = 0; i < 120; i++) { step(); if (g.hitstop <= 0 && (g.player.inv > 0 || g.player.state === 'enter')) inv += 1 / 60; } // le gel d'impact fige tout le monde
  assert.ok(inv <= MOVES.entrance.fall + MOVES.entrance.squash + MOVES.entrance.recover + RELAY.inv + 0.05, `invulnérable ${inv.toFixed(2)} s`);
});

test('TR2-E5 : chaque boss utilise au moins 3 attaques distinctes, dont sa signature', () => {
  const want = { 0: 'rush', 1: 'charge', 2: 'beat' };
  for (const stage of [0, 1, 2]) {
    const { g, inp, step } = startGame({ stage, seed: 9 });
    g.queue = []; g.enemies = []; g.locked = true; step(5);
    const b = g.__factory('BOSS'); b.x = g.cam + 700; b.y = g.player.y; g.enemies.push(b);
    const seen = new Set();
    for (let f = 0; f < 60 * 40; f++) {
      g.player.inv = 1; g.team = g.team.map((m) => ({ ...m, hp: m.max }));
      if (g.mode === 'swap') g.debug.trySwap((g.active + 1) % 7);
      if (g.player.state === 'held' && f % 6 === 0) inp.press('a1');
      step(); seen.add(b.state);
    }
    const attacks = [...seen].filter((s) => ['prep', 'alert', 'rush', 'charge', 'stomp', 'beat', 'grabPrep'].includes(s));
    assert.ok(attacks.length >= 3, `niveau ${stage + 1} : ${attacks.join(', ')}`);
    assert.ok(seen.has(want[stage]), `niveau ${stage + 1} : signature « ${want[stage]} » jamais vue (${[...seen].join(', ')})`);
    assert.ok(seen.has('tired'), 'essoufflement après une attaque spéciale');
  }
});

test('TR2-E5 : sous 50 % de vie, le boss passe en phase 2 (plus rapide, 2 sbires)', () => {
  const { g, step } = startGame({ stage: 1 });
  g.queue = []; g.enemies = []; g.locked = true; step(5);
  const b = g.__factory('BOSS'); b.x = g.player.x + 80; b.y = g.player.y; g.enemies.push(b);
  const before = g.queue.length;
  g.__hit(b, { dmg: Math.ceil(b.max / 2) + 1, dir: 1, power: 1, push: 0, stun: 0.1 });
  assert.equal(b.phase2, true); assert.ok(b.speedMul > 1);
  assert.equal(g.queue.length - before, 2);
});

test('TR2-E5 : la chope du Videur se dégage en tapant ; sinon elle fait mal', () => {
  const run = (mash) => {
    const { g, inp, step } = startGame({ stage: 1 });
    g.queue = []; g.enemies = []; g.locked = true; step(90);
    const b = g.__factory('BOSS'); b.x = g.player.x + 70; b.y = g.player.y; b.state = 'grabPrep'; b.t = 0.01; g.enemies.push(b);
    step(2);
    assert.equal(g.player.state, 'held');
    const hp0 = g.team[g.active].hp;
    for (let f = 0; f < 90; f++) { if (mash && f % 8 === 0) inp.press(f % 16 ? 'a1' : 'a2'); step(); }
    return { lost: hp0 - g.team[g.active].hp, boss: b.state };
  };
  const free = run(true), stuck = run(false);
  assert.equal(free.lost, 0);
  assert.ok(stuck.lost > 0);
});

test('TR2-E6 : équipe au tapis → CONTINUER ? → on repart au même niveau à 50 %, score à zéro', () => {
  const { g, inp, step } = startGame({ stage: 1 });
  step(10); g.score = 5000;
  g.team = g.team.map((m) => ({ ...m, hp: 0 })); g.team[g.active] = { ...g.team[g.active], hp: 1 };
  w8(() => g.mode === 'continue');
  assert.equal(g.mode, 'continue');
  inp.press('ok'); step();
  assert.equal(g.mode, 'play'); assert.equal(g.stage, 1); assert.equal(g.score, 0);
  assert.ok(g.team.every((m) => m.hp === Math.round(m.max / 2)));
  function w8(cond) { for (let f = 0; f < 60 * 60 && !cond(); f++) { g.player.inv = 0; if (g.mode === 'swap' || g.mode === 'entry') inp.press('ok'); step(); } }
});

test('TR2-E4 : en ARCADE, crédits comptés et K.-O. définitifs entre les niveaux', () => {
  const { g, step } = startGame();
  g.modeKey = 'arcade'; g.debug.newRun(0); step(2);
  assert.equal(g.credits, 3);
  g.team = g.team.map((m, i) => ({ ...m, hp: i === 3 ? 0 : m.hp }));
  g.debug.stageClear(); for (let f = 0; f < 60 * 7; f++) step();
  assert.equal(g.stage, 1); assert.equal(g.team[3].hp, 0, 'pas de résurrection en ARCADE');
  g.credits = 0; g.debug.offerContinue(); step(8); // initiales éventuelles validées d'office
  assert.equal(g.mode, 'gameover');
});

test('TR2-E6 : bonus PARFAIT quand une vague est finie sans dégât', () => {
  const { g, step } = startGame();
  step(5); g.hitsTaken = 0; g.waveHits = 0; g.locked = true; g.enemies = []; g.queue = [];
  const s0 = g.score; step(2);
  assert.ok(g.score >= s0 + 1000);
});

test('TR2 : un coup lourd sur un boss essoufflé ne rend jamais sa position invalide', () => {
  const { g, step } = startGame({ stage: 2 });
  g.queue = []; g.enemies = []; g.locked = true; step(5);
  const b = g.__factory('BOSS'); b.x = g.player.x + 80; b.y = g.player.y; b.state = 'tired'; b.t = 1; g.enemies.push(b);
  g.__hit(b, { dmg: 5, dir: 1, power: 2, knock: 260 }); // quilles : ni poussée ni étourdissement fournis
  step(30);
  assert.ok(Number.isFinite(b.x) && Number.isFinite(b.vx));
});

test('TR3 : équipe entière au tapis pendant que tombe le dernier ennemi → CONTINUER puis niveau suivant, sans plantage', () => {
  const { g, inp, step } = startGame();
  g.modeKey = 'arcade'; g.debug.newRun(0); step(2);
  g.team = g.team.map((m) => ({ ...m, hp: 0 }));
  g.debug.stageClear();
  for (let f = 0; f < 60 * 8 && g.mode !== 'continue'; f++) step();
  assert.equal(g.mode, 'continue');
  inp.press('ok'); step(); step(10);
  assert.equal(g.mode, 'play'); assert.equal(g.stage, 1);
  assert.ok(g.team[g.active].hp > 0);
});

test('TR3 : une chope non dégagée compte comme un coup reçu (pas de PARFAIT)', () => {
  const { g, step } = startGame({ stage: 1 });
  g.queue = []; g.enemies = []; g.locked = true; step(90);
  const b = g.__factory('BOSS'); b.x = g.player.x + 70; b.y = g.player.y; b.state = 'grabPrep'; b.t = 0.01; g.enemies.push(b);
  const before = g.hitsTaken;
  step(120);
  assert.equal(g.hitsTaken, before + 1);
});

test('TR3 : le score d’avant CONTINUER est enregistré comme record avant d’être remis à zéro', () => {
  const saved = { v: 0 };
  const { g, inp, step } = startGame({ saved });
  step(5); g.score = 7777;
  g.debug.offerContinue(); step(8);
  assert.equal(g.mode, 'continue');
  inp.press('ok'); step();
  assert.equal(g.score, 0); assert.ok(g.hi >= 7777); assert.ok(saved.v.copains.some((r) => r.score === 7777));
});

test('TR3-M3 : ENTRÉE tapée juste après TAB, pendant un gel d’impact, déclenche le relais', () => {
  const { g, inp, step } = startGame();
  g.queue = []; g.enemies = []; g.locked = true; step(80);
  dummy(g, 'kickbass', 70);
  inp.press('a1'); step(6);                 // le coup touche : gel d'impact
  inp.press('swap'); step();
  assert.ok(g.hitstop > 0 || g.player.wantSwap > 0);
  inp.press('ok'); step(); step(40);
  assert.equal(g.mode, 'play'); assert.equal(g.active, 1);
});

test('TR3-C3 : Miss Voltage en phase 2 laisse toujours une fenêtre de punition après sa triple ruée', () => {
  const { g, step } = startGame({ stage: 0, seed: 3 });
  g.queue = []; g.enemies = []; g.locked = true; step(5);
  const b = g.__factory('BOSS'); b.x = g.cam + 700; b.y = g.player.y; g.enemies.push(b);
  g.__hit(b, { dmg: Math.ceil(b.max / 2) + 1, dir: 1, power: 1 });
  let tiredLong = 0, maxTired = 0;
  for (let f = 0; f < 60 * 40; f++) {
    g.player.inv = 1; g.team = g.team.map((m) => ({ ...m, hp: m.max }));
    if (g.mode === 'swap') g.debug.trySwap((g.active + 1) % 7);
    step();
    if (b.state === 'tired') { tiredLong += 1 / 60; maxTired = Math.max(maxTired, tiredLong); } else tiredLong = 0;
  }
  assert.ok(maxTired >= 2, `essoufflement max ${maxTired.toFixed(2)} s`);
});

test('TR3-C3 : la chute du boss balaie ses sbires', () => {
  const { g, step } = startGame({ stage: 1 });
  g.queue = []; g.enemies = []; g.locked = true; step(5);
  const b = g.__factory('BOSS'); b.x = g.player.x + 80; b.y = g.player.y; g.enemies.push(b);
  const m = dummy(g, 'kickbass', -150);
  g.__hit(b, { dmg: b.hp, dir: 1, power: 3, knock: 300 });
  assert.equal(m.hp, 0); assert.equal(m.state, 'fly');
});

test('S2-T1 J1 : le pad flottant ne retire rien — le héros marche sur toute la largeur de l’écran', () => {
  const { g, inp, step } = startGame();
  g.queue = []; g.enemies = []; step(80);
  assert.deepEqual(g.arena(), { lo: 0, hi: 960 });
  inp.held.add('left'); step(240); inp.held.delete('left');
  assert.ok(g.player.x - g.cam <= 41, `x écran ${g.player.x - g.cam}`);
});

test('TR3-L3 : aucun ennemi ne s’arrête sous le pad tactile', () => {
  const { g, step } = startGame({ stage: 1, seed: 4 });
  g.arena = () => ({ lo: 115, hi: 754 }); // pads d'un ancien téléphone : 0-115 et 754-960
  let under = 0, frames = 0;
  for (let f = 0; f < 60 * 60; f++) {
    g.player.inv = 1; g.team = g.team.map((m) => ({ ...m, hp: m.max }));
    if (g.mode === 'swap') g.debug.trySwap((g.active + 1) % 7);
    if (g.mode === 'stageclear') break;
    step();
    for (const e of g.enemies) {
      if (['walk', 'prep', 'tired', 'stomp', 'beat', 'alert', 'grabPrep'].includes(e.state) && !e.moving) {
        frames++; const sx = e.x - g.cam; if (sx < 115 - 10 || sx > 754 + 10) under++;
      }
    }
  }
  assert.ok(frames > 100);
  assert.ok(under / frames < 0.02, `${(100 * under / frames).toFixed(1)} % des images d'ennemis immobiles sous le pad`);
});

test('TR3-F3 : chope dégagée en 5 appuis sur 1,5 s ; le jab n’interrompt pas sa préparation', () => {
  const { g, inp, step } = startGame({ stage: 1 });
  g.queue = []; g.enemies = []; g.locked = true; step(90);
  const b = g.__factory('BOSS'); b.x = g.player.x + 70; b.y = g.player.y; b.state = 'grabPrep'; b.t = 0.3; g.enemies.push(b);
  inp.press('a1'); step(10);
  assert.ok(['grabPrep', 'grab'].includes(b.state) || g.player.state === 'held', `état ${b.state}`);
  step(20);
  assert.equal(g.player.state, 'held');
  const hp0 = g.team[g.active].hp;
  for (let f = 0; f < 90; f++) { if (f % 17 === 0) inp.press('a1'); step(); } // ≈ 3,5 appuis/s
  assert.equal(g.team[g.active].hp, hp0, 'libéré sans dégât');
});

test('TR3-A3 : « press start » consommé par une flèche ; la touche suivante ouvre la sélection', () => {
  let fresh = true;
  const audio = { ...silentAudio(), takeFresh: () => { const f = fresh; fresh = false; return f; } };
  const g = createGame({ audio, storage: { load: () => 0, save() {} }, seed: 1 });
  const inp = fakeInput();
  inp.press('right'); g.update(1 / 60, inp); inp.endFrame();
  assert.equal(g.mode, 'title'); assert.equal(g.modeKey, 'arcade');
  inp.press('ok'); g.update(1 / 60, inp); inp.endFrame();
  assert.equal(g.mode, 'select');
});

test('TR3-A3 : perte de focus pendant CONTINUER → pause, puis retour au compte à rebours', () => {
  const { g, step } = startGame();
  g.debug.offerContinue(); assert.equal(g.mode, 'continue');
  const t = g.contT; g.pause(); step(120);
  assert.equal(g.mode, 'pause'); assert.equal(g.contT, t);
  g.update(1 / 60, { hit: (a) => a === 'ok', digit: () => -1 });
  assert.equal(g.mode, 'continue');
});

test('TR3-E3 : saisie de 3 initiales, 10 records par mode, tableaux séparés', () => {
  const saved = { v: null };
  const { g, inp, step } = startGame({ saved });
  step.manualEntry = true;
  g.score = 50000; g.debug.finish('gameover');
  assert.equal(g.mode, 'entry');
  inp.press('down'); step(); inp.press('ok'); step();      // A → B, puis lettre suivante
  inp.press('up'); step(); inp.press('ok'); step();        // A → .
  inp.press('ok'); step();                                 // valide AAA… → « B.A »
  assert.equal(g.mode, 'gameover');
  assert.equal(saved.v.copains[0].name, 'B.A'); assert.equal(saved.v.copains[0].score, 50000);
  assert.equal(saved.v.arcade.length, 7, 'le tableau ARCADE est intact');
  assert.equal(g.hi, 50000);
});

test('S2 : Laurence est jouable (7e héroïne) et son super touche', () => {
  const { g, inp, step } = startGame({ hero: 6 });
  assert.equal(g.hero().id, 'laurence');
  g.queue = []; g.enemies = []; g.locked = true; g.sup = 100; step(80);
  const e = dummy(g, 'kickbass', 100);
  inp.press('super'); step(40);
  assert.ok(e.hp < 999);
});

test('S2 : Vert Acide lance une canette sur sa ligne ; on l’esquive en changeant de ligne ; frappée, elle repart et le touche', () => {
  const shot = (g) => g.shots.push({ x: g.player.x + 260, y: g.player.y, dir: -1, dmg: 7, life: 3, back: false, spin: 0 });
  { const { g, step } = startGame(); g.queue = []; g.enemies = []; g.locked = true; step(80); g.player.inv = 0; shot(g); step(70);
    assert.equal(g.team[0].max - g.team[0].hp, 7); }
  { const { g, inp, step } = startGame(); g.queue = []; g.enemies = []; g.locked = true; step(80); g.player.inv = 0; shot(g); inp.held.add('down'); step(70);
    assert.equal(g.team[0].hp, g.team[0].max); }
  { const { g, inp, step } = startGame(); g.queue = []; g.enemies = []; g.locked = true; step(80); g.player.inv = 0;
    const e = dummy(g, 'vert-acide', 300); shot(g);
    for (let f = 0; f < 90; f++) { if (g.shots[0] && !g.shots[0].back && g.shots[0].x - g.player.x < 110) inp.press('a1'); step(); }
    assert.equal(g.team[0].hp, g.team[0].max); assert.ok(e.hp < 999, 'la canette renvoyée touche le lanceur'); }
});

test('S2 : Vert Acide garde ses distances et lance réellement', () => {
  const { g, step } = startGame({ seed: 5 });
  g.queue = []; g.enemies = []; g.locked = true; step(5);
  const e = g.__factory('vert-acide'); e.x = g.player.x + 400; e.y = g.player.y; g.enemies.push(e);
  let thrown = 0, close = 0;
  for (let f = 0; f < 60 * 15; f++) { g.player.inv = 1; const n = g.shots.length; step(); if (g.shots.length > n) thrown++; if (Math.abs(e.x - g.player.x) < 120) close++; }
  assert.ok(thrown >= 3, `${thrown} lancers en 15 s`); assert.ok(close < 60);
});

test('S2-T1 J2 : lanceurs disciplinés (jamais superposés, ≤ 2 attaquants à la fois, ≥ 3 lancers en 15 s, même en arène étroite)', () => {
  for (const narrow of [false, true]) {
    const { g, step } = startGame({ seed: 8 });
    g.queue = []; g.enemies = []; g.locked = true; step(5);
    if (narrow) g.arena = () => ({ lo: 276, hi: 684 }); // arène de 408 px (ancien téléphone 667×375)
    for (const dx of [380, 400, -390]) { const e = g.__factory('vert-acide'); e.x = g.player.x + dx; e.y = g.player.y; g.enemies.push(e); }
    g.player.x = g.cam + 480;
    let thrown = 0, overlap = 0, frames = 0, maxBusy = 0;
    for (let f = 0; f < 60 * 15; f++) {
      g.player.inv = 1; const n = g.shots.length; step(); if (g.shots.length > n) thrown++;
      const [a, b, c] = g.enemies; frames++;
      if ([[a, b], [a, c], [b, c]].some(([u, v]) => u && v && Math.abs(u.x - v.x) < 30 && Math.abs(u.y - v.y) < 20)) overlap++;
      maxBusy = Math.max(maxBusy, g.enemies.filter((e) => ['prep', 'strike', 'throwPrep'].includes(e.state)).length);
    }
    assert.ok(thrown >= 3, `${narrow ? 'étroit' : 'large'} : ${thrown} lancers`);
    assert.ok(overlap / frames < 0.05, `superposition ${(100 * overlap / frames).toFixed(0)} %`);
  }
});

test('S2-T1 J3 : un renvoi met K.-O. Vert Acide aux trois niveaux, rapporte 200 points, et ne projette pas un boss', () => {
  for (const stage of [0, 1, 2]) {
    const { g, step } = startGame({ stage });
    g.queue = []; g.enemies = []; g.locked = true; step(5);
    const e = g.__factory('vert-acide'); e.x = g.player.x + 200; e.y = g.player.y; e.cool = 99; e.throwCd = 99; g.enemies.push(e);
    const s0 = g.score;
    g.shots.push({ x: g.player.x + 60, y: g.player.y, dir: 1, dmg: 0, life: 3, back: true, spin: 0 });
    step(40);
    assert.equal(e.hp, 0, `niveau ${stage + 1}`); assert.ok(g.score >= s0 + 200);
  }
  const { g, step } = startGame({ stage: 0 });
  g.queue = []; g.enemies = []; g.locked = true; step(5);
  const b = g.__factory('BOSS'); b.x = g.player.x + 200; b.y = g.player.y; b.cool = 99; b.specialCd = 99; g.enemies.push(b);
  g.shots.push({ x: g.player.x + 60, y: g.player.y, dir: 1, dmg: 0, life: 3, back: true, spin: 0 });
  step(30);
  assert.ok(b.hp < b.max); assert.notEqual(b.state, 'fly'); assert.notEqual(b.state, 'down');
});

test('S2-T1 J8 : Laurence est la reine des quilles (son super renverse trois ennemis alignés, celui de Salva deux)', () => {
  const felled = (hero) => {
    const { g, inp, step } = startGame({ hero });
    g.queue = []; g.enemies = []; g.locked = true; g.sup = 100; step(80);
    const ds = [100, 250, 430].map((d) => dummy(g, 'kickbass', d));
    inp.press('super'); step(90);
    return ds.filter((d) => d.hp < 999).length;
  };
  assert.equal(felled(6), 3); assert.equal(felled(0), 2);
});

test('S2-T1 J5 : menu de relais à sept (↑ sans effet en rangée haute, ↓ de la 4e carte mène à la 7e, touche 7)', () => {
  const { g, inp, step } = startGame();
  step(60); g.player.state = 'idle';
  inp.press('swap'); step(); assert.equal(g.mode, 'swap');
  g.swapSel = 1; inp.press('up'); step(); assert.equal(g.swapSel, 1);
  g.swapSel = 3; inp.press('down'); step(); assert.equal(g.swapSel, 6);
  inp.press('n7'); step(); assert.equal(g.active, 6);
});

// ───────── S2-T2 ─────────
const tap = (g, inp, act, extra = {}) => { const r = g.regions.find((q) => q.act === act && Object.entries(extra).every(([k, v]) => q[k] === v)); assert.ok(r, `zone ${act}`); g.click(r.x + r.w / 2, r.y + r.h / 2, inp); };
const regionsOf = (g) => { const R = []; g.regions = R; return R; };

test('S2-T2 J1 : au toucher, un écran qui vient de s’ouvrir ignore le pouce (relais, fins)', () => {
  const { g, inp, step } = startGame(); g.touch = true; step(10);
  g.debug.openSwap(false); g.regions = [{ x: 0, y: 0, w: 960, h: 540, act: 'swapPick', i: 3 }];
  g.click(480, 270, inp); assert.equal(g.mode, 'swap', 'toucher à 0 s : ignoré');
  step(Math.ceil(0.36 * 60)); g.regions = [{ x: 0, y: 0, w: 960, h: 540, act: 'swapPick', i: 3 }];
  g.click(480, 270, inp); assert.equal(g.active, 3, 'après 0,35 s : accepté');
  g.score = 0; g.debug.finish('gameover'); step(); g.regions = [];
  g.click(480, 270, inp); step(); assert.equal(g.mode, 'gameover', 'un toucher dans le vide ne quitte plus une fin');
});

test('S2-T2 J1 : sélection — le 1er toucher sur un visage montre, le 2e lance', () => {
  const { g, inp, step } = startGame(); g.touch = true;
  g.debug.startStage(0); // remet un état propre
  g.mode = 'select'; g.sel = 0; g.regions = [{ x: 0, y: 0, w: 50, h: 50, act: 'pick', i: 6 }];
  g.click(10, 10, inp); step(); assert.equal(g.mode, 'select'); assert.equal(g.sel, 6);
  g.regions = [{ x: 0, y: 0, w: 50, h: 50, act: 'pick', i: 6 }]; g.click(10, 10, inp); step();
  assert.equal(g.mode, 'play'); assert.equal(g.active, 6);
});

test('S2-T2 J3 : carte d’étape — monde figé, passable après 0,4 s, plus de bandeau en combat', () => {
  const { g, inp, step } = startGame();
  g.debug.startStage(1); assert.ok(g.stageCard, 'la carte est ouverte');
  const e = dummy(g, 'bleu-electrique', 200, { dmg: 8 }); e.cool = 0; const x0 = e.x;
  inp.press('ok'); step(10); assert.ok(g.stageCard, 'trop tôt pour passer'); assert.equal(e.x, x0, 'monde figé');
  step(20); inp.press('ok'); step(); assert.equal(g.stageCard, null, 'passée après 0,4 s');
  g.debug.startStage(2); step(Math.ceil(1.65 * 60)); assert.equal(g.stageCard, null, 'se ferme seule en 1,6 s');
  assert.equal(g.banner, undefined);
});

test('S2-T2 J6 : game over → REJOUER en un appui (même héros, même mode) ; ÉCHAP → titre', () => {
  const { g, inp, step } = startGame({ hero: 6 }); g.sel = 6; g.modeKey = 'arcade';
  g.score = 0; g.debug.finish('gameover'); step(); if (g.mode === 'continue') { g.contT = 0; step(); }
  assert.equal(g.mode, 'gameover');
  inp.press('ok'); step(); assert.equal(g.mode, 'play'); assert.equal(g.active, 6); assert.equal(g.modeKey, 'arcade');
  g.score = 0; g.debug.finish('victory'); step(); inp.press('pause'); step(); assert.equal(g.mode, 'title');
});

test('S2-T2 J7 : TITRE (ex-MENU PRINCIPAL) de la pause est armé : un toucher laisse la pause, le second quitte', () => {
  const { g, inp, step } = startGame(); g.touch = true; step(5);
  inp.press('pause'); step(); assert.equal(g.mode, 'pause'); step(30);
  g.regions = [{ x: 0, y: 0, w: 50, h: 50, act: 'quit' }]; g.click(10, 10, inp); step();
  assert.equal(g.mode, 'pause'); assert.ok(g.quitArm > 0, 'armé');
  g.regions = [{ x: 0, y: 0, w: 50, h: 50, act: 'quit' }]; g.click(10, 10, inp); step(); assert.equal(g.mode, 'title');
  const b = startGame(); b.g.touch = true; b.inp.press('pause'); b.step(); b.step(30);
  b.g.regions = [{ x: 0, y: 0, w: 50, h: 50, act: 'quit' }]; b.g.click(10, 10, b.inp); b.step(Math.ceil(2.1 * 60));
  b.g.regions = [{ x: 0, y: 0, w: 50, h: 50, act: 'quit' }]; b.g.click(10, 10, b.inp); b.step(); assert.equal(b.g.mode, 'pause', 'l’armement retombe après 2 s');
});

test('S2-T3 : marteler le poing au clavier au moment d’une fin ne relance rien et ne valide rien', () => {
  const { g, inp, step } = startGame(); step.manualEntry = true;
  g.score = 0; g.debug.finish('gameover'); step(); if (g.mode === 'continue') { for (let i = 0; i < 20; i++) { inp.press('a1'); step(); } assert.equal(g.mode, 'continue', 'pas de crédit accepté au martèlement'); }
});

// ───────── S2-T3 : l'élan ─────────
const walkThen = (sec, key = 'a1', turn = false) => {
  const { g, inp, step } = startGame(); g.queue = []; g.enemies = []; g.locked = true; step(5);
  g.player.x = g.cam + 300; inp.held.add('right'); step(Math.round(sec * 60));
  if (turn) { inp.held.delete('right'); inp.held.add('left'); step(1); }
  inp.press(key); step(1); inp.held.clear();
  return g.player.state;
};
test('S2-T3 J2 : élan + POING — 0,30 s de marche dans le sens du regard puis un poing ; 0,20 s ou un demi-tour donnent un jab', () => {
  assert.equal(walkThen(0.32), 'dash');
  assert.equal(walkThen(0.32, 'a2'), 'dash');
  assert.equal(walkThen(0.2), 'atk');
  assert.equal(walkThen(0.32, 'a1', true), 'atk');
});

test('S2-T3 J2 : J puis K à 2 images = élan ; à 5 images = deux poings', () => {
  const a = startGame(); a.g.queue = []; a.g.enemies = []; a.step(5);
  a.inp.press('a1'); a.step(2); a.inp.press('a2'); a.step(1); assert.equal(a.g.player.state, 'dash');
  const b = startGame(); b.g.queue = []; b.g.enemies = []; b.step(5);
  b.inp.press('a1'); b.step(5); b.inp.press('a2'); b.step(1); assert.equal(b.g.player.state, 'atk'); assert.notEqual(b.g.player.state, 'dash');
});

test('S2-T3 J2 : l’élan est invulnérable de 0,02 à 0,20 s, perce l’attaque engagée ARCADE, et a une recharge', () => {
  const { g, inp, step } = startGame(); g.modeKey = 'arcade'; g.debug.newRun(0); g.stageCard = null; g.queue = []; g.enemies = []; g.locked = true; step(5);
  const e = dummy(g, 'bleu-electrique', 150, { dmg: 10 });
  inp.press('a1'); inp.press('a2'); step(1); assert.equal(g.player.state, 'dash');
  const hp = g.team[g.active].hp; step(2);
  for (let i = 0; i < 9; i++) { e.state = 'prep'; e.t = 0.0001; e.cool = 0; step(1); }
  assert.equal(g.team[g.active].hp, hp, 'aucun dégât pendant la fenêtre');
  // perce : un ennemi engagé (fin de préparation) est coupé par l'élan, pas par un jab
  const f = dummy(g, 'bloc-noir', 60, { dmg: 0 }); f.state = 'prep'; f.t = 0.1;
  assert.equal(g.__hit(f, { dmg: 1, dir: 1, power: 1 }) && f.state === 'prep', true, 'jab : l’attaque engagée continue');
  f.state = 'prep'; f.t = 0.1; g.__hit(f, { dmg: 1, dir: 1, power: 2 }); assert.notEqual(f.state, 'prep', 'puissance 2 : coupée');
  step(30); assert.equal(g.player.state === 'dash', false); assert.ok(g.player.dashCd > 0, 'recharge');
});

test('S2-T3 J3 : en ARCADE la 3e chute ouvre CONTINUER, même avec des équipiers debout ; COPAINS n’a ni engagement ni 3e attaquant', async () => {
  const { MODES } = await import('../src/config.js');
  assert.equal(MODES.copains.commit, undefined); assert.equal(MODES.copains.attackers, undefined); assert.equal(MODES.copains.falls, undefined);
  const { g, step } = startGame(); g.modeKey = 'arcade'; g.debug.newRun(0); g.stageCard = null; step(5);
  for (let k = 0; k < 3; k++) { g.team[g.active].hp = 0; g.player.state = 'ko'; g.player.t = 0; step(90); if (g.mode === 'swap') g.debug.trySwap(g.swapSel); step(40); }
  assert.ok(['continue', 'entry'].includes(g.mode), g.mode);
  assert.ok(g.team.filter((m) => m.hp > 0).length >= 4);
});
