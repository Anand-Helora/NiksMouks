// Verrou COPAINS (S2-T3 J1) : le robot « enfant » joue 8 parties COPAINS (graines 1000-1007, héros en rotation).
// Tout réglage qui touche COPAINS change ces chiffres et fait virer ce test au rouge. Après un changement VOULU de
// COPAINS : `node tests/copains-lock.test.js --ecrire`, et le dire dans le verdict.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { batch, PROFILES } from '../tools/humanbot.mjs';

const REF = new URL('./copains-lock.json', import.meta.url);
const mesure = () => {
  const b = batch({ ...PROFILES.enfant, mode: 'copains' }, 8, 1000);
  return { victoires: b.wins, pvPerdus: Math.round(b.hpLost), parPartie: b.runs.map((r) => [r.win ? 1 : 0, Math.round(r.hpLost)]) };
};

if (process.argv.includes('--ecrire')) { writeFileSync(REF, JSON.stringify(mesure(), null, 1) + '\n'); console.log('verrou COPAINS écrit'); }
else test('S2-T3 J1 : verrou COPAINS — le robot enfant rejoue exactement les mêmes parties', { timeout: 120000 }, () => {
  const ref = JSON.parse(readFileSync(REF, 'utf8')), now = mesure();
  assert.deepEqual(now, ref);
});
