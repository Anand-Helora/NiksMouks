// Manette (S2-T4 J8) : mêmes actions que le clavier ; X = les deux poings la même image = l'élan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { padDirsOf, padActionsOf, createManette } from '../src/manette.js';
import { stickDirsOf } from '../src/input.js';
import { startGame } from './helpers.js';

test('S2-T4 J8 : le stick manette découpe comme le stick tactile ; X = deux poings', () => {
  for (let a = -Math.PI; a < Math.PI; a += 0.05) assert.deepEqual(padDirsOf(Math.cos(a), Math.sin(a)).sort(), stickDirsOf(Math.cos(a) * 40, Math.sin(a) * 40).sort());
  assert.deepEqual(padDirsOf(0.2, 0.1), []);
  assert.deepEqual(padActionsOf({ 2: true }, false), ['a1', 'a2']); assert.deepEqual(padActionsOf({ 0: true }, true), ['ok']);
});

test('S2-T4 J8 : manette simulée — X déclenche l’élan en jeu ; A puis B à 2 images = élan, à 5 = deux poings', () => {
  const pad = { connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  const prevNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator'), prevAdd = globalThis.addEventListener;
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad] }, configurable: true }); globalThis.addEventListener = () => {};
  try {
    const run = (seq) => {
      const { g, inp, step } = startGame(); g.queue = []; g.enemies = []; g.locked = true; step(5);
      const bridge = { hold: (a, on) => { if (on) inp.press(a); }, press: (a) => inp.press(a) }; // le jeu ne lit que les fronts
      const m = createManette(bridge, () => g.mode); const states = [];
      for (const btns of seq) { pad.buttons.forEach((b, i) => { b.pressed = btns.includes(i); b.value = b.pressed ? 1 : 0; }); m.poll(1 / 60); step(); states.push(g.player.state); }
      return states;
    };
    assert.ok(run([[2], []]).includes('dash'), 'X = élan');
    assert.ok(run([[0], [], [1], []]).includes('dash'), 'A puis B à 2 images = élan');
    const five = run([[0], [], [], [], [], [1], []]); assert.ok(!five.includes('dash') && five.includes('atk'), 'à 5 images : deux poings');
  } finally {
    if (prevNav) Object.defineProperty(globalThis, 'navigator', prevNav); else delete globalThis.navigator;
    globalThis.addEventListener = prevAdd;
  }
});
