// Table des coups : TOUTES les durées, portées, dégâts et gels d'impact du jeu sont ici (décision TR1-D3).
const freeze = (o) => { Object.values(o).forEach((v) => v && typeof v === 'object' && freeze(v)); return Object.freeze(o); };

export const MOVES = freeze({
  comboWindow: 0.6, // délai max entre deux coups d'un même enchaînement
  // poing gauche (J) / poing droit (K) : coups 1 et 2 de l'enchaînement
  jab: { startup: 0.07, total: 0.24, mult: 1, reach: 104, depth: 26, advance: 8, push: 40, stun: 0.3, hitstop: 0.067, sfx: 'hit', gain: 4 },
  // 3e coup de l'enchaînement : renverse
  finisher: { startup: 0.08, total: 0.34, mult: 1.8, reach: 112, depth: 28, advance: 12, knock: 340, hitstop: 0.117, sfx: 'heavy', gain: 6, word: 'PAF !' },
  // super coup (L, demi-jauge) ; frames = bascules d'image 1→2→3
  super: { startup: 0.28, total: 0.84, frames: [0.28, 0.56], hitstop: 0.12, cost: 50, recoverInv: 0.25, knock: 380 },
  // coup de détresse (L sans jauge) : circulaire, coûte de la vie, jamais mortel
  desperation: { startup: 0.12, total: 0.5, recoverInv: 0.2, radius: 120, depth: 46, dmg: 10, cost: 8, knock: 300, hitstop: 0.1, word: 'WHAM !' },
  // entrée en scène au relais : chute puis onde de choc
  entrance: { fall: 0.18, height: 260, squash: 0.08, recover: 0.12, radius: 150, depth: 50, dmg: 12, knock: 300, hitstop: 0.09, word: 'BAM !' },
  // L'ÉLAN (S2-T3 J2) : ruée-poing invulnérable, commune aux sept héros. Tactile : stick tenu ≥ runAfter dans le sens du
  // regard, puis un poing. Clavier : idem, ou J+K à moins de `chord` s. Puissance 2 : perce l'attaque engagée et l'armure.
  dash: { runAfter: 0.30, chord: 0.05, startup: 0.22, total: 0.36, distK: 0.6, inv: [0.02, 0.20], cooldown: 0.45, mult: 1.4, power: 2, reach: 108, depth: 28, knock: 300, push: 60, hitstop: 0.09, gain: 0, word: 'VLAN !' },
  // ennemi projeté qui en renverse d'autres
  bowling: { minSpeed: 200, knock: 180, dmg: 8, width: 40, depth: 24, word: 'STRIKE !' },
});

/** Gel d'impact du coup qui met K.-O. (la victime vibre). */
export const FATAL_HITSTOP = 0.17;

export const RELAY = freeze({
  inv: 0.25,         // invulnérabilité après un changement volontaire
  forcedInv: 1.2,    // après une relève forcée (K.-O.)
  cooldown: 10,      // recharge de l'entrée en scène (partagée par l'équipe)
  comboWindow: 0.6,  // relais en combo : délai max après un coup réussi
  comboBonus: 0.5,   // bonus de multiplicateur par relais en combo
  benchDelay: 4,     // repos avant récupération
  benchRegen: 0.3,   // PV/s sur le banc (mode COPAINS ; ARCADE : voir DIFFICULTY)
  request: 0.6,      // une demande de relais faite pendant un coup expire après ce délai
});

export const PLAYER_HURT = freeze({ stun: 0.28, push: 170, inv: 0.55, superGain: 5, screenFlash: 0.18, koDelay: 1.2 });

/** Réglages du héros hors coups : invulnérabilité d'arrivée, tampon d'appui, tenue du combo, profondeur. */
export const PLAYER = freeze({ spawnInv: 1.2, buffer: 0.28, comboHold: 2.2, depthSpeed: 0.58, hitFlash: 0.1, crateFlash: 0.15 });

/** Chope du boss (Le Videur) : on s'en dégage en tapant. */
export const GRAB = freeze({ hold: 1.5, mash: 5, mult: 1.2, escapedTired: 1.2, heldTired: 0.4 }); // TR3 : 5 appuis en 1,5 s

// Les dégâts des attaques spéciales sont proportionnels au poing de l'ennemi (difficulté et niveau compris, TR2-E1).
export const ENEMY_MOVES = freeze({
  punch: { strike: 0.3 },
  rush: { alert: 0.3, speed: 560, time: 0.35, mult: 1.1, tired: 0.5, minDist: 200, maxDist: 320, cooldown: [3.5, 5.5] },
  throw: { windup: 0.5, speed: 340, mult: 0.9, keep: 300, spread: 70, minDist: 240, maxDist: 560, lane: 26, cooldown: [2.4, 3.8], lock: 0.9, alignAt: 0.6, keepMax: 0.45, minShare: 0.3,
    life: 3, reflectDmg: 24, reflectFreeze: 0.1, reflectScore: 200, cue: 150 },
  wave: { stomp: 0.55, speed: 400, mult: 0.75, depth: 30, width: 34, life: 1.5, minDist: 170, maxDist: 560, cooldown: [4.2, 6] },
});

/** Rythme commun des ennemis. */
export const ENEMY_TIMING = freeze({
  firstCool: [0.3, 0.9], waitCool: 0.5, restVar: [0.7, 1.3], recover: 0.3, getUp: 0.5, down: 0.75, downDead: 0.9,
  flash: 0.1, armorFlash: 0.18, launchVz: 300, gravity: 950,
});

/** Géométrie de l'IA : distance d'approche (fraction de l'allonge), dispersion en profondeur, vitesse en profondeur. */
export const ENEMY_AI = freeze({ approach: 0.8, waitSpread: 2.4, nearSpread: 0.4, depthSpeed: 0.7, minionDelay: 0.6, minionGap: 0.8 });

/** Progression par niveau. */
export const SCALING = freeze({ hpPerStage: 0.25, dmgPerStage: 0.15 });

/** Boss (TR2-E5) : cadre commun + une attaque signature par boss. */
export const BOSS = freeze({
  punchMult: 1.1, armor: 2, stun: 0.18, pushDiv: 3, flyDiv: 1.5, speed: 0.9, windup: 1.1,
  tired: 1, deathFreeze: 0.4, intro: 1.7, introSkip: 0.4, phaseFlash: 1.5, phaseSpeed: 1.25, phaseMinions: 2, specialCd: [5, 7], firstSpecial: 3,
  tripleRush: { alert: 0.5, between: 0.35, speed: 700, count: 3, mult: 1.2, tired: 2.2 }, // TR3 : vraie fenêtre de punition
  charge: { alert: 0.7, speed: 420, mult: 1.4, stunned: 1.5, max: 2.2 },
  grab: { alert: 0.6, cooldown: [4, 6] },
  beatWaves: { count: 3, beat: 60 / 140 * 2, lead: 0.6, early: 0.034, mult: 0.9 }, // 2 temps du morceau « boss » (140 BPM) ; lead = télégraphe minimal ; early = avance max de l'onde (2 images)
});

/** Pose du super coup selon le temps écoulé. */
export const superFrame = (t) => (t < MOVES.super.frames[0] ? 1 : t < MOVES.super.frames[1] ? 2 : 3);

/** Boucle d'arcade (TR2-E6) et seuil de danger musical. */
export const ARCADE = freeze({ continueHp: 0.5, continueSeconds: 9.99, perfect: 1000, dangerAt: 0.25, bossCalm: 0.6 }); // bossCalm : intensité musicale max du boss avant sa phase 2 (TR3)

/** Garde du pouce (S2-T2 J1) : au toucher, un écran ignore les touchers pendant ce délai après son ouverture (s). */
export const GUARD = { selCue: 0.12, swap: 0.35, pause: 0.3, entry: 0.5, continue: 0.5, stageclear: 0.8, gameover: 0.8, victory: 0.8 };
/** Carte d'étape (S2-T2 J3) : durée et délai avant de pouvoir la passer (s). */
export const STAGE_CARD = { total: 1.6, skip: 0.4 };
/** Le tic (S2-T3 J4) : un « tic » de bois sonne `lead` s avant chaque coup ennemi, dans les deux modes. */
export const TELL = { lead: 0.15 };
