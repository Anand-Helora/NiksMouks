// NixMouks — lexique unique (S2-T5 J2, siège ux-b) : écrans, ATH, réglages et README s’y alignent.
// Règles : tutoiement partout ; MAJUSCULES accentuées pour titres et boutons, phrase en casse normale pour les aides ;
// apostrophe typographique ’ ; « K.-O. » (jamais KO, K.O.) ; × pour un multiplicateur, virgule décimale (×1,5) ;
// moins « − » (U+2212) pour une perte ; espace insécable U+00A0 avant ! ? : ; dans le DOM (les cases de 92 px peuvent
// couper « SON » / « : OUI ») ; dans le canvas, l'espace ordinaire suffit (une ligne, aucune coupure) — U+202F évité :
// le sous-ensemble de police n'est pas garanti.
const S = ' ';
export const LEX = Object.freeze({
  // un nom par chose
  heros: 'héros',                       // pas « personnage », « combattant », « équipier » (sauf relais forcé, voir plus bas)
  choisir: 'CHOISIS TON HÉROS',         // screens.js:93 « CHOISIS TON COMBATTANT »
  relais: 'RELAIS',                     // l'ATH (hud.js:64) et le README le disent déjà
  relaisTitre: 'RELAIS',                // screens.js:122 « CHANGEMENT DE PERSONNAGE »
  relaisForce: 'K.-O. ! QUI PREND LE RELAIS ?', // screens.js:122 « … LA RELÈVE ? »
  relaisVerbe: 'passer le relais (le jeu se fige)', // notices pause et README « Changer de héros »
  entreePrete: 'ENTRÉE PRÊTE',          // ATH et carte de relais : même mot (screens.js:150 « ENTRÉE EN SCÈNE PRÊTE »)
  etape: (n) => `ÉTAPE ${n}`,
  etapeFinie: 'ÉTAPE TERMINÉE !',       // screens.js:231 « NIVEAU TERMINÉ ! » (la carte et le bouton disent ÉTAPE)
  zone: (a, b) => `ZONE ${a}/${b}`,
  elan: 'ÉLAN',
  elanClavier: 'J+K = ÉLAN',
  elanTactile: 'MARCHE + POING = ÉLAN', // screens.js:111 « ÉLAN + POING » : l'élan n'est pas un bouton
  super: 'SUPER',
  detresse: `jauge vide : coup de détresse (−8 PV)`, // screens.js:160-162 « -8 PV » (trait d'union)
  credits: (n) => `CRÉDITS ${n}`,
  creditsIllimites: 'crédits illimités', // config.js:12 et screens.js:251 « continues illimités » (anglicisme)
  creditsUtilises: (n) => `${n} crédit${n > 1 ? 's' : ''} utilisé${n > 1 ? 's' : ''}`, // screens.js:205
  titre: 'TITRE',                       // une seule sortie : fins « TITRE », pause « MENU PRINCIPAL » → TITRE
  quitterArme: 'SÛR ? PARTIE PERDUE',
  retour: 'RETOUR',
  multiplicateur: (x) => `×${x.toFixed(1).replace('.', ',')}`, // hud.js:78 et game.js:183 « x1.5 »
  sonCoupe: 'SON COUPÉ',
  victoire: 'Le Quai Ouest est libéré. Bravo les NixMouks !', // screens.js:302 « est à vous » : seul vouvoiement du jeu
  demo: 'DÉMO',
  demoInvite: { touch: 'TOUCHE POUR JOUER', clavier: 'UNE TOUCHE POUR JOUER' },
});
/** Version DOM d'un libellé : espace insécable avant la ponctuation haute. */
export const dom = (s) => s.replace(/ ([!?:;])/g, `${S}$1`);

// Variantes bannies du texte affiché (pour lexique.test.js) : [motif, remplaçant].
export const BANNIES = [
  [/CHANGEMENT DE PERSONNAGE|changer de personnage|Changer de héros/, 'RELAIS / passer le relais'],
  [/COMBATTANT/, 'HÉROS'], [/LA RELÈVE/, 'LE RELAIS'], [/NIVEAU TERMINÉ/, 'ÉTAPE TERMINÉE'],
  [/[Cc]ontinues? (illimités|utilisé)/, 'crédits'], [/MENU PRINCIPAL/, 'TITRE'], [/ÉLAN \+ POING/, 'MARCHE + POING = ÉLAN'],
  [/\(-\d+ PV\)/, '(−8 PV)'], [/[`'"]x\$\{|RELAIS x/, '×'], [/\bKO\b|K\.O\.(?!-)/, 'K.-O.'], [/ENTRÉE EN SCÈNE PRÊTE/, 'ENTRÉE PRÊTE'],
  [/est à vous/, 'tutoiement'],
];
