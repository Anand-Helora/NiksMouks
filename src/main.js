// Amorçage : chargement des atlas, boucle de jeu robuste, résolution adaptative, état du pad tactile.
import { VIEW, HEROES, ENEMIES } from './config.js';
import { createGame } from './game.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { draw } from './screens.js';
import { text, BODY } from './draw.js';
import { MOVES } from './moves.js';
import { setReduced, systemPrefersReduced } from './tokens.js';
import * as REG from './reglages.js';
import { createManette } from './manette.js';
import { createBorne } from './attraction.js';

const NAMES = [...HEROES.map((h) => h.id), ...Object.keys(ENEMIES), 'portraits', 'faces']; // dérivé des données : un 8e héros ne demande aucune retouche ici
const KEY = 'nixmouks-records';
const storage = { // tableau des records { copains: [...], arcade: [...] } ; validé à la lecture par rules.normalizeRecords
  load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } },
  save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* stockage indisponible : les records restent en mémoire */ } },
};

function loadImage(name) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve([name, im]);
    im.onerror = () => reject(new Error(`Image introuvable : assets/${name}.webp`));
    im.src = `assets/${name}.webp`;
  });
}

async function boot() {
  const canvas = document.getElementById('game'), ctx = canvas.getContext('2d'), status = document.getElementById('status');
  const body = document.body, superBtn = document.querySelector('#pad .s');
  const portrait = matchMedia('(orientation: portrait)');
  const landscapeButton = document.getElementById('landscape');
  let wantsLandscape = false;
  function turned() { return wantsLandscape && portrait.matches; }
  function localPoint(e, element) {
    const r = element.getBoundingClientRect();
    return turned() ? { x: e.clientY - r.top, y: r.right - e.clientX }
      : { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  const audio = createAudio();
  const input = createInput(window, () => audio.unlock(), document.querySelectorAll('[data-act]'), { zone: document.getElementById('zone'), ring: document.getElementById('stick'), point: e => localPoint(e, document.getElementById('pad')) });
  const touch = matchMedia('(pointer: coarse)').matches;
  if (touch) body.classList.add('touch');

  // Réglages de confort (S2-T4 J3-J4) : un seul objet, lu au démarrage, réglé dans le panneau de la PAUSE.
  const store = (() => { try { return window.localStorage; } catch { return null; } })();
  let reg = REG.lire(store), apercuT = 0;
  const panel = document.getElementById('reglages');
  const appliquerTout = () => {
    REG.appliquerSon(audio, reg);
    setReduced(reg.effets ? reg.effets === 'reduits' : null);
    REG.appliquerPage(reg, { root: document.documentElement, body, systeme: systemPrefersReduced() });
  };
  const peindre = () => panel?.querySelectorAll('[data-reglage]').forEach((b) => {
    const k = b.dataset.reglage; b.textContent = REG.etiquette(reg, k);
    if (k === 'son' || k === 'gaucher') b.setAttribute('aria-pressed', String(!!reg[k]));
    if (k === 'vibration') b.setAttribute('aria-pressed', String(reg.vibration !== false));
  });
  if (panel) {
    if (!('vibrate' in navigator)) panel.querySelector('[data-reglage=vibration]')?.remove(); // iPhone : pas de case qui ne fait rien
    if (!document.documentElement.requestFullscreen) panel.querySelector('[data-reglage=plein]')?.remove();
    panel.addEventListener('pointerdown', (e) => e.stopPropagation()); // le toucher ne traverse pas vers REPRENDRE ou MENU
    panel.addEventListener('click', (e) => {
      const b = e.target.closest('[data-reglage]'); if (!b) return;
      e.preventDefault(); e.stopPropagation(); const k = b.dataset.reglage;
      if (k === 'plein') { if (document.fullscreenElement) document.exitFullscreen?.(); else goFull(); return; }
      reg = REG.suivant(reg, k); appliquerTout(); REG.ecrire(store, reg); peindre();
      audio.sfx(k === 'bruitages' || k === 'vibration' ? 'ok' : 'move'); // « ok » au nouveau niveau de BRUITAGES (0 = silence, preuve)
      if (k === 'vibration' && reg.vibration) navigator.vibrate?.(30);
      if (k === 'boutons' || k === 'opacite' || k === 'gaucher') { body.classList.add('apercu'); clearTimeout(apercuT); apercuT = setTimeout(() => body.classList.remove('apercu'), 1200); }
    });
  }
  appliquerTout(); peindre();

  // Résolution (TR2-E7) : plafonnée (2, ou 1,5 au toucher), ajustée sur le coût RÉEL d'une image (update + draw),
  // décision toutes les 30 images, avec hystérésis pour remonter quand la machine respire.
  let scale = 1, quality = 1, game = null;
  const cap = touch ? 1.5 : 2;
  function resize() {
    const box = canvas.parentElement;
    const css = Math.min(box.clientWidth / VIEW.w, box.clientHeight / VIEW.h);
    canvas.style.width = `${VIEW.w * css}px`; canvas.style.height = `${VIEW.h * css}px`;
    scale = Math.min(cap, Math.max(0.75, css * (window.devicePixelRatio || 1) * quality));
    canvas.width = Math.round(VIEW.w * scale); canvas.height = Math.round(VIEW.h * scale);
  }
  function updateOrientation() {
    body.classList.toggle('turned', turned());
    landscapeButton.textContent = turned() ? 'Revenir en portrait' : 'Jouer en paysage';
    landscapeButton.setAttribute('aria-pressed', String(turned()));
    input.clear();
    resize();
  }
  landscapeButton.addEventListener('click', () => { wantsLandscape = !wantsLandscape; updateOrientation(); });
  portrait.addEventListener('change', updateOrientation);
  window.addEventListener('resize', resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas.parentElement);
  resize();

  let A;
  try {
    const fonts = ['40px Bangers', '600 20px "Barlow Condensed"', '700 20px "Barlow Condensed"'].map((f) => document.fonts?.load(f));
    const [imgs] = await Promise.all([Promise.all(NAMES.map(loadImage)), Promise.all(fonts).catch(() => {})]);
    A = { atlas: window.NIX_ATLAS, img: Object.fromEntries(imgs), sil: new Map() };
  } catch (err) {
    status.textContent = `Chargement impossible. ${err.message}. Garde le dossier « assets » à côté de index.html.`;
    console.error(err);
    return;
  }
  status.remove();

  const seed = Number(new URLSearchParams(location.search).get('seed')) || undefined;
  game = createGame({ audio, storage, seed });
  game.touch = touch;
  // La borne (S2-T5 J6-J7) : mode attraction (affiche → démo → scores) et générique, hors de game.js
  const borne = createBorne({ createGame });
  canvas.addEventListener('pointerdown', (e) => {
    audio.unlock();
    if (borne.capte(game)) return; // démo, scores, générique : le toucher interrompt et est avalé
    const point = localPoint(e, canvas);
    game.click(point.x * VIEW.w / canvas.clientWidth, point.y * VIEW.h / canvas.clientHeight, input);
  });
  // Le plein écran est facultatif et répond au bouton dédié.
  const goFull = async () => {
    try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); } catch { /* la partie continue dans la page */ }
  };
  if (!document.documentElement.requestFullscreen) document.getElementById('fs')?.remove(); // iPhone : pas de bouton qui ne fait rien
  document.getElementById('fs')?.addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen?.(); else goFull(); });
  const autoPause = () => { game.pause(); input.clear(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); audio.suspend(document.hidden); });
  window.addEventListener('blur', autoPause);
  window.__nix = { game, input, borne, paint: (c) => draw(c, A, game, audio) }; // crochets pour les tests de bout en bout et le banc de coût (S2-T2 J4)

  // leçons acquises (S2-T3 J7) : retenues d'une visite à l'autre, sans jamais bloquer le jeu si le stockage manque
  try { game.tuto = JSON.parse(localStorage.getItem('nixmouks-tuto')) || {}; } catch { game.tuto = {}; }
  const stickRing = document.getElementById('stick');
  let teach = '', armed = false;

  const manette = createManette(input, () => game.mode); // A/B poings, X élan, Y super, RB héros, START pause (S2-T4 J8)
  let last = 0, failed = null, mode = '';
  const work = [];
  function showError() { // dessiné hors de draw() : visible même si le rendu lui-même a planté (TR2-E1)
    try {
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.fillStyle = 'rgba(9,6,20,.9)'; ctx.fillRect(0, 200, VIEW.w, 140);
      text(ctx, 'Oups, le jeu a rencontré une erreur.', VIEW.w / 2, 260, { font: BODY(28), color: '#ffd24a', align: 'center' });
      text(ctx, 'Recharge la page pour rejouer. Détail dans la console.', VIEW.w / 2, 296, { font: BODY(20, 600), color: '#fff', align: 'center' });
    } catch { /* dernier recours : rien d'autre à faire */ }
  }
  function frame(now) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0); last = now;
    const t0 = performance.now();
    if (!failed) {
      try {
        manette.poll(dt); game.update(dt, borne.update(dt, input, game)); input.endFrame();
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        if (!borne.draw(ctx, A, game)) draw(ctx, A, game, audio);
        const auto = borne.phase !== 'affiche' || !!borne.gen; // l'ordinateur joue : bruitages bas, aucune vibration, jamais de déverrouillage
        if (auto !== audio.demo) { audio.setDemo(auto); if (borne.gen) audio.music('generique'); else if (auto) audio.music('attraction'); else if (game.mode === 'title') audio.music('title'); }
        if (borne.phase !== body.dataset.borne) body.dataset.borne = borne.phase; // crochet e2e
      } catch (err) { failed = err; console.error('NixMouks :', err); }
    }
    if (failed) showError();
    if (game.mode !== mode) { mode = game.mode; body.dataset.mode = mode; }
    const t = game.mode === 'play' && game.lesson ? game.lesson.act : ''; // le vrai bouton bat pendant la leçon
    if (t !== teach) { teach = t; body.dataset.teach = t; }
    const a = game.mode === 'play' && game.player && (game.player.runT || 0) >= MOVES.dash.runAfter; // anneau blanc : l'élan est armé
    if (a !== armed && stickRing) { armed = a; stickRing.classList.toggle('armed', a); body.classList.toggle('arme', a); } // anneau ET POINGS (S2-T4 J2)
    if (audio.muted === reg.son) { reg = { ...reg, son: !audio.muted }; REG.ecrire(store, reg); peindre(); } // la touche M est mémorisée
    if (game.tutoDirty) { game.tutoDirty = false; try { localStorage.setItem('nixmouks-tuto', JSON.stringify(game.tuto)); } catch { /* navigation privée */ } }
    if (superBtn && game.mode === 'play') {
      superBtn.classList.toggle('ready', game.sup >= MOVES.super.cost);
      superBtn.style.setProperty('--hero', HEROES[game.active]?.color || '#ffd24a');
    }
    if (!failed && game.mode === 'play') {
      work.push(performance.now() - t0);
      if (work.length >= 30) {
        const p95 = work.sort((a, b) => a - b)[Math.floor(work.length * 0.95)];
        work.length = 0;
        if (p95 > 12 && quality > 0.45) { quality *= 0.85; resize(); }
        else if (p95 < 5 && quality < 1) { quality = Math.min(1, quality * 1.1); resize(); }
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
boot();
