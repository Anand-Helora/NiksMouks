// Bande de démo (S2-T5, retro-a) → src/demo-bande.js. Entrées image par image, compressées par plages.
// Une image = masque : bits 0-15 « tenu », bits 16-31 « appuyé ». Rejouée à pas fixe 1/60 s : même graine → même partie.
export const ACTS = ['left', 'right', 'up', 'down', 'a1', 'a2', 'super', 'ok', 'swap', 'pause', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7'];
const HELD = ACTS.slice(0, 9);   // tenus possibles (directions et boutons) ; les chiffres et la pause ne sont qu'appuyés
const bit = (list, a) => 1 << list.indexOf(a);

/** frames : [[tenus], [appuyés]] par image → { runs: [masque, n, masque, n, …], length } */
export function encode(frames) {
  const runs = [];
  for (const [held, hit] of frames) {
    let m = 0;
    for (const a of held) if (HELD.includes(a)) m |= bit(HELD, a);
    for (const a of hit) m += 2 ** 16 * (1 << ACTS.indexOf(a)); // ACTS.length ≤ 16 : tient dans 32 bits sans signe
    if (runs.length && runs[runs.length - 2] === m) runs[runs.length - 1]++; else runs.push(m, 1);
  }
  return { runs, length: frames.length };
}

/** Entrée qui lit la bande : même interface que l'entrée réelle (hit, digit, axisX, axisY, press, endFrame, clear). */
export function createTapeInput(tape) {
  let r = 0, left = tape.runs[1] ?? 0, held = 0, hit = 0, frame = 0;
  const has = (m, i) => (m & (1 << i)) !== 0;
  const api = {
    /** Avance d'une image ; renvoie false quand la bande est finie. */
    next() {
      if (frame >= tape.length) { held = 0; hit = 0; return false; }
      if (left <= 0) { r += 2; left = tape.runs[r + 1]; }
      const m = tape.runs[r]; held = m & 0xffff; hit = Math.floor(m / 65536); left--; frame++;
      return true;
    },
    done: () => frame >= tape.length,
    frame: () => frame,
    hit: (a) => has(hit, ACTS.indexOf(a)),
    held: { has: (a) => HELD.includes(a) && has(held, HELD.indexOf(a)) },
    digit() { for (let i = 1; i <= 9; i++) if (api.hit('n' + i)) return i - 1; return -1; },
    axisX: () => (api.held.has('right') ? 1 : 0) - (api.held.has('left') ? 1 : 0),
    axisY: () => (api.held.has('down') ? 1 : 0) - (api.held.has('up') ? 1 : 0),
    press() {}, endFrame() {}, clear() {},
  };
  return api;
}
