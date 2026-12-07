// Données du jeu : aucune logique ici.
export const VIEW = { w: 960, h: 540 };
export const FLOOR = { top: 356, bottom: 520 };
export const UNIT = 360; // hauteur « debout » dans les atlas

// Réglages généraux (les coups sont dans moves.js). edge = marge du héros au bord de l'écran.
export const TUNE = { heroH: 196, maxAttackers: 2, edge: 40 };

// Modes de difficulté (TR2-E4), réglés au robot « humain » (tools/difficulty.mjs).
// COPAINS : par défaut, pour jouer entre amis. ARCADE : pour les records, K.-O. définitifs et crédits comptés.
export const MODES = {
  copains: { id: 'copains', name: 'COPAINS', tag: 'Entre amis · crédits illimités',
    enemyDamage: 1, restHeal: 0.25, benchRegen: 0.3, credits: Infinity, revive: true },
  // TR3 : ×1,5 au clavier (robot à esquive réaliste : copain 31 %, habitué 90 %) ; ×1,3 au toucher tant que non mesuré sur téléphone.
  arcade: { id: 'arcade', name: 'ARCADE', tag: 'K.-O. définitifs · 3 crédits',
    enemyDamage: 1.5, restHeal: 0.1, benchRegen: 0.05, credits: 3, revive: false,
    // S2-T3 J3 : ARCADE se durcit par des patterns, pas par des chiffres (verdict T3)
    attackers: 3, commit: 0.6, falls: 2,
    touch: { enemyDamage: 1.3, restHeal: 0.15, benchRegen: 0.1 } },
};
export const DIFFICULTY = MODES.copains; // valeurs par défaut pour les règles pures

export const HEROES = [
  { id: 'salva', name: 'Salva', tag: 'Guitare basse', superName: 'Slap de basse', word: 'SLAAAP !', color: '#f2a23a',
    hp: 100, speed: 180, power: 10, sup: { dmg: 30, range: 205, depth: 54, both: false } },
  { id: 'alban', name: 'Alban', tag: 'Platine DJ', superName: 'Scratch fatal', word: 'SCRAAATCH !', color: '#3fc7c0',
    hp: 90, speed: 200, power: 9, sup: { dmg: 28, range: 215, depth: 54, both: false } },
  { id: 'pilou', name: 'Pilou', tag: 'Corde d’escalade', superName: 'Coup de corde', word: 'FOUAAAT !', color: '#9ccf3a',
    hp: 95, speed: 185, power: 10, sup: { dmg: 26, range: 300, depth: 40, both: false } },
  { id: 'yo', name: 'Yo', tag: 'Grosse caisse', superName: 'Boum sismique', word: 'BOUM !', color: '#e2574c',
    hp: 130, speed: 150, power: 13, sup: { dmg: 28, range: 190, depth: 70, both: true } },
  { id: 'choco', name: 'Choco', tag: 'Vélo de course', superName: 'Roue libre', word: 'DRIIING !', color: '#7fd6a8',
    hp: 80, speed: 225, power: 9, sup: { dmg: 30, range: 225, depth: 50, both: false } },
  { id: 'max', name: 'Max', tag: 'Guitare métal', superName: 'Riff foudroyant', word: 'KRAANG !', color: '#a86bff',
    hp: 110, speed: 160, power: 14, sup: { dmg: 42, range: 165, depth: 56, both: false } },
  { id: 'laurence', name: 'Laurence', tag: 'Veste pare-chocs', superName: 'Coup de pare-chocs', word: 'BOÏNG !', color: '#ff6fae',
    hp: 110, speed: 170, power: 11, sup: { dmg: 24, range: 150, depth: 56, both: false, knock: 620 } }, // reine des quilles : projette loin, frappe court
];

// reach = allonge identique à celle du poing du héros (équité, TR1-D6)
export const ENEMIES = {
  'bloc-noir': { name: 'Bloc Noir', hp: 38, speed: 74, dmg: 11, windup: 0.55, rest: 1.1, reach: 100, score: 150, armor: true },
  'bleu-electrique': { name: 'Bleu Électrique', hp: 24, speed: 124, dmg: 8, windup: 0.45, rest: 0.85, reach: 100, score: 120, special: 'rush' },
  kickbass: { name: 'Kickbass', hp: 32, speed: 96, dmg: 14, windup: 0.7, rest: 1.25, reach: 100, score: 180, special: 'wave' },
  // variante de palette de Bleu Électrique : garde ses distances et lance des canettes (qu'on peut renvoyer d'un coup de poing)
  'vert-acide': { name: 'Vert Acide', hp: 22, speed: 110, dmg: 8, windup: 0.5, rest: 1.0, reach: 100, score: 160, special: 'throw' },
};

const BN = 'bloc-noir', BE = 'bleu-electrique', KB = 'kickbass', VA = 'vert-acide', BOSS = 'BOSS';

export const MUSIC = ['stage1', 'stage2', 'stage3'];

export const STAGES = [
  { name: 'Quai Ouest', theme: 'quai',
    boss: { type: BE, name: 'Miss Voltage', hp: 220, scale: 1.28, signature: 'tripleRush' },
    crates: [520, 1380, 2250],
    segments: [
      { x: 0, waves: [[BE], [BE, BN]] },
      { x: 900, waves: [[BN, VA], [KB, BE, VA]] },
      { x: 1800, waves: [[BN, KB], [BOSS, BE]] },
    ] },
  { name: 'L’Entrepôt', theme: 'entrepot',
    boss: { type: BN, name: 'Le Videur', hp: 320, scale: 1.36, signature: 'charge' },
    crates: [430, 1250, 2050, 2900],
    segments: [
      { x: 0, waves: [[BN, BN], [BE, VA, KB]] },
      { x: 900, waves: [[KB, VA], [BN, BE, VA]] },
      { x: 1800, waves: [[BN, KB, BE], [KB, BN, BE]] },
      { x: 2700, waves: [[BE, BE], [BOSS, BN, KB]] },
    ] },
  { name: 'Le Toit du Quai', theme: 'toit',
    boss: { type: KB, name: 'DJ Kickbass', hp: 420, scale: 1.42, signature: 'beatWaves' },
    crates: [480, 1330, 2200, 3050],
    segments: [
      { x: 0, waves: [[KB, BE, VA], [BN, BN, VA]] },
      { x: 900, waves: [[BE, VA, VA], [KB, KB, BN]] },
      { x: 1800, waves: [[BN, KB, BE, BE], [KB, BN, BN]] },
      { x: 2700, waves: [[KB, BE], [BOSS, BE, BN], [KB, BE]] },
    ] },
];
