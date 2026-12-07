// Chef d'orchestre : modes (titre, sélection, jeu, relais, pause, fins), relais entre héros, musique.
import { VIEW, FLOOR, HEROES, STAGES, MUSIC, MODES } from './config.js';
import { RELAY, PLAYER, ARCADE, BOSS, GUARD, STAGE_CARD, MOVES } from './moves.js';
import * as R from './rules.js';
import { createRng } from './rng.js';
import { createFx } from './fx.js';
import { createEnemies } from './enemies.js';
import { createPlayer } from './player.js';
import { createDirector, stageEndOf } from './director.js';
import { stepLesson } from './lecon.js';

const PAUSED = new Set(['swap', 'pause']);
const MUFFLED = new Set(['swap', 'pause', 'stageclear']);
const SEL_CUE = GUARD.selCue; // survol : 0,12 s après l'arrêt du curseur
import { chargeCarnet, rangeCarnet, noteCarnet } from './carnet.js'; // S2-T5 J9 : carnet des sept
const KEY_GUARDED = new Set(['entry', 'continue', 'stageclear', 'gameover', 'victory']); // pas le relais : TAB puis ENTRÉE reste un relais éclair // TR2 : musique filtrée (passe-bas), jamais coupée ; TR3 : « Dernière Chance » en clair

/** Horloge réelle en secondes (performance.now), indépendante du pas de jeu. */
const realNow = () => (globalThis.performance?.now?.() ?? Date.now()) / 1000;

export function createGame({ audio, storage, seed }) {
  const rng = createRng(seed);
  const g = {
    mode: 'title', time: 0, clock: 0, sel: 0, hi: 0, score: 0, newHi: false, records: null, entry: null, lastName: 'AAA', lastRank: -1,
    team: [], active: 0, sup: 0, stage: 0, player: null,
    enemies: [], crates: [], pickups: [], fx: [], texts: [], queue: [], waves: [], shots: [],
    cam: 0, seg: 0, wave: 0, locked: false, go: 0, shake: 0, hitstop: 0, hurtFlash: 0,
    combo: 0, comboT: 0, relayBonus: 0, relayCd: 0, hitsTaken: 0, waveHits: 0,
    forced: false, swapSel: 0, stageCard: null, lesson: null, tuto: {}, tutoDirty: false, playT: 0, walked: 0, did: { hits: 0, super: 0, swap: 0, renvoi: 0, lance: 0 }, modeT: 0, quitArm: 0, stageT: 0, bonus: 0, regions: [], touch: false, rng,
    modeKey: 'copains', diff: MODES.copains, credits: Infinity, continues: 0, contT: 0, resume: 'play',
  };
  g.records = R.normalizeRecords(storage.load(), HEROES.map((h) => h.id));
  const best = () => g.records[g.modeKey][0]?.score || 0;
  g.hi = best();
  g.carnet = chargeCarnet(HEROES.map((h) => h.id)); g.gain = null; // record et quai libéré par héros de départ
  g.stageDef = () => STAGES[g.stage];
  g.stageEnd = () => stageEndOf(g.stageDef());
  g.hero = () => HEROES[g.active];
  /** Zone jouable à l'écran : toute la largeur depuis S2-T1 J1 (pad flottant). Les tests la rétrécissent en la remplaçant. */
  g.arena = () => ({ lo: 0, hi: VIEW.w });

  const fx = createFx(g, rng);
  const w = { g, audio, rng, fx };
  w.hurtPlayer = (dmg, dir) => { const before = g.team[g.active]?.hp; player.hurt(dmg, dir); if (g.team[g.active]?.hp < before) g.hitsTaken++; };
  w.heal = (n) => { g.team = R.healMember(g.team, g.active, n); };
  // ARCADE (S2-T3 J3) : la 4e chute ouvre CONTINUER, même s'il reste des équipiers debout (les sept amis restent jouables)
  w.onKo = () => { g.falls++; if (R.nextAlive(g.team, g.active) < 0 || g.falls > (g.diff.falls ?? Infinity)) offerContinue(); else openSwap(true); };
  w.grabPlayer = (e) => player.grab(e);
  w.releasePlayer = () => player.release(true);
  w.onBoss = () => {
    const b = g.stageDef().boss;
    g.stageCard = null;
    g.bossCard = { t: 0, total: BOSS.intro, skip: BOSS.introSkip, name: b.name, type: b.type, sig: b.signature, stage: g.stageDef().name };
    audio.music('boss'); audio.stinger('boss');
  };
  w.onStageClear = () => stageClear();
  w.enemies = createEnemies(w);
  const player = createPlayer(w);
  const director = createDirector(w);
  audio.music('title'); // TR2 : le thème du titre part dès que le son est déverrouillé

  function setMode(mode) {
    const was = g.mode;
    g.mode = mode; g.modeT = 0; g.quitArm = 0;
    if (MUFFLED.has(mode) !== MUFFLED.has(was)) audio.setPaused(MUFFLED.has(mode));
    if (mode !== 'play' && !PAUSED.has(mode)) audio.setDanger(false); // TR2 : pas de battement de cœur hors du combat
    if (mode === 'title') audio.music('title');
    else if (mode === 'select') audio.music('select');
    else if (mode === 'gameover') audio.music('gameover');
    else if (mode === 'continue') audio.music('continue');
    else if (mode === 'victory') audio.music('victoire');
  }

  function newRun(i) {
    g.gain = null;
    g.team = HEROES.map((h) => ({ id: h.id, hp: h.hp, max: h.hp, out: 0 }));
    g.active = i; g.score = 0; g.sup = 50; g.falls = 0; g.playT = 0; g.walked = 0; g.lesson = null;
    g.did = { hits: 0, super: 0, swap: 0, renvoi: 0, lance: 0 }; g.newHi = false; g.relayCd = 0; g.continues = 0; g.lastRank = -1;
    const m = MODES[g.modeKey];
    g.diff = g.touch && m.touch ? { ...m, ...m.touch } : m; g.credits = g.diff.credits;
    startStage(0);
  }

  function startStage(i) {
    Object.assign(g, {
      stage: i, cam: 0, seg: 0, wave: 0, locked: false, go: 0, enemies: [], queue: [], pickups: [], waves: [], shots: [],
      fx: [], texts: [], combo: 0, relayBonus: 0, hitstop: 0, shake: 0, forced: false, bossPhase: false, bossCard: null, throwLock: 0,
      stageCard: { t: 0, ...STAGE_CARD },
    });
    g.crates = STAGES[i].crates.map((x, n) => ({ x, y: FLOOR.top + 26 + (n % 2) * 96, hp: 2, flash: 0 }));
    player.spawn();
    setMode('play');
    audio.music(MUSIC[i]); audio.stinger('affiche');
  }

  function stageClear() {
    g.bonus = R.stageBonus(g.team); g.score += g.bonus;
    setMode('stageclear'); g.stageT = 6; audio.stinger('clear'); audio.sfx('print'); // le groove du niveau continue, filtré, sous la fanfare
  }

  function nextStage() {
    if (g.stage + 1 >= STAGES.length) { finish('victory'); return; }
    g.team = R.restTeam(g.team, g.diff.restHeal, g.diff.revive);
    if (g.team[g.active].hp <= 0) {
      const next = R.nextAlive(g.team, g.active);
      if (next < 0) { g.pendingNext = true; offerContinue(); return; } // toute l'équipe tombée avec le dernier ennemi (TR3)
      g.active = next;
    }
    startStage(g.stage + 1);
  }

  /** Si le score entre au tableau du mode, ouvre la saisie des initiales, puis appelle `after` (TR3-E3). */
  function saveRecord(after) {
    const list = g.records[g.modeKey];
    if (!R.qualifies(list, g.score)) { after(); return; }
    g.entry = { letters: [...g.lastName], pos: 0, score: g.score, hero: g.hero().id, after };
    setMode('entry'); audio.music('records');
  }

  function commitRecord() {
    const e = g.entry, name = e.letters.join('');
    const { list, rank } = R.insertRecord(g.records[g.modeKey], { name, score: e.score, hero: e.hero });
    g.records = { ...g.records, [g.modeKey]: list };
    g.lastName = name; g.lastRank = rank; g.newHi = rank === 0; g.hi = best();
    storage.save(g.records); audio.stinger('record');
    g.entry = null; e.after();
  }

  /** CONTINUER ? 9…0 (TR2-E6) : l'équipe repart à 50 %, le score repart de zéro. */
  /** Carnet des sept : note la partie du héros de départ (aucun effet sur le combat). */
  function note(win) {
    const r = noteCarnet(g.carnet, g.modeKey, HEROES[g.sel].id, { score: g.score, win, continues: g.continues });
    g.carnet = r.carnet; g.gain = win || r.gain.best ? r.gain : g.gain; rangeCarnet(g.carnet);
  }

  function offerContinue() {
    note(false);
    g.lastRank = -1;
    saveRecord(() => { // le score d'avant CONTINUER entre au tableau avant d'être remis à zéro
      if (g.credits <= 0) { showEnd('gameover'); return; }
      g.contT = ARCADE.continueSeconds; setMode('continue');
    });
  }

  function acceptContinue() {
    if (Number.isFinite(g.credits)) g.credits--;
    g.continues++; g.score = 0; g.falls = 0;
    g.team = g.team.map((m) => ({ ...m, hp: Math.round(m.max * ARCADE.continueHp), out: 0 }));
    if (g.pendingNext) { g.pendingNext = false; startStage(g.stage + 1); return; }
    setMode('play'); audio.music(g.enemies.some((e) => e.boss) ? 'boss' : MUSIC[g.stage]);
    player.enter(true); audio.stinger(`hero:${g.hero().id}`);
  }

  function finish(mode) {
    if (mode === 'gameover' && g.mode === 'continue') { showEnd(mode); return; } // record déjà proposé avant CONTINUER
    g.lastRank = -1;
    saveRecord(() => showEnd(mode));
  }

  function showEnd(mode) {
    if (mode === 'victory' || g.mode !== 'continue') note(mode === 'victory'); else g.gain = null;
    setMode(mode); audio.sfx(mode === 'victory' ? 'clear' : 'over'); audio.sfx('print'); // l'affiche de fin s'imprime (S2-T2 J8)
  }

  function openSwap(forced) {
    g.forced = forced;
    g.swapSel = R.nextAlive(g.team, g.active); // TAB puis ENTRÉE = relais éclair vers l'équipier suivant
    setMode('swap'); audio.sfx('relay');
  }

  /** Changement volontaire : seulement en garde ou en marche ; sinon mis en attente (TR1-D4). */
  function requestSwap() {
    const p = g.player;
    if (p.state === 'ko' || p.state === 'enter') return;
    if (p.wantSwap > 0) { p.wantSwap = 0; p.swapPick = null; return; } // 2e TAB : annulation
    if (R.canRequestSwap(p.state)) openSwap(false); else { p.wantSwap = RELAY.request; p.swapPick = null; }
  }

  function trySwap(i) {
    if (i === g.active && !g.forced) { setMode('play'); audio.sfx('resume'); return; } // choisir le héros en cours = reprendre
    if (!R.canSwapTo(g.team, g.active, i)) { audio.sfx('deny'); return; }
    const p = g.player, forced = g.forced, h = HEROES[i];
    const inCombo = !forced && g.combo > 0 && g.clock - p.lastHit <= RELAY.comboWindow;
    g.active = i; g.forced = false; setMode('play');
    if (inCombo) {
      g.relayBonus += RELAY.comboBonus; g.comboT = PLAYER.comboHold;
      fx.word(p.x, p.y - 250, `RELAIS ×${R.comboBonus(g.combo, g.relayBonus).toFixed(1).replace('.', ',')}`, h.color);
    } else { g.combo = 0; g.relayBonus = 0; }
    Object.assign(p, { buf: null, chain: 0, flash: 0, wantSwap: 0, swapPick: null, vx: 0 });
    if (forced || g.relayCd <= 0) {
      player.enter(forced);
      if (!forced) g.relayCd = RELAY.cooldown;
    } else {
      p.state = 'idle'; p.inv = RELAY.inv;
      fx.ring(p.x, p.y - 20, h.color, 120);
    }
    audio.sfx('swap'); audio.stinger(`hero:${h.id}`); g.did.swap++;
  }

  function tick(dt, inp) {
    g.clock += dt;
    fx.update(dt);
    g.shake = Math.max(0, g.shake - dt * 40); g.hurtFlash = Math.max(0, g.hurtFlash - dt);
    if (g.stageCard) { // carte d'étape (S2-T2 J3) : monde figé, passable après 0,4 s
      const c = g.stageCard; c.t += dt;
      if (c.t >= c.total || (c.t >= c.skip && ['ok', 'a1', 'a2', 'super'].some((k) => inp.hit(k)))) g.stageCard = null;
      return;
    }
    if (g.bossCard) { // carte d'entrée du boss : monde figé, passable après 0,4 s (TR3-I3)
      const c = g.bossCard; c.t += dt;
      if (c.t >= c.total || (c.t >= c.skip && ['ok', 'a1', 'a2', 'super'].some((k) => inp.hit(k)))) g.bossCard = null;
      return;
    }
    player.buffer(g.hitstop > 0 ? 0 : dt, inp, dt);
    const p0 = g.player;
    if (p0.wantSwap > 0) { if (inp.hit('ok')) p0.swapPick = 'next'; else if (inp.digit() >= 0) p0.swapPick = inp.digit(); } // lu même pendant le gel (TR3)
    if (g.hitstop > 0) { g.hitstop -= dt; return; }
    for (const e of g.enemies) e.fatal = false;
    g.go = Math.max(0, g.go - dt); g.relayCd = Math.max(0, g.relayCd - dt);
    if ((g.comboT -= dt) <= 0) { g.combo = 0; g.relayBonus = 0; }
    player.update(dt, inp);
    if (g.mode !== 'play') return;
    const p = g.player;
    if (p.wantSwap > 0) {
      p.wantSwap = Math.max(0, p.wantSwap - dt);
      if (R.canRequestSwap(p.state)) {
        const pick = p.swapPick; p.wantSwap = 0; p.swapPick = null; openSwap(false);
        if (pick !== null) trySwap(pick === 'next' ? g.swapSel : pick); // ENTRÉE tapée juste après TAB : pas de second appui
        return;
      }
    }
    const px = g.player.x;
    w.enemies.update(dt);
    player.clamp();
    g.playT += dt; g.walked += Math.abs(g.player.x - px); g.superCost = MOVES.super.cost; g.heroColor = g.hero().color; g.heroSpeed = g.hero().speed;
    stepLesson(g, dt); // la leçon sans texte (S2-T3 J7) : ne touche jamais au temps du monde
    director.update(dt);
    if (g.mode !== 'play') return;
    g.team = R.tickTeam(g.team, g.active, dt, g.diff.benchRegen);
    const me = g.team[g.active];
    const boss = g.enemies.find((e) => e.boss);
    if (boss && !g.bossPhase && boss.hp <= boss.max / 2) { g.bossPhase = true; if (g.modeKey === 'arcade') audio.music('boss2'); audio.stinger('phase'); } // « Surchauffe » en ARCADE seulement (S2-T5 J5) // TR2 : phase 2 du boss
    // TR3 : avant la phase 2, le boss reste sous la couche @2 (0,6) : la phase 2 s'entend (stinger + couche @2)
    audio.setIntensity(boss ? (g.bossPhase ? 1 : Math.min(ARCADE.bossCalm, R.musicIntensity(g.enemies.length, true))) : R.musicIntensity(g.enemies.length, false));
    audio.setDanger(me.hp > 0 && me.hp / me.max < ARCADE.dangerAt);
  }

  function menuMove(inp, n, cols) {
    let d = 0;
    if (inp.hit('left')) d = -1; if (inp.hit('right')) d = 1;
    if (inp.hit('up')) d = -cols; if (inp.hit('down')) d = cols;
    return d ? n + d : null;
  }

  g.update = (dt, inp) => {
    g.time += dt; g.modeT += dt; g.quitArm = Math.max(0, g.quitArm - dt); if (g.quitArm > 0 && realNow() >= g.quitUntil) g.quitArm = 0; // 2 s de VRAI temps, même si la machine rame (S2-T4 J9)
    if (inp.hit('mute')) audio.toggleMute();
    const digit = inp.digit() < HEROES.length ? inp.digit() : -1;
    // garde des poings (S2-T3, revue code) : le poing martelé au moment d'une fin ne valide ni crédit, ni initiales, ni nouvelle partie ;
    // ENTRÉE, geste délibéré, reste immédiate
    const fist = (k) => !(KEY_GUARDED.has(g.mode) && g.modeT < GUARD[g.mode]) && inp.hit(k);
    switch (g.mode) {
      case 'title': {
        const arrow = inp.hit('left') || inp.hit('right') || inp.hit('up') || inp.hit('down');
        const go = inp.hit('ok') || inp.hit('a1');
        // « press start » (TR2) : le tout premier geste déverrouille le son ; il est consommé par n'importe quelle touche (TR3)
        const fresh = (arrow || go) && audio.takeFresh?.() === true;
        if (arrow) { g.modeKey = g.modeKey === 'copains' ? 'arcade' : 'copains'; g.hi = best(); audio.sfx('move'); }
        if (go) { if (fresh && !g.touch) audio.stinger('go'); else { setMode('select'); audio.sfx('ok'); } } // au toucher, le premier geste déverrouille le son ET agit (S2-T1 J4)
        break;
      }
      case 'select': {
        const n = HEROES.length, m = menuMove(inp, g.sel, n);
        if (m !== null) { g.sel = (m + n) % n; audio.sfx('move'); g.selCue = SEL_CUE; }
        if (digit >= 0) { g.sel = digit; audio.sfx('move'); g.selCue = SEL_CUE; }
        if (g.selCue > 0 && (g.selCue -= dt) <= 0) audio.stinger(`sel:${HEROES[g.sel].id}`); // survol (S2-T3 J6) : le héros où le curseur s'arrête
        if (inp.hit('ok') || inp.hit('a1')) { audio.sfx('ok'); newRun(g.sel); } else if (inp.hit('pause')) { setMode('title'); audio.sfx('back'); }
        break;
      }
      case 'play':
        if (inp.hit('swap')) requestSwap();
        if (inp.hit('pause')) { g.resume = 'play'; setMode('pause'); audio.sfx('pause'); } else if (g.mode === 'play') tick(dt, inp);
        break;
      case 'swap': {
        const n = HEROES.length, m = menuMove(inp, g.swapSel, 4);
        if (m !== null && m >= 0 && m <= n) { g.swapSel = Math.min(m, n - 1); audio.sfx('move'); }
        if (digit >= 0) trySwap(digit);
        else if (inp.hit('ok') || inp.hit('a1')) trySwap(g.swapSel);
        else if (!g.forced && (inp.hit('swap') || inp.hit('pause'))) { setMode('play'); audio.sfx('resume'); }
        break;
      }
      case 'pause':
        if (inp.hit('ok') || inp.hit('pause')) { setMode(g.resume); audio.sfx('resume'); }
        break;
      case 'entry': {
        const e = g.entry;
        if (inp.hit('up')) { e.letters[e.pos] = R.cycleLetter(e.letters[e.pos], -1); audio.sfx('up'); }
        if (inp.hit('down')) { e.letters[e.pos] = R.cycleLetter(e.letters[e.pos], 1); audio.sfx('down'); }
        if (inp.hit('left') && e.pos > 0) { e.pos--; audio.sfx('move'); }
        if (inp.hit('right') && e.pos < 2) { e.pos++; audio.sfx('move'); }
        if (inp.hit('ok') || fist('a1')) { if (e.pos < 2) { e.pos++; audio.sfx('ok'); } else commitRecord(); }
        break;
      }
      case 'continue':
        g.contT -= dt;
        if (g.contT > 0 && Math.floor(g.contT + dt) !== Math.floor(g.contT)) audio.stinger('tick'); // TR3 : pas de tic sur le game over
        if (inp.hit('ok') || fist('a1')) acceptContinue();
        else if (fist('a2') || inp.hit('pause')) g.contT = Math.floor(g.contT); // accélère le compte
        if (g.contT <= 0) finish('gameover');
        break;
      case 'stageclear':
        g.stageT -= dt;
        if (g.stageT <= 0 || (g.modeT >= GUARD.stageclear && inp.hit('ok'))) nextStage();
        break;
      case 'gameover': case 'victory': // REJOUER en un appui (S2-T2 J6) : même héros, même mode
        if (inp.hit('ok') || fist('a1')) { audio.sfx('ok'); newRun(g.sel); }
        else if (inp.hit('pause')) { setMode('title'); audio.sfx('back'); }
        break;
      default: break;
    }
  };

  /** Clic / toucher sur une zone d'interface dessinée par le rendu. */
  g.click = (x, y, inp) => {
    if (g.touch && g.modeT < (GUARD[g.mode] || 0)) return; // le pouce qui martelait le pad ne traverse pas l'écran suivant
    const r = [...g.regions].reverse().find((q) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
    if (!r) { if (['title', 'stageclear'].includes(g.mode)) inp.press('ok'); return; }
    if (r.act === 'key') inp.press(r.key);
    else if (r.act === 'pick') { if (g.sel === r.i) inp.press('ok'); else { g.sel = r.i; audio.sfx('move'); g.selCue = SEL_CUE; } } // 1er toucher montre (et chante), 2e lance
    else if (r.act === 'swapPick') trySwap(r.i);
    else if (r.act === 'quit') quit();
    else if (r.act === 'giveUp' && g.mode === 'continue') g.contT = 0;
    else if (r.act === 'mode') { if (g.modeKey === r.key || g.touch) { g.modeKey = r.key; g.hi = best(); inp.press('ok'); } else { g.modeKey = r.key; g.hi = best(); audio.sfx('move'); } }
    else if (r.act === 'letter' && g.entry) { g.entry.pos = r.i; g.entry.letters[r.i] = R.cycleLetter(g.entry.letters[r.i], r.d); audio.sfx(r.d < 0 ? 'up' : 'down'); }
    else if (r.act === 'entryOk' && g.entry) commitRecord();
  };

  /** MENU PRINCIPAL depuis la pause : armé 2 s (« SÛR ? »), confirmé au second appui. */
  function quit() { if (g.quitArm > 0) { setMode('title'); audio.sfx('back'); } else { g.quitArm = 2; g.quitUntil = realNow() + 2; audio.sfx('deny'); } }

  /** Pause automatique (perte de focus, onglet caché). */
  g.pause = () => { if (['play', 'stageclear', 'continue'].includes(g.mode)) { g.resume = g.mode; setMode('pause'); } };

  g.__factory = (type) => w.enemies.make(type, 1, g.stageDef(), g.stage); // fabrique d'ennemis pour les outils de mesure
  g.__hit = (e, h) => w.enemies.hit(e, h);
  g.debug = { newRun, startStage, openSwap, finish, trySwap, stageClear, offerContinue }; // crochets pour les captures et tests
  return g;
}
