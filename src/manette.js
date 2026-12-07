// NixMouks — manette (Gamepad API), S2-T4 J8 (siège ux-b).
// Aucune dépendance. Lit navigator.getGamepads() une fois par image et pilote les MÊMES actions abstraites que le clavier.
//
// Branchement (2 lignes ailleurs) :
//   src/input.js, dans l'objet retourné :  hold(a, on) { if (on) down(a); else up(a); },
//   src/main.js, après createGame :        const pad = createManette(input, () => game.mode);   puis dans frame(), AVANT game.update :  pad.poll(dt);
//
// Correspondance « standard » (W3C mapping, Xbox / PlayStation / 8BitDo) — dessinée dans l'aide (J8) :
//   Stick gauche, croix ......... déplacement (zone morte 0,25 ; 8 secteurs, comme le stick tactile)
//   A / Croix (0) ............... POING G   — dans les menus : VALIDER
//   B / Rond (1) ................ POING D   — dans les menus : RETOUR (= ÉCHAP)
//   X / Carré (2) ............... ÉLAN      (POING G + POING D la même image : R.isChord, fenêtre 0,05 s)
//   Y / Triangle (3) ............ SUPER
//   RB / R1 (5) ................. CHANGER DE HÉROS (= TAB)
//   LB / L1 (4) ................. RELAIS ÉCLAIR (= TAB puis ENTRÉE à l'image suivante)
//   Start / Options (9) ......... PAUSE      Select / Share (8) : SON
// L'élan « naturel » marche aussi : stick tenu 0,30 s dans le sens du regard, puis A ou B (R.dashReady).

const DEAD = 0.25;           // zone morte radiale du stick analogique
const REPEAT = [0.40, 0.12]; // menus : 1re répétition à 0,40 s, puis toutes les 0,12 s (stick ou croix tenus)
const B = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, SELECT: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };

/** Directions d'un stick (x, y ∈ [-1, 1]) : même découpage en 8 secteurs que stickDirsOf. Fonction pure (testable). */
export function padDirsOf(x, y, dead = DEAD) {
  if (Math.hypot(x, y) <= dead) return [];
  const o = Math.round(Math.atan2(y, x) / (Math.PI / 4)), out = [];
  if ([-1, 0, 1].includes(o)) out.push('right');
  if ([3, 4, -4, -3].includes(o)) out.push('left');
  if ([1, 2, 3].includes(o)) out.push('down');
  if ([-1, -2, -3].includes(o)) out.push('up');
  return out;
}

/** Boutons → actions, selon que l'on combat ou que l'on navigue. Fonction pure (testable). */
export function padActionsOf(btn, menu) {
  const out = [];
  if (btn[B.A]) out.push(menu ? 'ok' : 'a1');
  if (btn[B.B]) out.push(menu ? 'pause' : 'a2');
  if (btn[B.X] && !menu) out.push('a1', 'a2');      // élan : les deux poings dans la même image
  if (btn[B.Y]) out.push(menu ? 'ok' : 'super');
  if (btn[B.RB]) out.push('swap');
  if (btn[B.START]) out.push('pause');
  if (btn[B.SELECT]) out.push('mute');
  return out;
}

export function createManette(input, mode, opts = {}) {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  if (!nav?.getGamepads) return { poll() {}, get connected() { return false; }, rumble() {} };
  let held = new Set(), relay = 0, rep = 0, last = null, connected = false;
  const onChange = opts.onChange || (() => {});
  addEventListener('gamepadconnected', () => { connected = true; onChange(true); });
  addEventListener('gamepaddisconnected', () => { connected = [...nav.getGamepads()].some(Boolean); if (!connected) { for (const a of held) input.hold(a, false); held.clear(); } onChange(connected); });

  return {
    get connected() { return connected; },
    /** Vibration de la manette (réglage « vibration » respecté par l'appelant). */
    rumble(ms = 60, strong = 0.6) { const gp = [...nav.getGamepads()].find(Boolean); gp?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong / 2 }).catch?.(() => {}); },
    poll(dt) {
      const gp = [...nav.getGamepads()].find((p) => p && p.connected);
      const now = new Set();
      if (gp) {
        connected = true;
        const menu = mode() !== 'play';
        const pressed = gp.buttons.map((b) => b.pressed || b.value > 0.5);
        for (const d of padDirsOf(gp.axes[0] || 0, gp.axes[1] || 0)) now.add(d);
        if (pressed[B.UP]) now.add('up'); if (pressed[B.DOWN]) now.add('down');
        if (pressed[B.LEFT]) now.add('left'); if (pressed[B.RIGHT]) now.add('right');
        for (const a of padActionsOf(pressed, menu)) now.add(a);
        if (pressed[B.LB] && !held.has('relay')) { input.press('swap'); relay = 2; } // relais éclair : TAB, puis ENTRÉE 1 image plus tard
        if (pressed[B.LB]) now.add('relay');
        // Menus : un stick ou une croix tenus répètent le déplacement (le jeu ne lit que les fronts).
        const dir = ['left', 'right', 'up', 'down'].find((d) => now.has(d));
        if (menu && dir && dir === last) { rep -= dt; if (rep <= 0) { input.press(dir); rep = REPEAT[1]; } }
        else rep = REPEAT[0];
        last = dir || null;
      }
      if (relay > 0 && --relay === 0) input.press('ok');
      for (const a of now) if (!held.has(a) && a !== 'relay') input.hold(a, true);
      for (const a of held) if (!now.has(a) && a !== 'relay') input.hold(a, false);
      held = now;
    },
  };
}
