// Règles pures du jeu (sans état, sans DOM) — couvertes par tests/rules.test.js.
import { FLOOR, DIFFICULTY } from './config.js';
import { RELAY, MOVES, superFrame } from './moves.js';

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Échelle de perspective selon la profondeur (y) sur le sol. */
export function depthScale(y) {
  const f = clamp((y - FLOOR.top) / (FLOOR.bottom - FLOOR.top), 0, 1);
  return 0.86 + 0.24 * f;
}

/** La cible est-elle à portée de l'attaquant (devant lui, ou des deux côtés si `both`) ? */
export function inReach(att, tgt, reach, depth, both = false) {
  const dx = tgt.x - att.x;
  const ahead = dx * att.dir;
  const okX = both ? Math.abs(dx) <= reach : ahead >= -14 && ahead <= reach;
  return okX && Math.abs(tgt.y - att.y) <= depth;
}

/** Étape suivante de l'enchaînement (1 → 2 → 3 → 1), remise à 1 hors fenêtre. */
export function comboNext(chain, sinceLastHit, window = MOVES.comboWindow) {
  return sinceLastHit <= window && chain >= 1 && chain < 3 ? chain + 1 : 1;
}

export const hitDamage = (power, mult) => Math.round(power * mult);
export const applyDamage = (hp, dmg) => Math.max(0, hp - Math.max(0, dmg));
export const gainSuper = (value, amount) => clamp(value + amount, 0, 100);
export const comboBonus = (combo, relay = 0) => 1 + Math.min(combo, 20) * 0.1 + relay;

/** Prochain équipier encore debout après `from` (boucle), ou -1. */
export function nextAlive(team, from) {
  for (let n = 1; n <= team.length; n++) {
    const i = (from + n) % team.length;
    if (i !== from && team[i].hp > 0) return i;
  }
  return -1;
}

export const canSwapTo = (team, active, i) =>
  Number.isInteger(i) && i >= 0 && i < team.length && i !== active && team[i].hp > 0;

/** Un changement volontaire n'est permis qu'en garde ou en marche (pas en plein coup ni sonné). */
/** J et K arrivés à moins de `win` s l'un de l'autre : un accord (S2-T3 J2). Fonction pure. */
export const isChord = (tA1, tA2, win) => tA1 != null && tA2 != null && tA1 >= 0 && tA2 >= 0 && Math.abs(tA1 - tA2) <= win;
/** L'élan est-il armé par la course ? Fonction pure. */
export const dashReady = (runT, runAfter) => (runT || 0) >= runAfter - 1e-9;

export const canRequestSwap = (state) => state === 'idle' || state === 'walk';

/**
 * Fait avancer le temps pour l'équipe ; renvoie une NOUVELLE équipe.
 * Le banc récupère `rate` PV/s seulement après `delay` s de repos ; l'actif remet son repos à zéro.
 */
export function tickTeam(team, active, dt, rate = RELAY.benchRegen, delay = RELAY.benchDelay) {
  return team.map((m, i) => {
    if (i === active) return m.out === 0 ? m : { ...m, out: 0 };
    const out = (m.out || 0) + dt;
    const hp = m.hp > 0 && out >= delay ? Math.min(m.max, m.hp + rate * dt) : m.hp;
    return { ...m, out, hp };
  });
}

export function damageMember(team, i, dmg) {
  return team.map((m, n) => (n === i ? { ...m, hp: applyDamage(m.hp, dmg) } : m));
}

export function healMember(team, i, amount) {
  return team.map((m, n) => (n === i ? { ...m, hp: Math.min(m.max, m.hp + amount) } : m));
}

/** Le coup de détresse coûte de la vie mais ne peut jamais mettre K.-O. */
export const canDesperate = (hp, cost) => hp > cost;

/** Entre deux niveaux : les K.-O. reviennent à 40 %, les autres récupèrent une part de leur vie. */
export function restTeam(team, heal = DIFFICULTY.restHeal, revive = true) {
  return team.map((m) => ({
    ...m, out: 0, hp: m.hp <= 0 ? (revive ? Math.round(m.max * 0.4) : 0) : Math.min(m.max, Math.round(m.hp + m.max * heal)),
  }));
}

/** Pose du héros d'après son état. */
export function heroPose(p) {
  if (p.state === 'atk') return p.kind === 'j' ? 'pg' : 'pd';
  if (p.state === 'dash') return 'pd';
  if (p.state === 'super') return 'super' + superFrame(p.t);
  if (p.state === 'desp') return p.t < MOVES.desperation.startup ? 'super1' : 'super2';
  if (p.state === 'held') return 'garde';
  if (p.state === 'walk') return 'marche' + (1 + (Math.floor(p.step / 26) % 4));
  return 'garde';
}

/** Choisit l'image d'atlas : variante gauche dédiée si elle existe, sinon miroir. */
export function heroFrame(pose, dir, frames) {
  if (pose.startsWith('marche')) return { key: pose, flip: dir < 0 };
  const m = /^super(\d)$/.exec(pose);
  const right = m ? `super_r${m[1]}` : `${pose}_r`;
  const left = m ? `super_l${m[1]}` : `${pose}_l`;
  if (dir < 0 && frames[left]) return { key: left, flip: false };
  return { key: right, flip: dir < 0 };
}

/** Pose d'un ennemi : la pose « préparation » est réservée aux coups qui arrivent (lisibilité, TR1-D6). */
export function enemyPose(e) {
  if (e.state === 'strike' || e.state === 'grab') return 'frappe';
  if (['prep', 'alert', 'stomp', 'beat', 'grabPrep', 'throwPrep'].includes(e.state)) return 'prep';
  if (e.state === 'rush' || e.state === 'charge') return 'marche' + (1 + (Math.floor(e.step / 40) % 4));
  if (e.state === 'walk' && e.moving) return 'marche' + (1 + (Math.floor(e.step / 30) % 4));
  return 'marche1';
}

/** Bonus de fin de niveau : la santé restante de toute l'équipe compte. */
export const stageBonus = (team) => Math.round(team.reduce((s, m) => s + m.hp, 0)) * 5;

/** Intensité musicale suggérée par l'agent musique : 0,2 + 0,18 par ennemi + 0,35 si boss. */
export const musicIntensity = (enemies, boss) => clamp(0.2 + 0.18 * enemies + (boss ? 0.15 : 0), 0, 1);

// ---------- Records (TR3-E3) : 10 par mode, 3 initiales, validés à la lecture ----------
export const RECORDS_MAX = 10;
export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ.';
const DEFAULT_RECORDS = [['SAL', 20000, 'salva'], ['LAU', 17000, 'laurence'], ['ALB', 15000, 'alban'], ['PIL', 12000, 'pilou'], ['YO.', 10000, 'yo'], ['CHO', 8000, 'choco'], ['MAX', 5000, 'max']]
  .map(([name, score, hero]) => ({ name, score, hero }));

function cleanList(list, heroes) {
  if (!Array.isArray(list)) return DEFAULT_RECORDS.map((r) => ({ ...r }));
  return list.filter((r) => r && /^[A-Z.]{3}$/.test(r.name) && Number.isInteger(r.score) && r.score >= 0 && heroes.includes(r.hero))
    .sort((a, b) => b.score - a.score).slice(0, RECORDS_MAX);
}

/** Lit un tableau de records stocké (n'importe quoi, même corrompu) et renvoie { copains, arcade } valides. */
export function normalizeRecords(raw, heroes) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  return { copains: cleanList(obj.copains, heroes), arcade: cleanList(obj.arcade, heroes) };
}

export const qualifies = (list, score) => score > 0 && (list.length < RECORDS_MAX || score > list[list.length - 1].score);

/** Insère un record ; renvoie une NOUVELLE liste triée (10 au plus) et le rang obtenu (-1 si hors tableau). */
export function insertRecord(list, entry) {
  const next = [...list, entry].sort((a, b) => b.score - a.score).slice(0, RECORDS_MAX);
  return { list: next, rank: next.indexOf(entry) };
}

export const cycleLetter = (ch, d) => LETTERS[(LETTERS.indexOf(ch) + d + LETTERS.length) % LETTERS.length];

/** Fiche de héros (S2-T2 J5, retro-b) : 1 à 5 cases, étalées du plus faible au plus fort des sept. Fonction pure. */
export function pips(heroes, get, h) {
  const v = heroes.map(get), lo = Math.min(...v), hi = Math.max(...v);
  return hi === lo ? 3 : 1 + Math.round((4 * (get(h) - lo)) / (hi - lo));
}

/** Phrase d'atout déduite des données : ce que les cases ne disent pas. Fonction pure. */
export function atout(heroes, h, superKnock = 380) {
  if (h.sup.both) return 'FRAPPE DES DEUX CÔTÉS';
  if (h.sup.knock) return `PROJETTE ${(h.sup.knock / superKnock).toFixed(1).replace('.', ',')}× PLUS LOIN`;
  const top = (get) => heroes.every((o) => get(o) <= get(h)) && heroes.filter((o) => get(o) === get(h)).length === 1;
  if (top((o) => o.sup.dmg)) return `LE SUPER LE PLUS FORT (${h.sup.dmg})`;
  if (top((o) => o.sup.range)) return 'TOUCHE DE TRÈS LOIN';
  if (top((o) => o.speed)) return 'LE PLUS RAPIDE';
  if (top((o) => o.hp)) return 'LE PLUS SOLIDE';
  // S2-T3 J8 (ux-b) : plus jamais « POLYVALENT » pour un héros qui a une case à 4 ou 5 : sept atouts distincts
  const F = [[(o) => o.hp, 'TRÈS SOLIDE'], [(o) => o.speed, 'TRÈS RAPIDE'], [(o) => o.power, 'FRAPPE FORT'], [(o) => o.sup.range, 'SUPER DE LOIN']];
  const best = F.map(([get, word]) => [pips(heroes, get, h), word]).sort((a, b) => b[0] - a[0])[0];
  return best[0] >= 4 ? best[1] : 'POLYVALENT : IDÉAL POUR DÉBUTER';
}
