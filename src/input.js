// Clavier + boutons tactiles → actions abstraites.
const CODES = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  KeyJ: 'a1', KeyK: 'a2', KeyL: 'super', Tab: 'swap', KeyC: 'swap',
  Enter: 'ok', Space: 'ok', NumpadEnter: 'ok', Escape: 'pause', KeyP: 'pause',
  KeyM: 'mute', Semicolon: 'mute',
  Digit1: 'n1', Digit2: 'n2', Digit3: 'n3', Digit4: 'n4', Digit5: 'n5', Digit6: 'n6', Digit7: 'n7',
  Numpad1: 'n1', Numpad2: 'n2', Numpad3: 'n3', Numpad4: 'n4', Numpad5: 'n5', Numpad6: 'n6', Numpad7: 'n7',
};

/** Stick tactile : anneau Ø112, course 44 px, zone morte 10 px (S2-T1 J1). */
export const STICK = { size: 112, travel: 44, dead: 10 };

/** Directions (8 secteurs) pour un écart du pouce par rapport à l'origine du stick. Fonction pure. */
export function stickDirsOf(dx, dy, dead = STICK.dead) {
  const out = [];
  if (Math.hypot(dx, dy) <= dead) return out;
  const oct = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  if ([-1, 0, 1].includes(oct)) out.push('right');
  if ([3, 4, -4, -3].includes(oct)) out.push('left');
  if ([1, 2, 3].includes(oct)) out.push('down');
  if ([-1, -2, -3].includes(oct)) out.push('up');
  return out;
}

const TAPS = new Set(['mute']); // actions ponctuelles : jamais « maintenues »

export function createInput(target, onGesture, buttons = [], stick = null) {
  const held = new Set();
  const stickDirs = new Set();
  let pressed = new Set();
  const down = (a) => {
    if (TAPS.has(a)) pressed.add(a); else { if (!held.has(a)) pressed.add(a); held.add(a); }
    onGesture();
  };
  const up = (a) => held.delete(a);

  target.addEventListener('keydown', (e) => {
    const a = CODES[e.code];
    if (!a) return;
    e.preventDefault();
    if (!e.repeat) down(a);
  });
  target.addEventListener('keyup', (e) => { const a = CODES[e.code]; if (a) up(a); });
  target.addEventListener('blur', () => held.clear());

  for (const b of buttons) {
    const a = b.dataset.act;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); down(a); b.classList.add('on'); try { b.setPointerCapture?.(e.pointerId); } catch { /* pointeur déjà relâché : l'appui compte quand même (S2-T4, ux-a) */ } });
    const release = () => { up(a); b.classList.remove('on'); };
    b.addEventListener('pointerup', release);
    b.addEventListener('pointercancel', release);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // Stick flottant (S2-T1 J1) : l'origine naît sous le pouce, suit le pouce au-delà de la course, et ne masque rien au repos.
  if (stick) {
    const zone = stick.zone, ring = stick.ring;
    let id = null, ox = 0, oy = 0;
    const place = () => { ring.style.left = `${ox - STICK.size / 2}px`; ring.style.top = `${oy - STICK.size / 2}px`; ring.style.bottom = 'auto'; };
    const point = stick.point || (e => ({ x: e.clientX, y: e.clientY }));
    const aim = (e) => {
      const { x, y } = point(e);
      let dx = x - ox, dy = y - oy;
      const d = Math.hypot(dx, dy);
      if (d > STICK.travel) { ox += dx * (1 - STICK.travel / d); oy += dy * (1 - STICK.travel / d); dx = x - ox; dy = y - oy; place(); }
      const now = stickDirsOf(dx, dy);
      for (const k of now) if (!stickDirs.has(k)) pressed.add(k);
      stickDirs.clear(); for (const k of now) stickDirs.add(k);
      ring.style.setProperty('--kx', `${dx * 0.7}px`); ring.style.setProperty('--ky', `${dy * 0.7}px`);
    };
    zone.addEventListener('pointerdown', (e) => {
      if (id !== null) return;
      e.preventDefault(); id = e.pointerId; try { zone.setPointerCapture?.(id); } catch { /* pointeur déjà relâché : le stick marche sans capture */ }
      ({ x: ox, y: oy } = point(e)); // l'origine est exactement sous le pouce, même au bord : un pouce immobile ne fait jamais marcher (S2-T2, revue code)
      place(); ring.classList.add('on'); aim(e); onGesture();
    });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) aim(e); });
    const end = (e) => {
      if (e.pointerId !== id) return;
      id = null; stickDirs.clear(); ring.classList.remove('on');
      ring.style.left = ''; ring.style.top = ''; ring.style.bottom = ''; ring.style.setProperty('--kx', '0px'); ring.style.setProperty('--ky', '0px');
    };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
    zone.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  const on = (d) => held.has(d) || stickDirs.has(d);
  return {
    hit: (a) => pressed.has(a),
    digit() { for (let i = 1; i <= 9; i++) if (pressed.has('n' + i)) return i - 1; return -1; },
    axisX: () => (on('right') ? 1 : 0) - (on('left') ? 1 : 0),
    axisY: () => (on('down') ? 1 : 0) - (on('up') ? 1 : 0),
    press(a) { pressed.add(a); onGesture(); }, // appui ponctuel (clic, robot de test)
    hold(a, on) { if (on) down(a); else up(a); }, // manette (S2-T4 J8) : mêmes actions que le clavier
    endFrame() { pressed = new Set(); },
    clear() { held.clear(); stickDirs.clear(); pressed = new Set(); },
  };
}
