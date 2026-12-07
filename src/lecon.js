// NixMouks — leçon en jeu, sans texte, SANS RALENTI (siège ux-b, S2-T3 J7). « lance » = l'élan (marche + POING, ou J+K).
// T3 : ×0,35 supprimé (rejeté au verdict T2) ; le temps de lecture vient du télégraphe (throwPrep 0,5 s), pas du monde ralenti ;
// leçon 'lance' (poing lancé = le verbe nouveau : course 0,35 s puis poing) ; stepLesson ne renvoie plus rien.
// Un seul cartouche, hors de la bande de combat : centre (480,130), y 106..154. Rien dans y 160..520.
// Branchements : game.js appelle stepLesson(g, dt) en mode 'play', après la carte d'étape (le monde n'est jamais ralenti) ;
// hud.js appelle drawLesson(ctx, g, draw) en fin de drawHud ; main.js pose body.dataset.teach = g.lesson?.act || ''.
import { MOVES } from './moves.js';

export const LESSON = { cx: 480, y: 106, h: 48, key: 36, gap: 8, show: 6, maxShows: 3, hitRange: 160, hpAt: 0.5, fade: 0.12, out: 0.2, lance: { approche: 40 }, lanceHold: 1.5, lanceDone: 2 }; // S2-T4 J1 : fenêtre = portée réelle de l'élan du héros, tenue ≥ 1,5 s
export const ORDER = ['can', 'swap', 'lance', 'super', 'hit', 'move']; // SUPER passe après l'élan (S2-T5 J1) // priorité : la plus urgente gagne
const KEYS = { move: ['←', '→', '↑', '↓'], hit: ['J', 'K'], super: ['L'], swap: ['TAB'], can: ['J'], lance: ['J+K'] }; // touche large « →→ » = cours (tiens la direction), puis J ; la flèche suit le sens du héros (p.dir < 0 : « ←← »)
const ACT = { move: 'stick', hit: 'a1', super: 'super', swap: 'swap', can: 'a1', lance: 'a1' }; // tactile : stick poussé (anneau) + POING G qui bat // bouton tactile à faire battre

/** Faut-il montrer la leçon `id` maintenant ? Fonction pure sur l'état du jeu. */
export function wants(id, g) {
  const p = g.player, m = g.team[g.active];
  if (id === 'move') return g.playT < 4 && g.walked < 80;
  if (id === 'hit') return g.enemies.some((e) => Math.abs(e.x - p.x) < LESSON.hitRange && Math.abs(e.y - p.y) < 40);
  if (id === 'super') return g.tuto.hit === 'ok' && g.sup >= g.superCost && g.enemies.some((e) => Math.abs(e.x - p.x) < 220);
  if (id === 'swap') return m.hp / m.max < LESSON.hpAt && g.team.some((t, i) => i !== g.active && t.hp > 0);
  // canette : dès la préparation du lancer (0,5 s) + le vol (≥ 240 u à 340 u/s) = ≥ 1,2 s de lecture, monde à vitesse normale
  if (id === 'can') return g.enemies.some((e) => e.state === 'throwPrep') || g.shots.some((s) => !s.back && Math.sign(p.x - s.x) === s.dir);
  // poing lancé : un ennemi dans la même voie, à portée de course (170..330 u), après les poings acquis
  if (id === 'lance') {
    if (g.did.lance > 0 && !g.tuto.lance) return true; // élan réussi avant toute leçon : le cartouche vient le confirmer
    // S2-T5 J1 : là où l'élan TOUCHE, armement compris (0,30 s de course + glissade) ; même voie ; jamais une cible au sol
    // ni un ennemi qui arme son coup tout près (il frapperait pendant l'armement)
    const v = g.heroSpeed || 180, near = v * (MOVES.dash.runAfter + MOVES.dash.distK) + LESSON.lance.approche, far = near + MOVES.dash.reach;
    if (g.enemies.some((e) => e.state === 'prep' && Math.abs(e.x - p.x) < 100 && Math.abs(e.y - p.y) < 40)) return false;
    return g.tuto.hit === 'ok' && g.enemies.some((e) => { const d = Math.abs(e.x - p.x);
      return d > near && d < far && Math.abs(e.y - p.y) < MOVES.dash.depth && !['down', 'fly', 'fall', 'ko'].includes(e.state); });
  }
  return false;
}
/** Leçon acquise ? Le jeu pose g.did = { walked, hits, super, swap, renvoi } (compteurs de la partie). */
export const done = (id, g) => ({ move: g.walked >= 80, hit: g.did.hits >= 3, super: g.did.super > 0, swap: g.did.swap > 0, can: g.did.renvoi > 0, lance: g.did.lance >= LESSON.lanceDone && (g.tuto.lance || 0) >= 1 })[id]; // compte après un premier affichage

/** Avance la leçon. `g.tuto` = { id: 'ok' | nombre d'affichages } (persisté sous « nixmouks-tuto »). Ne touche pas au temps du monde. */
export function stepLesson(g, dt) {
  const hidden = g.bossCard || g.stageCard || g.enemies.some((e) => e.boss);
  for (const id of ORDER) if (g.tuto[id] !== 'ok' && done(id, g)) { g.tuto[id] = 'ok'; g.tutoDirty = true; if (g.lesson?.id === id) g.lesson = null; }
  if (g.lesson) { // la leçon d'élan tient au moins 1,5 s, même si l'élan vient d'avaler la distance surveillée
    g.lesson.t += dt;
    const keep = g.lesson.id === 'lance' && g.lesson.t < LESSON.lanceHold;
    if (g.lesson.t > LESSON.show || (!keep && !wants(g.lesson.id, g))) g.lesson = null;
  }
  if (!g.lesson && !hidden) {
    const id = ORDER.find((k) => g.tuto[k] !== 'ok' && (g.tuto[k] || 0) < LESSON.maxShows && wants(k, g));
    if (id) { g.tuto[id] = (g.tuto[id] || 0) + 1; g.tutoDirty = true; g.lesson = { id, t: 0, act: id === 'lance' ? 'dash' : ACT[id] }; }
  }
  if (hidden) g.lesson = null;
}

/** Dessin du cartouche. `d` = { text, face, DISPLAY, C, SCRIM, reduced }. */
export function drawLesson(ctx, g, d) {
  const L = g.lesson; if (!L) return;
  const keys = g.touch ? [] : KEYS[L.id], kw = (k) => (k.length > 1 ? 64 : LESSON.key);
  const wKeys = g.touch ? 52 : keys.reduce((s, k) => s + kw(k) + LESSON.gap, 0) - LESSON.gap;
  const w = 12 + wKeys + 14 + 40 + 12, x0 = LESSON.cx - w / 2, y = LESSON.y, a = Math.min(1, L.t / LESSON.fade, (LESSON.show - L.t) / LESSON.out);
  ctx.save(); ctx.globalAlpha = Math.max(0, a);
  ctx.fillStyle = d.C.ink; ctx.fillRect(x0 - 3, y - 3, w + 6, LESSON.h + 6);
  ctx.fillStyle = d.C.surface[1]; ctx.fillRect(x0, y, w, LESSON.h);
  let x = x0 + 12;
  if (g.touch) cluster(ctx, x, y + 4, L.act === 'dash' ? 'a1' : L.act, d, L.act === 'dash'); // grappe miniature : le bouton à presser est jaune
  else for (const k of keys) {
    ctx.fillStyle = d.C.ink; ctx.fillRect(x + 2, y + 9, kw(k), LESSON.key);
    ctx.fillStyle = d.C.text.hi; ctx.fillRect(x, y + 6, kw(k), LESSON.key);
    ctx.strokeStyle = d.C.ink; ctx.lineWidth = 3; ctx.strokeRect(x, y + 6, kw(k), LESSON.key);
    d.text(ctx, k, x + kw(k) / 2, y + 33, { size: k.length > 1 ? 20 : 24, color: d.C.ink, align: 'center' });
    x += kw(k) + LESSON.gap;
  }
  picto(ctx, L.id, x0 + w - 12 - 40, y + 4, g, d);
  ctx.restore();
  if (L.id === 'swap') { // anneau sur la pastille de relais de l'ATH (700,38)
    const r = d.reduced ? 26 : 24 + 6 * (0.5 + 0.5 * Math.sin(g.time * Math.PI * 2 * 1.2));
    ctx.strokeStyle = d.C.ink; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(700, 38, r, 0, 7); ctx.stroke();
    ctx.strokeStyle = d.C.text.hi; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(700, 38, r, 0, 7); ctx.stroke();
  }
}

/** Grappe tactile miniature 52×40 : mêmes positions relatives que #pad (j, k, s, w) + stick à gauche pour 'move'. */
function cluster(ctx, x, y, act, d, run = false) {
  if (run) { ctx.strokeStyle = d.C.text.hi; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 4, y + 34); ctx.lineTo(x + 6, y + 34); ctx.moveTo(x + 2, y + 30); ctx.lineTo(x + 6, y + 34); ctx.lineTo(x + 2, y + 38); ctx.stroke(); } // ⟶ : tiens le stick
  const dots = act === 'stick' ? [['stick', 26, 20, 16]] : [['a1', 14, 30, 9], ['a2', 38, 22, 9], ['super', 40, 7, 6], ['swap', 22, 6, 5]];
  for (const [id, dx, dy, r] of dots) {
    ctx.fillStyle = d.C.ink; ctx.beginPath(); ctx.arc(x + dx, y + dy, r + 2.5, 0, 7); ctx.fill();
    ctx.fillStyle = id === act ? d.C.accent : d.C.surface[3]; ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, 7); ctx.fill();
  }
}

/** Pictogrammes 40×40, encre + une couleur de rôle. */
function picto(ctx, id, x, y, g, d) {
  const C = d.C; ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const ink = (w = 3) => { ctx.strokeStyle = C.ink; ctx.lineWidth = w; ctx.stroke(); };
  if (id === 'hit') { // poing : pavé + quatre phalanges + étoile d'impact
    ctx.fillStyle = C.text.hi; ctx.beginPath(); ctx.rect(6, 14, 20, 16); ctx.fill(); ink();
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.rect(6 + i * 5, 9, 5, 7); ctx.fill(); ink(2); }
    ctx.strokeStyle = C.accentHi; ctx.lineWidth = 3; for (const [a, b, c, e] of [[30, 12, 37, 8], [31, 20, 39, 20], [30, 28, 37, 32]]) { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, e); ctx.stroke(); }
  } else if (id === 'super') { // éclair couleur du héros
    ctx.fillStyle = g.heroColor || C.accent; ctx.beginPath(); [[24, 2], [8, 22], [18, 22], [14, 38], [32, 16], [21, 16]].forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath(); ctx.fill(); ink();
  } else if (id === 'can') { // canette vert acide + flèche de retour blanche
    ctx.fillStyle = C.ink; ctx.fillRect(3, 10, 14, 22); ctx.fillStyle = C.acid; ctx.fillRect(5, 12, 10, 18);
    ctx.beginPath(); ctx.arc(26, 20, 9, Math.PI * 0.9, Math.PI * 2.4); ctx.strokeStyle = C.ink; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = C.text.hi; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = C.text.hi; ctx.beginPath(); ctx.moveTo(12, 22); ctx.lineTo(22, 16); ctx.lineTo(22, 28); ctx.closePath(); ctx.fill(); ink(2);
  } else if (id === 'swap') { // visage de l'équipier le plus en forme + sa vie
    const i = g.team.reduce((b, t, k) => (k !== g.active && t.hp / t.max > (b < 0 ? 0 : g.team[b].hp / g.team[b].max) ? k : b), -1);
    if (i >= 0) d.face(ctx, i, 4, 2, 30);
    ctx.fillStyle = C.ink; ctx.fillRect(3, 34, 32, 6); ctx.fillStyle = C.life; ctx.fillRect(4, 35, i >= 0 ? 30 * g.team[i].hp / g.team[i].max : 0, 4);
  } else if (id === 'lance') { // poing lancé : buste penché 8°, trois traînées couleur héros, étoile d'impact
    ctx.strokeStyle = g.heroColor || C.accent; ctx.lineWidth = 3; for (const yy of [14, 21, 28]) { ctx.beginPath(); ctx.moveTo(1, yy); ctx.lineTo(11, yy); ctx.stroke(); }
    ctx.save(); ctx.translate(20, 22); ctx.rotate(0.14); ctx.fillStyle = C.text.hi; ctx.beginPath(); ctx.arc(0, -12, 5, 0, 7); ctx.fill(); ink(); ctx.beginPath(); ctx.rect(-5, -6, 10, 15); ctx.fill(); ink(); ctx.restore();
    ctx.fillStyle = C.text.hi; ctx.beginPath(); ctx.rect(26, 14, 9, 8); ctx.fill(); ink(2);
    ctx.strokeStyle = C.accentHi; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(37, 10); ctx.lineTo(40, 6); ctx.moveTo(38, 26); ctx.lineTo(40, 30); ctx.stroke();
  } else { // move : silhouette + chevrons
    ctx.fillStyle = C.text.hi; ctx.beginPath(); ctx.arc(14, 10, 6, 0, 7); ctx.fill(); ink(); ctx.beginPath(); ctx.rect(9, 18, 10, 16); ctx.fill(); ink();
    ctx.strokeStyle = C.text.hi; ctx.lineWidth = 3; for (const o of [24, 31]) { ctx.beginPath(); ctx.moveTo(o, 14); ctx.lineTo(o + 6, 22); ctx.lineTo(o, 30); ctx.stroke(); }
  }
  ctx.restore();
}

