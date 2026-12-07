// Outils de test : faux clavier, faux audio, partie pilotable image par image.
import { createGame } from '../src/game.js';

export function fakeInput() {
  const held = new Set(); let pressed = new Set();
  return {
    held, hit: (a) => pressed.has(a), press: (a) => pressed.add(a),
    digit() { for (let i = 1; i <= 9; i++) if (pressed.has('n' + i)) return i - 1; return -1; },
    axisX: () => (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0),
    axisY: () => (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0),
    endFrame() { pressed = new Set(); }, clear() { held.clear(); pressed = new Set(); },
  };
}

export const silentAudio = () => {
  const log = [];
  return { log, sfx: (n) => log.push(n), music: (id) => log.push('music:' + id), stinger: (n) => log.push('stinger:' + n),
    setPaused() {}, setIntensity() {}, setDanger() {}, suspend() {}, toggleMute() {}, unlock() {}, muted: false };
};

/** Crée une partie déjà lancée (héros `hero`, niveau `stage`). */
export function startGame({ seed = 1, hero = 0, stage = 0, saved = { v: 0 } } = {}) {
  const audio = silentAudio();
  const g = createGame({ audio, storage: { load: () => 0, save: (v) => { saved.v = v; } }, seed });
  const inp = fakeInput();
  // la saisie des initiales (records) est validée d'office, sauf si le test la pilote lui-même (manualEntry)
  const step = (n = 1) => { for (let i = 0; i < n; i++) { if (g.mode === 'entry' && !step.manualEntry) inp.press('ok'); g.update(1 / 60, inp); inp.endFrame(); } };
  g.debug.newRun(hero);
  if (stage) g.debug.startStage(stage);
  g.stageCard = null; // la carte d'étape (S2-T2 J3) a ses propres tests : les autres commencent en plein jeu
  return { g, inp, step, audio, saved };
}

/** Place un ennemi de test immobile et inoffensif (sauf réglage contraire), fabriqué comme en jeu. */
export function dummy(g, type = 'bloc-noir', dx = 80, extra = {}) {
  const e = g.__factory(type);
  Object.assign(e, { hp: 999, max: 999, dmg: 0, x: g.player.x + dx, y: g.player.y, dir: dx > 0 ? -1 : 1, state: 'walk',
    cool: 999, rushCd: 99, waveCd: 99, specialCd: 99, grabCd: 99 }, extra);
  e.cfg = { ...e.cfg, speed: 0, windup: 9, rest: 9, ...(extra.cfg || {}) };
  g.enemies.push(e);
  return e;
}


/** Robot joueur : poursuit l'ennemi le plus proche, frappe, utilise le super, change de héros quand la vie baisse. */
export function playRun({ seed = 7, skill = 1, maxSeconds = 1500, cadence = 7, log = [] } = {}) {
  const saved = { v: 0 };
  const g = createGame({ audio: silentAudio(), storage: { load: () => 0, save: (v) => { saved.v = v; } }, seed });
  const inp = fakeInput(), dt = 1 / 60;
  const step = () => { g.update(dt, inp); inp.endFrame(); };
  inp.press('ok'); step(); inp.press('n3'); step(); inp.press('ok'); step();
  let frame = 0, lastMode = '';
  while (g.time < maxSeconds && g.mode !== 'gameover' && g.mode !== 'victory') {
    frame++;
    if (g.mode !== lastMode) { log.push(`${g.time.toFixed(1)}s ${g.mode} niveau ${g.stage + 1}`); lastMode = g.mode; }
    inp.held.clear();
    if (['swap', 'stageclear', 'entry'].includes(g.mode)) { if (frame % 10 === 0) inp.press('ok'); step(); continue; } // « ok » = équipier suivant / initiales
    if (g.mode !== 'play') { step(); continue; }
    const p = g.player, me = g.team[g.active];
    if (skill > 0 && me.hp / me.max < 0.3 && p.state !== 'ko' && frame % 120 === 0) {
      const best = g.team.map((m, i) => [m.hp / m.max, i]).sort((a, b) => b[0] - a[0])[0];
      if (best[1] !== g.active && best[0] > 0.5) { inp.press('swap'); step(); if (g.mode === 'swap') { inp.press('n' + (best[1] + 1)); step(); } continue; }
    }
    const pick = g.pickups.find((k) => k.x > g.cam + 20 && k.x < g.cam + 940);
    const threat = g.enemies.find((q) => ['alert', 'rush'].includes(q.state) && Math.abs(q.y - p.y) < 40) || g.waves.find((w) => Math.abs(w.y - p.y) < 40);
    const e = g.enemies.filter((q) => q.state !== 'down' && q.state !== 'fly')
      .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
    if (skill > 0 && threat) { inp.held.add(p.y > 440 ? 'up' : 'down'); step(); continue; }
    const tgt = e || (pick && me.hp < me.max ? pick : null);
    if (!tgt) inp.held.add('right');
    else {
      const dx = tgt.x - p.x, dy = tgt.y - p.y;
      if (Math.abs(dy) > 12) inp.held.add(dy > 0 ? 'down' : 'up');
      if (Math.abs(dx) > 92 || !e) inp.held.add(dx > 0 ? 'right' : 'left');
      else {
        if (dx && Math.sign(dx) !== p.dir) inp.held.add(dx > 0 ? 'right' : 'left');
        if (frame % cadence === 0) inp.press(g.sup >= 50 && g.enemies.length > 1 ? 'super' : frame % 2 ? 'a1' : 'a2');
      }
    }
    step();
  }
  log.push(`${g.time.toFixed(1)}s FIN ${g.mode} score ${g.score}`);
  return { g, saved: saved.v, log };
}

