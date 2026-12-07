// Bornes ARCADE (S2-T4, retro-a) : la borne garde sa dureté, et l'élan reste la clé.
// Le robot est déterministe (graines 1000-1023, héros en rotation) : mêmes graines, mêmes parties.
// Ce n'est PAS un verrou (le verrou, c'est COPAINS) : des BANDES, pour pouvoir régler ARCADE sans réécrire un JSON,
// mais qui virent au rouge si ARCADE devient facile, injouable, ou si l'élan cesse d'être nécessaire.
// Mesure de référence v3.3 (graines 1000) : sans élan enfant 0 · copain 1 · habitué 11 · arcade 18 /24 ;
//                                          avec élan enfant 0 · copain 13 · habitué 20 · arcade 21 /24.
// Coût : 144 parties ≈ 13 s de CPU (0,09 s par partie).
import test from 'node:test';
import assert from 'node:assert/strict';
import { batch, PROFILES } from '../tools/humanbot.mjs';

const N = 24, SEED = 1000;
const win = (profil, verb) => batch({ ...PROFILES[profil], mode: 'arcade', verb }, N, SEED).wins;

test('S2-T4 : bornes ARCADE au robot (dureté, élan nécessaire, borne gagnable)', { timeout: 180000 }, () => {
  const sans = { enfant: win('enfant', false), copain: win('copain', false), habitue: win('habitue', false) };
  const avec = { copain: win('copain', true), habitue: win('habitue', true), arcade: win('arcade', true) };
  const msg = `sans élan ${JSON.stringify(sans)} · avec élan ${JSON.stringify(avec)}`;
  // 1. La borne mange les pièces : sans le verbe, l'enfant et le copain ne finissent pas.
  assert.ok(sans.enfant <= 1, `enfant ARCADE trop haut — ${msg}`);
  assert.ok(sans.copain <= 3, `copain sans élan trop haut — ${msg}`);
  // 2. Le pattern se lit : sans élan, l'habitué perd au moins une partie sur deux.
  assert.ok(sans.habitue <= 13, `ARCADE s'est ramolli — ${msg}`);
  // 3. L'élan est la clé : il fait gagner l'habitué, et l'écart reste net.
  assert.ok(avec.habitue >= 18, `élan insuffisant — ${msg}`);
  assert.ok(avec.habitue - sans.habitue >= 6, `l'élan ne fait plus la différence — ${msg}`);
  // 4. La borne est juste : un joueur d'arcade qui connaît le verbe la finit ; un copain qui l'apprend a sa chance.
  assert.ok(avec.arcade >= 19, `ARCADE injouable — ${msg}`);
  assert.ok(avec.copain >= 8, `l'élan ne sauve plus le copain — ${msg}`);
});
