// Primitives de dessin partagées (texte, barres, sprites avec silhouettes mises en cache).
import * as R from './rules.js';

export const DISPLAY = (s) => `${s}px Bangers, Impact, "Arial Black", sans-serif`;
export const BODY = (s, w = 700) => `${w} ${s}px "Barlow Condensed", "Arial Narrow", Arial, sans-serif`;

export function text(ctx, s, x, y, o = {}) {
  ctx.font = o.font || DISPLAY(o.size || 24); ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.base || 'alphabetic';
  if (o.stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = o.sw || 5; ctx.strokeStyle = o.stroke; ctx.strokeText(s, x, y); }
  ctx.fillStyle = o.color || '#fff'; ctx.fillText(s, x, y);
}

export function bar(ctx, x, y, w, h, f, color, back = '#1a1424') {
  ctx.fillStyle = '#000'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = back; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color; ctx.fillRect(x, y, w * R.clamp(f, 0, 1), h);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x, y, w * R.clamp(f, 0, 1), h * 0.35);
}

/** Barre biseautée (parallélogramme) façon arcade, avec segment « retard » optionnel. */
export function bevelBar(ctx, x, y, w, h, f, color, lag = 0, lagColor = '#ff4a3c') {
  const sk = h * 0.6;
  const shape = (x0, x1) => { ctx.beginPath(); ctx.moveTo(x0 + sk, y); ctx.lineTo(x1 + sk, y); ctx.lineTo(x1, y + h); ctx.lineTo(x0, y + h); ctx.closePath(); };
  ctx.fillStyle = '#000'; shape(x - 3, x + w + 3); ctx.lineWidth = 6; ctx.strokeStyle = '#000'; ctx.stroke();
  ctx.fillStyle = '#251c36'; shape(x, x + w); ctx.fill();
  if (lag > f) { ctx.fillStyle = lagColor; shape(x, x + w * R.clamp(lag, 0, 1)); ctx.fill(); }
  ctx.fillStyle = color; shape(x, x + w * R.clamp(f, 0, 1)); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(x + sk * 0.5, y + 2, w * R.clamp(f, 0, 1) - sk * 0.2, h * 0.28);
}

/** Silhouette unie d'une image d'atlas, calculée une seule fois (aucun canvas créé par image ensuite). */
function silhouette(A, name, key, color) {
  const id = `${name}|${key}|${color}`;
  let c = A.sil.get(id);
  if (!c) {
    const [sx, sy, w, h] = A.atlas[name][key];
    c = document.createElement('canvas'); c.width = w; c.height = h;
    const t = c.getContext('2d');
    t.drawImage(A.img[name], sx, sy, w, h, 0, 0, w, h);
    t.globalCompositeOperation = 'source-in'; t.fillStyle = color; t.fillRect(0, 0, w, h);
    A.sil.set(id, c);
  }
  return c;
}

/** Contour encré : silhouette dilatée de r unités d'atlas (8 décalages), calculée une seule fois (TR3-G3). */
function inked(A, name, key, color, r) {
  const id = `ink|${name}|${key}|${color}|${r}`;
  let c = A.sil.get(id);
  if (!c) {
    const sil = silhouette(A, name, key, color);
    c = document.createElement('canvas'); c.width = sil.width + 2 * r; c.height = sil.height + 2 * r;
    const t = c.getContext('2d');
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; t.drawImage(sil, r + Math.round(Math.cos(a) * r), r + Math.round(Math.sin(a) * r)); }
    A.sil.set(id, c);
  }
  return c;
}

/** Dessine une image d'atlas ancrée au sol. o : flash (0..1), flashColor, alpha, rot, sx, sy (étirement), ink { color, px }, ink2 (liseré extérieur), ghost (couleur : silhouette seule). */
export function sprite(ctx, A, name, key, x, y, k, flip, o = {}) {
  const f = A.atlas[name] && A.atlas[name][key];
  if (!f) return;
  const [sx, sy, w, h, ax] = f;
  ctx.save(); ctx.translate(x, y);
  if (o.rot) ctx.rotate(o.rot);
  ctx.scale((flip ? -k : k) * (o.sx || 1), k * (o.sy || 1));
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  if (o.ink2) { const r = Math.max(1, Math.round(o.ink2.px / k)); ctx.drawImage(inked(A, name, key, o.ink2.color, r), -ax - r, -h - r); } // liseré extérieur
  if (o.ghost) { ctx.drawImage(silhouette(A, name, key, o.ghost), -ax, -h); ctx.restore(); return; } // fantôme : silhouette seule
  if (o.ink) { const r = Math.max(1, Math.round(o.ink.px / k)); ctx.drawImage(inked(A, name, key, o.ink.color, r), -ax - r, -h - r); }
  ctx.drawImage(A.img[name], sx, sy, w, h, -ax, -h, w, h);
  if (o.flash > 0) {
    ctx.globalAlpha = (o.alpha ?? 1) * Math.min(1, o.flash);
    ctx.drawImage(silhouette(A, name, key, o.flashColor || '#fff'), -ax, -h);
  }
  ctx.restore();
}

/** Dessine une image d'atlas « contenue » dans une boîte (portraits, visages). */
export function fit(ctx, A, name, key, x, y, w, h, alignBottom = true) {
  const f = A.atlas[name] && A.atlas[name][key];
  if (!f) return;
  const k = Math.min(w / f[2], h / f[3]), dw = f[2] * k, dh = f[3] * k;
  ctx.drawImage(A.img[name], f[0], f[1], f[2], f[3], x + (w - dw) / 2, alignBottom ? y + h - dh : y + (h - dh) / 2, dw, dh);
}
