// Robot humain v2 (TR3, expert rétro) : esquive « réaliste ». Usage : node tools/humanbot.mjs [copains|arcade] [N]
// Différences avec tools/humanbot.mjs :
//  - la menace est évaluée à chaque image mais l'esquive part après la latence `react` (et non à l'échantillonnage) ;
//  - n'esquive que les menaces DIRIGÉES vers lui (sens de la ruée/charge/onde), sur SA ligne (profondeur réelle de
//    l'attaque + marge), et PROCHES (impact estimé en moins de `horizon` s) ; la charge, le « beat » et la chope sont couverts ;
//  - l'esquive s'arrête dès qu'il est hors de la bande ; pendant la menace il n'y revient pas, mais continue de frapper
//    ce qui est à sa portée ;
//  - chope annoncée (grabPrep) : frappe pour interrompre (option `grabAnswer`: 'hit' | 'flee').
// NIXSRC=chemin d'un dossier src modifié (essais) ; par défaut le src/ livré
import { fakeInput, silentAudio } from '../tests/helpers.js';
const SRC = new URL(process.env.NIXSRC ? `file://${process.env.NIXSRC}/` : '../src/', import.meta.url);
const { createGame } = await import(new URL('game.js', SRC));
const { ENEMY_MOVES, BOSS } = await import(new URL('moves.js', SRC));
const { FLOOR } = await import(new URL('config.js', SRC));

/** Menace dirigée vers p : renvoie { y, half, eta } ou null. */
export function threatOf(g, p) {
  const out = [];
  const ahead = (x, dir) => Math.sign(p.x - x) === dir || Math.abs(p.x - x) < 30;
  // canettes en vol : menace sur leur ligne, demi-largeur 22 (S2-T1 J7)
  for (const c of g.shots || []) if (!c.back && ahead(c.x, c.dir)) out.push({ y: c.y, half: 22, eta: Math.abs(p.x - c.x) / ENEMY_MOVES.throw.speed });
  for (const e of g.enemies) {
    const s = e.state, dx = Math.abs(p.x - e.x);
    if (s === 'alert' && e.charging) { if (ahead(e.x, e.dir)) out.push({ y: e.y, half: 30 * e.scale, eta: e.t + dx / BOSS.charge.speed }); }
    else if (s === 'charge') { if (ahead(e.x, e.dir)) out.push({ y: e.y, half: 30 * e.scale, eta: dx / BOSS.charge.speed }); }
    else if (s === 'alert') {
      const sp = e.edgeRush ? BOSS.tripleRush.speed : ENEMY_MOVES.rush.speed;
      const range = e.edgeRush ? 2000 : sp * ENEMY_MOVES.rush.time + 46;
      // l'alerte suit le héros : la ligne est celle de l'ennemi au départ
      if (dx < range) out.push({ y: e.y, half: 26 * e.scale, eta: e.t + dx / sp });
    } else if (s === 'rush') {
      const sp = e.edgeRush ? BOSS.tripleRush.speed : ENEMY_MOVES.rush.speed;
      if (ahead(e.x, e.dir) && dx < (e.edgeRush ? 2000 : sp * e.t + 46)) out.push({ y: e.y, half: 26 * e.scale, eta: dx / sp });
    } else if (s === 'stomp') {
      if (ahead(e.x, e.dir) && dx < 600) out.push({ y: e.y, half: ENEMY_MOVES.wave.depth, eta: e.t + dx / ENEMY_MOVES.wave.speed });
    } else if (s === 'beat') {
      if (dx < 600) out.push({ y: e.y, half: ENEMY_MOVES.wave.depth, eta: e.t + dx / ENEMY_MOVES.wave.speed });
    }
  }
  for (const w of g.waves) if (!w.hit && Math.sign(p.x - w.x) === w.dir) out.push({ y: w.y, half: ENEMY_MOVES.wave.depth, eta: Math.abs(p.x - w.x) / ENEMY_MOVES.wave.speed });
  return out;
}

export function run(o = {}) {
  const { seed = 1, hero = 2, mode = 'copains', cadence = 20, react = 15, aim = 12, dodge = 0, swap = 0,
    superUse = true, desp = false, maxSeconds = 1500, horizon = 0.9, margin = 10, grabAnswer = 'hit', useContinues = false, verb = false, onFrame } = o;
  const g = createGame({ audio: silentAudio(), storage: { load: () => 0, save() {} }, seed });
  g.modeKey = mode;
  const inp = fakeInput(), dt = 1 / 60;
  const step = () => { g.update(dt, inp); inp.endFrame(); };
  inp.press('ok'); step(); inp.press('n' + (hero + 1)); step(); inp.press('ok'); step();
  let s = (seed * 9301 + 49297) % 233280; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const m = { win: false, stage: 0, time: 0, hpLost: 0, hits: 0, kos: 0, swaps: 0, supers: 0, desp: 0, dodges: 0,
    boss: [], bossDmg: [], bossAttacks: [], bossName: [], grabs: 0, grabEsc: 0, continues: 0, minTeam: 1, hitsByType: {}, score: 0, bestScore: 0 };
  let frame = 0, plan = null, lastHp = null, bossT0 = null, bossHp0 = 0, bossSeen = new Set(), bossRef = null;
  let pend = null, avoid = null; // esquive planifiée (après latence) ; bande à éviter
  const teamMax = () => g.team.reduce((a, q) => a + q.max, 0);
  while (g.time < maxSeconds && !['gameover', 'victory'].includes(g.mode)) {
    frame++; inp.held.clear();
    if (g.mode === 'continue') {
      if (!useContinues) break;
      m.bestScore = Math.max(m.bestScore, g.score); if (frame % 30 === 0) { inp.press('ok'); m.continues++; } step(); lastHp = null; continue;
    }
    if (['swap', 'stageclear', 'entry'].includes(g.mode)) { if (frame % 10 === 0) inp.press('ok'); step(); continue; } // « ok » : équipier suivant, initiales
    if (g.mode !== 'play') { step(); continue; }
    const p = g.player, me = g.team[g.active];
    if (p.state === 'held') {
      if (!m._held) { m._held = true; m.grabs++; m._heldF = frame; }
      // martelage humain : départ après la latence, 6 à 8 appuis/s (enfant 5/s)
      const mash = react >= 24 ? 12 : react >= 18 ? 9 : 7;
      if (frame - m._heldF >= react && frame % mash === 0) inp.press('a1');
      step(); if (g.player.state !== 'held') { m._held = false; if (g.player.state === 'idle') m.grabEsc++; } continue; }
    const hpNow = g.team.reduce((a, q) => a + q.hp, 0);
    if (lastHp != null && hpNow < lastHp - 0.01 && p.state !== 'desp') {
      m.hits++; m.hpLost += lastHp - hpNow;
      const src = g.enemies.filter((e) => ['strike', 'rush', 'charge'].includes(e.state)).map((e) => (e.boss ? 'BOSS-' : '') + e.type + ':' + e.state)[0] || (g.waves.length ? 'onde' : 'autre');
      m.hitsByType[src] = (m.hitsByType[src] || 0) + Math.round(lastHp - hpNow);
    }
    lastHp = hpNow; m.minTeam = Math.min(m.minTeam, hpNow / teamMax());
    if (p.state === 'ko' && p.t === 0) m.kos++;
    const boss = g.enemies.find((e) => e.boss && e.hp > 0);
    if (boss && bossT0 == null) { bossT0 = g.time; bossHp0 = hpNow; bossSeen = new Set(); bossRef = boss; }
    if (boss) bossSeen.add(boss.state);
    if (bossT0 != null && (!boss || boss !== bossRef)) {
      m.boss.push(+(g.time - bossT0).toFixed(1)); m.bossDmg.push(Math.round(bossHp0 - hpNow)); m.bossName.push(bossRef.name);
      m.bossAttacks.push([...bossSeen].filter((x) => ['prep', 'alert', 'stomp', 'beat', 'charge', 'grabPrep'].includes(x)).join('/')); bossT0 = null;
    }
    onFrame?.(g, frame);
    if (swap === 1 && me.hp / me.max < 0.3 && p.state !== 'ko' && frame % 60 === 0) {
      const best = g.team.map((q, i) => [q.hp / q.max, i]).sort((a, b) => b[0] - a[0])[0];
      if (best[1] !== g.active && best[0] > 0.5) { inp.press('swap'); step(); if (g.mode === 'swap') { m.swaps++; inp.press('n' + (best[1] + 1)); step(); } continue; }
    }
    // --- esquive réaliste : perçue maintenant, exécutée après la latence
    const th = threatOf(g, p).filter((t) => t.eta < horizon + react / 60);
    // une alerte (ruée, piétinement) à portée de poing s'interrompt en frappant : c'est la réponse experte, pas l'esquive
    // l'élan (S2-T3 J3, option verb) : face à une attaque qu'un poing ne coupe plus (armure, engagement ARCADE), J+K ensemble
    if (verb && !avoid && ['idle', 'walk'].includes(p.state) && !(p.dashCd > 0)) {
      const hot = g.enemies.find((q) => q.state === 'prep' && !q.boss && Math.abs(q.x - p.x) < 150 && Math.abs(q.y - p.y) < 24
        && (q.cfg.armor || (g.diff.commit && q.t < (q.cfg.windup / q.speedMul) * g.diff.commit)) && q.t > 0.05);
      if (hot && frame - (m._vT ?? -99) > react) {
        m._vT = frame; m.dashes = (m.dashes || 0) + 1;
        if (Math.sign(hot.x - p.x) !== p.dir) { inp.held.add(hot.x > p.x ? 'right' : 'left'); step(); continue; }
        inp.press('a1'); inp.press('a2'); step(); continue;
      }
    }
    const close = g.enemies.find((q) => ['alert', 'stomp', 'grabPrep', 'beat'].includes(q.state) && !q.charging
      && Math.abs(q.x - p.x) < 100 * Math.max(1, q.scale * 0.9) && Math.abs(q.y - p.y) < 22);
    if (close && react <= 13 && p.state !== 'atk' && frame % 6 === 0) { inp.press(frame % 2 ? 'a1' : 'a2'); if (Math.sign(close.x - p.x) !== p.dir) inp.held.add(close.x > p.x ? 'right' : 'left'); step(); continue; }
    const onLine = th.find((t) => Math.abs(p.y - t.y) < t.half + margin);
    if (onLine && !pend && !avoid) pend = { at: frame + react, ok: rnd() < dodge };
    if (pend && frame >= pend.at) {
      const t2 = threatOf(g, p).find((t) => Math.abs(p.y - t.y) < t.half + margin && t.eta < horizon);
      if (pend.ok && t2) { avoid = { y: t2.y, half: t2.half + margin, until: frame + 60 }; m.dodges++; }
      pend = null;
    }
    if (avoid) {
      const still = threatOf(g, p).some((t) => Math.abs(t.y - avoid.y) < 8);
      if (!still || frame > avoid.until) avoid = null;
    }
    const outOfBand = (y) => !avoid || Math.abs(y - avoid.y) >= avoid.half;
    let dodging = false;
    if (avoid && !outOfBand(p.y)) {
      const up = avoid.y - avoid.half - 4, dn = avoid.y + avoid.half + 4;
      const goUp = (up > FLOOR.top + 4 && (p.y - up < dn - p.y || dn > FLOOR.bottom - 4));
      inp.held.add(goUp ? 'up' : 'down'); dodging = true;
    }
    // --- décision d'attaque (latence)
    if (!plan || frame % react === 0) {
      const e = g.enemies.filter((q) => q.state !== 'down' && q.state !== 'fly' && q.state !== 'dead')
        .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
      const pick = g.pickups.find((k) => k.x > g.cam + 20 && k.x < g.cam + 940);
      plan = { e, pick, ty: e ? e.y + (rnd() * 2 - 1) * aim * 0.6 : 0 };
    }
    const e = plan.e && plan.e.state !== 'dead' && plan.e.state !== 'down' ? plan.e : null;
    const near = g.enemies.filter((q) => q.hp > 0 && Math.abs(q.x - p.x) < 110 && Math.abs(q.y - p.y) < 40).length;
    if (!dodging && desp && near >= 2 && g.sup < 50 && me.hp > 0.5 * me.max && g.clock - (m._despT ?? -9) > 4 && p.state !== 'atk') { inp.press('super'); m.desp++; m._despT = g.clock; step(); continue; }
    const tgt = e || (plan.pick && me.hp < me.max ? plan.pick : null);
    if (!tgt) { if (!dodging) inp.held.add('right'); }
    else {
      const dx = tgt.x - p.x; let ty = e ? plan.ty : tgt.y;
      if (!outOfBand(ty)) ty = p.y; // ne revient pas sur la ligne de la menace
      const dy = ty - p.y;
      if (!dodging && Math.abs(dy) > aim) inp.held.add(dy > 0 ? 'down' : 'up');
      if (Math.abs(dx) > 92 || !e) { if (!dodging || !avoid) inp.held.add(dx > 0 ? 'right' : 'left'); }
      else if (!dodging && Math.abs(e.y - p.y) < 24) {
        if (dx && Math.sign(dx) !== p.dir) inp.held.add(dx > 0 ? 'right' : 'left');
        const grabbing = e.state === 'grabPrep';
        if (grabbing && grabAnswer === 'flee') inp.held.add(dx > 0 ? 'left' : 'right');
        else if (frame % cadence === 0 || (grabbing && frame % Math.max(6, cadence / 2 | 0) === 0)) {
          const sup = superUse && g.sup >= 50 && g.enemies.length > 1;
          if (sup) m.supers++;
          inp.press(sup ? 'super' : frame % 2 ? 'a1' : 'a2');
        }
      } else if (!dodging && frame % cadence === 0 && Math.abs(dx) <= 92) inp.press(frame % 2 ? 'a1' : 'a2');
    }
    step();
  }
  m.timeout = g.time >= maxSeconds; m.win = g.mode === 'victory'; m.stage = g.stage + 1; m.time = g.time; m.score = g.score; m.bestScore = Math.max(m.bestScore, g.score);
  return m;
}

export function batch(o, N = 8, seed0 = 1000) {
  const r = [];
  for (let i = 0; i < N; i++) r.push(run({ ...o, seed: seed0 + i, hero: o.hero ?? (i % 7) }));
  const avg = (f) => r.reduce((a, x) => a + f(x), 0) / r.length;
  return { wins: r.filter((x) => x.win).length, N, stage: avg((x) => x.stage), min: avg((x) => x.time / 60),
    hpLost: avg((x) => x.hpLost), kos: avg((x) => x.kos), minTeam: avg((x) => x.minTeam), dodges: avg((x) => x.dodges), runs: r };
}
export const fmt = (b) => `victoires ${b.wins}/${b.N} · niveau ${b.stage.toFixed(1)} · ${b.min.toFixed(1)} min · PV perdus ${b.hpLost.toFixed(0)} · K.-O. ${b.kos.toFixed(1)} · plus bas ${(b.minTeam * 100).toFixed(0)} % · esquives ${b.dodges.toFixed(0)}`;

export const PROFILES = {
  enfant: { cadence: 30, react: 24, aim: 22, dodge: 0, swap: 0, superUse: false },
  copain: { cadence: 20, react: 18, aim: 16, dodge: 0.3, swap: 1 },
  habitue: { cadence: 15, react: 13, aim: 12, dodge: 0.6, swap: 1, desp: true },
  arcade: { cadence: 10, react: 9, aim: 8, dodge: 0.9, swap: 1, desp: true },
};
if (import.meta.url === `file://${process.argv[1]}`) {
  const mode = process.argv[2] || 'arcade', N = Number(process.argv[3]) || 12;
  console.log(`humanbot2 · mode ${mode.toUpperCase()} · ${N} parties/profil (héros en rotation) · défaite = 1er CONTINUER ?`);
  const verb = process.argv.includes('--verbe'); // le robot connaît l'élan (S2-T3)
  if (verb) console.log('… avec l’élan (J+K)');
  for (const [n, o] of Object.entries(PROFILES)) console.log(n.padEnd(8), fmt(batch({ ...o, mode, verb }, N)));
}
