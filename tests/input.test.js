import test from 'node:test';
import assert from 'node:assert/strict';
import { createInput } from '../src/input.js';

const key = (type, code, key = '') => Object.assign(new Event(type), { code, key, repeat: false });

test('M coupe puis remet le son à chaque appui (appui ponctuel)', () => {
  const t = new EventTarget(), inp = createInput(t, () => {}, []);
  const seen = [];
  for (let i = 0; i < 3; i++) {
    t.dispatchEvent(key('keydown', 'KeyM', 'm')); seen.push(inp.hit('mute')); inp.endFrame();
    t.dispatchEvent(key('keyup', 'KeyM', 'm'));
  }
  assert.deepEqual(seen, [true, true, true]);
});

test('une touche maintenue ne redéclenche pas, une nouvelle pression oui', () => {
  const t = new EventTarget(), inp = createInput(t, () => {}, []);
  t.dispatchEvent(key('keydown', 'KeyJ')); assert.equal(inp.hit('a1'), true); inp.endFrame();
  t.dispatchEvent(key('keydown', 'KeyJ')); assert.equal(inp.hit('a1'), false); inp.endFrame();
  t.dispatchEvent(key('keyup', 'KeyJ')); t.dispatchEvent(key('keydown', 'KeyJ')); assert.equal(inp.hit('a1'), true);
  t.dispatchEvent(key('keydown', 'ArrowLeft')); assert.equal(inp.axisX(), -1);
});

test('S2-T1 J1 : stick flottant — zone morte 10 px, huit directions, origine sous le pouce', async () => {
  const { stickDirsOf, STICK } = await import('../src/input.js');
  assert.deepEqual(stickDirsOf(6, 6), []);
  assert.deepEqual(stickDirsOf(30, 0), ['right']);
  assert.deepEqual(stickDirsOf(-30, 2), ['left']);
  assert.deepEqual(stickDirsOf(25, -25).sort(), ['right', 'up']);
  assert.deepEqual(stickDirsOf(0, 30), ['down']);
  assert.equal(STICK.travel, 44); assert.equal(STICK.dead, 10);
});
