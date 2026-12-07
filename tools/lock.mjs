// Critère TR1-D6 : le verrou « 2 coups, pause » doit coûter ≥ 20 PV/min contre chaque type d'ennemi.
import { startGame } from '../tests/helpers.js';
for (const type of ['bloc-noir', 'bleu-electrique', 'kickbass', 'vert-acide']) {
  let lost = 0; const N = 4;
  for (let s = 0; s < N; s++) {
    const { g, inp, step } = startGame({ seed: 50 + s });
    g.queue = []; g.enemies = []; g.locked = true; g.sup = 0;
    step(80);
    for (let f = 0; f < 60 * 60; f++) {
      if (!g.enemies.some((e) => e.hp > 0)) { g.enemies = g.enemies.filter((e) => e.state !== 'dead'); g.enemies.push(spawn(g, type)); }
      g.team[0] = { ...g.team[0], hp: 999, max: 999 }; // on mesure les dégâts, pas la survie
      const e = g.enemies.find((q) => q.hp > 0);
      inp.held.clear();
      if (e) {
        const dx = e.x - g.player.x, dy = e.y - g.player.y;
        if (Math.abs(dy) > 10) inp.held.add(dy > 0 ? 'down' : 'up');
        if (Math.abs(dx) > 90) inp.held.add(dx > 0 ? 'right' : 'left');
        else if (Math.sign(dx) !== g.player.dir) inp.held.add(dx > 0 ? 'right' : 'left');
        else if (f % 60 === 0 || f % 60 === 18) inp.press('a1'); // 2 coups puis pause
      }
      const before = g.team[0].hp; step(); lost += before - g.team[0].hp;
    }
  }
  console.log(`${type.padEnd(16)} ${(lost / N).toFixed(0)} PV perdus par minute (critère ≥ 20)`);
}
function spawn(g, type) {
  const e = g.__factory(type);
  return e;
}
