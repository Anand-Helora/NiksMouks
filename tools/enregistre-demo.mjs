// Enregistreur de démo (S2-T5, retro-a) : fait jouer le robot humain (tools/humanbot.mjs, profil « arcade » + élan),
// enregistre ses entrées image par image, puis REJOUE la bande sur une partie neuve de même graine et compare l'état.
// Usage (racine du dépôt) : node tools/enregistre-demo.mjs > src/demo-bandes.js   (sort 1 si le rejeu diverge)
// Rien n'est écrit dans le stockage : storage.save est muet, la démo ne touche pas aux records.
import { run, PROFILES } from './humanbot.mjs';
import { createGame } from '../src/game.js';
import { silentAudio } from '../tests/helpers.js';
import { ACTS, encode, createTapeInput } from '../src/demo-bande.js';

const SECONDS = 26;           // 24 s montrées + 2 s de marge
const DEMOS = [               // graine, héros (index HEROES), ce que la démo montre
  { seed: 1987, hero: 6 },    // Laurence, la nouvelle (pare-chocs)
  { seed: 1991, hero: 3 },    // Yo (grosse caisse) : Kickbass et ondes au sol
];

const sig = (g) => [g.mode, g.stage, g.score, g.player?.x.toFixed(2), g.player?.y.toFixed(2),
  g.enemies.length, g.enemies.map((e) => e.hp.toFixed(1)).join('/'), g.team.map((m) => m.hp.toFixed(1)).join('/')].join('|');

const out = [];
for (const d of DEMOS) {
  const frames = [[[], ['ok']], [[], ['n' + (d.hero + 1)]], [[], ['ok']]]; // amorce : ENTRÉE, chiffre du héros, ENTRÉE
  let wrapped = false, endSig = '';
  const m = run({ ...PROFILES.arcade, verb: true, mode: 'copains', seed: d.seed, hero: d.hero, maxSeconds: SECONDS,
    onFrame(g) {
      if (wrapped) return; wrapped = true;
      const orig = g.update;
      let shown = false; // S2-T5 J6 : la démo montre l'élan tôt (avant 6 s) — dès qu'un ennemi est à bonne distance, dans la voie
      g.update = (dt, inp) => {
        const p = g.player;
        if (!shown && g.mode === 'play' && !g.stageCard && p && ['idle', 'walk'].includes(p.state)
          && g.enemies.some((e) => e.hp > 0 && Math.abs(e.x - p.x) > 140 && Math.abs(e.x - p.x) < 230 && Math.abs(e.y - p.y) < 20 && Math.sign(e.x - p.x) === p.dir)) {
          shown = true; inp.press('a1'); inp.press('a2');
        }
        const held = ACTS.filter((a) => inp.held.has(a)), hit = ACTS.filter((a) => inp.hit(a));
        for (let i = 1; i <= 7; i++) if (inp.hit('n' + i)) hit.push('n' + i);
        frames.push([held, hit]); orig(dt, inp); endSig = sig(g);
      };
    } });
  // rejeu : partie neuve, même graine, mêmes entrées → même état final
  const g = createGame({ audio: silentAudio(), storage: { load: () => 0, save() { throw new Error('la démo a voulu écrire un record'); } }, seed: d.seed });
  const tape = encode(frames, d.hero), inp = createTapeInput(tape);
  while (!inp.done()) { inp.next(); g.update(1 / 60, inp); }
  const ok = sig(g) === endSig;
  console.error(`graine ${d.seed} héros ${d.hero} : ${frames.length} images, ${tape.runs.length / 2} plages, score ${m.score}, élans ${m.dashes || 0}, rejeu ${ok ? 'IDENTIQUE' : 'DIFFÉRENT'}`);
  if (!ok) { console.error(' attendu', endSig, '\n obtenu ', sig(g)); process.exitCode = 1; }
  out.push({ seed: d.seed, hero: d.hero, ...tape });
}
console.log('// Généré par enregistre-demo.mjs (S2-T5 retro-a) : ne pas éditer à la main.');
console.log(`export const BANDES = ${JSON.stringify(out)};`);
