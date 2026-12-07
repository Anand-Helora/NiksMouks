// LE procédé d'affiche de NixMouks (S2-T2 J4) : « la plaque d'encre calée ».
// Passe 1 : un ton direct par écran, aplat + trame fixe à 45° (pas 12 u). Passe 2 : une plaque d'encre pleine,
// décalée de CALAGE (+5, +4) u, posée SOUS l'objet : pas un flou, pas une ombre douce.
// Où : titre, sélection, fins, continuer, initiales, carte d'étape, titres et cartes du relais et de la pause.
// Interdit : le combat (mode play, ATH compris), les textes < 40 u, les jauges, ce qui bouge.
// Garde-fou (tests/structure.test.js) : render.js et hud.js n'importent jamais ce module ; createPattern n'existe qu'ici.
// Coût : la feuille (aplat, trame, cadre) est peinte une fois en cache à la résolution de l'appareil, puis un drawImage.
import { C, CALAGE } from './tokens.js';
export { CALAGE };
import { DISPLAY, BODY } from './draw.js';

export const INK = C.ink, PAPER = C.paper, PAPER_OFF = C.paperOff;
export const SPOT = { jaune: C.accent, miel: '#ffbe3d', orange: '#f2732c', rouge: C.danger, sang: C.dangerDeep, nuit: '#231942', nuitTrame: '#3a3050', vert: C.ok, vie: C.life, menthe: '#b4ffbd', encreTrame: 'rgba(18,9,28,.33)', fantome: 'rgba(255,243,214,.3)', ombre: 'rgba(18,9,28,.25)' };
export const TRAME = { cell: 12 };            // LA trame : pas 12 u, points en quinconce (45°)
export const MARGE = 12;                      // marge de papier autour de chaque affiche
const W = 960, H = 540, M = MARGE;
export { DISPLAY, BODY };

const CACHE = new Map();
const memo = (k, f) => { if (!CACHE.has(k)) { if (CACHE.size > 64) CACHE.clear(); CACHE.set(k, f()); } return CACHE.get(k); };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
/** Facteur appareil du contexte (le canvas est mis à l'échelle par main.js). */
const dpr = (ctx) => (ctx.getTransform ? ctx.getTransform().a : 1) || 1;
/** Grands calques plein écran (feuilles, écrans figés) : 6 au plus, le moins récent s'en va (≈ 5 Mo chacun au téléphone). */
const BIG = new Map();
function big(key, f) {
  let v = BIG.get(key);
  if (v) { BIG.delete(key); BIG.set(key, v); return v; }
  v = f(); BIG.set(key, v);
  if (BIG.size > 6) { const old = BIG.keys().next().value; const c = BIG.get(old); BIG.delete(old); if (c.canvas) c.canvas.width = 1; else c.width = 1; }
  return v;
}
/** Pose un calque plein écran pixel pour pixel (sans rééchantillonnage) quand la transformation est une simple échelle. */
function blit(ctx, cv) {
  const m = ctx.getTransform ? ctx.getTransform() : null;
  if (m && m.b === 0 && m.c === 0 && Math.abs(m.a * W - cv.width) < 1) { ctx.save(); ctx.setTransform(1, 0, 0, 1, m.e, m.f); ctx.drawImage(cv, 0, 0); ctx.restore(); }
  else ctx.drawImage(cv, 0, 0, W, H);
}

/**
 * Calque d'écran en cache : `paint(c)` peint la partie FIXE d'un écran une seule fois (à la résolution de l'appareil) ;
 * les images suivantes coûtent un drawImage. Les zones cliquables posées pendant la peinture sont rejouées à chaque image.
 * `key` doit changer quand le contenu change (héros choisi, score, sélection…).
 */
export function calque(ctx, g, key, paint) {
  const k = dpr(ctx), id = `c|${k.toFixed(3)}|${key}`;
  const v = big(id, () => {
    const canvas = mk(W * k, H * k), t = canvas.getContext('2d'); t.scale(k, k);
    const saved = g.regions; g.regions = [];
    paint(t); const regions = g.regions; g.regions = saved;
    return { canvas, regions };
  });
  blit(ctx, v.canvas);
  for (const r of v.regions) g.regions.push(r);
}

export const poly = (ctx, pts, dx = 0, dy = 0) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + dx, y + dy) : ctx.moveTo(x + dx, y + dy))); ctx.closePath(); };
export const rectPts = (x, y, w, h, skew = 0) => [[x + skew, y], [x + w + skew, y], [x + w, y + h], [x, y + h]];
export function txt(ctx, s, x, y, font, color, align = 'left', maxW) { ctx.font = font; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color; if (maxW) ctx.fillText(s, x, y, maxW); else ctx.fillText(s, x, y); } // maxW : resserre sans descendre sous le plancher

/** Trame à point grossissant de y0 (vide) à y1 (plein), peinte dans t. up : grossit vers le haut. */
function paintTrame(t, color, y0, y1, up = false, max = 0.66) {
  const cell = TRAME.cell; t.fillStyle = color;
  for (let j = 0, y = 0; y <= H + cell; j++, y = (j * cell) / 2) {
    let f = (y - y0) / (y1 - y0); if (up) f = 1 - f; f = Math.max(0, Math.min(1, f));
    const r = cell * max * Math.sqrt(f) * 0.5; if (r < 0.6) continue;
    for (let x = (j % 2) * cell / 2; x <= W + cell; x += cell) { t.beginPath(); t.arc(x, y, r, 0, 7); t.fill(); }
  }
}

function paintRayons(t, cx, cy, color, n = 24) {
  t.save(); t.translate(cx, cy); t.fillStyle = color;
  for (let i = 0; i < n; i += 2) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    t.beginPath(); t.moveTo(0, 0); t.lineTo(Math.cos(a0) * 1100, Math.sin(a0) * 1100); t.lineTo(Math.cos(a1) * 1100, Math.sin(a1) * 1100); t.fill();
  }
  t.restore();
}

/**
 * La feuille, entièrement en cache : ton direct, soleil FIXE (option), trame, marge de papier, filet d'encre,
 * croix de repérage, gamme de contrôle. o : { spot, sun: {cx, cy, color}, trame: {color, y0, y1, up}, gamme: [] }.
 */
export function feuille(ctx, o) {
  const k = dpr(ctx), key = `f|${k.toFixed(3)}|${JSON.stringify(o)}`;
  const cv = big(key, () => {
    const c = mk(W * k, H * k), t = c.getContext('2d'); t.scale(k, k);
    t.fillStyle = o.spot; t.fillRect(0, 0, W, H);
    if (o.sun) paintRayons(t, o.sun.cx ?? 480, o.sun.cy ?? 330, o.sun.color);
    if (o.trame) paintTrame(t, o.trame.color, o.trame.y0, o.trame.y1, o.trame.up);
    t.fillStyle = PAPER; t.fillRect(0, 0, W, M); t.fillRect(0, H - M, W, M); t.fillRect(0, 0, M, H); t.fillRect(W - M, 0, M, H);
    t.strokeStyle = INK; t.lineWidth = 3; t.strokeRect(M + 1.5, M + 1.5, W - 2 * M - 3, H - 2 * M - 3);
    t.lineWidth = 1.5;
    for (const [x, y] of [[480, 6], [480, H - 6], [6, 270], [W - 6, 270]]) { t.beginPath(); t.arc(x, y, 3.5, 0, 7); t.moveTo(x - 6, y); t.lineTo(x + 6, y); t.moveTo(x, y - 6); t.lineTo(x, y + 6); t.stroke(); }
    (o.gamme || []).concat(INK).forEach((col, i) => { t.fillStyle = col; t.fillRect(W - 28 - i * 11, H - 10, 9, 8); });
    return c;
  });
  blit(ctx, cv);
}

/** Panneau imprimé : plaque d'encre décalée (épaisseur e), puis aplat à sa place. o : e, k (facteur de calage), ink. */
export function encre(ctx, pts, fill, o = {}) {
  const k = o.k ?? 1, e = o.e ?? 4;
  ctx.lineJoin = 'miter'; poly(ctx, pts, CALAGE.dx * k, CALAGE.dy * k);
  ctx.fillStyle = ctx.strokeStyle = o.ink || INK; ctx.lineWidth = e * 2; ctx.stroke(); ctx.fill();
  poly(ctx, pts); ctx.fillStyle = fill; ctx.fill();
}
export const bandeau = (ctx, x, y, w, h, fill = INK, o = {}) => encre(ctx, rectPts(x, y, w, h, o.skew ?? 10), fill, { e: 3, ...o });

/** Grand texte imprimé (≥ 40 u) : plaque d'encre calée, réserve de papier (option), puis ton direct. */
export function titre(ctx, s, x, y, size, o = {}) {
  const k = Math.min(1, size / 96) * (o.k ?? 1), dx = CALAGE.dx * k, dy = CALAGE.dy * k;
  ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot); if (o.skew) ctx.transform(1, 0, o.skew, 1, 0, 0);
  ctx.font = o.font || DISPLAY(size); ctx.textAlign = o.align || 'left'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2 * Math.hypot(dx, dy) + 4, size * 0.1); ctx.strokeStyle = ctx.fillStyle = o.ink || INK;
  ctx.strokeText(s, dx, dy); ctx.fillText(s, dx, dy);
  ctx.lineWidth = Math.max(3, size * 0.06); ctx.strokeText(s, 0, 0);
  if (o.reserve) { ctx.lineWidth = size * 0.045; ctx.strokeStyle = PAPER; ctx.strokeText(s, 0, 0); }
  ctx.fillStyle = o.color || PAPER; ctx.fillText(s, 0, 0);
  ctx.restore();
}

/** Tampon : étiquette inclinée (aplat + plaque d'encre). */
export function tampon(ctx, s, x, y, o = {}) {
  const size = o.size || 26; ctx.save(); ctx.translate(x, y); ctx.rotate(o.rot ?? -0.1);
  ctx.font = DISPLAY(size); const w = ctx.measureText(s).width + size * 0.8, h = size * 1.3;
  encre(ctx, rectPts(-w / 2, -h / 2, w, h, 0), o.fill || SPOT.jaune, { e: 3, k: 0.7 });
  txt(ctx, s, 0, size * 0.36, DISPLAY(size), o.color || INK, 'center'); ctx.restore();
}

/** Silhouette d'encre d'un rectangle d'atlas (cache). */
function sil(img, name, key, f, color) {
  return memo(`s|${name}|${key}|${color}`, () => {
    const c = mk(f[2], f[3]), t = c.getContext('2d'); t.drawImage(img, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]);
    t.globalCompositeOperation = 'source-in'; t.fillStyle = color; t.fillRect(0, 0, c.width, c.height); return c;
  });
}
/** Sprite imprimé, ancré au sol : silhouette d'encre calée puis image. */
export function spriteImprime(ctx, A, name, key, x, y, k, flip, o = {}) {
  const f = A.atlas[name] && A.atlas[name][key]; if (!f) return;
  const [sx, sy, w, h, ax] = f, q = o.k ?? 1.4;
  for (const pass of [1, 0]) {
    ctx.save(); ctx.translate(x + pass * CALAGE.dx * q, y + pass * CALAGE.dy * q); ctx.scale(flip ? -k : k, k);
    if (pass) ctx.drawImage(sil(A.img[name], name, key, f, o.ink || INK), -ax, -h); else ctx.drawImage(A.img[name], sx, sy, w, h, -ax, -h, w, h);
    ctx.restore();
  }
}
/** Portrait imprimé dans une boîte (cx, bas, hauteur) ; crop = [x0, y0, w, h] en fractions. */
export function portraitImprime(ctx, A, name, id, cx, bottom, h, crop = [0, 0, 1, 1], o = {}) {
  const f0 = A.atlas[name][id], f = [f0[0] + f0[2] * crop[0], f0[1] + f0[3] * crop[1], f0[2] * crop[2], f0[3] * crop[3]];
  const k = h / f[3], dw = f[2] * k, q = o.k ?? 1.8;
  ctx.drawImage(sil(A.img[name], name, id + crop.join(), f, o.ink || INK), cx - dw / 2 + CALAGE.dx * q, bottom - h + CALAGE.dy * q, dw, h);
  ctx.drawImage(A.img[name], f[0], f[1], f[2], f[3], cx - dw / 2, bottom - h, dw, h);
}
/** Visage dans un carré (pas de calage : il reste une pièce d'interface). */
export function visage(ctx, A, id, x, y, s, alpha = 1) {
  const f = A.atlas.faces[id]; if (!f) return;
  ctx.save(); ctx.globalAlpha = alpha; ctx.drawImage(A.img.faces, f[0], f[1], f[2], f[3], x, y, s, s); ctx.restore();
}

/** Voile de modale (pause, relais) : le jeu figé reste deviné derrière, à 88 %. */
export function voile(ctx) { ctx.fillStyle = 'rgba(11,7,20,.88)'; ctx.fillRect(0, 0, W, H); }
