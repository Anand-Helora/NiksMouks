// Réglages de confort du joueur (S2-T4 J3) : UN seul objet, mémorisé sous « nixmouks-reglages », sur liste blanche.
// Défauts = la v3.3 telle quelle. Aucun réglage ne touche à la difficulté : ni dégâts, ni ennemis, ni fenêtres de coups.
// Module pur pour le stockage et la validation ; `appliquer*` posent les valeurs sur le son et sur la page.
export const KEY = 'nixmouks-reglages';
export const BOUTONS = [0.85, 1, 1.15];          // ×76 px : POING 65 / 76 / 87 px
export const OPACITE = [0.35, 0.6, 0.85];        // boutons tactiles au repos
export const PAS = [10, 7, 4, 0];                // volumes : un appui fait tourner 10 → 7 → 4 → 0 → 10
/** effets : null = suit le système (prefers-reduced-motion) ; 'reduits' ; 'pleins'. vibration : null = automatique. */
export const DEFAUT = Object.freeze({ v: 2, musique: 10, bruitages: 10, son: true, vibration: null, effets: null, boutons: 1, opacite: 1, gaucher: false });
export const CLES = Object.freeze(Object.keys(DEFAUT));

const vol = (x, d) => (Number.isInteger(x) && x >= 0 && x <= 10 ? x : d);
const idx = (x, n, d) => (Number.isInteger(x) && x >= 0 && x < n ? x : d);
const tri = (x) => (x === true || x === false ? x : null);

/** Nettoie un objet quelconque (JSON abîmé, ancienne version, clé inconnue) en réglages valides. Fonction pure. */
export function propre(o) {
  const s = o && typeof o === 'object' ? o : {};
  return {
    v: 2, musique: vol(s.musique, DEFAUT.musique), bruitages: vol(s.bruitages, DEFAUT.bruitages), son: s.son !== false,
    vibration: tri(s.vibration), effets: s.effets === 'reduits' || s.effets === 'pleins' ? s.effets : null,
    boutons: idx(s.boutons, BOUTONS.length, DEFAUT.boutons), opacite: idx(s.opacite, OPACITE.length, DEFAUT.opacite), gaucher: s.gaucher === true,
  };
}
/** Lit les réglages ; stockage absent, privé ou JSON invalide → défauts. */
export function lire(storage) {
  try { return propre(JSON.parse(storage?.getItem(KEY) ?? 'null')); } catch { return propre(null); }
}
/** Écrit ; rend false si le stockage refuse (navigation privée) : le jeu continue avec les réglages en mémoire. */
export function ecrire(storage, r) {
  try { storage.setItem(KEY, JSON.stringify(propre(r))); return true; } catch { return false; }
}
/** Le cran suivant d'un réglage (appui sur sa case). Fonction pure. */
export function suivant(r, cle) {
  const n = { ...r };
  if (cle === 'musique' || cle === 'bruitages') { const i = PAS.indexOf(r[cle]); n[cle] = PAS[(i + 1) % PAS.length] ?? 10; }
  else if (cle === 'son' || cle === 'gaucher') n[cle] = !r[cle];
  else if (cle === 'vibration') n.vibration = r.vibration === false; // « auto » ou oui → non ; non → oui
  else if (cle === 'effets') n.effets = r.effets === 'reduits' ? 'pleins' : 'reduits';
  else if (cle === 'boutons') n.boutons = (r.boutons + 1) % BOUTONS.length;
  else if (cle === 'opacite') n.opacite = (r.opacite + 1) % OPACITE.length;
  return propre(n);
}
/** Effets réduits effectifs : le choix du joueur, sinon le système. */
export const reduits = (r, systeme = false) => (r.effets ? r.effets === 'reduits' : !!systeme);

/** Pose les réglages sur le son (avant ou après le déverrouillage). */
export function appliquerSon(audio, r) {
  audio.setVolume?.('music', r.musique / 10); audio.setVolume?.('sfx', r.bruitages / 10);
  audio.setMuted?.(!r.son); audio.setHaptics?.(r.vibration);
}
/** Pose les réglages sur la page : taille et opacité des boutons, côté gaucher, effets réduits. */
export function appliquerPage(r, { root, body, systeme = false }) {
  root.style.setProperty('--btn', String(BOUTONS[r.boutons]));
  root.style.setProperty('--btn-op', String(OPACITE[r.opacite]));
  body.classList.toggle('gaucher', r.gaucher);
  body.classList.toggle('reduit', reduits(r, systeme));
}

/** Libellé d'une case : l'état est écrit, pas seulement coloré. */
export function etiquette(r, cle) {
  return ({
    musique: `MUSIQUE ${r.musique}`, bruitages: `BRUITAGES ${r.bruitages}`, son: r.son ? 'SON : OUI' : 'SON : NON',
    vibration: r.vibration === false ? 'VIBRE : NON' : 'VIBRE : OUI', effets: r.effets === 'reduits' ? 'EFFETS : DOUX' : r.effets === 'pleins' ? 'EFFETS : TOUS' : 'EFFETS : AUTO',
    boutons: `BOUTONS ${['S', 'M', 'L'][r.boutons]}`, opacite: `OPACITÉ ${['−', '=', '+'][r.opacite]}`, gaucher: r.gaucher ? 'MAIN GAUCHE' : 'MAIN DROITE', plein: '⛶ ÉCRAN',
  })[cle];
}
