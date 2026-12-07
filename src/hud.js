// ATH arcade (TR1-D10) : portrait, vie biseautée avec segment retard, jauge super couleur héros, équipe, relais, score.
import { VIEW, HEROES, STAGES } from './config.js';
import { MOVES, RELAY } from './moves.js';
import * as R from './rules.js';
import { text, bevelBar, fit, sprite, BODY, DISPLAY } from './draw.js';
import { C, SCRIM, TYPE, CALAGE, motion, blink, isReduced } from './tokens.js';
import { drawLesson } from './lecon.js';

const lag = { who: -1, shown: 1, hold: 0, last: 0 };
let grad = null;

function lagFor(g, f) {
  const dt = Math.min(0.1, g.time - lag.last); lag.last = g.time;
  if (lag.who !== g.active) { lag.who = g.active; lag.shown = f; lag.hold = 0; }
  if (f >= lag.shown) { lag.shown = f; lag.hold = 0.4; } else if ((lag.hold -= dt) <= 0) lag.shown = Math.max(f, lag.shown - dt * 0.6);
  return lag.shown;
}

function face(ctx, A, id, x, y, size, color, ko) {
  ctx.fillStyle = C.ink; ctx.fillRect(x - 3, y - 3, size + 6, size + 6);
  ctx.fillStyle = ko ? C.surface[2] : color; ctx.fillRect(x, y, size, size);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, size, size); ctx.clip();
  if (ko) ctx.globalAlpha = 0.3;
  fit(ctx, A, 'faces', id, x, y, size, size); ctx.restore();
  if (ko) { ctx.strokeStyle = C.danger; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 4, y + 4); ctx.lineTo(x + size - 4, y + size - 4); ctx.moveTo(x + size - 4, y + 4); ctx.lineTo(x + 4, y + size - 4); ctx.stroke(); }
}

export function drawHud(ctx, A, g) {
  const h = g.hero(), m = g.team[g.active], f = m.hp / m.max;
  if (!grad) { grad = ctx.createLinearGradient(0, 0, 0, 104); grad.addColorStop(0, SCRIM.hud); grad.addColorStop(1, SCRIM.hud0); }
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.w, 104);

  // héros actif ; au toucher, le portrait est le bouton pause (S2-T2 J7) : pastille ❚❚ dans son coin, zone 86×86
  face(ctx, A, h.id, 14, 12, 74, h.color, false);
  if (g.touch) {
    ctx.fillStyle = C.ink; ctx.fillRect(11, 67, 22, 22); ctx.fillStyle = C.text.hi; ctx.fillRect(15, 71, 5, 14); ctx.fillRect(23, 71, 5, 14);
    g.regions.push({ x: 8, y: 6, w: 86, h: 86, act: 'key', key: 'pause' });
  }
  text(ctx, h.name.toUpperCase(), 100, 40, { size: 32, color: h.color, stroke: C.ink, sw: 5 });
  bevelBar(ctx, 100, 48, 250, 18, f, f > 0.3 ? C.life : C.danger, lagFor(g, f), f > 0.3 ? C.danger : C.text.hi);
  const ready = g.sup >= MOVES.super.cost;
  if (ready) { ctx.save(); ctx.strokeStyle = C.text.hi; ctx.lineWidth = 3; ctx.strokeRect(96, 70, 190, 19); ctx.restore(); ctx.save(); } // jauge pleine : contour dur, pas de flou (S2-T5 J8)
  bevelBar(ctx, 100, 74, 180, 11, g.sup / 100, ready ? h.color : C.text.off);
  if (ready) ctx.restore();
  ctx.fillStyle = C.ink; ctx.fillRect(100 + 90 + 3, 72, 3, 15);
  text(ctx, ready ? 'SUPER !' : 'SUPER', 292, 88, { size: 22, color: ready && blink(g.time, 2.5) ? C.text.hi : ready ? h.color : C.text.off, stroke: C.ink, sw: 3 });

  // équipe : visages, vie du banc, numéro (clavier)
  g.team.forEach((t, i) => {
    const on = i === g.active, size = on ? 42 : 34, x = 372 + i * 42 + (on ? -4 : 0), y = on ? 10 : 14;
    face(ctx, A, HEROES[i].id, x, y, size, HEROES[i].color, t.hp <= 0);
    if (on) { ctx.strokeStyle = C.text.hi; ctx.lineWidth = 2; ctx.strokeRect(x - 3, y - 3, size + 6, size + 6); }
    ctx.fillStyle = C.ink; ctx.fillRect(372 + i * 42 - 1, 61, 36, 7);
    ctx.fillStyle = t.hp / t.max > 0.3 ? C.life : C.danger; ctx.fillRect(372 + i * 42, 62, 34 * R.clamp(t.hp / t.max, 0, 1), 5);
    if (!g.touch) text(ctx, String(i + 1), 372 + i * 42 + 17, 86, { font: BODY(TYPE.body.s), color: C.text.mid, align: 'center' });
  });

  // relais : recharge de l'entrée en scène
  const cx = 700, cy = 38, rdy = g.relayCd <= 0;
  ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(cx, cy, 21, 0, 7); ctx.fill();
  ctx.fillStyle = rdy ? h.color : C.surface[3]; ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - g.relayCd / RELAY.cooldown)); ctx.closePath(); ctx.fill();
  text(ctx, '⇄', cx, cy + 9, { font: BODY(TYPE.body.m), color: rdy ? C.ink : C.text.mid, align: 'center' });
  text(ctx, rdy ? 'ENTRÉE PRÊTE' : 'RELAIS', cx, 82, { font: BODY(TYPE.body.s), color: rdy ? C.text.hi : C.text.off, align: 'center' });

  // score
  text(ctx, String(g.score).padStart(6, '0'), VIEW.w - 14, 44, { font: DISPLAY(40), color: C.accent, stroke: C.ink, sw: 5, align: 'right' });
  const credits = Number.isFinite(g.credits) ? ` · CRÉDITS ${g.credits}` : '';
  text(ctx, `${g.diff.name}${credits} · RECORD ${String(Math.max(g.hi, g.score)).padStart(6, '0')}`, VIEW.w - 14, 67, { font: BODY(TYPE.body.s), color: C.text.mid, align: 'right' });
  const st = STAGES[g.stage];
  text(ctx, `${st.name.toUpperCase()} · ZONE ${Math.min(g.seg + 1, st.segments.length)}/${st.segments.length}`, VIEW.w - 14, 92, { font: BODY(TYPE.body.s), color: C.text.off, align: 'right' });

  // combo
  if (g.combo > 1) {
    const z = 1 + Math.max(0, g.comboT - 2) * 2;
    ctx.save(); ctx.translate(VIEW.w - 30, 150); ctx.scale(z, z); ctx.rotate(-0.08);
    text(ctx, `${g.combo} COUPS`, 0, 0, { size: 40, color: C.accentHi, stroke: C.dangerDeep, sw: 7, align: 'right' });
    text(ctx, `×${R.comboBonus(g.combo, g.relayBonus).toFixed(1).replace('.', ',')}`, 0, 26, { size: 24, color: g.relayBonus ? h.color : C.text.hi, stroke: C.ink, sw: 4, align: 'right' });
    ctx.restore();
  }
  // boss
  const boss = g.enemies.find((e) => e.boss);
  if (boss) {
    text(ctx, boss.name.toUpperCase(), 180, 122, { size: 26, color: C.dangerText, stroke: C.ink, sw: 4 });
    const flash = motion().phaseBlink && boss.phaseFlash > 0 && Math.floor(boss.phaseFlash * 4) % 2 === 0;
    bevelBar(ctx, 180, 128, 600, 14, boss.hp / boss.max, flash ? C.text.hi : C.danger);
    if (boss.phase2) { // phase 2 visible : barre striée cerclée de blanc + étiquette (spec BOSS_PHASE)
      ctx.save(); ctx.beginPath(); ctx.rect(180, 128, 600 * boss.hp / boss.max, 14); ctx.clip();
      ctx.strokeStyle = SCRIM.ink35; ctx.lineWidth = 6;
      const off = motion().stripes ? (g.time * 60) % 16 : 0;
      for (let x = 160 - off; x < 800; x += 16) { ctx.beginPath(); ctx.moveTo(x, 142); ctx.lineTo(x + 14, 128); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = C.text.hi; ctx.lineWidth = 2; ctx.strokeRect(178, 126, 610, 18);
      text(ctx, 'PHASE 2', 792, 142, { size: 22, color: C.accentHi, stroke: C.ink, sw: 4 });
    }
  }
  if (g.lesson && !g.bossCard) drawLesson(ctx, g, { text, C, SCRIM, DISPLAY, reduced: isReduced(),
    face: (c, i, x, y, sz) => fit(c, A, 'faces', HEROES[i].id, x, y, sz, sz) }); // cartouche y 106-154, hors de la bande de combat
  if (g.bossCard) drawBossCard(ctx, A, g, g.bossCard);
  if (g.go > 0 && (isReduced() || blink(g.time, 2))) { // GO ! fixe en effets réduits
    ctx.save(); ctx.translate(VIEW.w - 150, 240);
    text(ctx, 'GO !', 0, 0, { size: 64, color: C.accentHi, stroke: C.dangerDeep, sw: 9 });
    ctx.fillStyle = C.accentHi; ctx.strokeStyle = C.dangerDeep; ctx.lineWidth = 5; ctx.beginPath();
    ctx.moveTo(10, 16); ctx.lineTo(80, 16); ctx.lineTo(80, 4); ctx.lineTo(112, 28); ctx.lineTo(80, 52); ctx.lineTo(80, 40); ctx.lineTo(10, 40); ctx.closePath();
    ctx.stroke(); ctx.fill(); ctx.restore();
  }
}

// Carte d'entrée du boss à la plaque d'encre calée (S2-T5 J8, design-a) : aplats francs, plus de dégradé ni de trame.
const INK = C.ink, PAPER = C.paper;
const WARN = { tripleRush: 'TRIPLE RUÉE — CHANGE DE LIGNE !', charge: 'CHARGE ET CHOPE — TAPE POUR TE LIBÉRER !', beatWaves: 'ONDES AU RYTHME — CHANGE DE LIGNE !' };
const ease = (t) => 1 - (1 - t) ** 3;
const poly = (ctx, pts, dx = 0, dy = 0) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + dx, y + dy) : ctx.moveTo(x + dx, y + dy))); ctx.closePath(); };
/** encre() du module d’impression, recopiée à l'identique (8 lignes) : plaque pleine décalée, puis aplat. */
function encre(ctx, pts, fill, k = 1, e = 4) {
  ctx.lineJoin = 'miter'; poly(ctx, pts, CALAGE.dx * k, CALAGE.dy * k);
  ctx.fillStyle = ctx.strokeStyle = INK; ctx.lineWidth = e * 2; ctx.stroke(); ctx.fill();
  poly(ctx, pts); ctx.fillStyle = fill; ctx.fill();
}
/** Grand nom : plaque calée pleine, contour, ton direct (même recette que titre() du module d’impression). */
function nom(ctx, s, size, color) {
  const k = Math.min(1, size / 96) * 1.4, dx = CALAGE.dx * k, dy = CALAGE.dy * k;
  ctx.font = DISPLAY(size); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2 * Math.hypot(dx, dy) + 4, size * 0.1); ctx.strokeStyle = ctx.fillStyle = INK;
  ctx.strokeText(s, dx, dy); ctx.fillText(s, dx, dy);
  ctx.lineWidth = Math.max(3, size * 0.06); ctx.strokeText(s, 0, 0);
  ctx.fillStyle = color; ctx.fillText(s, 0, 0);
}

function drawBossCard(ctx, A, g, c) {
  const reduced = !motion().ease;
  const inT = reduced ? 1 : ease(Math.min(1, c.t / 0.2)), out = Math.max(0, (c.t - (c.total - 0.18)) / 0.18);
  ctx.save(); ctx.globalAlpha = 1 - out;
  ctx.fillStyle = SCRIM.dim; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // 1. le bandeau, venu de gauche : plaque calée + aplat nuit
  ctx.save(); ctx.translate((1 - inT) * -960, 0);
  encre(ctx, [[-20, 190], [980, 170], [980, 370], [-20, 390]], C.surface[2], 1.6, 3);
  for (const [y, dir] of [[176, 1], [376, -1]]) {
    ctx.save(); ctx.beginPath(); ctx.rect(0, y, VIEW.w, 14); ctx.clip();
    ctx.fillStyle = INK; ctx.fillRect(0, y, VIEW.w, 14); ctx.fillStyle = C.danger;
    const off = motion().stripes ? (g.time * 120 * dir) % 48 : 0;
    for (let x = -48 + off; x < VIEW.w + 48; x += 48) { poly(ctx, [[x, y + 14], [x + 24, y + 14], [x + 38, y], [x + 14, y]]); ctx.fill(); }
    ctx.restore();
  }
  ctx.restore();
  // 2. le panneau du buste, venu de droite : plaque calée, deux aplats (sang / rouge) coupés net, buste encré
  ctx.save(); ctx.translate((1 - inT) * 420, 0);
  const panel = [[560, 120], [960, 100], [960, 440], [500, 460]];
  encre(ctx, panel, C.dangerDeep, 1.8, 3);
  ctx.save(); poly(ctx, panel); ctx.clip();
  poly(ctx, [[700, 100], [960, 100], [960, 440], [560, 460]]); ctx.fillStyle = C.danger; ctx.fill(); // second ton, bord franc
  sprite(ctx, A, c.type, 'prep', 770, 700, 1.6 * 196 / 360 * 1.5, true, { ink: { color: INK, px: 5 } });
  ctx.restore();
  ctx.restore();
  // 3. les mots : étiquette au-dessus du nom, nom calé, consigne sur un bandeau papier
  text(ctx, `BOSS · ${c.stage.toUpperCase()}`, 60, 222, { font: BODY(24), color: C.dangerText });
  ctx.save(); ctx.translate(56, 316); ctx.rotate(-0.04); nom(ctx, c.name.toUpperCase(), 92, C.danger); ctx.restore();
  const w = WARN[c.sig] || '';
  if (w) {
    ctx.font = BODY(22); const tw = ctx.measureText('ATTENTION : ' + w).width + 28;
    encre(ctx, [[50, 334], [60 + tw, 334], [54 + tw, 364], [44, 364]], PAPER, 0.8, 2);
    text(ctx, 'ATTENTION : ' + w, 62, 357, { font: BODY(22), color: INK });
  }
  ctx.restore();
}
