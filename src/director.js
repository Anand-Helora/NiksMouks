// Déroulement d'un niveau : caméra, zones verrouillées, vagues d'ennemis, bonus au sol.
import { VIEW } from './config.js';
import { ARCADE } from './moves.js';

/** w = { g, audio, rng, fx, enemies, onBoss(), onStageClear() } */
export function createDirector(w) {
  const { g, fx, audio } = w;
  const stage = () => g.stageDef();

  function spawnWave() {
    const wave = stage().segments[g.seg].waves[g.wave];
    g.queue = wave.map((key, i) => ({ key, delay: 0.4 + i * 0.7, side: (i + g.wave) % 2 ? -1 : 1 }));
    g.waveHits = g.hitsTaken;
    if (wave.includes('BOSS')) w.onBoss();
  }

  function pickups(dt) {
    const p = g.player;
    for (const k of g.pickups) {
      k.t += dt;
      if (!k.done && k.t > 0.3 && Math.abs(k.x - p.x) < 44 && Math.abs(k.y - p.y) < 26 && p.state !== 'ko') {
        k.done = true; w.heal(k.heal);
        fx.text(k.x, k.y - 60, `+${k.heal} VIE`, '#8dff9a'); audio.sfx('pickup');
      }
    }
    g.pickups = g.pickups.filter((k) => !k.done);
    for (const c of g.crates) c.flash = Math.max(0, c.flash - dt);
  }

  function update(dt) {
    const st = stage();
    for (const q of g.queue) q.delay -= dt;
    const due = g.queue.filter((q) => q.delay <= 0);
    if (due.length) {
      g.queue = g.queue.filter((q) => q.delay > 0);
      for (const q of due) g.enemies.push(w.enemies.make(q.key, g.cam < 10 ? 1 : q.side, st, g.stage));
    }
    g.enemies = g.enemies.filter((e) => e.state !== 'dead');
    pickups(dt);
    if (!g.locked) {
      const seg = st.segments[g.seg];
      if (seg && g.cam >= seg.x - 1) { g.locked = true; g.wave = 0; g.go = 0; spawnWave(); }
    } else if (!g.enemies.length && !g.queue.length) {
      if (g.hitsTaken === g.waveHits) { g.score += ARCADE.perfect; fx.word(g.player.x, g.player.y - 240, `PARFAIT ! +${ARCADE.perfect}`, '#8dff9a'); audio.stinger('record'); }
      g.wave++;
      if (g.wave < st.segments[g.seg].waves.length) spawnWave();
      else {
        g.locked = false; g.seg++;
        if (g.seg >= st.segments.length) { w.onStageClear(); return; }
        g.go = 4; audio.stinger('go');
      }
    }
    if (!g.locked && g.seg < st.segments.length) {
      const target = Math.max(g.cam, Math.min(g.player.x - 400, st.segments[g.seg].x));
      g.cam += (target - g.cam) * Math.min(1, dt * 6);
      if (st.segments[g.seg].x - g.cam < 1.5) g.cam = st.segments[g.seg].x;
    }
  }

  return { update };
}

export const stageEndOf = (stageDef) => stageDef.segments[stageDef.segments.length - 1].x + VIEW.w;
