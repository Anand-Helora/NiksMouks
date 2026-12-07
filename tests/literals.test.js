// TR2-B2 : toutes les durées de coups sont dans moves.js (aucun nombre décimal littéral dans la logique de combat).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('aucune durée décimale littérale dans player.js, enemies.js, game.js', () => {
  for (const f of ['player', 'enemies', 'game']) {
    const src = readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8')
      .split('\n').filter((l) => !/^\s*\/\//.test(l) && !/range\(|chance\(|fx\.|ring\(|dust\(|impact\(|text\(|word\(|shake|score|0\.01|0\.02\b|\.vz|950|Math\.pow/.test(l));
    const hits = src.filter((l) => /[^\w.]0\.\d+/.test(l));
    assert.deepEqual(hits, [], `${f}.js :\n${hits.join('\n')}`);
  }
});
