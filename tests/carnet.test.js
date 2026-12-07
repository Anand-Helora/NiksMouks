// Carnet des sept (S2-T5 J9) : pur, robuste, sans effet sur les records ni sur le combat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCarnet, noteCarnet, libres, prochainDefi, carnetSig } from '../src/carnet.js';
import { HEROES } from '../src/config.js';
const ids = HEROES.map((h) => h.id);

test('carnet abîmé → vide et complet', () => {
  for (const raw of [null, 'x', 42, { copains: { salva: { best: -5, fini: 'oui' } }, arcade: [] }, { copains: { salva: { best: 1e9 } } }]) {
    const c = normalizeCarnet(raw, ids);
    assert.deepEqual(Object.keys(c.copains), ids); assert.equal(c.copains.salva.fini, false);
    assert.ok(c.copains.salva.best >= 0 && c.copains.salva.best <= 999999);
  }
});
test('victoire notée, meilleur gardé, sans continue distingué', () => {
  let c = normalizeCarnet(null, ids);
  let r = noteCarnet(c, 'arcade', 'yo', { score: 30000, win: true, continues: 1 });
  assert.deepEqual(r.gain, { best: true, fini: true, net: false }); c = r.carnet;
  r = noteCarnet(c, 'arcade', 'yo', { score: 10000, win: false });
  assert.equal(r.carnet.arcade.yo.best, 30000); assert.equal(r.carnet.arcade.yo.fini, true); assert.equal(r.gain.best, false);
  r = noteCarnet(r.carnet, 'arcade', 'yo', { score: 20000, win: true, continues: 0 });
  assert.equal(r.gain.net, true); assert.equal(libres(r.carnet, 'arcade'), 1); assert.equal(libres(r.carnet, 'copains'), 0);
  assert.equal(carnetSig(r.carnet, 'arcade'), '0002000');
});
test('prochain défi : héros suivant, puis ARCADE, puis sans continue', () => {
  let c = normalizeCarnet(null, ids);
  assert.equal(prochainDefi(c, 'copains', HEROES, 0).h.id, ids[1]);
  for (const id of ids) c = noteCarnet(c, 'copains', id, { score: 1, win: true }).carnet;
  assert.equal(prochainDefi(c, 'copains', HEROES, 0).mode, 'arcade');
  for (const id of ids) c = noteCarnet(c, 'arcade', id, { score: 1, win: true, continues: 2 }).carnet;
  assert.equal(prochainDefi(c, 'arcade', HEROES, 0).net, true);
});
