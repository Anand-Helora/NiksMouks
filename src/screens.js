// Écrans hors combat, tous imprimés par le même procédé : la plaque d'encre calée (print.js, S2-T2).
// Fins, continuer, initiales, sélection, titre et carte d'étape : feuilles opaques (le jeu disparaît).
// Pause et relais : voile à 88 % sur le jeu figé, titres et cartes imprimés.
import { VIEW, HEROES, STAGES, MODES } from './config.js';
import { MOVES } from './moves.js';
import * as R from './rules.js';
import { C, motion, blink } from './tokens.js';
import { text } from './draw.js';
import { drawWorld } from './render.js';
import { carnetSig } from './carnet.js'; // S2-T5 J9
import {
  INK, PAPER, PAPER_OFF, SPOT, MARGE as M, DISPLAY, BODY, feuille, encre, bandeau, titre, tampon, spriteImprime,
  portraitImprime, visage, voile, poly, rectPts, txt, calque,
} from './print.js';

const W = VIEW.w, H = VIEW.h;
const region = (g, x, y, w, h, act, extra = {}) => g.regions.push({ x, y, w, h, act, ...extra });
const six = (n) => String(n).padStart(6, '0');
/** Signature de l'équipe (vie et K.-O.) pour les clés de cache. */
const teamKey = (g) => g.team.map((m) => Math.ceil(m.hp)).join(',');
const invite = (g) => (motion().pulse && blink(g.time, 0.6) ? 0.55 : 1); // LA seule invite de l'écran : clignote à 0,6 Hz, fixe en effets réduits (S2-T5 J2)

/** Bouton imprimé : plaque d'encre calée, aplat, libellé. Place fixe : l'action principale à droite (690/700, 440-444), au pouce. */
function button(ctx, g, label, x, y, w, h, act, extra, fill = C.accent, color = INK) {
  encre(ctx, rectPts(x, y, w, h), fill, { e: 3 });
  ctx.font = DISPLAY(Math.round(h * 0.5)); let size = Math.round(h * 0.5);
  while (size > 18 && ctx.measureText(label).width > w - 20) { size -= 2; ctx.font = DISPLAY(size); }
  txt(ctx, label, x + w / 2, y + h / 2 + size * 0.36, DISPLAY(size), color, 'center');
  region(g, x, y, w, h, act, extra);
}
const PRIMARY = { x: 690, y: 444, w: 240, h: 72 };   // REJOUER, JOUER !, CONTINUER, VALIDER…
const SECOND = { x: 30, y: 444, w: 240, h: 72 };     // TITRE, MENU…

// ─────────────── TITRE ───────────────
function drawTitle(ctx, A, g) {
  calque(ctx, g, `title|${g.modeKey}|${g.hi}|${g.touch}`, (c) => paintTitle(c, A, g));
  ctx.globalAlpha = invite(g); txt(ctx, g.touch ? 'TOUCHE UN MODE' : '← → · ENTRÉE', 778, 505, DISPLAY(28), SPOT.jaune, 'center'); ctx.globalAlpha = 1;
}
function paintTitle(ctx, A, g) {
  const SOL = 462;
  feuille(ctx, { spot: SPOT.jaune, sun: { cx: 480, cy: 330, color: SPOT.miel }, trame: { color: SPOT.orange, y0: 236, y1: 470 }, gamme: [SPOT.jaune, SPOT.orange, SPOT.rouge] });
  const order = HEROES.map((_, i) => i), last = order.pop(); order.splice(3, 0, last); // la dernière venue au centre
  [0, 6, 1, 5, 2, 4, 3].forEach((j) => { // des bords vers le centre : le centre passe devant
    const h = HEROES[order[j]], d = Math.abs(j - 3), k = 0.62 - 0.04 * d, x = 480 + (j - 3) * 124;
    const { key, flip } = R.heroFrame('garde', j <= 3 ? 1 : -1, A.atlas[h.id]);
    spriteImprime(ctx, A, h.id, key, x, SOL, k, flip);
  });
  ctx.fillStyle = INK; ctx.fillRect(M, SOL, W - 2 * M, H - M - SOL);
  titre(ctx, 'NIXMOUKS', 484, 166, 168, { color: SPOT.rouge, align: 'center', rot: -0.045, skew: -0.14, reserve: true, k: 1.6 });
  ctx.save(); ctx.translate(480, 206); ctx.rotate(-0.045); bandeau(ctx, -196, -20, 392, 38); txt(ctx, 'BASTON SUR LE QUAI OUEST', 4, 10, DISPLAY(30), PAPER, 'center'); ctx.restore();
  ['copains', 'arcade'].forEach((id, i) => {
    const m = MODES[id], on = g.modeKey === id, x = 28 + i * 296, y = 470, w = 286, h = 52;
    if (on) { ctx.fillStyle = PAPER; ctx.fillRect(x - 3, y - 3, w + 6, h + 6); ctx.fillStyle = id === 'arcade' ? SPOT.rouge : SPOT.jaune; ctx.fillRect(x, y, w, h); }
    else { ctx.strokeStyle = PAPER_OFF; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h); }
    txt(ctx, m.name, x + w / 2, y + 27, DISPLAY(28), on ? INK : PAPER, 'center');
    txt(ctx, m.tag, x + w / 2, y + 46, BODY(22, 600), on ? INK : PAPER_OFF, 'center', w - 16);
    region(g, x, y - 4, w, h + 8, 'mode', { key: id });
  });
  txt(ctx, `RECORD ${MODES[g.modeKey].name}  ${six(g.hi)}`, 30, 40, BODY(22), INK);
}

// ─────────────── SÉLECTION ───────────────
const CROP = { laurence: [0, 0, 1, 1], salva: [0, 0, 1, 1], alban: [0, 0, 1, 1], pilou: [0, 0, 1, 0.92], yo: [0, 0, 1, 1], choco: [0.08, 0, 0.84, 0.75], max: [0, 0, 1, 1] };
const FICHE = [['VIE', (h) => h.hp, C.life], ['VITESSE', (h) => h.speed, C.info], ['FORCE', (h) => h.power, C.danger], ['PORTÉE SUPER', (h) => h.sup.range, C.accent]];
const X0 = 494; // bord gauche unique de la fiche

function drawSelect(ctx, A, g) {
  calque(ctx, g, `select|${g.sel}|${g.touch}|${g.modeKey}|${g.carnet ? carnetSig(g.carnet, g.modeKey) : ''}`, (c) => paintSelect(c, A, g));
  const h = HEROES[g.sel];
  // démonstration animée (seule partie vivante) : marche, coups, super
  // démo : marche, deux poings, L'ÉLAN (2,8-3,3 s, S2-T3 J7), puis le super
  // S2-T5 J2 : marche (= tenir) 0-1,8 s, ÉLAN aussitôt à 1,8 s, puis deux poings, puis le super : le geste dans l'ordre où on le fait
  const D = MOVES.dash, c = g.time % 4.7, inDash = c >= 1.8 && c < 1.8 + D.total;
  const demo = c < 1.8 ? { state: 'walk', step: g.time * 150 } : inDash ? { state: 'dash' } : c < 2.4 ? { state: 'idle' } : c < 2.7 ? { state: 'atk', kind: 'j' }
    : c < 3.0 ? { state: 'atk', kind: 'k' } : c < 3.3 ? { state: 'idle' } : c < 3.3 + MOVES.super.total ? { state: 'super', t: c - 3.3 } : { state: 'idle' };
  const { key, flip } = R.heroFrame(R.heroPose(demo), -1, A.atlas[h.id]);
  const run = inDash ? Math.min(1, (c - 1.8) / D.startup) : 0, dx = inDash ? 40 - 60 * run : 0; // il fonce vers la gauche
  spriteImprime(ctx, A, h.id, key, 870 + dx, 318, 0.42, flip, { k: 1 });
}
function paintSelect(ctx, A, g) {
  const h = HEROES[g.sel], vol = [[M, M], [470, M], [380, H - M], [M, H - M]];
  feuille(ctx, { spot: PAPER, gamme: [SPOT.jaune] });
  // volet biaisé au ton du héros : aplat, nom fantôme, portrait imprimé
  ctx.save(); poly(ctx, vol); ctx.clip();
  ctx.fillStyle = h.color; ctx.fillRect(0, 0, 480, H);
  ctx.save(); ctx.translate(24, 236); ctx.rotate(-0.04); txt(ctx, h.name.toUpperCase(), 0, 0, DISPLAY(260), SPOT.fantome); ctx.restore();
  portraitImprime(ctx, A, 'portraits', h.id, 214, 548, 468, CROP[h.id] || [0, 0, 1, 1]);
  ctx.restore();
  poly(ctx, [[470, M], [484, M], [394, H - M], [380, H - M]]); ctx.fillStyle = INK; ctx.fill();
  bandeau(ctx, 564, 26, 348, 40); txt(ctx, 'CHOISIS TON HÉROS', 743, 57, DISPLAY(30), SPOT.jaune, 'center');
  titre(ctx, h.name.toUpperCase(), X0, 158, 96, { color: h.color, rot: -0.04 });
  txt(ctx, h.tag, X0, 192, BODY(28), INK);
  txt(ctx, 'SUPER : ' + h.superName.toUpperCase(), X0, 218, BODY(22), SPOT.sang);
  FICHE.forEach(([label, get, color], i) => {
    const y = 232 + i * 24, n = R.pips(HEROES, get, h);
    txt(ctx, label, X0, y + 14, BODY(22), INK);
    for (let k = 0; k < 5; k++) {
      ctx.fillStyle = INK; ctx.fillRect(620 + k * 28, y, 24, 16);
      ctx.fillStyle = k < n ? color : PAPER_OFF; ctx.fillRect(622 + k * 28, y + 2, 20, 12);
    }
  });
  txt(ctx, '★ ' + R.atout(HEROES, h, MOVES.super.knock), X0, 342, BODY(22), SPOT.sang);
  // les sept visages : le 1er toucher montre, le 2e (ou JOUER !) lance
  HEROES.forEach((hh, i) => {
    const on = i === g.sel, x = X0 + i * 61, y = on ? 352 : 358, s = 54, pts = rectPts(x, y, s, s + 16, 6);
    encre(ctx, pts, on ? hh.color : PAPER_OFF, { e: on ? 4 : 2, k: on ? 1.2 : 0.6 });
    ctx.save(); poly(ctx, pts); ctx.clip(); visage(ctx, A, hh.id, x - 2, y + 8, 64, on ? 1 : 0.8); ctx.restore();
    if (on) { ctx.strokeStyle = C.text.hi; ctx.lineWidth = 3; poly(ctx, rectPts(x - 4, y - 4, s + 8, s + 24, 6)); ctx.stroke(); }
    const cn = g.carnet?.[g.modeKey]?.[hh.id];
    if (cn?.fini) tampon(ctx, cn.net ? '★★' : '★', x + s - 12, y + s + 4, { rot: 0.12, size: 22 }); // quai libéré avec ce héros (carnet des sept)
    if (!g.touch) { ctx.fillStyle = INK; ctx.fillRect(x + 4, y - 2, 18, 20); txt(ctx, String(i + 1), x + 13, y + 14, BODY(22), PAPER, 'center'); }
    region(g, x - 2, 348, 61, 84, 'pick', { i });
  });
  ctx.fillStyle = SPOT.ombre; ctx.beginPath(); ctx.ellipse(872, 318, 50, 8, 0, 0, 7); ctx.fill();
  button(ctx, g, 'JOUER !', PRIMARY.x, PRIMARY.y, PRIMARY.w, PRIMARY.h, 'key', { key: 'ok' });
  const tips = g.touch ? ['Touche un visage,', 'puis JOUER !', 'MARCHE + POING = ÉLAN'] : [`← → ou 1-${HEROES.length}`, 'puis ENTRÉE', 'J+K = ÉLAN'];
  tips.forEach((t, i) => txt(ctx, t, X0, 462 + i * 24, BODY(22, 600), i === 2 ? SPOT.sang : INK)); // la 3e ligne : le verbe (S2-T3 J8)
}

// ─────────────── RELAIS (voile + cartes imprimées, 4 + 3) ───────────────
function drawSwap(ctx, A, g) {
  voile(ctx);
  calque(ctx, g, `swap|${g.swapSel}|${g.forced}|${Math.ceil(g.relayCd)}|${g.combo > 0}|${g.touch}|${g.active}|${teamKey(g)}`, (c) => paintSwap(c, A, g));
}
function paintSwap(ctx, A, g) {
  titre(ctx, g.forced ? 'K.-O. ! QUI PREND LE RELAIS ?' : 'RELAIS', W / 2, 66, 44, { color: g.forced ? C.dangerText : C.accent, align: 'center' });
  txt(ctx, 'JEU EN PAUSE', W / 2, 92, BODY(22), C.text.mid, 'center');
  const cols = 4, cw = 212, ch = 150, gx = 14, x0 = (W - cols * cw - (cols - 1) * gx) / 2;
  HEROES.forEach((h, i) => {
    const m = g.team[i], on = i === g.swapSel, ko = m.hp <= 0, cur = i === g.active, lift = on ? -4 : 0;
    const x = x0 + (i % cols) * (cw + gx) + (i >= cols ? (cw + gx) / 2 : 0) + lift, y = 108 + Math.floor(i / cols) * (ch + 18) + lift;
    if (on) { ctx.fillStyle = C.text.hi; ctx.fillRect(x - 7, y - 7, cw + 14, ch + 14); } // LA sélection : cadre clair extérieur
    encre(ctx, rectPts(x, y, cw, ch), ko ? PAPER_OFF : PAPER, { e: 3, k: on ? 1.6 : 1 });
    ctx.fillStyle = ko ? C.text.off : h.color; ctx.fillRect(x, y, cw, 6);
    ctx.fillStyle = INK; ctx.fillRect(x + 11, y + 17, 76, 76); ctx.fillStyle = ko ? C.text.off : h.color; ctx.fillRect(x + 8, y + 14, 76, 76);
    visage(ctx, A, h.id, x + 8, y + 14, 76, ko ? 0.35 : 1);
    txt(ctx, h.name.toUpperCase(), x + 94, y + 44, DISPLAY(30), ko ? C.text.off : INK);
    txt(ctx, h.tag, x + 94, y + 66, BODY(22, 600), INK, 'left', cw - 100);
    ctx.fillStyle = INK; ctx.fillRect(x + 94, y + 76, 110, 14);
    ctx.fillStyle = m.hp / m.max > 0.3 ? C.life : C.danger; ctx.fillRect(x + 96, y + 78, 106 * R.clamp(m.hp / m.max, 0, 1), 10);
    txt(ctx, h.superName, x + 10, y + 116, BODY(22, 600), SPOT.sang, 'left', cw - 20);
    if (!g.touch) { ctx.fillStyle = INK; ctx.fillRect(x + 10, y + 122, 24, 22); txt(ctx, String(i + 1), x + 22, y + 139, BODY(22), PAPER, 'center'); }
    txt(ctx, `${Math.ceil(m.hp)} / ${m.max}`, x + 202, y + 140, BODY(22), INK, 'right');
    if (ko) tampon(ctx, 'K.-O.', x + 46, y + 56, { rot: -0.22, fill: SPOT.rouge, color: PAPER, size: 30 });
    else if (cur) txt(ctx, 'EN JEU', x + (g.touch ? 10 : 42), y + 139, BODY(22), SPOT.sang);
    region(g, x, y, cw, ch, 'swapPick', { i });
  });
  const hint = g.touch ? (g.forced ? 'Touche un équipier' : 'Touche un équipier · RETOUR pour annuler')
    : g.forced ? `← → ↑ ↓ ou 1-${HEROES.length} puis ENTRÉE` : `← → ↑ ↓ ou 1-${HEROES.length} puis ENTRÉE · TAB / ÉCHAP : annuler`;
  const entry = g.forced || g.relayCd <= 0;
  txt(ctx, hint, 40, 474, BODY(22, 600), C.text.hi);
  txt(ctx, entry ? 'ENTRÉE PRÊTE : le nouveau venu tombe du ciel et renverse tout' : `Entrée en scène dans ${Math.ceil(g.relayCd)} s · relais simple pour l’instant`,
    40, 498, BODY(22, 600), entry ? C.accent : C.text.mid);
  if (!g.forced && g.combo > 0) txt(ctx, 'Relais en combo : change vite après un coup pour garder le multiplicateur', 40, 522, BODY(22, 600), C.text.mid);
  if (!g.forced) button(ctx, g, 'RETOUR', 760, 462, 170, 64, 'key', { key: 'pause' }, C.surface[3], C.text.hi);
}

// ─────────────── PAUSE (voile + notice imprimée) ───────────────
function drawPause(ctx, g) {
  voile(ctx);
  calque(ctx, g, `pause|${g.touch}|${g.quitArm > 0}`, (c) => paintPause(c, g));
}
function paintPause(ctx, g) {
  titre(ctx, 'PAUSE', W / 2, 108, 80, { color: C.accent, align: 'center', rot: -0.03 });
  const rows = g.touch
    ? [['Pouce gauche', 'se déplacer (pose-le où tu veux)'], ['POING G · POING D', 'enchaînement : le 3e coup renverse'], ['MARCHE + POING', 'ÉLAN : cours 1/3 s vers lui, puis frappe de loin'],
      ['SUPER', 'super coup ; jauge vide : coup de détresse (−8 PV)'], ['⇄', 'passer le relais (le jeu se fige)']]
    : [['Flèches / ZQSD', 'se déplacer'], ['J  ·  K', 'poing gauche · poing droit (le 3e coup renverse)'], ['J+K', 'ÉLAN (ou : marche 1/3 s puis J)'],
      ['L', 'super coup ; jauge vide : coup de détresse (−8 PV)'], ['TAB ou C', 'passer le relais (le jeu se fige)'], ['M · ÉCHAP ou P', 'son · pause']];
  // la notice laisse la place au panneau de réglages (S2-T4 J4) : plus serrée au toucher (3 rangées de cases sous elle)
  const lh = g.touch ? 28 : 32, y0 = g.touch ? 120 : 136, fs = 22; // plancher 22 u = 15 px CSS au téléphone (S2-T5 J3)
  encre(ctx, rectPts(130, y0, 700, 24 + rows.length * lh, 0), PAPER, { e: 3, k: 1.4 });
  rows.forEach(([k, d], i) => { txt(ctx, k, 350, y0 + 32 + i * lh, BODY(fs), SPOT.sang, 'right'); txt(ctx, d, 370, y0 + 32 + i * lh, BODY(fs, 600), INK); });
  button(ctx, g, 'REPRENDRE', 700, 440, 240, 72, 'key', { key: 'ok' });
  const armed = g.quitArm > 0;
  button(ctx, g, armed ? 'SÛR ? PARTIE PERDUE' : 'TITRE', 20, 440, 240, 72, 'quit', {}, armed ? C.danger : C.surface[3], armed ? INK : C.text.hi);
}

// ─────────────── FINS (feuilles opaques) ───────────────
const TEAM_X = (i) => W / 2 - HEROES.length * 39 + i * 78 + 7;
function teamRow(ctx, A, g, y) {
  HEROES.forEach((h, i) => {
    const x = TEAM_X(i), m = g.team[i], ko = m.hp <= 0;
    encre(ctx, rectPts(x, y, 64, 64), ko ? PAPER_OFF : h.color, { e: 2 });
    visage(ctx, A, h.id, x, y, 64, ko ? 0.55 : 1);
    if (ko) tampon(ctx, 'K.-O.', x + 34, y + 58, { rot: -0.12, fill: INK, color: PAPER, size: 18 });
    else { ctx.fillStyle = INK; ctx.fillRect(x, y + 70, 64, 8); ctx.fillStyle = C.life; ctx.fillRect(x + 1, y + 71, 62 * R.clamp(m.hp / m.max, 0, 1), 6); }
  });
}

const FIN = {
  over: { spot: SPOT.rouge, trame: { color: SPOT.sang, y0: 20, y1: 300, up: true }, col: PAPER },
  win: { spot: SPOT.jaune, sun: { cx: 480, cy: 120, color: SPOT.miel }, trame: { color: SPOT.orange, y0: 250, y1: 600 }, col: SPOT.rouge },
  clear: { spot: SPOT.vert, sun: { cx: 480, cy: 120, color: SPOT.menthe }, trame: { color: SPOT.vie, y0: 250, y1: 600 }, col: PAPER },
};
function finFeuille(ctx, kind, title, sub) {
  const T = FIN[kind];
  feuille(ctx, { spot: T.spot, sun: T.sun, trame: T.trame, gamme: [T.spot, T.trame.color] });
  titre(ctx, title, 484, 118, 104, { color: T.col, align: 'center', rot: -0.03, reserve: kind === 'win', k: 1.6 });
  ctx.font = BODY(22, 600); const w = Math.max(360, ctx.measureText(sub).width + 40);
  bandeau(ctx, 480 - w / 2, 136, w, 32); txt(ctx, sub, 484, 159, BODY(22, 600), PAPER, 'center');
}

function drawEnd(ctx, A, g, kind, title, sub) {
  calque(ctx, g, `end|${JSON.stringify(g.gain)}|${kind}|${g.score}|${g.lastRank}|${g.newHi}|${g.continues}|${g.touch}|${g.sel}|${g.modeKey}|${teamKey(g)}`, (c) => paintEnd(c, A, g, kind, title, sub));
}
function paintEnd(ctx, A, g, kind, title, sub) {
  if (kind === 'win' && g.modeKey === 'arcade') sub = g.continues ? `ARCADE bouclé avec ${g.continues} crédit${g.continues > 1 ? 's' : ''} de plus. Et sans ?` : 'ARCADE sans continuer. Respect.'; // la borne a ses propres mots
  finFeuille(ctx, kind, title, sub);
  if (g.gain?.fini) tampon(ctx, `${HEROES[g.sel].name.toUpperCase()} : QUAI LIBÉRÉ ★`, 760, 236, { rot: -0.08, size: 24 });
  teamRow(ctx, A, g, 184);
  encre(ctx, rectPts(60, 290, 360, 104, 14), PAPER, { e: 3, k: 1.6 });
  txt(ctx, 'SCORE', 90, 322, BODY(22), SPOT.sang); txt(ctx, six(g.score), 244, 378, DISPLAY(72), INK, 'center');
  if (g.newHi) tampon(ctx, 'NOUVEAU RECORD !', 320, 296, { rot: 0.07, size: 26 });
  if (g.continues) txt(ctx, `${g.continues} crédit${g.continues > 1 ? 's' : ''} utilisé${g.continues > 1 ? 's' : ''}`, 244, 422, BODY(22, 600), INK, 'center');
  const list = g.records[g.modeKey];
  encre(ctx, rectPts(540, 276, 380, 164, 0), PAPER, { e: 3, k: 1.6 });
  ctx.fillStyle = INK; ctx.fillRect(540, 276, 380, 32); txt(ctx, `RECORDS ${MODES[g.modeKey].name}`, 730, 301, DISPLAY(26), SPOT.jaune, 'center');
  list.slice(0, 5).forEach((r, i) => {
    const yy = 311 + i * 26, me = i === g.lastRank;
    if (me) { ctx.fillStyle = SPOT.jaune; ctx.fillRect(544, yy, 372, 25); }
    txt(ctx, `${i + 1}.`, 552, yy + 19, BODY(22), INK);
    visage(ctx, A, r.hero, 578, yy + 1, 23);
    txt(ctx, r.name, 612, yy + 20, DISPLAY(22), INK); txt(ctx, six(r.score), 906, yy + 20, DISPLAY(22), me ? SPOT.sang : INK, 'right');
  });
  button(ctx, g, 'TITRE', SECOND.x, SECOND.y, SECOND.w, SECOND.h, 'key', { key: 'pause' }, PAPER);
  button(ctx, g, 'REJOUER', PRIMARY.x, PRIMARY.y, PRIMARY.w, PRIMARY.h, 'key', { key: 'ok' });
  if (!g.touch) txt(ctx, 'ENTRÉE : rejouer avec ' + HEROES[g.sel].name + ' · ÉCHAP : titre', W / 2, 486, BODY(22, 600), kind === 'over' ? PAPER : INK, 'center');
}

function drawStageClear(ctx, A, g) {
  calque(ctx, g, `clear|${g.stage}|${g.bonus}|${teamKey(g)}`, (c) => paintStageClear(c, A, g));
}
function paintStageClear(ctx, A, g) {
  finFeuille(ctx, 'clear', 'ÉTAPE TERMINÉE !', STAGES[g.stage].name);
  teamRow(ctx, A, g, 196);
  encre(ctx, rectPts(250, 300, 460, 70, 10), PAPER, { e: 3, k: 1.4 });
  txt(ctx, `BONUS D’ÉQUIPE  +${g.bonus}`, 484, 348, DISPLAY(40), INK, 'center');
  const last = g.stage + 1 >= STAGES.length;
  txt(ctx, last ? 'Le quai est libéré…' : 'Les K.-O. se relèvent, tout le monde souffle un peu.', 40, 470, BODY(22, 600), INK);
  button(ctx, g, last ? 'LA FIN !' : 'ÉTAPE SUIVANTE', PRIMARY.x, PRIMARY.y, PRIMARY.w, PRIMARY.h, 'key', { key: 'ok' });
}

function drawContinue(ctx, g) {
  calque(ctx, g, `cont|${Math.ceil(g.contT)}|${g.credits}`, (c) => paintContinue(c, g));
}
function paintContinue(ctx, g) {
  feuille(ctx, { spot: SPOT.nuit, trame: { color: SPOT.nuitTrame, y0: 200, y1: 640 }, gamme: [SPOT.jaune] });
  titre(ctx, 'CONTINUER ?', W / 2, 140, 80, { color: C.accent, align: 'center', rot: -0.03 });
  const n = Math.max(0, Math.ceil(g.contT) - 1);
  titre(ctx, String(n), W / 2, 330, 150, { color: n <= 3 ? C.danger : PAPER, align: 'center', k: 1.4 });
  const cr = Number.isFinite(g.credits) ? `Crédits restants : ${g.credits}` : 'Crédits illimités (mode COPAINS)';
  txt(ctx, cr, 40, 400, BODY(22, 600), C.text.hi);
  txt(ctx, 'L’équipe repart à 50 % · le score repart de zéro', 40, 428, BODY(22, 600), C.text.mid);
  button(ctx, g, 'CONTINUER !', PRIMARY.x, PRIMARY.y, PRIMARY.w, PRIMARY.h, 'key', { key: 'ok' });
  button(ctx, g, 'ABANDONNER', SECOND.x, SECOND.y, SECOND.w, SECOND.h, 'giveUp', {}, C.surface[3], C.text.hi);
}

/** Saisie des 3 initiales : chaque case est coupée en deux (haut ▲, bas ▼), 80×100 u par demi-case. */
function drawEntry(ctx, A, g) {
  calque(ctx, g, `entry|${g.entry.letters.join('')}|${g.entry.pos}|${g.entry.score}|${g.touch}`, (c) => paintEntry(c, A, g));
}
function paintEntry(ctx, A, g) {
  const e = g.entry;
  feuille(ctx, { spot: SPOT.vert, trame: { color: SPOT.vie, y0: 250, y1: 600 }, gamme: [SPOT.vert] });
  titre(ctx, 'NOUVEAU RECORD !', W / 2, 92, 64, { color: PAPER, align: 'center', rot: -0.03 });
  txt(ctx, `${MODES[g.modeKey].name} · ${six(e.score)} points · inscris tes initiales`, W / 2, 128, BODY(22), INK, 'center');
  e.letters.forEach((ch, i) => {
    const x = W / 2 - 130 + i * 100, on = i === e.pos;
    encre(ctx, rectPts(x, 160, 80, 240), on ? C.accent : PAPER, { e: 3, k: on ? 1.4 : 0.8 });
    txt(ctx, '▲', x + 40, 206, DISPLAY(32), on ? INK : C.text.off, 'center');
    txt(ctx, ch, x + 40, 312, DISPLAY(96), INK, 'center');
    txt(ctx, '▼', x + 40, 384, DISPLAY(32), on ? INK : C.text.off, 'center');
    region(g, x - 10, 150, 100, 130, 'letter', { i, d: -1 }); region(g, x - 10, 280, 100, 130, 'letter', { i, d: 1 });
  });
  txt(ctx, g.touch ? 'Haut de la case : lettre d’avant · bas : lettre d’après' : '↑ ↓ : lettre · ← → : position · ENTRÉE : suivante / valider', 40, 440, BODY(22, 600), INK);
  button(ctx, g, 'VALIDER', PRIMARY.x, PRIMARY.y, PRIMARY.w, PRIMARY.h, 'entryOk', {});
}

/** Carte d'étape (J3) : le monde est figé derrière une feuille opaque ; passable après 0,4 s. */
const STAGE_SPOT = [SPOT.jaune, SPOT.orange, SPOT.rouge];
function drawStageCard(ctx, g) {
  calque(ctx, g, `card|${g.stage}|${g.touch}`, (c) => paintStageCard(c, g));
  if (g.stageCard.t >= g.stageCard.skip) { ctx.globalAlpha = invite(g); txt(ctx, g.touch ? 'TOUCHE POUR Y ALLER' : 'ENTRÉE POUR Y ALLER', 480, 470, DISPLAY(28), INK, 'center'); ctx.globalAlpha = 1; }
}
function paintStageCard(ctx, g) {
  const i = g.stage, spot = STAGE_SPOT[i % STAGE_SPOT.length];
  feuille(ctx, { spot, sun: { cx: 480, cy: 260, color: i === 2 ? SPOT.sang : SPOT.miel }, trame: { color: SPOT.encreTrame, y0: 300, y1: 640 }, gamme: [spot] });
  titre(ctx, `ÉTAPE ${i + 1}`, 480, 230, 96, { color: PAPER, align: 'center', rot: -0.03, k: 1.6 });
  ctx.font = BODY(30); const w = ctx.measureText(STAGES[i].name.toUpperCase()).width + 48;
  bandeau(ctx, 480 - w / 2, 262, w, 42); txt(ctx, STAGES[i].name.toUpperCase(), 484, 291, BODY(30), PAPER, 'center');
  STAGES.forEach((_, k) => {
    const x = 330 + k * 150, done = k < i, now = k === i;
    if (k) { ctx.fillStyle = INK; ctx.fillRect(x - 136, 398, 122, 4); }
    ctx.beginPath(); ctx.arc(x + 3, 403, 14, 0, 7); ctx.fillStyle = INK; ctx.fill();
    ctx.beginPath(); ctx.arc(x, 400, 14, 0, 7); ctx.fillStyle = now ? PAPER : done ? INK : PAPER_OFF; ctx.fill();
    if (now) { ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke(); }
  });
  region(g, 0, 0, W, H, 'key', { key: 'ok' });
  if (i === 0) { tampon(ctx, g.touch ? 'ÉLAN : DE LOIN · MARCHE + POING' : 'ÉLAN : DE LOIN · J+K', 480, 352, { rot: -0.04, size: 26, fill: PAPER }); } // le verbe, dès l'entrée (S2-T5 J2)
}

export function draw(ctx, A, g, audio) {
  g.regions = [];
  if (g.mode === 'title') drawTitle(ctx, A, g);
  else if (g.mode === 'select') drawSelect(ctx, A, g);
  else if (g.mode === 'stageclear') drawStageClear(ctx, A, g);
  else if (g.mode === 'continue') drawContinue(ctx, g);
  else if (g.mode === 'entry') drawEntry(ctx, A, g);
  else if (g.mode === 'gameover') drawEnd(ctx, A, g, 'over', 'GAME OVER', 'Toute l’équipe est au tapis.');
  else if (g.mode === 'victory') drawEnd(ctx, A, g, 'win', 'VICTOIRE !', 'Le Quai Ouest est libéré. Bravo les NixMouks !');
  else if (g.mode === 'play' && g.stageCard) drawStageCard(ctx, g);
  else {
    drawWorld(ctx, A, g);
    if (g.mode === 'swap') drawSwap(ctx, A, g);
    else if (g.mode === 'pause') drawPause(ctx, g);
  }
  if (audio.muted) text(ctx, 'SON COUPÉ', W - 18, H - 18, { font: BODY(22), color: C.text.hi, stroke: INK, sw: 4, align: 'right' });
}
