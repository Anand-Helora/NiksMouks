// Cohérence des sprites : un personnage ne doit pas changer de taille selon la pose ou le côté.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const atlas = JSON.parse(readFileSync(new URL('../dist/assets/atlas.json', import.meta.url)));
const HEROES = ['salva', 'alban', 'pilou', 'yo', 'choco', 'max', 'laurence'];
const H = (f) => f[3];

test('chaque pose tournée vers la gauche a la même taille que sa version vers la droite', () => {
  for (const id of HEROES) {
    const a = atlas[id];
    for (const key of Object.keys(a).filter((k) => k.endsWith('_l') || /^super_l\d$/.test(k))) {
      const right = key.replace(/_l$/, '_r').replace(/^super_l/, 'super_r');
      const ratio = H(a[key]) / H(a[right]);
      assert.ok(Math.abs(ratio - 1) < 0.06, `${id} ${key} : ${H(a[key])} px contre ${H(a[right])} px pour ${right}`);
    }
  }
});

test('les coups de poing gardent la taille de la garde', () => {
  for (const id of HEROES) {
    const a = atlas[id];
    for (const key of ['pg_r', 'pd_r', 'pg_l', 'pd_l'].filter((k) => a[k])) {
      const ratio = H(a[key]) / H(a.garde_r);
      assert.ok(Math.abs(ratio - 1) < 0.08, `${id} ${key} : ${H(a[key])} px contre garde ${H(a.garde_r)} px`);
    }
  }
});
