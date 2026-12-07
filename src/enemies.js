// Ennemis : déplacement, attaques propres à chaque type, boss (signature, chope, phase 2), réactions, quilles, ondes.
import { VIEW, FLOOR, ENEMIES, TUNE } from './config.js';
import { ENEMY_MOVES, ENEMY_TIMING as T, ENEMY_AI as AI, MOVES, BOSS, SCALING, PLAYER, FATAL_HITSTOP, TELL } from './moves.js';
import * as R from './rules.js';

const BUSY = new Set(['prep', 'strike', 'alert', 'rush', 'stomp', 'charge', 'grab', 'grabPrep', 'beat', 'throwPrep']); // le lancer prend un jeton d'attaque (S2-T1 J2)
export const hittable = (e) => e.state !== 'fly' && e.state !== 'down' && e.state !== 'dead';

/** w = { g, audio, rng, fx, hurtPlayer(dmg, dir), grabPlayer(e) } */
const TELL_STATES = new Set(['prep', 'alert', 'stomp', 'throwPrep', 'grabPrep']);
export function createEnemies(w) {
  const { g, audio, rng, fx } = w;
  const diff = () => g.diff;

  function make(key, side, stageDef, stageIndex) {
    const boss = key === 'BOSS', type = boss ? stageDef.boss.type : key, cfg = ENEMIES[type];
    const hp = boss ? stageDef.boss.hp : Math.round(cfg.hp * (1 + stageIndex * SCALING.hpPerStage));
    return {
      type, cfg, boss, name: boss ? stageDef.boss.name : cfg.name, scale: boss ? stageDef.boss.scale : 1,
      signature: boss ? stageDef.boss.signature : null, phase2: false, speedMul: 1,
      hp, max: hp, armor: boss ? BOSS.armor : cfg.armor ? 1 : 0,
      dmg: Math.round(cfg.dmg * (1 + stageIndex * SCALING.dmgPerStage) * (boss ? BOSS.punchMult : 1) * diff().enemyDamage),
      x: side > 0 ? g.cam + VIEW.w + 80 : g.cam - 80, y: rng.range(FLOOR.top + 10, FLOOR.bottom - 10),
      dir: -side, state: 'walk', t: 0, cool: rng.range(...T.firstCool), step: 0, moving: false,
      z: 0, vz: 0, vx: 0, flash: 0, armorFlash: 0, off: rng.range(-14, 14),
      rushCd: rng.range(1.5, 3), waveCd: rng.range(1.5, 3), throwCd: rng.range(1, 2.5), specialCd: boss ? BOSS.firstSpecial : 0, grabCd: BOSS.grab.cooldown[0],
      bowled: null, fatal: false, count: 0, hitDone: false,
    };
  }

  /** Applique un coup. hit = { dmg, dir, power (1 léger, 2 lourd, 3 spécial), knock, push, stun, gain } */
  function hit(e, h) {
    if (!hittable(e)) return false;
    e.hp = R.applyDamage(e.hp, h.dmg); e.flash = T.flash;
    g.combo++; g.comboT = PLAYER.comboHold;
    g.score += Math.round(10 * R.comboBonus(g.combo, g.relayBonus));
    if (h.gain) g.sup = R.gainSuper(g.sup, h.gain);
    fx.impact(e.x - h.dir * 10, e.y - 115 * e.scale, h.power > 1 ? '#ffe36e' : '#ffffff', h.power > 1);
    if (e.state === 'grab') w.releasePlayer();
    if (e.boss && !e.phase2 && e.hp > 0 && e.hp <= e.max / 2) enterPhase2(e);
    const armored = (e.state === 'prep' || e.state === 'charge' || e.state === 'grabPrep') && h.power <= e.armor || engaged(e, h);
    if (e.hp <= 0) {
      e.fatal = true; g.hitstop = Math.max(g.hitstop, e.boss ? BOSS.deathFreeze : FATAL_HITSTOP);
      launch(e, h.dir, Math.max(h.knock || 0, MOVES.finisher.knock));
      if (e.boss) { // TR3 : la chute du boss balaie ses sbires, le niveau se termine sans nettoyage
        g.queue = [];
        for (const o of g.enemies) if (o !== e && hittable(o)) { o.hp = 0; launch(o, Math.sign(o.x - e.x) || 1, MOVES.finisher.knock); }
        fx.word(e.x, e.y - 260, 'K.-O. !', '#ffd24a');
      }
    } else if (armored) {
      e.armorFlash = T.armorFlash; audio.sfx('armor');
    } else if (h.power > 1 && !(e.boss && e.state === 'tired' && h.power < 3)) {
      launch(e, h.dir, h.knock || MOVES.finisher.knock);
    } else {
      const push = h.push ?? MOVES.jab.push, stun = h.stun ?? MOVES.jab.stun; // un coup lourd sur un boss essoufflé n'a pas de poussée propre
      e.state = 'hurt'; e.t = e.boss ? BOSS.stun : stun; e.vx = h.dir * (e.boss ? push / BOSS.pushDiv : push);
    }
    return true;
  }

  function enterPhase2(e) {
    e.phase2 = true; e.speedMul = BOSS.phaseSpeed; e.specialCd = Math.min(e.specialCd, 1);
    const pool = [...new Set(g.stageDef().segments.flatMap((s) => s.waves.flat()).filter((k) => k !== 'BOSS'))];
    for (let i = 0; i < BOSS.phaseMinions; i++) g.queue.push({ key: rng.pick(pool), delay: AI.minionDelay + i * AI.minionGap, side: i % 2 ? -1 : 1 });
    e.phaseFlash = BOSS.phaseFlash; fx.word(e.x + 100, Math.max(210, e.y - 260 * e.scale + 40), 'ÇA CHAUFFE !', '#ffe36e');
  }

  function launch(e, dir, speed) {
    e.state = 'fly'; e.vx = (dir * speed) / (e.boss ? BOSS.flyDiv : 1); e.vz = T.launchVz; e.z = 0.01; e.bowled = new Set([e]);
  }

  function engagedSide(e, p) {
    const other = g.enemies.find((o) => o !== e && BUSY.has(o.state));
    return other ? (other.x >= p.x ? 1 : -1) : 0;
  }

  /** Attaque signature d'un boss, déclenchée quand sa recharge est prête. */
  function bossSignature(e) {
    const b = BOSS;
    if (e.signature === 'tripleRush') { e.state = 'alert'; e.t = b.tripleRush.alert; e.count = b.tripleRush.count; e.edgeRush = true; audio.sfx('alert'); }
    else if (e.signature === 'charge') { e.state = 'alert'; e.t = b.charge.alert; e.charging = true; audio.sfx('charge'); }
    else if (e.signature === 'beatWaves') { e.state = 'beat'; e.t = onBeat(e, b.beatWaves.lead); e.count = b.beatWaves.count; audio.sfx('charge'); }
    e.sigDone = true; // la recharge repart à la fin de l'essoufflement (TR3 : plus de signature enchaînée en phase 2)
  }

  /** Nombre d'attaquants simultanés : 3 en ARCADE (S2-T3 J3), 2 sinon. */
  const attackersMax = () => g.diff?.attackers ?? TUNE.maxAttackers;
  /**
   * Attaque engagée (ARCADE, S2-T3 J3) : quand il reste moins de `commit` × la préparation (le compte est à rebours),
   * un coup de puissance 1 ne la coupe plus. Les boss ne sont pas concernés. L'élan (puissance 2) la perce.
   */
  const engaged = (e, h) => !!g.diff?.commit && e.state === 'prep' && !e.boss && h.power <= 1
    && e.t < (e.cfg.windup / e.speedMul) * g.diff.commit;

  function walk(e, dt, idx, p) {
    const busy = g.enemies.filter((o) => BUSY.has(o.state)).length;
    const reach = e.cfg.reach * e.scale;
    const canGo = busy < attackersMax() && !['ko', 'enter', 'held'].includes(p.state);
    const thrower = e.cfg.special === 'throw', th = ENEMY_MOVES.throw;
    const rank = thrower ? g.enemies.filter((o) => o.cfg.special === 'throw').indexOf(e) : 0;
    const wait = !canGo || e.cool > T.waitCool;
    let side = e.x >= p.x ? 1 : -1;
    if (thrower && rank % 2 && g.enemies.some((o) => o !== e && o.cfg.special === 'throw' && (o.x >= p.x ? 1 : -1) === side)) side = -side; // côtés alternés
    const taken = engagedSide(e, p);
    if (!wait && taken) side = -taken; // le 2e attaquant vient de dos
    const crossing = (e.x >= p.x ? 1 : -1) !== side && Math.abs(e.x - p.x) < 140;
    const ar = g.arena();
    const tx = R.clamp(p.x + side * (thrower ? Math.min(th.keep + th.spread * rank, (ar.hi - ar.lo) * th.keepMax) : wait ? 150 + (idx % 3) * 34 : reach * AI.approach), g.cam + ar.lo + 60, g.cam + ar.hi - 60);
    const tyRaw = thrower ? (e.throwCd < th.alignAt ? p.y : p.y + (rank % 2 ? -1 : 1) * 60) : crossing ? p.y + (e.y >= p.y ? 1 : -1) * 56 : p.y + (wait ? e.off * AI.waitSpread : e.off * AI.nearSpread);
    const ty = R.clamp(tyRaw, FLOOR.top, FLOOR.bottom);
    const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
    if (d > 4) {
      const sp = e.cfg.speed * (e.boss ? BOSS.speed : 1) * e.speedMul * dt, mx = (dx / d) * Math.min(d, sp), my = (dy / d) * Math.min(d, sp * AI.depthSpeed);
      e.x += mx; e.y += my; e.step += Math.hypot(mx, my * 1.5); e.moving = true;
    }
    e.dir = p.x >= e.x ? 1 : -1;
    const onScreen = e.x > g.cam + ar.lo + 20 && e.x < g.cam + ar.hi - 20;
    const adx = Math.abs(p.x - e.x), ady = Math.abs(p.y - e.y);
    if (thrower && onScreen && e.throwCd <= 0 && g.throwLock <= 0 && busy < attackersMax() && !['ko', 'enter', 'held'].includes(p.state)) {
      const minDist = Math.min(th.minDist, (ar.hi - ar.lo) * th.minShare); // borné par l'arène : il lance aussi sur petit écran
      if (adx >= minDist && adx <= th.maxDist && ady < th.lane) { e.state = 'throwPrep'; e.t = th.windup; g.throwLock = th.lock; audio.sfx('canprep'); return; }
    }
    if (!canGo || !onScreen || e.cool > 0) return;
    const rush = ENEMY_MOVES.rush, wave = ENEMY_MOVES.wave;
    if (e.boss && e.specialCd <= 0) bossSignature(e);
    else if (e.boss && e.signature === 'charge' && e.grabCd <= 0 && adx <= reach && ady < 18) {
      e.state = 'grabPrep'; e.t = BOSS.grab.alert; e.grabCd = rng.range(...BOSS.grab.cooldown); audio.sfx('grabwind');
    } else if (e.cfg.special === 'rush' && e.rushCd <= 0 && adx >= rush.minDist && adx <= rush.maxDist && ady < 30) {
      e.state = 'alert'; e.t = rush.alert * (e.boss ? 1.6 : 1); e.count = 1; e.edgeRush = false; audio.sfx('alert');
    } else if (e.cfg.special === 'wave' && e.waveCd <= 0 && adx >= wave.minDist && adx <= wave.maxDist) {
      e.state = 'stomp'; e.t = wave.stomp * (e.boss ? 1.25 : 1); audio.sfx('charge');
    } else if (adx <= reach && ady < 18) {
      e.state = 'prep'; e.t = e.cfg.windup * (e.boss ? BOSS.windup : 1) / e.speedMul; audio.sfx('windup');
    }
  }

  function spawnWave(e, dir, mult) {
    const wv = ENEMY_MOVES.wave;
    g.waves.push({ x: e.x + dir * 40, y: e.y, dir, life: wv.life, hit: false, dmg: Math.round(e.dmg * mult), big: e.boss });
  }

  function tire(e, time) { e.state = 'tired'; e.t = time; }
  /** TR3 : vise le prochain « 2 temps » de la musique (≥ min) sur l'horloge audio (e.beatAt) ; sans son (tests, son
   *  bloqué) : compte à rebours fixe. Renvoie le délai, qui sert aussi de compte à rebours de secours. */
  function onBeat(e, min) {
    const u = audio.untilBeat?.(2, min), now = audio.now?.();
    const ok = Number.isFinite(u) && u > 0 && u < 2 && Number.isFinite(now);
    e.beatAt = ok ? now + u : null;
    return ok ? u : BOSS.beatWaves.beat;
  }
  /** L'onde part à l'image qui précède le temps (≤ 2 images) ; son « stomp » programmé pile sur le temps. */
  function beatDue(e) {
    if (e.beatAt == null) return e.t <= 0;
    const now = audio.now?.();
    return !Number.isFinite(now) ? e.t <= 0 : now >= e.beatAt - BOSS.beatWaves.early || e.t < -BOSS.beatWaves.early;
  }

  function update(e, dt, idx) {
    const p = g.player;
    e.flash = Math.max(0, e.flash - dt); e.armorFlash = Math.max(0, e.armorFlash - dt); e.phaseFlash = Math.max(0, (e.phaseFlash || 0) - dt);
    e.cool = Math.max(0, e.cool - dt); e.throwCd -= dt; e.rushCd -= dt; e.waveCd -= dt; e.specialCd -= dt; e.grabCd -= dt; e.moving = false;
    // le tic (S2-T3 J4) : TELL.lead s avant que le coup parte, dans les deux modes
    if (TELL_STATES.has(e.state) && e.t > TELL.lead && e.t - dt <= TELL.lead) audio.sfx('tell');
    switch (e.state) {
      case 'walk': walk(e, dt, idx, p); break;
      case 'prep':
        e.t -= dt;
        if (e.t <= 0) {
          e.state = 'strike'; e.t = ENEMY_MOVES.punch.strike; audio.sfx('ewhoosh');
          if (R.inReach(e, p, e.cfg.reach * e.scale + 8, 24)) w.hurtPlayer(e.dmg, e.dir);
        }
        break;
      case 'strike':
        e.t -= dt;
        if (e.t <= 0) { e.state = 'walk'; e.cool = e.cfg.rest * rng.range(...T.restVar); }
        break;
      case 'alert':
        e.t -= dt; e.dir = p.x >= e.x ? 1 : -1;
        if (e.t <= 0) {
          if (e.charging) { e.state = 'charge'; e.t = BOSS.charge.max; e.hitDone = false; audio.sfx('rush'); }
          else { e.state = 'rush'; e.t = e.edgeRush ? 9 : ENEMY_MOVES.rush.time; e.hitDone = false; audio.sfx('rush'); }
        }
        break;
      case 'rush': {
        const r = ENEMY_MOVES.rush, speed = e.edgeRush ? BOSS.tripleRush.speed : r.speed;
        e.x += e.dir * speed * dt; e.step += speed * dt; e.t -= dt;
        if (!e.hitDone && Math.abs(p.x - e.x) < 46 && Math.abs(p.y - e.y) < 26 * e.scale) {
          e.hitDone = true; w.hurtPlayer(Math.round(e.dmg * (e.edgeRush ? BOSS.tripleRush.mult : r.mult)), e.dir);
        }
        const ar = g.arena();
        const atEdge = e.edgeRush && (e.dir < 0 ? e.x <= g.cam + ar.lo + 50 : e.x >= g.cam + ar.hi - 50);
        if (e.t <= 0 || atEdge) {
          e.rushCd = rng.range(...r.cooldown) * (e.boss ? 0.6 : 1);
          if (e.edgeRush && --e.count > 0) { e.state = 'alert'; e.t = BOSS.tripleRush.between; e.y = R.clamp(p.y, FLOOR.top, FLOOR.bottom); }
          else if (e.boss) tire(e, e.edgeRush ? BOSS.tripleRush.tired : BOSS.tired);
          else if (e.hitDone) { e.state = 'walk'; e.cool = e.cfg.rest; } else tire(e, r.tired);
        }
        break;
      }
      case 'charge': {
        const c = BOSS.charge;
        e.x += e.dir * c.speed * dt; e.step += c.speed * dt; e.t -= dt;
        if (!e.hitDone && Math.abs(p.x - e.x) < 54 && Math.abs(p.y - e.y) < 30 * e.scale) { e.hitDone = true; w.hurtPlayer(Math.round(e.dmg * c.mult), e.dir); }
        const ar = g.arena();
        const wall = e.dir < 0 ? e.x <= g.cam + ar.lo + 50 : e.x >= g.cam + ar.hi - 50; // mur dans le sens de la course (TR3)
        if (wall || e.t <= 0 || e.hitDone) {
          e.charging = false;
          if (wall && !e.hitDone) { tire(e, c.stunned); g.shake = 10; audio.sfx('thud'); fx.word(e.x, e.y - 240, 'BONK !', '#7fe0ff'); }
          else tire(e, BOSS.tired);
        }
        break;
      }
      case 'grabPrep':
        e.t -= dt;
        if (e.t <= 0) {
          if (R.inReach(e, p, e.cfg.reach * e.scale + 8, 24) && w.grabPlayer(e)) { e.state = 'grab'; }
          else tire(e, BOSS.tired);
        }
        break;
      case 'grab':
        if (p.state !== 'held') tire(e, BOSS.tired);
        break;
      case 'beat':
        e.t -= dt;
        if (beatDue(e)) {
          spawnWave(e, 1, BOSS.beatWaves.mult); spawnWave(e, -1, BOSS.beatWaves.mult);
          g.shake = Math.max(g.shake, 6); fx.dust(e.x, e.y, 8);
          if (e.beatAt != null && audio.sfxAt) audio.sfxAt('stomp', e.beatAt); else audio.sfx('stomp');
          if (--e.count > 0) e.t = onBeat(e, BOSS.beatWaves.beat / 2); else tire(e, BOSS.tired);
        }
        break;
      case 'throwPrep':
        e.t -= dt;
        if (e.t <= 0) {
          const th = ENEMY_MOVES.throw;
          g.shots.push({ x: e.x + e.dir * 50, y: e.y, dir: e.dir, dmg: Math.round(e.dmg * th.mult), life: th.life, back: false, spin: 0 });
          e.state = 'strike'; e.t = ENEMY_MOVES.punch.strike; e.throwCd = rng.range(...th.cooldown); audio.sfx('can');
        }
        break;
      case 'tired':
        e.t -= dt;
        if (e.t <= 0) {
          e.state = 'walk'; e.cool = T.recover;
          if (e.sigDone) { e.sigDone = false; e.specialCd = rng.range(...BOSS.specialCd) / e.speedMul; }
        }
        break;
      case 'stomp':
        e.t -= dt;
        if (e.t <= 0) {
          spawnWave(e, e.dir, ENEMY_MOVES.wave.mult);
          g.shake = Math.max(g.shake, 5); audio.sfx('stomp'); fx.dust(e.x, e.y, 8);
          e.state = 'strike'; e.t = ENEMY_MOVES.punch.strike; e.waveCd = rng.range(...ENEMY_MOVES.wave.cooldown) * (e.boss ? 0.7 : 1);
        }
        break;
      case 'hurt':
        e.t -= dt; e.x += e.vx * dt; e.vx *= Math.pow(0.01, dt);
        if (e.t <= 0) { e.state = 'walk'; e.cool = Math.max(e.cool, T.recover); }
        break;
      case 'fly': fly(e, dt); break;
      case 'down':
        e.t -= dt;
        if (e.t <= 0) {
          if (e.hp <= 0) {
            e.state = 'dead';
            const pts = e.boss ? 2000 : e.cfg.score;
            g.score += pts; fx.text(e.x, e.y - 60, '+' + pts, '#7fe0ff');
          } else { e.state = 'walk'; e.cool = T.getUp; }
        }
        break;
      default: break;
    }
    const pad = e.state === 'fly' || e.state === 'down' ? -24 : e.x > g.cam && e.x < g.cam + VIEW.w ? -24 : 90;
    e.x = R.clamp(e.x, g.cam - pad, g.cam + VIEW.w + pad);
  }

  function fly(e, dt) {
    e.x += e.vx * dt; e.z += e.vz * dt; e.vz -= T.gravity * dt;
    const b = MOVES.bowling;
    if (Math.abs(e.vx) >= b.minSpeed) {
      for (const o of g.enemies) {
        if (e.bowled.has(o) || !hittable(o) || Math.abs(o.x - e.x) > b.width || Math.abs(o.y - e.y) > b.depth) continue;
        e.bowled.add(o);
        if (e.bowled.size === 2) fx.word(o.x, o.y - 170, b.word, '#7fe0ff');
        hit(o, { dmg: b.dmg, dir: Math.sign(e.vx), power: 2, knock: b.knock, gain: 3 }); // une quille renversée ne renverse pas la suivante : seule une longue projection fait un triplé (S2-T1 J8)
        audio.sfx('heavy');
      }
    }
    if (e.z <= 0) {
      e.z = 0; e.state = 'down'; e.t = e.hp <= 0 ? T.downDead : T.down;
      g.shake = Math.max(g.shake, e.boss ? 9 : 4); fx.dust(e.x, e.y, 6); audio.sfx('thud');
    }
  }

  function updateWaves(dt) {
    const p = g.player, wv = ENEMY_MOVES.wave;
    for (const s of g.waves) {
      s.x += s.dir * wv.speed * dt; s.life -= dt;
      if (!s.hit && Math.abs(s.x - p.x) < wv.width && Math.abs(s.y - p.y) < wv.depth) { s.hit = true; w.hurtPlayer(s.dmg, s.dir); }
    }
    g.waves = g.waves.filter((s) => s.life > 0 && s.x > g.cam - 60 && s.x < g.cam + VIEW.w + 60);
  }

  /** Canettes : volent le long d'une ligne ; renvoyées d'un coup de poing, elles frappent les ennemis. */
  function updateShots(dt) {
    const p = g.player, th = ENEMY_MOVES.throw;
    for (const s of g.shots) {
      s.x += s.dir * th.speed * (s.back ? 1.4 : 1) * dt; s.life -= dt; s.spin += dt * 14;
      if (s.back) {
        const e = g.enemies.filter((o) => hittable(o) && Math.abs(o.x - s.x) < 38 && Math.abs(o.y - s.y) < th.lane)
          .sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0];
        if (e) { // retour à l'envoyeur : mortel pour un lanceur, simple coup pour un boss (S2-T1 J3)
          s.life = 0;
          hit(e, { dmg: Math.round(th.reflectDmg * (1 + SCALING.hpPerStage * g.stage)), dir: s.dir, power: e.boss ? 1 : 2, knock: 260, push: MOVES.jab.push, stun: MOVES.jab.stun, gain: 4 });
          g.hitstop = Math.max(g.hitstop, th.reflectFreeze); g.shake = Math.max(g.shake, 6); g.score += th.reflectScore;
          audio.sfx('canhit'); audio.stinger('renvoi'); fx.word(e.x, e.y - 190, `RENVOI ! +${th.reflectScore}`, '#8dff9a');
        }
      } else if (Math.abs(s.x - p.x) < 30 && Math.abs(s.y - p.y) < th.lane - 4) { s.life = 0; w.hurtPlayer(s.dmg, s.dir); }
    }
    g.shots = g.shots.filter((s) => s.life > 0 && s.x > g.cam - 60 && s.x < g.cam + VIEW.w + 60);
  }

  return {
    make, hit,
    update(dt) {
      g.throwLock = Math.max(0, (g.throwLock || 0) - dt);
      g.enemies.forEach((e, i) => update(e, dt, i));
      updateWaves(dt); updateShots(dt);
    },
  };
}
