// Mesure de difficulté : taux de victoire par profil de robot (TR1 : équité d'abord, réglage sur mesures).
import { playRun } from '../tests/helpers.js';
const PROFILES = [
  ['débutant (2 coups/s, ni esquive ni relais)', { skill: 0, cadence: 30 }],
  ['moyen (3 coups/s, ni esquive ni relais)', { skill: 0, cadence: 20 }],
  ['bon (3 coups/s, esquive et relais)', { skill: 1, cadence: 20 }],
  ['expert (8 coups/s, esquive et relais)', { skill: 1, cadence: 7 }],
];
const N = Number(process.argv[2]) || 8;
for (const [name, o] of PROFILES) {
  let wins = 0, time = 0, stage = 0;
  for (let s = 0; s < N; s++) {
    const { g } = playRun({ seed: 1000 + s, ...o });
    if (g.mode === 'victory') wins++;
    time += g.time; stage += g.stage + 1;
  }
  console.log(`${name.padEnd(46)} victoires ${wins}/${N} · niveau atteint moyen ${(stage / N).toFixed(1)} · durée ${(time / N / 60).toFixed(1)} min`);
}
