// Héros contrôlé : déplacements, enchaînement, super, coup de détresse, entrée en scène, dégâts reçus.
import { VIEW, FLOOR, HEROES, TUNE } from './config.js';
import { MOVES, PLAYER, PLAYER_HURT, RELAY, GRAB } from './moves.js';
import { hittable } from './enemies.js';
import * as R from './rules.js';

/** w = { g, audio, rng, fx, enemies, onKo() } */
export function createPlayer(w) {
  const { g, audio, rng, fx } = w;
  const hero = () => HEROES[g.active];

  function spawn() {
    g.player = { x: 150, y: 440, z: 0, dir: 1, state: 'idle', t: 0, step: 0, kind: 'j', chain: 0, lastHit: -9,
      inv: PLAYER.spawnInv, flash: 0, vx: 0, buf: null, bufT: 0, did: false, wantSwap: 0, swapPick: null, move: MOVES.jab, grabber: null, mash: 0 };
  }

  /** Frappe une zone ; renvoie le nombre de cibles touchées (ennemis et caisses). */
  function strike(o) {
    const p = g.player;
    let n = 0;
    for (const e of g.enemies) {
      if (!hittable(e) || !R.inReach(p, e, o.reach + (e.boss ? 18 : 0), o.depth, o.both)) continue;
      const dir = o.both ? Math.sign(e.x - p.x) || p.dir : p.dir;
      if (w.enemies.hit(e, { dmg: o.dmg, dir, power: o.power, knock: o.knock, push: o.push, stun: o.stun, gain: o.gain })) n++;
    }
    for (const s of g.shots) { // une canette frappée repart vers l'envoyeur
      if (s.back || !R.inReach(p, s, o.reach + 20, o.depth + 6, o.both)) continue;
      s.back = true; s.dir = -s.dir; s.life = 3; n++; g.did && g.did.renvoi++;
      fx.impact(s.x, s.y - 100, '#8dff9a', false); audio.sfx('reflect');
    }
    for (const c of g.crates) {
      if (c.hp <= 0 || !R.inReach(p, c, o.reach, o.depth + 6, o.both)) continue;
      c.hp -= o.power >= 2 ? 2 : 1; c.flash = PLAYER.crateFlash; n++;
      fx.impact(c.x, c.y - 30, '#d9a35b', false);
      if (c.hp <= 0) { audio.sfx('crate'); g.pickups.push({ x: c.x, y: c.y, heal: 30, t: 0 }); g.score += 50; }
    }
    if (n && g.did) g.did.hits++;
    return n;
  }

  function hurt(dmg, dir) {
    const p = g.player;
    if (p.inv > 0 || ['super', 'desp', 'ko', 'enter'].includes(p.state)) return;
    if (p.state === 'held') release(false);
    g.team = R.damageMember(g.team, g.active, dmg);
    g.combo = 0; g.relayBonus = 0; p.flash = PLAYER.hitFlash; g.shake = 8; g.sup = R.gainSuper(g.sup, PLAYER_HURT.superGain);
    g.hurtFlash = PLAYER_HURT.screenFlash;
    fx.impact(p.x, p.y - 110, '#ff5a3c', false);
    if (g.team[g.active].hp <= 0) { p.state = 'ko'; p.t = 0; audio.sfx('ko'); audio.stinger('ko'); }
    else { p.state = 'hurt'; p.t = PLAYER_HURT.stun; p.vx = dir * PLAYER_HURT.push; p.inv = PLAYER_HURT.inv; audio.sfx('hurt'); }
  }

  /** Mémorise le dernier coup demandé (lu même pendant le gel d'impact). */
  function buffer(dt, inp, real = dt) {
    const p = g.player, d = MOVES.dash;
    p.bufT -= dt; if (p.bufT <= 0) p.buf = null;
    p.rt = (p.rt || 0) + real; // temps réel : g.clock s'arrête pendant le gel d'impact
    const a1 = inp.hit('a1'), a2 = inp.hit('a2');
    if (a1) p.tA1 = p.rt; if (a2) p.tA2 = p.rt;
    let want = inp.hit('super') ? 'l' : a1 ? 'j' : a2 ? 'k' : null;
    if ((a1 || a2) && R.isChord(p.tA1, p.tA2, d.chord)) { // J+K ensemble : l'élan ; le 1er poing, pas encore parti, est annulé
      p.tA1 = p.tA2 = -9; want = 'd';
      if (p.state === 'atk' && !p.did && p.t <= d.chord + 0.02) p.state = 'idle';
    } else if ((want === 'j' || want === 'k') && R.dashReady(p.runT, d.runAfter)) want = 'd'; // élan + POING
    if (want) { p.buf = want; p.bufT = PLAYER.buffer; }
  }

  /** Le boss attrape le héros (renvoie faux si impossible). */
  function grab(e) {
    const p = g.player;
    if (p.inv > 0 || !['idle', 'walk', 'atk'].includes(p.state)) return false;
    Object.assign(p, { state: 'held', t: 0, mash: 0, grabber: e, grabDir: e.dir, buf: null });
    p.x = e.x + e.dir * 60 * e.scale; p.y = e.y; p.dir = -e.dir;
    fx.word(p.x, p.y - 230, 'CHOPÉ !', '#5ad1ff'); audio.sfx('grab');
    return true;
  }

  function release(escaped) {
    const p = g.player, e = p.grabber;
    p.grabber = null;
    if (p.state === 'held') { p.state = 'idle'; if (escaped) p.inv = Math.max(p.inv, PLAYER_HURT.inv); }
    if (e && e.state === 'grab') { e.state = 'tired'; e.t = escaped ? GRAB.escapedTired : GRAB.heldTired; }
  }

  function enter(forced) {
    const p = g.player;
    Object.assign(p, { state: 'enter', t: 0, z: MOVES.entrance.height, did: false, buf: null, chain: 0, inv: 0, flash: 0, forced });
  }

  function land() {
    const p = g.player, m = MOVES.entrance, h = hero();
    p.did = true; p.z = 0;
    strike({ reach: m.radius, depth: m.depth, both: true, dmg: m.dmg, power: 3, knock: m.knock, gain: 0 });
    fx.ring(p.x, p.y, h.color, m.radius); fx.dust(p.x, p.y, 12); fx.word(p.x, p.y - 230, m.word, h.color);
    g.hitstop = Math.max(g.hitstop, m.hitstop); g.shake = 12; audio.sfx('land');
    p.inv = p.forced ? RELAY.forcedInv : 0;
  }

  function startAttack(b) {
    const p = g.player;
    p.chain = R.comboNext(p.chain, g.clock - p.lastHit);
    p.move = p.chain === 3 ? MOVES.finisher : MOVES.jab;
    p.kind = p.chain === 3 ? (b === 'j' ? 'k' : 'j') : b;
    p.state = 'atk'; p.t = 0; p.did = false; audio.sfx('whoosh');
  }

  function tryLong() {
    const p = g.player;
    if (g.sup >= MOVES.super.cost) {
      g.sup -= MOVES.super.cost; if (g.did) g.did.super++; p.state = 'super'; p.t = 0; p.did = false; audio.sfx('superGo');
      return;
    }
    const d = MOVES.desperation;
    if (R.canDesperate(g.team[g.active].hp, d.cost)) {
      g.team = R.damageMember(g.team, g.active, d.cost);
      p.state = 'desp'; p.t = 0; p.did = false; audio.sfx('superGo');
      fx.text(p.x, p.y - 220, `-${d.cost} VIE`, '#ff6a5a');
      return;
    }
    audio.sfx('deny');
    fx.text(p.x, p.y - 220, 'TROP FAIBLE', '#cfc6dd');
  }

  function update(dt, inp) {
    const p = g.player, h = hero();
    p.inv = Math.max(0, p.inv - dt); p.flash = Math.max(0, p.flash - dt); p.dashCd = Math.max(0, (p.dashCd || 0) - dt);
    if (p.state !== 'walk') p.runT = 0;
    switch (p.state) {
      case 'ko':
        p.t += dt; if (p.t > PLAYER_HURT.koDelay) w.onKo(); return;
      case 'enter': {
        const m = MOVES.entrance;
        p.t += dt;
        p.z = m.height * Math.max(0, 1 - p.t / m.fall) ** 2;
        if (!p.did && p.t >= m.fall) land();
        if (p.t >= m.fall + m.squash + m.recover) { p.state = 'idle'; if (!p.forced) p.inv = RELAY.inv; }
        return;
      }
      case 'hurt':
        p.t -= dt; p.x += p.vx * dt; p.vx *= Math.pow(0.02, dt);
        if (p.t <= 0) p.state = 'idle';
        return;
      case 'held': // chope : on se dégage en tapant
        p.t += dt;
        if (p.buf) { p.buf = null; p.mash++; p.x += rng.chance(0.5) ? -2 : 2; audio.sfx('mash', 1 + 0.08 * p.mash); }
        if (p.mash >= GRAB.mash) { fx.word(p.x, p.y - 220, 'LIBRE !', hero().color); release(true); audio.sfx('free'); }
        else if (p.t >= GRAB.hold) { const dmg = Math.round((p.grabber?.dmg || 10) * GRAB.mult); release(false); w.hurtPlayer(dmg, p.grabDir || 1); } // compte comme un coup reçu
        return;
      case 'atk': {
        const m = p.move;
        p.t += dt;
        if (!p.did && p.t >= m.startup) {
          p.did = true; p.x += p.dir * m.advance;
          const fin = m === MOVES.finisher;
          const n = strike({ reach: m.reach, depth: m.depth, dmg: R.hitDamage(h.power, m.mult), power: fin ? 2 : 1,
            knock: m.knock, push: m.push, stun: m.stun, gain: m.gain });
          if (n) {
            p.lastHit = g.clock; g.hitstop = Math.max(g.hitstop, m.hitstop); g.shake = Math.max(g.shake, fin ? 7 : 3);
            audio.sfx(m.sfx);
            if (fin) fx.word(p.x + p.dir * 90, p.y - 200, m.word);
          }
        }
        if (p.t < m.total) return;
        p.state = 'idle';
        break;
      }
      case 'dash': {
        const m = MOVES.dash, v = (h.speed * m.distK) / m.startup;
        p.t += dt;
        if (p.t < m.startup) { p.x += p.dir * v * dt; clamp(); p.step += v * dt; }
        if (!p.did && p.t >= m.startup) {
          p.did = true;
          const n = strike({ reach: m.reach, depth: m.depth, dmg: R.hitDamage(h.power, m.mult), power: m.power, knock: m.knock, push: m.push, gain: m.gain });
          if (n) { if (g.did) g.did.lance++; p.lastHit = g.clock; g.hitstop = Math.max(g.hitstop, m.hitstop); g.shake = Math.max(g.shake, 7); audio.sfx('dashOk'); audio.stinger(`verbe:${h.id}`); fx.word(p.x + p.dir * 90, 150, m.word, h.color); }
          else audio.sfx('dashMiss');
        }
        if (p.t < m.total) return;
        p.state = 'idle'; p.dashCd = m.cooldown;
        break;
      }
      case 'super': {
        const m = MOVES.super, s = h.sup;
        p.t += dt;
        if (!p.did && p.t >= m.startup) {
          p.did = true;
          strike({ reach: s.range, depth: s.depth, both: s.both, dmg: s.dmg, power: 3, knock: s.knock ?? m.knock, gain: 0 });
          g.hitstop = Math.max(g.hitstop, m.hitstop); g.shake = 14; audio.sfx(`superHit:${h.id}`);
          fx.ring(p.x + (s.both ? 0 : p.dir * s.range * 0.5), p.y - 20, h.color, s.range);
          fx.word(p.x + (s.both ? 0 : p.dir * s.range * 0.45), p.y - 215, h.word, h.color);
        }
        if (p.t < m.total) return;
        p.state = 'idle'; p.inv = Math.max(p.inv, m.recoverInv);
        break;
      }
      case 'desp': {
        const m = MOVES.desperation;
        p.t += dt;
        if (!p.did && p.t >= m.startup) {
          p.did = true;
          strike({ reach: m.radius, depth: m.depth, both: true, dmg: m.dmg, power: 3, knock: m.knock, gain: 0 });
          g.hitstop = Math.max(g.hitstop, m.hitstop); g.shake = 9; audio.sfx('heavy');
          fx.ring(p.x, p.y, '#ff6a5a', m.radius); fx.word(p.x, p.y - 220, m.word, '#ff6a5a');
        }
        if (p.t < m.total) return;
        p.state = 'idle'; p.inv = Math.max(p.inv, m.recoverInv);
        break;
      }
      default: break;
    }

    if (p.buf) {
      const b = p.buf; p.buf = null;
      if (b === 'l') tryLong(); else if (b === 'd') startDash(inp); else startAttack(b);
      if (p.state !== 'idle') return;
    }
    const dx = inp.axisX(), dy = inp.axisY();
    if (dx || dy) {
      const n = Math.hypot(dx, dy), ox = p.x, oy = p.y;
      p.runT = dx && dx === p.dir ? (p.runT || 0) + dt : 0; // élan armé : la direction du regard tenue sans interruption
      if (dx) p.dir = dx;
      p.x += (dx / n) * h.speed * dt; p.y += (dy / n) * h.speed * PLAYER.depthSpeed * dt;
      clamp();
      p.step += Math.hypot(p.x - ox, (p.y - oy) * 1.5);
      p.state = 'walk';
    } else { p.state = 'idle'; p.runT = 0; }
  }

  /** L'élan démarre (si la recharge le permet), sinon le poing part normalement. */
  function startDash(inp) {
    const p = g.player, m = MOVES.dash;
    if (p.dashCd > 0) { startAttack(p.tA1 >= p.tA2 ? 'j' : 'k'); return; }
    const dx = inp.axisX(); if (dx) p.dir = dx;
    Object.assign(p, { state: 'dash', t: 0, did: false, chain: 0, runT: 0 });
    p.inv = Math.max(p.inv, m.inv[1]); audio.sfx('dash');
  }

  function clamp() {
    const p = g.player, edge = TUNE.edge;
    p.x = R.clamp(p.x, g.cam + edge, Math.min(g.cam + VIEW.w - edge, g.stageEnd() - edge));
    p.y = R.clamp(p.y, FLOOR.top, FLOOR.bottom);
  }

  return { spawn, update, buffer, hurt, enter, clamp, strike, grab, release };
}
