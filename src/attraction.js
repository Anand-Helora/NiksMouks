// La borne (S2-T5 J6-J7, d'après retro-a). Mode attraction et générique, HORS de game.js :
// la partie réelle n'est jamais modifiée (verrou COPAINS, bornes ARCADE et empreinte de combat inchangés).
//   AFFICHE (titre réel, 15 s sans geste) → DÉMO (bande rejouée, ≤ 24 s) → SCORES (8 s) → AFFICHE …, bandes en alternance.
//   Premier geste pendant DÉMO ou SCORES : retour à l'affiche, geste avalé (il ne choisit pas de mode).
//   La démo est une SECONDE partie, graine fixe, audio muet, stockage muet : aucun record ne peut s'écrire.
//   Générique de victoire : 26 s, passable après 1 s, puis l'écran de fin habituel (records, REJOUER).
import { HEROES, ENEMIES, MODES } from './config.js';
import { draw } from './screens.js';
import { blink } from './tokens.js';
import { BANDES } from './demo-bandes.js';
import { createTapeInput } from './demo-bande.js';
import { INK, PAPER, PAPER_OFF, SPOT, DISPLAY, BODY, feuille, encre, bandeau, titre, tampon, spriteImprime, visage, rectPts, txt, calque } from './print.js';

export const BORNE = { affiche: 15, demo: 24, scores: 8, step: 1 / 60, maxSteps: 4, invite: 1.25 };
export const GEN = { total: 26, skip: 1, hero: 2.07, t0: 3, faune: 17, merci: 21, walk: 1160, sol: 462 };
const ANY = ['ok', 'a1', 'a2', 'super', 'swap', 'pause', 'left', 'right', 'up', 'down', 'mute'];
const FIN_DEMO = new Set(['continue', 'entry', 'gameover', 'victory', 'stageclear']); // la démo ne va jamais jusqu'à un record
const SKIP = ['ok', 'a1', 'a2', 'super', 'pause'];
const NONE = { hit: () => false, digit: () => -1, axisX: () => 0, axisY: () => 0, press() {}, endFrame() {}, clear() {}, held: new Set() };
const MUET = { sfx() {}, music() {}, stinger() {}, setPaused() {}, setIntensity() {}, setDanger() {}, suspend() {}, toggleMute() {}, unlock() {}, takeFresh: () => false, muted: false };
const six = (n) => String(n).padStart(6, '0');
const geste = (inp) => ANY.some((a) => inp.hit(a)) || inp.axisX() !== 0 || inp.axisY() !== 0;

export function createBorne({ createGame }) {
  const b = { phase: 'affiche', t: 0, n: 0, demo: null, tape: null, acc: 0, gen: null, lastMode: '' };
  const versAffiche = () => { b.phase = 'affiche'; b.t = 0; b.demo = null; b.tape = null; };

  function lanceDemo(game) {
    const d = BANDES[b.n++ % BANDES.length];
    const snap = game.records; // les records réels s'affichent dans l'ATH de la démo… et n'y sont jamais écrits
    b.demo = createGame({ audio: MUET, storage: { load: () => snap, save() {} }, seed: d.seed });
    b.demo.tuto = {}; b.demo.touch = false; // comme à l'enregistrement : sinon la partie diverge
    b.tape = createTapeInput(d); b.phase = 'demo'; b.t = 0; b.acc = 0;
  }

  /** À appeler avant game.update : renvoie l'entrée à donner au jeu (NONE quand la borne avale le geste). */
  b.update = (dt, input, game) => {
    if (game.mode !== b.lastMode) { if (game.mode === 'victory') b.gen = { t: 0 }; else b.gen = null; if (game.mode !== 'title') versAffiche(); b.lastMode = game.mode; }
    if (b.gen) { // générique de victoire
      b.gen.t += dt;
      if (b.gen.t >= GEN.total) { b.gen = null; return input; }
      if (b.gen.t >= GEN.skip && SKIP.some((a) => input.hit(a))) b.gen = null; // le geste qui passe le générique ne REJOUE pas
      return NONE;
    }
    if (game.mode !== 'title') return input;
    b.t += dt;
    if (b.phase === 'affiche') {
      if (geste(input)) b.t = 0;
      else if (b.t >= BORNE.affiche) lanceDemo(game);
      return input;
    }
    if (geste(input)) { versAffiche(); return NONE; } // interruption au premier geste
    if (b.phase === 'demo') {
      b.acc = Math.min(b.acc + dt, BORNE.step * BORNE.maxSteps);
      while (b.acc >= BORNE.step && b.tape.next()) { b.demo.update(BORNE.step, b.tape); b.acc -= BORNE.step; }
      const m = b.demo.mode, fini = b.t >= BORNE.demo || b.tape.done() || FIN_DEMO.has(m);
      if (fini) { b.phase = 'scores'; b.t = 0; b.demo = null; b.tape = null; }
    } else if (b.phase === 'scores' && b.t >= BORNE.scores) versAffiche();
    return NONE;
  };

  /** Le pointeur passe d'abord par la borne : true = toucher avalé (démo, scores, générique). */
  b.capte = (game) => {
    if (b.gen) { if (b.gen.t >= GEN.skip) b.gen = null; return true; }
    if (game.mode === 'title' && b.phase !== 'affiche') { versAffiche(); return true; }
    if (game.mode === 'title') b.t = 0;
    return false;
  };

  /** Dessine à la place de draw() quand la borne a la main ; renvoie true si elle a dessiné. */
  b.draw = (ctx, A, game) => {
    if (b.gen) { generique(ctx, A, game, b.gen.t); return true; }
    if (game.mode !== 'title' || b.phase === 'affiche') return false;
    if (b.phase === 'demo') {
      draw(ctx, A, b.demo, MUET);
      tampon(ctx, 'DÉMO', 884, 132, { rot: -0.1, size: 30 });
    } else scores(ctx, A, game);
    if (!blink(b.t, BORNE.invite)) { bandeau(ctx, 290, 492, 380, 34); txt(ctx, game.touch ? 'TOUCHE POUR JOUER' : 'ENTRÉE POUR JOUER', 484, 517, DISPLAY(26), SPOT.jaune, 'center'); }
    return true;
  };
  return b;
}

// ─────────────── SCORES : « LES MEILLEURS DU QUAI » (les deux tableaux, records réels, lecture seule) ───────────────
function scores(ctx, A, game) {
  const r = game.records;
  calque(ctx, game, `borne-scores|${JSON.stringify(r)}`, (c) => {
    feuille(c, { spot: SPOT.nuit, trame: { color: SPOT.nuitTrame, y0: 300, y1: 640 }, gamme: [SPOT.jaune] });
    titre(c, 'LES MEILLEURS DU QUAI', 480, 96, 64, { color: SPOT.jaune, align: 'center', rot: -0.03 });
    ['copains', 'arcade'].forEach((id, k) => {
      const x = 60 + k * 440, list = r[id] || [];
      encre(c, rectPts(x, 136, 400, 300, 0), PAPER, { e: 3, k: 1.6 });
      c.fillStyle = INK; c.fillRect(x, 136, 400, 34); txt(c, MODES[id].name, x + 200, 162, DISPLAY(28), id === 'arcade' ? SPOT.rouge : SPOT.jaune, 'center');
      for (let i = 0; i < 5; i++) {
        const y = 178 + i * 51, e = list[i];
        txt(c, `${i + 1}.`, x + 14, y + 34, BODY(22), INK);
        if (e) visage(c, A, e.hero, x + 46, y + 4, 40);
        txt(c, e ? e.name : '- - -', x + 100, y + 36, DISPLAY(32), e ? INK : PAPER_OFF);
        txt(c, six(e ? e.score : 0), x + 384, y + 36, DISPLAY(32), i === 0 && e ? SPOT.sang : INK, 'right');
      }
    });
    txt(c, '© 2026 NIXMOUKS', 32, 470, BODY(22), PAPER_OFF);
  });
}

// ─────────────── GÉNÉRIQUE de victoire (26 s) ───────────────
function generique(ctx, A, game, t) {
  feuille(ctx, { spot: SPOT.jaune, sun: { cx: 480, cy: 120, color: SPOT.miel }, trame: { color: SPOT.orange, y0: 250, y1: 600 }, gamme: [SPOT.jaune, SPOT.orange] });
  ctx.fillStyle = INK; ctx.fillRect(12, GEN.sol, 936, 528 - GEN.sol); // le sol d'encre du titre
  if (t < GEN.t0) {
    titre(ctx, 'VICTOIRE !', 484, 200, 104, { color: SPOT.rouge, align: 'center', rot: -0.03, reserve: true, k: 1.6 });
    bandeau(ctx, 290, 228, 380, 40); txt(ctx, 'LE QUAI OUEST EST LIBÉRÉ', 484, 257, DISPLAY(28), PAPER, 'center');
  } else if (t < GEN.faune) { // un héros toutes les 2 s, de gauche à droite, au pas
    const i = Math.min(HEROES.length - 1, Math.floor((t - GEN.t0) / GEN.hero)), h = HEROES[i], u = (t - GEN.t0 - i * GEN.hero) / GEN.hero;
    titre(ctx, h.name.toUpperCase(), 480, 190, 88, { color: PAPER, align: 'center', rot: -0.03, k: 1.6 });
    ctx.font = DISPLAY(28); const w = ctx.measureText(h.superName.toUpperCase()).width + 48;
    bandeau(ctx, 480 - w / 2, 214, w, 40); txt(ctx, h.superName.toUpperCase(), 484, 243, DISPLAY(28), h.color, 'center');
    txt(ctx, h.tag.toUpperCase(), 480, 290, BODY(26), INK, 'center');
    spriteImprime(ctx, A, h.id, 'marche' + (1 + (Math.floor(t / 0.12) % 4)), -100 + u * GEN.walk, GEN.sol, 0.5, false);
  } else if (t < GEN.merci) { // la faune, à l'arrêt, face au centre
    titre(ctx, 'ET LA FAUNE DU QUAI', 480, 120, 64, { color: PAPER, align: 'center', rot: -0.03 });
    Object.entries(ENEMIES).filter(([, e]) => e.name).slice(0, 4).forEach(([id, e], k) => {
      const x = 150 + k * 220;
      spriteImprime(ctx, A, id, 'marche1', x, GEN.sol, 0.42, x > 480);
      txt(ctx, e.name.toUpperCase(), x, 500, BODY(22), PAPER, 'center');
    });
  } else {
    titre(ctx, 'MERCI D’AVOIR JOUÉ', 480, 230, 88, { color: PAPER, align: 'center', rot: -0.03, k: 1.6 });
    txt(ctx, 'Musique et bruitages synthétisés en direct', 480, 300, BODY(24), INK, 'center');
    txt(ctx, 'Polices Bangers et Barlow Condensed (OFL)', 480, 332, BODY(24), INK, 'center');
    txt(ctx, `SCORE ${six(game.score)}`, 480, 506, DISPLAY(32), SPOT.jaune, 'center');
  }
  if (t >= GEN.skip && !blink(t, BORNE.invite)) txt(ctx, game.touch ? 'TOUCHE POUR PASSER' : 'ENTRÉE POUR PASSER', 930, 40, BODY(22), INK, 'right');
}
