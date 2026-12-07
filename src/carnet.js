// NixMouks — CARNET DES SEPT (S2-T5 J9, retro-b) : ce qui donne envie de relancer, sans image ni difficulté nouvelles.
// Par mode et par héros DE DÉPART (g.sel) : meilleur score, « quai libéré », « sans continue ». Pur, sans DOM.
// Clé à part, « nixmouks-carnet » : ni `nixmouks-records` ni `nixmouks-reglages` ne changent ; JSON abîmé → carnet vide.
export const CARNET_KEY = 'nixmouks-carnet';
const MAX = 999999;

const cleanMode = (o, ids) => Object.fromEntries(ids.map((id) => {
  const r = o && typeof o === 'object' ? o[id] : null;
  const best = r && Number.isFinite(r.best) && r.best > 0 ? Math.min(Math.floor(r.best), MAX) : 0;
  return [id, { best, fini: r?.fini === true, net: r?.net === true }]; // net = quai libéré sans continue
}));

/** Lit un carnet quelconque (null, chaîne, objet abîmé) et rend toujours { copains, arcade } complets. */
export function normalizeCarnet(raw, ids) {
  const o = raw && typeof raw === 'object' ? raw : {};
  return { copains: cleanMode(o.copains, ids), arcade: cleanMode(o.arcade, ids) };
}

/** Note une fin de partie. Rend un NOUVEAU carnet et ce qui vient d'être gagné (pour les tampons). */
export function noteCarnet(c, mode, id, { score = 0, win = false, continues = 0 } = {}) {
  const old = c[mode][id], s = Math.min(Math.max(0, Math.floor(score)), MAX);
  const now = { best: Math.max(old.best, s), fini: old.fini || win, net: old.net || (win && continues === 0) };
  return {
    carnet: { ...c, [mode]: { ...c[mode], [id]: now } },
    gain: { best: s > old.best && s > 0, fini: now.fini && !old.fini, net: now.net && !old.net },
  };
}

/** Nombre de héros avec qui le quai est libéré dans ce mode (0..7). */
export const libres = (c, mode) => Object.values(c[mode]).filter((r) => r.fini).length;

/** Prochain défi : le héros suivant (en partant de `sel`) pas encore libéré dans ce mode ; sept sur sept en COPAINS → ARCADE. */
export function prochainDefi(c, mode, heroes, sel) {
  for (let k = 1; k <= heroes.length; k++) {
    const h = heroes[(sel + k) % heroes.length];
    if (!c[mode][h.id].fini) return { mode, i: heroes.indexOf(h), h };
  }
  if (mode === 'copains') return prochainDefi(c, 'arcade', heroes, sel - 1 + heroes.length);
  const net = heroes.findIndex((h) => !c.arcade[h.id].net);
  return net >= 0 ? { mode: 'arcade', i: net, h: heroes[net], net: true } : null;
}

/** Signature courte pour les clés de cache des calques (sélection, fins). */
export const carnetSig = (c, mode) => Object.values(c[mode]).map((r) => (r.net ? 2 : r.fini ? 1 : 0)).join('');

export function chargeCarnet(ids) {
  try { return normalizeCarnet(JSON.parse(globalThis.localStorage?.getItem(CARNET_KEY) || 'null'), ids); } catch { return normalizeCarnet(null, ids); }
}
export function rangeCarnet(c) { try { globalThis.localStorage?.setItem(CARNET_KEY, JSON.stringify(c)); } catch { /* navigation privée */ } }
