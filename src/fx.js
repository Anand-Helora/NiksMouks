// Effets visuels de la simulation (particules, éclats encrés, onomatopées). Le rendu ne fait que les lire.
const MAX_FX = 220;
const MAX_WORDS = 2;

export function createFx(g, rng) {
  const push = (f) => { if (g.fx.length < MAX_FX) g.fx.push(f); };
  return {
    /** Éclat encré en 3 images de 40 ms + étincelles. */
    impact(x, y, color, heavy = false) {
      push({ kind: 'burst', x, y, life: 0.12, max: 0.12, color, size: heavy ? 46 : 30, rot: rng.range(0, Math.PI) });
      const n = heavy ? 10 : 6;
      for (let i = 0; i < n; i++) {
        const a = rng.range(0, Math.PI * 2), v = rng.range(0.35, 1) * (heavy ? 320 : 220);
        push({ kind: 'dot', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: rng.range(0.2, 0.4), max: 0.4, color, size: rng.range(3, 6) });
      }
    },
    dust(x, y, n = 6) {
      for (let i = 0; i < n; i++) {
        const a = rng.range(Math.PI * 1.05, Math.PI * 1.95), v = rng.range(40, 120);
        push({ kind: 'dust', x: x + rng.range(-20, 20), y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.4, life: rng.range(0.3, 0.55), max: 0.55, size: rng.range(8, 16) });
      }
    },
    ring(x, y, color, size = 160) { push({ kind: 'ring', x, y, life: 0.4, max: 0.4, color, size }); },
    /** Onomatopée BD : 2 au plus à l'écran, la plus ancienne cède sa place. */
    word(x, y, txt, color = '#ffe36e') {
      const words = g.texts.filter((t) => t.word);
      if (words.length >= MAX_WORDS) g.texts = g.texts.filter((t) => t !== words[0]);
      g.texts.push({ word: true, x, y, txt, color, life: 0.7, max: 0.7, rot: rng.range(-0.18, 0.18) });
    },
    /** Petit texte flottant (score, soin). */
    text(x, y, txt, color) { g.texts.push({ x, y, txt, color, life: 0.8, max: 0.8 }); },
    update(dt) {
      for (const f of g.fx) {
        f.life -= dt;
        if (f.kind === 'dot') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 500 * dt; }
        if (f.kind === 'dust') { f.x += f.vx * dt; f.y += f.vy * dt; f.size += 18 * dt; }
      }
      g.fx = g.fx.filter((f) => f.life > 0);
      for (const t of g.texts) { t.life -= dt; t.y -= (t.word ? 20 : 50) * dt; }
      g.texts = g.texts.filter((t) => t.life > 0);
    },
  };
}
