// Réglage du mode ARCADE au robot humain (TR2-E4) : node tools/tune-arcade.mjs [N]
import { batch, fmt, PROFILES } from './humanbot.mjs';
import { MODES } from '../src/config.js';
const N = Number(process.argv[2]) || 8;
const VARIANTS = {
  'ARCADE ×1,5 banc 0,05 repos 0,1': { enemyDamage: 1.5, benchRegen: 0.05, restHeal: 0.1 },
  'ARCADE ×1,3 banc 0,1 repos 0,15': { enemyDamage: 1.3, benchRegen: 0.1, restHeal: 0.15 },
  'ARCADE ×1,2 banc 0,1 repos 0,2': { enemyDamage: 1.2, benchRegen: 0.1, restHeal: 0.2 },
};
const only = process.argv[3];
for (const [name, v] of Object.entries(VARIANTS)) {
  if (only && !name.includes(only)) continue;
  Object.assign(MODES.arcade, v);
  console.log(`— ${name}`);
  for (const [n, o] of Object.entries(PROFILES)) console.log('  ' + n.padEnd(52), fmt(batch({ ...o, mode: 'arcade' }, N)));
}
