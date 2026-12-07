// Vérifie l'intégration musicale de game.js sans navigateur : faux `audio` qui journalise chaque appel.
// node tests/audio-integration.check.mjs
import { createGame } from '../src/game.js';

function harness() {
  const calls = [];
  const audio = new Proxy({ muted: false }, { get: (o, k) => (k in o ? o[k] : (...a) => calls.push([k, ...a])) });
  const g = createGame({ audio, storage: { load: () => 0, save() {} }, seed: 7 });
  const inp = { hit: () => false, held: () => false, digit: () => -1, press() {}, endFrame() {}, clear() {}, axisX: () => 0, axisY: () => 0 };
  const step = (n = 1) => { for (let i = 0; i < n; i++) g.update(1 / 60, inp); };
  const last = (name) => [...calls].reverse().find((c) => c[0] === name);
  return { g, calls, step, last };
}
const out = [];
const check = (label, ok, info = '') => out.push(`${ok ? 'OK  ' : 'ÉCHEC'} ${label}${info ? ' — ' + info : ''}`);

{ // 1. écran titre au démarrage
  const { calls } = harness();
  check('titre au démarrage : music("title") demandé', calls.some((c) => c[0] === 'music' && c[1] === 'title'), `appels : ${JSON.stringify(calls)}`);
}
{ // 2. vie basse puis fin du niveau 3 → victoire : le battement de cœur reste-t-il armé ?
  const { g, step, last } = harness();
  g.debug.newRun(0); g.stageCard = null; step(30);
  g.team[g.active].hp = g.team[g.active].max * 0.1; step(5);
  check('vie < 25 % → setDanger(true)', last('setDanger')?.[1] === true);
  g.debug.finish('victory');
  check('victoire : danger remis à faux', last('setDanger')?.[1] === false, `dernier setDanger = ${last('setDanger')?.[1]}, morceau = ${last('music')?.[1]}`);
}
{ // 3. vie basse, pause, retour au titre (bouton « quitter »)
  const { g, step, last } = harness();
  g.debug.newRun(0); g.stageCard = null; step(30); g.team[g.active].hp = 5; step(5);
  g.pause(); g.regions = [{ x: 0, y: 0, w: 10, h: 10, act: 'quit' }]; g.click(5, 5, { press() {} }); // MENU armé (S2-T2 J7) :
  g.regions = [{ x: 0, y: 0, w: 10, h: 10, act: 'quit' }]; g.click(5, 5, { press() {} }); // second appui = confirmé
  check('quitter vers le titre : danger remis à faux', last('setDanger')?.[1] === false, `mode = ${g.mode}, dernier setDanger = ${last('setDanger')?.[1]}`);
  check('quitter vers le titre : filtre de pause levé', last('setPaused')?.[1] === false);
}
{ // 4. relais : filtre, motif du héros
  const { g, calls, step, last } = harness();
  g.debug.newRun(0); step(30);
  g.debug.openSwap(false);
  check('menu de relais : setPaused(true)', last('setPaused')?.[1] === true);
  const n = calls.length; g.debug.trySwap(3);
  const after = calls.slice(n);
  check('relais : setPaused(false) puis stinger hero:*', after.some((c) => c[0] === 'setPaused' && c[1] === false) && after.some((c) => c[0] === 'stinger' && String(c[1]).startsWith('hero:')), JSON.stringify(after));
}
{ // 5. fin de niveau : la musique s'arrête, stinger clear ; le niveau suivant relance stage2
  const { g, step, last } = harness();
  g.debug.newRun(0); step(10); g.debug.startStage(1);
  check('niveau 2 : music("stage2")', last('music')?.[1] === 'stage2');
  g.debug.startStage(2);
  check('niveau 3 : music("stage3")', last('music')?.[1] === 'stage3');
}
console.log(out.join('\n'));
