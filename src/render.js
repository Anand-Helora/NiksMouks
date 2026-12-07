// Rendu du monde en jeu : décor, acteurs triés par profondeur, ondes, effets, onomatopées.
import { VIEW, UNIT, STAGES, TUNE } from './config.js';
import { MOVES, GRAB, ENEMY_MOVES } from './moves.js';
import { C, motion, blink } from './tokens.js';
import * as R from './rules.js';
import { drawBackdrop } from './backdrops.js';
import { text, sprite, DISPLAY } from './draw.js';
import { drawHud } from './hud.js';

function shadow(ctx, x, y, r) {
  ctx.fillStyle = 'rgba(8,4,16,.38)'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.2, 0, 0, 7); ctx.fill();
}

function drawPlayer(ctx, A, g) {
  const p = g.player, h = g.hero(), s = R.depthScale(p.y), k = (TUNE.heroH * s) / UNIT, x = p.x - g.cam;
  const air = p.z || 0;
  shadow(ctx, x, p.y, 50 * s * (1 - Math.min(0.6, air / 400)));
  if (p.state === 'super' || p.state === 'desp') {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = motion().pulse ? 0.5 + 0.3 * Math.sin(g.time * 40) : 0.6;
    ctx.fillStyle = p.state === 'desp' ? '#ff6a5a' : h.color; ctx.beginPath(); ctx.ellipse(x, p.y, 90 * s, 20 * s, 0, 0, 7); ctx.fill(); ctx.restore();
  }
  const { key, flip } = R.heroFrame(R.heroPose(p), p.dir, A.atlas[h.id]);
  const o = { flash: p.flash > 0 ? (p.flash > 0.067 ? 1 : 0.5) : 0, flashColor: p.state === 'hurt' || p.state === 'ko' ? '#ff3b2f' : '#fff' };
  if (p.inv > 0 && !['super', 'enter'].includes(p.state) && blink(g.time, 8)) o.alpha = 0.55; // 8 Hz, 3 Hz en effets réduits
  let y = p.y - air;
  if (p.state === 'enter') {
    const m = MOVES.entrance;
    if (p.t < m.fall) { // traînée de chute
      ctx.save(); ctx.strokeStyle = h.color; ctx.globalAlpha = 0.6; ctx.lineWidth = 4;
      for (let i = -2; i <= 2; i++) { const y0 = Math.max(110, y - 230 * s - 140), y1 = Math.max(110, y - 230 * s - 40); if (y1 > y0) { ctx.beginPath(); ctx.moveTo(x + i * 18, y1); ctx.lineTo(x + i * 18, y0); ctx.stroke(); } }
      ctx.restore();
    } else if (p.t < m.fall + m.squash) { o.sx = 1.15; o.sy = 0.85; }
  }
  if (p.state === 'held') { o.flash = 0.12; o.flashColor = '#3fa9ff'; o.ink = { color: '#3fa9ff', px: 3 }; o.rot = motion().sway ? Math.sin(g.time * 40) * 0.05 : 0; }
  if (p.state === 'ko') { const f = Math.min(1, p.t / 0.35); o.rot = -p.dir * f * Math.PI / 2; y -= f * 26 * s; o.alpha = p.t > 0.8 ? 0.6 : 1; }
  const lunge = p.state === 'atk' && p.t < p.move.startup + 0.05 ? p.dir * 4 : 0;
  if (p.state === 'dash') { drawDash(ctx, A, g, p, h, x, y, k, o); return; }
  sprite(ctx, A, h.id, key, x + lunge, y, k, flip, o);
  if (p.state === 'held') drawGrabPrompt(ctx, g, p, x, s);
}

/**
 * L'élan (S2-T3 J5) : la pose de poing, étirée jusqu'à ×1,2 et penchée de 0,09 rad pendant la course, suivie de deux
 * fantômes BLANCS (alpha 0,38 et 0,18) espacés selon la vitesse du héros : la traînée de Choco est 1,5 fois celle de Yo.
 * Quatre drawImage au plus. Rien dans l'ATH ; « VLAN ! » s'écrit à y 150, au-dessus de la bande de combat.
 */
function drawDash(ctx, A, g, p, h, x, y, k, o) {
  const m = MOVES.dash, run = p.t < m.startup, f = Math.min(1, p.t / m.startup);
  const { key, flip } = R.heroFrame('pd', p.dir, A.atlas[h.id]);
  if (run) {
    const gap = (h.speed * m.distK) * 0.12; // ~0,12 s de course entre deux fantômes
    sprite(ctx, A, h.id, key, x - p.dir * gap * 2, y, k, flip, { ghost: '#ffffff', alpha: 0.18, sx: 1.1 });
    sprite(ctx, A, h.id, key, x - p.dir * gap, y, k, flip, { ghost: '#ffffff', alpha: 0.38, sx: 1.15 });
  }
  sprite(ctx, A, h.id, key, x, y, k, flip, { ...o, alpha: undefined, sx: run ? 1 + 0.2 * f : 1, rot: run ? p.dir * 0.09 : 0 });
}

/** Chope : consigne fixe pulsée, crans de dégagement, anneau de temps (spec GRAB_FX, TR3). */
function drawGrabPrompt(ctx, g, p, x, s) {
  const z = motion().pulse ? 1 + 0.06 * (1 + Math.sin(g.time * Math.PI * 2 * 6)) : 1.06;
  ctx.save(); ctx.translate(x, p.y + 46); ctx.scale(z, z);
  text(ctx, g.touch ? 'TAPE POING !' : 'TAPE J / K !', 0, 0, { size: 34, color: '#3fa9ff', stroke: '#12091c', sw: 7, align: 'center' });
  ctx.restore();
  const n = GRAB.mash, w = 18, gap = 22, x0 = x - ((n - 1) * gap) / 2 - w / 2;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = '#12091c'; ctx.fillRect(x0 + i * gap - 2, p.y + 56, w + 4, 16);
    ctx.fillStyle = i < p.mash ? '#fff' : '#2a3a55'; ctx.fillRect(x0 + i * gap, p.y + 58, w, 12);
  }
  const cy = Math.max(150, p.y - 230 * s), f = 1 - Math.min(1, p.t / GRAB.hold);
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,.15)'; ctx.beginPath(); ctx.arc(x, cy, 22, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#3fa9ff'; ctx.beginPath(); ctx.arc(x, cy, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); ctx.stroke();
}

function drawEnemy(ctx, A, g, e) {
  const s = R.depthScale(e.y) * e.scale, k = (TUNE.heroH * s) / UNIT, x = e.x - g.cam;
  shadow(ctx, x, e.y, 48 * s);
  if (e.boss) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = motion().pulse ? 0.35 + 0.15 * Math.sin(g.time * 6) : 0.4;
    ctx.fillStyle = '#ff3b2f'; ctx.beginPath(); ctx.ellipse(x, e.y, 76 * s, 15 * s, 0, 0, 7); ctx.fill(); ctx.restore();
  }
  const pose = R.enemyPose(e), flip = e.dir < 0;
  const o = { flash: e.flash > 0 ? (e.flash > 0.067 ? 1 : 0.5) : 0 };
  let y = e.y - e.z, dx = 0;
  const telegraph = ['prep', 'alert', 'stomp', 'beat', 'grabPrep', 'throwPrep'].includes(e.state);
  const grabby = e.state === 'grabPrep' || e.state === 'grab';
  const pulse = 0.25 + motion().telegraph * Math.sin(g.time * Math.PI * 2 * 6.67); // teint 18-32 % à 6,67 Hz ; fixe à 25 % en effets réduits
  if (telegraph) { dx = -e.dir * 7; o.flash = Math.max(o.flash, pulse); o.flashColor = grabby ? '#3fa9ff' : '#ff3a1f'; o.ink = { color: grabby ? '#3fa9ff' : '#ff2a14', px: 3 }; }
  // ARCADE (S2-T3 J4) : l'attaque engagée porte un liseré bleu info de 2 u : un poing ne la coupe plus, l'élan si
  if (e.state === 'prep' && g.diff?.commit && !e.boss && e.t < (e.cfg.windup / e.speedMul) * g.diff.commit) o.ink2 = { color: C.info, px: 5 };
  else if (e.state === 'strike') dx = e.dir * 10;
  else if (e.state === 'hurt') o.rot = -e.dir * 0.2;
  else if (e.state === 'fly') { o.rot = -e.dir * 1.15; y -= 14 * s; }
  else if (e.state === 'down') { o.rot = -e.dir * Math.PI / 2; y -= 28 * s; if (e.hp <= 0 && blink(g.time, 7)) o.alpha = 0.25; }
  else if (e.state === 'walk' && !e.moving && motion().sway) y += Math.sin(g.time * 5 + e.off) * 1.5; // attente : respiration
  if (e.armorFlash > 0) { o.flash = 0.8; o.flashColor = '#bfe8ff'; }
  if (e.fatal && g.hitstop > 0) dx += (Math.random() - 0.5) * 6;
  if (e.state === 'rush' || e.state === 'charge') {
    const c = e.state === 'charge' ? '#ff6a2a' : '#5ad1ff';
    for (let i = 3; i >= 1; i--) sprite(ctx, A, e.type, pose, x - e.dir * i * 30, y, k, flip, { alpha: 0.12 * (4 - i), flash: 1, flashColor: c });
  }
  if (e.state === 'grab') { o.flash = 0.12; o.flashColor = '#3fa9ff'; o.ink = { color: '#3fa9ff', px: 3 }; }
  sprite(ctx, A, e.type, pose, x + dx, y, k, flip, o);
  const raw = e.y - TUNE.heroH * s - 10, top = Math.max(e.boss ? 196 : 124, raw); // sous la barre du boss (TR3)
  const markX = e.boss && raw < 196 ? x - e.dir * 64 : x;
  if (telegraph) {
    const big = e.state !== 'prep';
    text(ctx, big ? '!!' : '!', markX, top, { size: big ? 44 : 38, color: grabby ? '#3fa9ff' : '#ff4a2a', stroke: '#000', sw: 6, align: 'center' });
    if (e.state === 'alert') { // lignes de vitesse : la ruée arrive
      ctx.strokeStyle = 'rgba(90,209,255,.7)'; ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) { const yy = e.y - 40 - i * 30 * s; ctx.beginPath(); ctx.moveTo(x - e.dir * 30, yy); ctx.lineTo(x - e.dir * (90 + i * 12), yy); ctx.stroke(); }
    }
  }
  if (e.state === 'tired') { // étourdi : étoiles qui tournent
    for (let i = 0; i < 3; i++) { const a = g.time * 6 + (i * Math.PI * 2) / 3; text(ctx, '★', x + Math.cos(a) * 22, top + 20 + Math.sin(a) * 6, { size: 18, color: '#ffe36e', stroke: '#000', sw: 3, align: 'center' }); }
  }
  if (!e.boss && e.hp > 0 && e.hp < e.max && e.state !== 'down' && !telegraph) {
    ctx.fillStyle = '#000'; ctx.fillRect(x - 30, top + 4, 60, 8); ctx.fillStyle = '#ffcf5a'; ctx.fillRect(x - 28, top + 6, 56 * e.hp / e.max, 4);
  }
}

function drawWave(ctx, g, w) {
  const x = w.x - g.cam, s = R.depthScale(w.y), a = Math.min(1, w.life * 2);
  ctx.save(); ctx.globalAlpha = a; ctx.lineWidth = 5; ctx.strokeStyle = w.big ? '#ff3b2f' : '#ff4fd8';
  for (let i = 0; i < 3; i++) {
    const r = (18 + i * 14 + (g.time * 120) % 14) * s;
    ctx.beginPath(); ctx.ellipse(x, w.y, r * 0.6, r * 0.9, 0, w.dir > 0 ? -1.2 : Math.PI - 1.2, w.dir > 0 ? 1.2 : Math.PI + 1.2); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,79,216,.25)'; ctx.beginPath(); ctx.ellipse(x, w.y, 36 * s, 8 * s, 0, 0, 7); ctx.fill();
  ctx.restore();
}

/** Canette lancée (S2-T1 J3) : vert acide cerné d'encre, ×1,5 ; un anneau blanc l'entoure dès qu'un poing peut la renvoyer. */
function drawShot(ctx, g, s) {
  const k = R.depthScale(s.y) * 1.5, x = s.x - g.cam, y = s.y - 104 * R.depthScale(s.y), th = ENEMY_MOVES.throw;
  shadow(ctx, x, s.y, 12 * k);
  ctx.strokeStyle = s.back ? 'rgba(255,255,255,.75)' : 'rgba(182,255,58,.55)'; ctx.lineWidth = 3;
  for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(x - s.dir * (16 + i * 12), y - 8 + i * 4); ctx.lineTo(x - s.dir * (30 + i * 14), y - 8 + i * 4); ctx.stroke(); }
  ctx.save(); ctx.translate(x, y); ctx.rotate(s.spin * s.dir); ctx.scale(k, k);
  ctx.fillStyle = C.ink; ctx.fillRect(-9, -15, 18, 30);
  ctx.fillStyle = s.back ? '#ffffff' : '#b6ff3a'; ctx.fillRect(-6.5, -12.5, 13, 25);
  ctx.fillStyle = '#d9dde6'; ctx.fillRect(-6.5, -12.5, 13, 4); ctx.fillRect(-6.5, 8.5, 13, 4);
  ctx.fillStyle = C.ink; ctx.fillRect(-6.5, -2, 13, 3);
  ctx.restore();
  const p = g.player;
  if (!s.back && Math.abs(s.x - p.x) < th.cue && Math.abs(s.y - p.y) < th.lane + 14 && Math.sign(p.x - s.x) === s.dir) {
    ctx.strokeStyle = C.ink; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x, y, 22, 0, 6.3); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 22, 0, 6.3); ctx.stroke();
  }
}

/** Ligne de couloir en pointillé pendant l'élan du lanceur : on lit d'où part la canette avant qu'elle parte (S2-T1 J3). */
function drawThrowLane(ctx, g, e) {
  const y = e.y - 104 * R.depthScale(e.y), x0 = e.x - g.cam + e.dir * 40, x1 = e.dir > 0 ? VIEW.w : 0;
  const m = motion(); ctx.save(); ctx.globalAlpha = m.reduced ? 0.8 : 0.55 + 0.35 * Math.sin(g.time * 30); ctx.setLineDash([14, 10]); ctx.lineDashOffset = m.stripes ? -g.time * 120 * e.dir : 0;
  ctx.strokeStyle = C.ink; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
  ctx.strokeStyle = '#b6ff3a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
  ctx.restore();
}

function drawCrate(ctx, g, c) {
  if (c.hp <= 0) return;
  const s = R.depthScale(c.y), w = 66 * s, h = 58 * s, x = c.x - g.cam - w / 2, y = c.y - h;
  shadow(ctx, c.x - g.cam, c.y, 44 * s);
  ctx.fillStyle = c.flash > 0 ? '#f4d9a8' : c.hp === 1 ? '#8d6238' : '#a8743f'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = 4 * s; ctx.strokeRect(x, y, w, h);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.moveTo(x + w, y); ctx.lineTo(x, y + h); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(x, y, w, 5 * s);
}

function drawPickup(ctx, g, k) {
  const s = R.depthScale(k.y), x = k.x - g.cam, y = k.y - 8 - (motion().sway ? Math.abs(Math.sin(g.time * 4)) * 8 : 4);
  shadow(ctx, x, k.y, 20 * s);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(255,230,120,.3)'; ctx.beginPath(); ctx.arc(0, -22, 30, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd24a'; ctx.strokeStyle = '#a86a12'; ctx.lineWidth = 1.5;
  [-12, -6, 0, 6, 12].forEach((d, i) => { ctx.save(); ctx.translate(d, -26); ctx.rotate(d * 0.03); ctx.fillRect(-3, -18 - (i % 2) * 6, 6, 24); ctx.strokeRect(-3, -18 - (i % 2) * 6, 6, 24); ctx.restore(); });
  ctx.fillStyle = '#e2392f'; ctx.beginPath(); ctx.moveTo(-17, -30); ctx.lineTo(17, -30); ctx.lineTo(6, 0); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(-10, -22, 20, 5);
  ctx.restore();
}

function star(ctx, x, y, r1, r2, n, rot) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) { const r = i % 2 ? r2 : r1, t = rot + (i / (n * 2)) * Math.PI * 2; ctx.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r); }
  ctx.closePath();
}

function drawFx(ctx, g) {
  for (const f of g.fx) {
    const a = f.life / f.max, x = f.x - g.cam;
    if (f.kind === 'dot') { ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = f.color; ctx.fillRect(x - f.size / 2, f.y - f.size / 2, f.size, f.size); }
    else if (f.kind === 'dust') { ctx.globalAlpha = Math.max(0, a) * 0.5; ctx.fillStyle = '#d8ccbc'; ctx.beginPath(); ctx.arc(x, f.y, f.size, 0, 7); ctx.fill(); }
    else if (f.kind === 'burst') { // éclat encré en 3 images de 40 ms
      const frame = Math.min(2, Math.floor((f.max - f.life) / 0.04));
      ctx.globalAlpha = 1; ctx.lineJoin = 'round';
      if (frame < 2) {
        const r = f.size * (frame ? 1.15 : 0.9);
        star(ctx, x, f.y, r, r * 0.42, 8, f.rot); ctx.fillStyle = frame ? f.color : '#fff'; ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = '#12091c'; ctx.stroke();
      } else {
        ctx.strokeStyle = f.color; ctx.lineWidth = 3;
        for (let i = 0; i < 8; i++) { const t = f.rot + (i / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(t) * f.size, f.y + Math.sin(t) * f.size); ctx.lineTo(x + Math.cos(t) * f.size * 1.6, f.y + Math.sin(t) * f.size * 1.6); ctx.stroke(); }
      }
    } else if (f.kind === 'ring') {
      ctx.globalAlpha = Math.max(0, a); ctx.strokeStyle = f.color; ctx.lineWidth = 10 * a + 2;
      ctx.beginPath(); ctx.ellipse(x, f.y, f.size * (1.1 - a), f.size * (1.1 - a) * 0.28, 0, 0, 7); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  for (const t of g.texts) {
    const x = t.x - g.cam;
    if (t.word) {
      const age = t.max - t.life, z = age < 0.08 ? 1.4 - age * 5 : 1;
      ctx.save(); ctx.globalAlpha = Math.min(1, t.life * 4); ctx.translate(x, t.y); ctx.rotate(t.rot); ctx.scale(z, z);
      text(ctx, t.txt, 0, 0, { font: DISPLAY(52), color: t.color, stroke: '#12091c', sw: 9, align: 'center' });
      ctx.restore();
    } else {
      ctx.globalAlpha = Math.min(1, t.life * 3);
      text(ctx, t.txt, x, t.y, { size: 24, color: t.color, stroke: '#12091c', align: 'center' });
    }
  }
  ctx.globalAlpha = 1;
}

export function drawWorld(ctx, A, g) {
  ctx.save();
  const sh = g.shake * motion().shake; // effets réduits : caméra immobile, l'impact reste dit par le gel, le son et le mot
  if (sh > 0 && g.mode === 'play') ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
  drawBackdrop(ctx, STAGES[g.stage].theme, g.cam, g.time);
  for (const w of g.waves) drawWave(ctx, g, w);
  const items = [
    ...g.crates.map((c) => ({ y: c.y, draw: () => drawCrate(ctx, g, c) })),
    ...g.pickups.map((k) => ({ y: k.y, draw: () => drawPickup(ctx, g, k) })),
    ...g.shots.map((s) => ({ y: s.y, draw: () => drawShot(ctx, g, s) })),
    ...g.enemies.filter((e) => e.state === 'throwPrep').map((e) => ({ y: e.y - 1, draw: () => drawThrowLane(ctx, g, e) })),
    ...g.enemies.map((e) => ({ y: e.y, draw: () => drawEnemy(ctx, A, g, e) })),
    { y: g.player.y + 0.5, draw: () => drawPlayer(ctx, A, g) },
  ].sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();
  drawFx(ctx, g);
  ctx.restore();
  if (g.hurtFlash > 0) { // bords rouges quand le héros encaisse
    const hu = motion().hurt; ctx.save(); ctx.globalAlpha = Math.min(1, g.hurtFlash * hu.alpha); ctx.strokeStyle = '#ff2a1a'; ctx.lineWidth = hu.width; ctx.strokeRect(0, 0, VIEW.w, VIEW.h); ctx.restore();
  }
  drawHud(ctx, A, g);
}
