// Décors dessinés au canvas, avec parallaxe. Aucun fichier image.
import { VIEW, FLOOR } from './config.js';
import { DECOR } from './tokens.js';

const W = VIEW.w, H = VIEW.h, HORIZON = FLOOR.top - 14;
const hash = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

// Les dégradés sont créés une seule fois puis réutilisés (aucune allocation par image, TR1-D9).
const CACHE = new Map();
function grad(ctx, y0, y1, stops) {
  const key = `${y0}|${y1}|${stops.join(';')}`;
  let g = CACHE.get(key);
  if (!g) {
    g = ctx.createLinearGradient(0, y0, 0, y1);
    stops.forEach(([o, c]) => g.addColorStop(o, c));
    CACHE.set(key, g);
  }
  return g;
}
/** Appelle fn(i, xÉcran) pour chaque élément répété visible. */
function tile(cam, parallax, step, margin, fn) {
  const off = cam * parallax, first = Math.floor((off - margin) / step);
  for (let i = first; i * step - off < W + margin; i++) fn(i, i * step - off);
}

function skyline(ctx, cam, parallax, base, color, seed, lit) {
  tile(cam, parallax, 64, 80, (i, x) => {
    const h = 40 + hash(i + seed) * 110, w = 44 + hash(i * 3 + seed) * 30;
    ctx.fillStyle = color; ctx.fillRect(x, base - h, w, h);
    if (lit) {
      ctx.fillStyle = lit;
      for (let r = 0; r < h / 14 - 1; r++) for (let c = 0; c < 3; c++)
        if (hash(i * 31 + r * 7 + c + seed) > 0.62) ctx.fillRect(x + 6 + c * 12, base - h + 8 + r * 14, 6, 7);
    }
  });
}

function floor(ctx, cam, top, colors, line) {
  ctx.fillStyle = grad(ctx, top, H, colors); ctx.fillRect(0, top, W, H - top);
  ctx.strokeStyle = line; ctx.lineWidth = 1.5;
  for (const f of [0.12, 0.3, 0.55, 0.85]) { const y = top + (H - top) * f; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  tile(cam, 1, 190, 300, (i, x) => {
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + (x - W / 2) * 0.45, H); ctx.stroke();
  });
}

function quai(ctx, cam, t) {
  ctx.fillStyle = grad(ctx, 0, HORIZON, [[0, '#231942'], [0.45, '#8e3b63'], [0.8, '#e8794a'], [1, '#f9b55a']]);
  ctx.fillRect(0, 0, W, HORIZON);
  const sx = 690 - cam * 0.02;
  ctx.fillStyle = 'rgba(255,214,130,.25)'; ctx.beginPath(); ctx.arc(sx, 238, 110, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe2a0'; ctx.beginPath(); ctx.arc(sx, 238, 62, 0, 7); ctx.fill();
  skyline(ctx, cam, 0.12, 300, '#5a2b5e', 5);
  tile(cam, 0.3, 430, 300, (i, x) => { // grues portuaires
    ctx.strokeStyle = '#2a1a3a'; ctx.fillStyle = '#2a1a3a'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(x, 310); ctx.lineTo(x + 26, 110); ctx.lineTo(x + 52, 310); ctx.stroke();
    ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x - 90, 118); ctx.lineTo(x + 210, 96); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 26, 70); ctx.lineTo(x - 90, 118); ctx.moveTo(x + 26, 70); ctx.lineTo(x + 210, 96);
    ctx.moveTo(x + 150, 100); ctx.lineTo(x + 150, 190 + Math.sin(t + i) * 8); ctx.stroke();
    ctx.fillRect(x + 12, 60, 28, 62); ctx.fillRect(x + 138, 190 + Math.sin(t + i) * 8, 24, 14);
  });
  ctx.fillStyle = grad(ctx, 296, HORIZON, [[0, '#b0506a'], [1, '#3a2850']]); ctx.fillRect(0, 296, W, HORIZON - 296);
  ctx.fillStyle = 'rgba(255,220,150,.5)';
  for (let i = 0; i < 26; i++) {
    const y = 300 + hash(i) * 36, x = ((hash(i + 9) * 1400 - cam * 0.5 + Math.sin(t * 1.5 + i) * 6) % 1100 + 1100) % 1100 - 70;
    ctx.fillRect(x, y, 22 + hash(i + 3) * 40, 2);
  }
  const cols = DECOR.containers; // en retrait : le contour rouge d'une attaque annoncée s'en détache (S2-T1 J9)
  tile(cam, 1, 156, 200, (i, x) => { // conteneurs
    if (((i % 5) + 5) % 5 === 4) return;
    const n = hash(i) > 0.45 ? 2 : 1;
    for (let r = 0; r < n; r++) {
      const y = HORIZON - 4 - (r + 1) * 66;
      ctx.fillStyle = cols[Math.floor(hash(i * 7 + r) * cols.length)]; ctx.fillRect(x, y, 150, 64);
      ctx.fillStyle = 'rgba(0,0,0,.22)'; for (let k = 8; k < 150; k += 14) ctx.fillRect(x + k, y + 5, 5, 54);
      ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(x, y, 150, 4);
      ctx.fillStyle = 'rgba(20,10,30,.35)'; ctx.fillRect(x, y + 60, 150, 4);
    }
  });
  floor(ctx, cam, HORIZON - 4, [[0, '#6a5a66'], [0.25, '#51475a'], [1, '#2b2638']], 'rgba(20,14,30,.3)');
  ctx.fillStyle = '#e8b93c'; ctx.fillRect(0, HORIZON - 4, W, 5);
  tile(cam, 1.25, 330, 80, (i, x) => { // bollards au premier plan
    ctx.fillStyle = '#17131f'; ctx.fillRect(x, H - 34, 30, 34); ctx.fillRect(x - 8, H - 42, 46, 12);
  });
}

function entrepot(ctx, cam, t) {
  ctx.fillStyle = grad(ctx, 0, HORIZON, [[0, '#15131c'], [1, '#34293a']]); ctx.fillRect(0, 0, W, HORIZON);
  ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1;
  for (let y = 20; y < HORIZON; y += 22) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  tile(cam, 1, 44, 50, (i, x) => { for (let r = 0; r < 16; r++) { const y = 20 + r * 22; ctx.beginPath(); ctx.moveTo(x + (r % 2) * 22, y); ctx.lineTo(x + (r % 2) * 22, y + 22); ctx.stroke(); } });
  tile(cam, 1, 480, 300, (i, x) => {
    ctx.fillStyle = '#0d1a33'; ctx.fillRect(x + 150, 50, 180, 110); // fenêtre
    ctx.fillStyle = 'rgba(120,170,255,.55)';
    for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) ctx.fillRect(x + 156 + a * 58, 56 + b * 52, 52, 46);
    const tag = ['NIX', 'MOUKS', 'QUAI OUEST', 'BOUM !'][((i % 4) + 4) % 4];
    ctx.save(); ctx.translate(x + 240, 250); ctx.rotate(-0.06);
    ctx.font = '54px Bangers, Impact, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = ['#e2574c', '#3fc7c0', '#e0b34a', '#a86bff'][((i % 4) + 4) % 4]; ctx.globalAlpha = 0.55;
    ctx.fillText(tag, 0, 0); ctx.restore();
    ctx.fillStyle = '#1b1820'; ctx.fillRect(x - 22, 0, 44, HORIZON); // pilier
    ctx.fillStyle = '#e8b93c'; for (let s = 0; s < 4; s++) ctx.fillRect(x - 22, HORIZON - 60 + s * 16, 44, 7);
    for (let s = 0; s < 2; s++) { // enceintes
      const bx = x + 360, by = HORIZON - 6 - (s + 1) * 70;
      ctx.fillStyle = '#0f0e14'; ctx.fillRect(bx, by, 76, 68);
      ctx.fillStyle = '#2b2a35'; ctx.beginPath(); ctx.arc(bx + 38, by + 34, 24 + Math.sin(t * 12) * 1.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#0f0e14'; ctx.beginPath(); ctx.arc(bx + 38, by + 34, 9, 0, 7); ctx.fill();
    }
  });
  floor(ctx, cam, HORIZON - 4, [[0, '#57504c'], [0.3, '#433d3c'], [1, '#221f22']], 'rgba(0,0,0,.28)');
  ctx.fillStyle = '#1b1820'; ctx.fillRect(0, HORIZON - 8, W, 8);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  tile(cam, 1, 320, 300, (i, x) => { // lampes suspendues
    ctx.fillStyle = grad(ctx, 40, 500, [[0, 'rgba(255,220,140,.30)'], [1, 'rgba(255,220,140,0)']]); ctx.beginPath(); ctx.moveTo(x + 150, 40); ctx.lineTo(x + 20, 520); ctx.lineTo(x + 280, 520); ctx.fill();
  });
  ctx.restore();
  tile(cam, 1, 320, 300, (i, x) => { ctx.fillStyle = '#0a0a0e'; ctx.fillRect(x + 148, 0, 4, 30); ctx.fillRect(x + 130, 28, 40, 12); });
}

function toit(ctx, cam, t) {
  ctx.fillStyle = grad(ctx, 0, HORIZON, [[0, '#070a1c'], [0.7, '#231a4d'], [1, '#4a2a6a']]); ctx.fillRect(0, 0, W, HORIZON);
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.3 + 0.6 * Math.abs(Math.sin(t * (0.5 + hash(i)) + i))})`;
    ctx.fillRect(((hash(i) * 1300 - cam * 0.02) % W + W) % W, hash(i + 50) * 220, 2, 2);
  }
  ctx.fillStyle = '#f3efd8'; ctx.beginPath(); ctx.arc(170 - cam * 0.01, 84, 36, 0, 7); ctx.fill();
  skyline(ctx, cam, 0.15, 318, '#1a1640', 11, 'rgba(255,210,120,.55)');
  skyline(ctx, cam, 0.4, 330, '#100d2b', 77, 'rgba(120,220,255,.5)');
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; // projecteurs
  tile(cam, 1, 300, 400, (i, x) => {
    const a = Math.sin(t * 1.3 + i * 1.7) * 0.5, c = ['255,80,120', '80,200,255', '190,110,255'][((i % 3) + 3) % 3];
    ctx.save(); ctx.translate(x + 150, 26); ctx.rotate(a);
    ctx.fillStyle = grad(ctx, 0, 430, [[0, `rgba(${c},.42)`], [1, `rgba(${c},0)`]]); ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-90, 430); ctx.lineTo(90, 430); ctx.lineTo(6, 0); ctx.fill(); ctx.restore();
  });
  ctx.restore();
  ctx.fillStyle = '#0b0a14'; ctx.fillRect(0, 14, W, 12); // pont de lumières
  tile(cam, 1, 50, 60, (i, x) => { ctx.strokeStyle = '#0b0a14'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, 14); ctx.lineTo(x + 25, 2); ctx.lineTo(x + 50, 14); ctx.stroke(); });
  ctx.fillStyle = '#1c1830'; ctx.fillRect(0, HORIZON - 44, W, 44); // parapet
  ctx.fillStyle = '#2c2748'; ctx.fillRect(0, HORIZON - 48, W, 7);
  tile(cam, 1, 36, 40, (i, x) => { // guirlande
    ctx.fillStyle = ['#ff5078', '#50c8ff', '#ffd24a', '#8dff9a'][((i % 4) + 4) % 4];
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 5 + i); ctx.beginPath(); ctx.arc(x, HORIZON - 30 + Math.sin(i) * 5, 4, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  });
  floor(ctx, cam, HORIZON - 4, [[0, '#3a3558'], [0.3, '#2b2746'], [1, '#131126']], 'rgba(120,110,200,.16)');
}

const THEMES = { quai, entrepot, toit };
export function drawBackdrop(ctx, theme, cam, t) { THEMES[theme](ctx, cam, t); }
