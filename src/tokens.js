// NixMouks — jetons de design (siège design-b, S2-T1). Proposition pour src/tokens.js.
// Règle : aucun code couleur, aucune taille de texte hors de ce fichier (sauf HEROES[].color dans config.js
// et la palette DECOR ci-dessous). Unités = pixels du canvas 960×540 (« u »). Sur téléphone 844×390 : 1 u = 0,72 px CSS.

/** Rôles de couleur. Une teinte = un sens. */
export const C = {
  ink: '#12091c',            // seul contour / ombre portée (remplace les 27 « #000 »)
  surface: ['#0b0714', '#150f24', '#2a2140', '#3a3050'], // 0 page · 1 fond d'écran · 2 carte · 3 carte relevée / piste de jauge
  text: { hi: '#ffffff', mid: '#cfc6dd', low: '#a79dbb', off: '#8f86a6' }, // off = désactivé / K.-O. (4,4:1 sur carte, au lieu de 2,7:1)
  accent: '#ffd24a',         // interface seulement : titre, score, bouton principal, sélection de lettre
  accentHi: '#ffe36e',       // onomatopées, GO !, combo (texte « cri »)
  life: '#57d96b',           // la vie, partout (ATH, banc, relais, fin, ennemis)
  danger: '#ff3b2f',         // aplats : vie basse, barre de boss, contour d'annonce, croix K.-O., bord d'écran
  dangerText: '#ff6a5a',     // le même sens en texte sur fond sombre
  dangerDeep: '#b3261e',     // contour du texte « cri »
  info: '#3fa9ff',           // « le jeu te demande une action » : chope, tape !, traînée de ruée
  infoHi: '#bfe8ff',         // éclat d'armure
  ok: '#8dff9a',             // réussite : record, niveau terminé, canette renvoyée
  wave: '#ff4fd8',           // danger au sol (ondes) : seule teinte magenta du jeu
  acid: '#b6ff3a',           // la canette de Vert Acide (S2-T1 J3)
  paper: '#fff3d6', paperOff: '#cfc3a4', // papier des écrans-affiches (print.js) ET des cases de réglages (T5 design-b P1)
  idle: '#9d92c4',           // SUPER au repos, bouton DOM (S2-T4 J9, ≥ 3:1)
};
// Les couleurs des héros (config.js) disent QUI (nom, fond de portrait, jauge super, effets du super), jamais un ÉTAT.

/** LE décalage d'encre (S2-T2 J4) : une seule source, lue par print.js (affiches) et la carte de boss (S2-T5 J8). */
export const CALAGE = { dx: 5, dy: 4 };

export const SCRIM = { hud0: 'rgba(11,7,20,0)', dim: 'rgba(11,7,20,.55)', ink92: 'rgba(18,9,28,.92)', ink35: 'rgba(18,9,28,.35)', hud: 'rgba(11,7,20,.88)', modal: 'rgba(11,7,20,.88)', banner: 'rgba(11,7,20,.72)', stage: 'rgba(18,9,28,.22)' };

/** Typographie : 6 tailles d'affichage (Bangers) au lieu de 20, 3 tailles de texte (Barlow Condensed) au lieu de 9, 3 contours au lieu de 9. */
export const TYPE = {
  display: { xs: 20, s: 28, m: 40, l: 56, xl: 80, xxl: 112 },
  stroke: { xs: 4, s: 4, m: 6, l: 6, xl: 10, xxl: 10 },
  body: { s: 22, m: 24, l: 28 },   // 22 u × 375/540 = 15,3 px CSS au 667×375 : plancher 15 px (T5). Plus aucun 16-21.
  weight: { text: 600, label: 700 },
  logo: 168,
};
/** Grille : marge 20, 12 colonnes de 62, gouttière 16, pas vertical 8. */
export const GRID = { w: 960, h: 540, margin: 20, cols: 12, col: 62, gutter: 16, row: 8, hud: 96 };
export const colX = (i) => GRID.margin + i * (GRID.col + GRID.gutter);                       // i = 0..11
export const colW = (span) => span * GRID.col + (span - 1) * GRID.gutter;

/** Composants : quatre, pas plus. Dimensions et états. */
export const UI = {
  outline: 3,                       // contour encre de toute carte / jauge / bouton
  shadow: { dx: 4, dy: 5 },         // ombre dure encre (jamais de flou, sauf jauge super prête)
  focus: { width: 3, color: C.text.hi, gap: 3 }, // LA sélection : cadre blanc extérieur, sur tous les écrans (jamais la couleur seule)
  button: { h: 64, minW: 200, primary: { fill: C.accent, text: C.ink }, secondary: { fill: C.surface[3], text: C.text.hi } },
  gauge: { life: { h: 18 }, superBar: { h: 10, cells: 2 }, mini: { h: 6 }, boss: { h: 14 }, skew: 0.6, track: C.surface[3], lowAt: 0.3 },
  card: { fill: C.surface[2], off: C.surface[1], pad: 8, header: 6 },   // header = bandeau couleur du héros en haut de carte
  face: { s: 36, m: 64, l: 108 },   // ATH · sélection et fins · carte de relais
  fighterCard: { w: 124, h: 192, gap: 8, x0: 22, y: 112 }, // 7 cartes sur une ligne : 7×124 + 6×8 = 916
  panel: { fill: SCRIM.banner, rule: 4 },                   // cartouche : bandeau de niveau, annonce de boss
};

/**
 * Mouvement (S2-T4 J5) : les effets réduits sont une VARIANTE DES JETONS, pas des `if` semés dans le code.
 * Chaque site lit motion().<jeton>. Réduit : pas de secousse, télégraphes fixes, aucune pulsation, rien au-dessus de 3 Hz,
 * bandes figées, cadre d'encaisse fin. Le gel d'impact (hitstop) et les deux fantômes de l'élan (ils ne clignotent pas) restent.
 */
export const MOTION = {
  fast: 0.12, base: 0.2, slow: 0.4, pulseHz: 1.2, telegraphHz: 6.67,
  full: { pulse: true, telegraph: 0.07, shake: 1, ghosts: 2, hurt: { width: 26, alpha: 2.5 }, blinkHz: 16, phaseBlink: true, ease: true, stripes: true, sway: true },
  reduced: { pulse: false, telegraph: 0, shake: 0, ghosts: 2, hurt: { width: 12, alpha: 1 }, blinkHz: 3, phaseBlink: false, ease: false, stripes: false, sway: false },
};
let prefReduced = null; // null = suivre le système ; true / false = choix du joueur (réglages, S2-T4 J3)
const systemReduced = () => { const mm = globalThis.window?.matchMedia ?? globalThis.matchMedia; return typeof mm === 'function' && !!mm.call(globalThis.window ?? globalThis, '(prefers-reduced-motion: reduce)')?.matches; };
/** Le seul endroit du JS qui lit prefers-reduced-motion. */
export const isReduced = () => prefReduced ?? systemReduced();
export const setReduced = (v) => { prefReduced = v === true || v === false ? v : null; };
export const systemPrefersReduced = systemReduced;
/** LE point d'accès : motion().shake, motion().ghosts… et .reduced pour les cas binaires. */
export const motion = () => (isReduced() ? { ...MOTION.reduced, reduced: true } : { ...MOTION.full, reduced: false });
/** Clignotement borné : vrai/faux à `hz`, plafonné à 3 Hz en effets réduits. */
export const blink = (t, hz) => Math.floor(t * Math.min(hz, isReduced() ? 3 : hz) * 2) % 2 === 1;

/** Décors : palette sourde. Aucune teinte de C.danger / C.info / C.accent derrière les combattants (y 160..356). */
export const DECOR = {
  containers: ['#6f3944', '#2f4f63', '#5f4b2e', '#36524a', '#573a5c', '#4b4e5a'], // remplace backdrops.js:67 (luminance ≤ 0,09 : le contour danger s'en détache à ≥ 2,2:1)
  quayLine: '#a8904a',              // remplace #e8b93c (backdrops.js:80,101) : le jaune vif est réservé à l'interface
  veil: { y0: 104, y1: 342, from: 'rgba(18,9,28,0)', to: SCRIM.stage }, // voile de scène, un dégradé en cache, posé après le décor
  graffitiAlpha: 0.22,              // au lieu de .55 (backdrops.js:98)
  spotAlpha: 0.22,                  // projecteurs du toit, au lieu de .42 (backdrops.js:132)
  lampAlpha: 0.18,                  // lampes de l'entrepôt, au lieu de .30 (backdrops.js:113)
  garland: { blink: false, alpha: 0.7 }, // backdrops.js:141 : plus de clignotement à hauteur de tête
};

// --- Vérification (node check.mjs) ---
const lum = (hex) => { const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
export const contrast = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
