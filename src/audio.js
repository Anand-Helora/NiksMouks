// Son : bus musique / bruitages, compresseur final, bruitages synthétisés. Musique : music.js (agent musique).
// v2.2 (proposition TR2, agent musique) :
//  - « présence » : chaque impact grave reçoit une couche 180-2000 Hz, audible sur un haut-parleur de téléphone ;
//  - signaux d'alerte ennemis (ewhoosh, alert, rush, stomp, nouveau windup) remontés au-dessus de la musique ;
//  - anti-empilement : le même bruitage relancé dans les 40 ms est joué à moitié, au-delà de 2 il est ignoré ;
//  - hasard des bruitages propre à l'audio (k facultatif) : ajouter ou retirer un son ne change plus la partie ;
//  - coupure du son en fondu (plus de clic).
// v2.3 (TR3, agent musique) : chope sonorisée (grabwind, grab, mash qui monte, free) ; untilBeat() pour caler
//  les ondes de DJ Kickbass sur le temps de la musique.
// v3.1 (S2-T1, siège musique-b) :
//  - Vert Acide sonorisé : canprep (canette secouée), can (lancer), reflect (renvoi au poing), canhit (retour à l'envoyeur) ;
//  - super par héros : sfx('superHit:<id>') retombe sur 'superHit' si le héros n'a pas le sien ; Laurence = pare-chocs « BOÏNG » ;
//  - menus différenciés : up / down (lettres), pause / resume, relay (ouverture du relais) ;
//  - la musique s'efface 90 à 160 ms sous les gros impacts et les alertes (DUCK), au lieu de se battre dans le limiteur ;
//  - petit haut-parleur (pointeur tactile) : passe-haut 120 Hz + présence 1,8 kHz avant le limiteur (setSmallSpeaker).
// v3.2 (S2-T2, siège musique-b), d'après un rendu hors ligne :
//  - budget d'impact : une seule couche grave (sinus < 200 Hz) et un seul claquement (knock) par fenêtre de 60 ms, tous bruitages confondus ;
//  - petit haut-parleur : couche grave à moitié, claquement (knock) × 1,5 : l'énergie va là où le téléphone la restitue ;
//  - deny et charge refaits au-dessus de 200 Hz (66 % et 75 % de leur énergie étaient perdus au téléphone) ;
//  - écrans-affiches : hover (survol, papier), print (raclette puis deux « clac » décalés de 35 ms : la 2e encre hors repérage) ;
//  - retour haptique (navigator.vibrate, Android) porté par les bruitages : table HAPT, setHaptics(true / false / null).
// v3.3 (S2-T3, siège musique-b) — le verbe nouveau (esquive) et les télégraphes d'un ARCADE plus dur :
//  - dash (départ : souffle qui monte 900→3600 Hz), dashOk (« esquive pile » : deux notes claires sol6-do7 + étincelle),
//    dashMiss (raté, trop tôt : souffle qui retombe 1400→350 Hz) ; tout au-dessus de 350 Hz : aucune couche grave, aucun claquement,
//    le budget d'impact (grave + knock) reste aux coups ;
//  - tell : « tic » de bois 2,4 kHz joué TELL_LEAD s avant que le coup ennemi parte = ouverture de la fenêtre d'esquive pile ;
//    deux tics à moins de 90 ms : le 2e une quinte plus haut (deux coups = deux hauteurs), au-delà de 2 il est ignoré ;
//  - budget des télégraphes : au plus 3 préparations ennemies (windup, alert, canprep, grabwind, charge, tell) par 250 ms ;
//    la 4e est jouée à 40 % : la bande de 4 d'ARCADE se lit sans tapis de bruit ;
//  - le verbe et le tic cèdent à l'impact (YIELD) : dans les 60 ms d'un grave ou d'un claquement, × 0,35 à 0,5 ;
//  - le tic efface la musique de 3 dB pendant 50 ms (DUCK) : il se détache même sur le boss ;
//  - haptique : dash 10 ms, dashOk [12, 20, 24] ; dashMiss et tell ne vibrent pas (le pouce sent ce que le héros fait ou subit).
// v3.4 (S2-T4, siège musique-b) — réglages du joueur (la mémorisation est dans reglages.js, l'audio ne touche pas au stockage) :
//  - setVolume('music' | 'sfx', 0..1) : deux volumes séparés, pas de 0,1, courbe x² (50 % = -12 dB), 0 = silence du bus ; défaut 1 / 1 = mix actuel ;
//    le volume musique est un nœud à part (musicVol) APRÈS musicBus : l'effacement (DUCK) remonte musicBus à 1 et écraserait un réglage posé dessus ;
//  - setMuted(bool) pour restaurer la coupure mémorisée (toggleMute reste pour la touche M) ;
//  - réglages lisibles avant le déverrouillage du son (appliqués à unlock) ; get settings → { music, sfx, muted, haptics, small }.
// v3.5 (S2-T5, siège musique-b) — audit final, mesuré par rendu hors ligne :
//  - MUSIQUE 0 / BRUITAGES 0 relus du stockage : le morceau et les signaux naissent au bon niveau (createMusic opts.bed / opts.stings) ;
//    avant, `bed` et `stingBus` partaient de 1 et glissaient en 20 ms : le titre fuyait à -35 dBFS au déverrouillage ;
//  - setDemo(on) : mode attraction et générique joués par l'ordinateur ; bruitages -12 dB, aucune vibration, jamais de déverrouillage ;
//  - back : « retour » unique (deux notes qui descendent, sans vibration) pour toute sortie vers l'écran précédent ;
//  - hover ramené à la famille des sons d'interface (-9 dB : il était le plus fort de tous, crête -13,7 dBFS au téléphone).
import { createMusic } from './music.js';
import { isReduced } from './tokens.js';

export function createAudio() {
  let ctx = null, master = null, sfxBus = null, musicBus = null, music = null, noiseBuf = null, hp = null, pres = null;
  let small = null; // null = automatique (pointeur tactile) ; true / false = forcé par setSmallSpeaker
  let smallOn = false, subT = -1, knockT = -1, hapt = null, haptEnd = 0; // hapt : null = automatique (pointeur tactile, sauf « mouvement réduit »)
  let vols = { music: 1, sfx: 1 }, musicVol = null; // réglages du joueur (0..1)
  let demo = false, muted = false, want = null, paused = false, intensity = 0.5, danger = false;
  let rs = 0x5eed5f, vol = 1, fresh = false, lag = 0; // lag : départ différé (sfxAt), sur l'horloge audio
  const srand = () => { rs = (rs + 0x6d2b79f5) | 0; let t = Math.imul(rs ^ (rs >>> 15), 1 | rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const recent = {}; // anti-empilement : nom → { t, n }
  const MERGE = 0.04;
  // Effacement de la musique : nom → [gain plancher, tenue en s]. Gros impacts -4,4 dB, alertes -2,5 dB.
  const DUCK = { land: [0.75, 0.16], superHit: [0.6, 0.16], stomp: [0.6, 0.14], tell: [0.7, 0.05] }; // verdict S2-T1 : trois impacts seulement, sinon la mélodie pompe ; S2-T3 : + le tic, 50 ms (la musique retient son souffle avant le coup)
  const DUCK_IN = 0.008, DUCK_OUT = 0.12, SMALL = { cut: 120, lift: 3 }, FULL = { cut: 30, lift: 0 };
  const SFX_GAIN = 0.62, VSTEP = 0.1, curve = (x) => x * x; // gain = x² : le curseur suit l'oreille
  const DEMO = 0.25; // attraction : bruitages -12 dB sous la musique du titre
  const volOf = (bus) => (bus === 'sfx' ? SFX_GAIN * (demo ? DEMO : 1) : 1) * curve(vols[bus]);
  const SUB_GAP = 0.06, SUB_SMALL = 0.5, KNOCK_SMALL = 1.5;
  // Retour haptique : nom → ms, ou [vibre, pause, vibre…]. Le pouce reçoit ce que le héros fait (whoosh = coup parti) ou subit ; jamais le simple jab qui touche.
  const HAPT = { whoosh: 8, heavy: 22, land: 30, superHit: [20, 30, 50], reflect: 22, hurt: 40, grab: [30, 40, 30], mash: 10, free: 25, ko: [80, 60, 160], stomp: 25,
    ok: 12, deny: [12, 40, 12], relay: 15, pause: 15, print: [15, 20, 25], dash: 10, dashOk: [12, 20, 24] };
  // Télégraphes ennemis : au plus TELE.max par fenêtre TELE.win (s), au-delà joués à TELE.over ; tics distincts au-delà de TELL_GAP.
  const TELE = { names: new Set(['windup', 'alert', 'canprep', 'grabwind', 'charge', 'tell']), win: 0.25, max: 3, over: 0.4 };
  const TELL_GAP = 0.09;
  // Le verbe et le tic cèdent au budget d'impact : joués dans les 60 ms d'un grave ou d'un claquement, ils baissent (crête de la pire image inchangée).
  const YIELD = { dash: 0.35, dashMiss: 0.35, dashOk: 0.5, tell: 0.5 };
  let teleT = [], tellT = -1, tellN = 0;
  const mq = (q) => !!window.matchMedia?.(q)?.matches;
  const haptOn = () => !demo && !!window.navigator?.vibrate && (hapt ?? (mq('(pointer: coarse)') && !isReduced()));
  function buzz(base, at) {
    const p = HAPT[base];
    if (!p || !haptOn()) return;
    const t = ctx.currentTime + at, len = [].concat(p).reduce((a, b) => a + b, 0) / 1000;
    if (t + len <= haptEnd) return; // une vibration plus longue court déjà : on ne la hache pas
    haptEnd = t + len;
    if (at > 0.01) setTimeout(() => { if (haptOn()) window.navigator.vibrate(p); }, at * 1000); else window.navigator.vibrate(p);
  }

  function voice() { // correction de sortie : un petit haut-parleur ne rend rien sous ~150 Hz, ce grave ne ferait que pomper le limiteur
    smallOn = small ?? mq('(pointer: coarse)');
    if (!hp) return;
    const v = smallOn ? SMALL : FULL;
    hp.frequency.value = v.cut; pres.gain.value = v.lift;
  }

  function unlock() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC(); fresh = true;
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -6; limiter.knee.value = 4; limiter.ratio.value = 12; limiter.attack.value = 0.003; limiter.release.value = 0.15;
        master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8;
        sfxBus = ctx.createGain(); sfxBus.gain.value = volOf('sfx');
        musicBus = ctx.createGain(); musicBus.gain.value = 1;
        musicVol = ctx.createGain(); musicVol.gain.value = 1; // S2-T4 J3 : MUSIQUE se règle sur le « bed » du morceau (music.setBed), pas ici // créé après les trois bus : les tests qui lisent gain[2] = musicBus restent justes
        hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.Q.value = 0.7;
        pres = ctx.createBiquadFilter(); pres.type = 'peaking'; pres.frequency.value = 1800; pres.Q.value = 0.8;
        voice();
        sfxBus.connect(master); musicBus.connect(musicVol); musicVol.connect(master); master.connect(hp); hp.connect(pres); pres.connect(limiter); limiter.connect(ctx.destination);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        music = createMusic(ctx, musicBus, { bed: curve(vols.music), stings: curve(vols.sfx) }); // S2-T5 : nés au bon niveau, sans glissement depuis 1
        music.setIntensity(intensity); music.setDanger(danger); music.setPaused(paused);
        if (want) music.play(want);
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch (err) { console.warn('Audio indisponible', err); ctx = null; }
  }
  const ready = () => ctx && ctx.state === 'running';

  function tone(f, f2, d, type = 'square', v = 0.2, at = 0) {
    if (!ready()) return;
    const t = ctx.currentTime + at + lag;
    if (type === 'sine' && f < 200) { // couche grave d'un impact : une seule par fenêtre, et à moitié sur petit haut-parleur
      if (Math.abs(t - subT) < SUB_GAP) return;
      subT = t; if (smallOn) v *= SUB_SMALL;
    }
    const o = ctx.createOscillator(), gn = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    gn.gain.setValueAtTime(v * vol, t); gn.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(gn); gn.connect(sfxBus); o.start(t); o.stop(t + d + 0.02);
  }
  function noise(d, v, freq, kind = 'highpass', at = 0, to = 0) { // to : le filtre glisse de freq à to (raclette)
    if (!ready()) return;
    const t = ctx.currentTime + at + lag, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), gn = ctx.createGain();
    s.buffer = noiseBuf; f.type = kind; f.frequency.value = freq;
    if (to) { f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + d); }
    gn.gain.setValueAtTime(v * vol, t); gn.gain.exponentialRampToValueAtTime(0.001, t + d);
    s.connect(f); f.connect(gn); gn.connect(sfxBus); s.start(t); s.stop(t + d + 0.02);
  }

  // k = variation de hauteur (0,95 à 1,05) ; tirée par l'audio si le jeu ne la fournit pas.
  // knock : claquement 1,2-2 kHz + 2e harmonique, la part de l'impact qu'un haut-parleur de téléphone restitue.
  const knock = (f, v, k = 1) => {
    const t = ctx.currentTime + lag; if (Math.abs(t - knockT) < SUB_GAP) return; // un seul claquement par fenêtre, comme le grave
    knockT = t; const u = v * (smallOn ? KNOCK_SMALL : 1);
    tone(f * k, f * 0.5, 0.07, 'triangle', u); noise(0.035, u * 0.8, 1600 * k, 'bandpass');
  };
  const SFX = {
    whoosh: (k) => noise(0.09, 0.14, 1800 * k),
    ewhoosh: (k) => { noise(0.13, 0.34, 900 * k, 'bandpass'); tone(260 * k, 140, 0.1, 'triangle', 0.1); },
    charge: (k) => { tone(140 * k, 300 * k, 0.5, 'square', 0.07); tone(420 * k, 900 * k, 0.5, 'square', 0.07); noise(0.5, 0.18, 600 * k, 'bandpass'); }, // + une voix à la douzième : le signal monte dans la bande du téléphone
    windup: (k) => { tone(330 * k, 520 * k, 0.11, 'square', 0.07); noise(0.05, 0.16, 2600 * k, 'bandpass', 0.06); },
    hit: (k) => { tone(170 * k, 60, 0.12, 'sine', 0.5); noise(0.06, 0.3, 900 * k); knock(340, 0.2, k); },
    heavy: (k) => { tone(120 * k, 38, 0.25, 'sine', 0.6); noise(0.14, 0.4, 500 * k); tone(300 * k, 80, 0.1, 'square', 0.12); knock(260, 0.28, k); },
    armor: (k) => { tone(880 * k, 700, 0.08, 'square', 0.12); tone(1320 * k, 0, 0.12, 'triangle', 0.1); },
    thud: (k) => { tone(90 * k, 40, 0.18, 'sine', 0.42); noise(0.1, 0.25, 300, 'lowpass'); knock(200, 0.42, k); },
    land: (k) => { tone(80, 30, 0.45, 'sine', 0.7); noise(0.3, 0.5, 250, 'lowpass'); tone(400 * k, 90, 0.2, 'sawtooth', 0.16); knock(220, 0.4, k); },
    alert: () => { tone(1200, 0, 0.06, 'square', 0.16); tone(1200, 0, 0.06, 'square', 0.16, 0.1); },
    rush: (k) => { noise(0.35, 0.32, 1400 * k, 'bandpass'); tone(200 * k, 900, 0.3, 'sawtooth', 0.13); },
    stomp: (k) => { tone(60, 30, 0.4, 'sine', 0.6); noise(0.25, 0.35, 200, 'lowpass'); tone(240 * k, 110, 0.24, 'square', 0.2); noise(0.24, 0.6, 700 * k, 'bandpass'); },
    superGo: () => { tone(180, 900, 0.28, 'sawtooth', 0.16); noise(0.3, 0.12, 2500); },
    superHit: (k) => { tone(90, 30, 0.5, 'sine', 0.65); noise(0.35, 0.45, 300, 'lowpass'); tone(660 * k, 110, 0.3, 'sawtooth', 0.16); knock(250, 0.45, k); },
    // Laurence, coup de pare-chocs : tôle qui claque puis ressort (« BOÏNG ») : montée 160→640 Hz, retombée qui traîne
    'superHit:laurence': (k) => {
      tone(95, 34, 0.4, 'sine', 0.55); noise(0.25, 0.4, 300, 'lowpass'); knock(250, 0.45, k); tone(830 * k, 0, 0.09, 'square', 0.1);
      tone(160 * k, 640 * k, 0.09, 'triangle', 0.3, 0.03); tone(320 * k, 1280 * k, 0.09, 'square', 0.07, 0.03);
      tone(640 * k, 400 * k, 0.3, 'triangle', 0.24, 0.12); tone(1280 * k, 800 * k, 0.22, 'sine', 0.08, 0.12);
    },
    // Vert Acide : canette secouée (3 « tchk » sur les 0,5 s de préparation), lancer, renvoi au poing, retour à l'envoyeur
    canprep: (k) => { noise(0.05, 0.2, 3800 * k, 'bandpass'); noise(0.05, 0.2, 3800 * k, 'bandpass', 0.13); noise(0.05, 0.24, 4300 * k, 'bandpass', 0.26); tone(1500 * k, 1900 * k, 0.1, 'square', 0.05, 0.36); },
    can: (k) => { noise(0.12, 0.26, 2400 * k, 'bandpass'); tone(1760 * k, 1320 * k, 0.09, 'square', 0.07); },
    reflect: (k) => { noise(0.05, 0.4, 2600 * k, 'bandpass'); noise(0.03, 0.3, 5200, 'highpass'); knock(420, 0.26, k); }, // « tonk » sans hauteur : la note vient du jingle « renvoi »
    canhit: (k) => { tone(150 * k, 55, 0.14, 'sine', 0.45); knock(300, 0.3, k); tone(990 * k, 0, 0.12, 'triangle', 0.14); tone(1485 * k, 0, 0.18, 'triangle', 0.1); noise(0.08, 0.3, 1100 * k); },
    move: () => tone(520, 0, 0.05, 'square', 0.1),
    up: () => tone(620, 0, 0.05, 'square', 0.1),
    down: () => tone(440, 0, 0.05, 'square', 0.1),
    pause: () => { tone(660, 0, 0.06, 'square', 0.1); tone(440, 0, 0.09, 'square', 0.1, 0.06); },
    resume: () => { tone(440, 0, 0.06, 'square', 0.1); tone(660, 0, 0.09, 'square', 0.1, 0.06); },
    relay: () => { tone(392, 784, 0.1, 'triangle', 0.16); noise(0.06, 0.08, 2600, 'bandpass'); },
    ok: () => { tone(660, 0, 0.07, 'square', 0.13); tone(990, 0, 0.12, 'square', 0.13, 0.07); },
    deny: () => { tone(466, 440, 0.06, 'square', 0.1); tone(466, 392, 0.09, 'square', 0.1, 0.08); }, // « nan-nan » : deux notes carrées qui tombent (466 Hz : fondamentale dans la bande du téléphone), l'inverse de ok
    // S2-T2 — écrans-affiches. hover : papier effleuré (souris). print : la raclette passe (bruit 700 → 3400 Hz, 0,2 s), le cadre claque,
    // puis reclaque 35 ms plus tard, plus aigu et plus faible : la 2e encre hors repérage, en son. Jamais joué en combat.
    hover: () => { noise(0.03, 0.18, 4200, 'bandpass'); tone(1568, 0, 0.03, 'triangle', 0.032); }, // S2-T5 : -9 dB, au niveau de move (crête mesurée)
    back: () => { tone(587, 0, 0.05, 'square', 0.1); tone(392, 0, 0.08, 'square', 0.1, 0.05); }, // S2-T5 : retour = deux notes qui descendent (ok monte)
    print: () => {
      noise(0.2, 0.3, 700, 'bandpass', 0, 3400);
      tone(1175, 587, 0.045, 'square', 0.1, 0.2); noise(0.03, 0.34, 2800, 'bandpass', 0.2);
      tone(1760, 880, 0.04, 'square', 0.06, 0.235); noise(0.025, 0.22, 4200, 'bandpass', 0.235);
    },
    hurt: (k) => { tone(240 * k, 90, 0.18, 'sawtooth', 0.22); noise(0.08, 0.25, 700); },
    ko: () => tone(320, 40, 0.7, 'sawtooth', 0.25),
    pickup: () => { tone(880, 0, 0.08, 'triangle', 0.2); tone(1320, 0, 0.14, 'triangle', 0.2, 0.08); },
    crate: (k) => { noise(0.2, 0.4, 400, 'lowpass'); tone(200 * k, 70, 0.1, 'square', 0.1); noise(0.06, 0.25, 1300 * k, 'bandpass'); },
    // v2.3 — chope du Videur : préparation grave (distincte du windup du poing), prise, dégagement qui monte, libération
    grabwind: (k) => { tone(110 * k, 70, 0.45, 'sawtooth', 0.12); noise(0.4, 0.2, 500 * k, 'bandpass'); knock(180, 0.18, k); },
    grab: (k) => { noise(0.12, 0.45, 800 * k, 'bandpass'); tone(150 * k, 60, 0.16, 'square', 0.16); knock(240, 0.3, k); },
    mash: (k) => { noise(0.04, 0.3, 1500 * k, 'bandpass'); tone(300 * k, 200 * k, 0.05, 'square', 0.12); },
    free: () => { tone(300, 1200, 0.18, 'triangle', 0.2); noise(0.16, 0.16, 2200); },
    swap: () => { tone(440, 880, 0.12, 'triangle', 0.2); tone(660, 1320, 0.16, 'triangle', 0.16, 0.1); },
    // S2-T3 — le verbe nouveau. dash : souffle qui monte + pépiement (on part) ; dashOk : esquive pile, deux notes qui sonnent comme le
    // « ok » des menus mais en triangle, plus aigu (on a eu raison) ; dashMiss : le même souffle qui retombe (trop tôt). Rien sous 350 Hz.
    dash: (k) => { noise(0.14, 0.26, 900 * k, 'bandpass', 0, 3600 * k); tone(520 * k, 1040 * k, 0.08, 'square', 0.05); },
    dashOk: () => { tone(1568, 0, 0.06, 'triangle', 0.22); tone(2093, 0, 0.12, 'triangle', 0.2, 0.05); noise(0.04, 0.22, 5000, 'highpass', 0.05); },
    dashMiss: () => { noise(0.14, 0.24, 1400, 'bandpass', 0, 350); tone(700, 350, 0.1, 'square', 0.07); },
    // tic de bois : ouvre la fenêtre d'esquive pile ; k > 1 = 2e coup simultané (quinte au-dessus, fixé par play)
    tell: (k) => { tone(2400 * k, 1800 * k, 0.03, 'triangle', 0.42); noise(0.025, 0.5, 2400 * k, 'bandpass'); },
    clear: () => {},
    over: () => {},
  };
  function play(name, k) {
    const base = String(name).split(':')[0], fn = SFX[name] ?? SFX[base]; // 'superHit:yo' → 'superHit' tant que Yo n'a pas le sien
    if (!fn || !ready()) return;
    const now = ctx.currentTime, r = recent[name], at = now + lag;
    if (base === 'tell') { // tics : hauteur fixe (pas de variation : c'est une horloge) ; 2e tic rapproché une quinte plus haut, 3e ignoré
      if (at - tellT < TELL_GAP) { if (tellN >= 2) return; tellN++; k = 1.5; } else { tellT = at; tellN = 1; k = 1; }
    }
    let tv = 1;
    if (TELE.names.has(base)) { teleT = teleT.filter((x) => at - x < TELE.win); if (teleT.length >= TELE.max) tv = TELE.over; teleT.push(at); }
    if (base !== 'tell' && r && now - r.t < MERGE) { if (r.n >= 2) return; r.n++; vol = 0.5; } else { if (base !== 'tell') recent[name] = { t: now, n: 1 }; vol = 1; }
    vol *= tv;
    if (YIELD[base] && (Math.abs(at - subT) < SUB_GAP || Math.abs(at - knockT) < SUB_GAP)) vol *= YIELD[base];
    const dk = DUCK[base];
    if (dk && vol === 1) { // la musique s'efface le temps de l'impact (bus musique seul : bruitages et stingers… restent pleins)
      const t = now + lag, gp = musicBus.gain;
      gp.cancelScheduledValues(t); gp.setTargetAtTime(dk[0], t, DUCK_IN); gp.setTargetAtTime(1, t + dk[1], DUCK_OUT);
    }
    if (vol === 1) buzz(base, lag); // le doublon fusionné ne revibre pas
    try { fn(k ?? 0.95 + srand() * 0.1); } finally { vol = 1; }
  }

  const safe = (fn) => { try { fn(); } catch (err) { console.warn('audio', err); } };

  return {
    unlock,
    sfx: (name, k) => safe(() => play(name, k)),
    /** Joue un bruitage à l'instant `when` de l'horloge audio (≤ 0,2 s d'avance) : ondes de Kickbass pile sur le temps. */
    sfxAt: (name, when, k) => safe(() => { if (!ready()) return; lag = Math.max(0, Math.min(0.2, when - ctx.currentTime)); try { play(name, k); } finally { lag = 0; } }),
    /** Horloge audio (s), ou null si le son ne tourne pas. */
    now: () => (ready() ? ctx.currentTime : null),
    /** Joue un morceau (title, select, stage1-3, boss, victoire, gameover) ; null = silence. */
    music(id) { want = id; safe(() => { if (music) { if (id) music.play(id); else music.stop(0.6); } }); },
    stinger: (name) => safe(() => music?.stinger(name)),
    /** Délai (s) jusqu'au prochain multiple de n temps de la musique, ≥ min ; null si le son ne tourne pas. */
    untilBeat(n, min) { try { return ready() && music ? music.untilBeat(n, min) : null; } catch { return null; } },
    setPaused(p) { paused = p; safe(() => music?.setPaused(p)); },
    setIntensity(x) { intensity = x; if (music) music.setIntensity(x); },
    setDanger(on) { if (on !== danger) { danger = on; safe(() => music?.setDanger(on)); } },
    suspend(hidden) { safe(() => { if (!ctx) return; if (hidden) { ctx.suspend(); window.navigator?.vibrate?.(0); haptEnd = 0; } else ctx.resume(); }); },
    toggleMute() { muted = !muted; if (master) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.02); return muted; },
    get muted() { return muted; },
    /** Mode attraction / générique automatique : bruitages -12 dB, aucune vibration. Ne déverrouille jamais le son (aucun geste = aucun son). */
    setDemo(on) { demo = !!on; if (demo) safe(() => { window.navigator?.vibrate?.(0); haptEnd = 0; }); if (sfxBus) safe(() => sfxBus.gain.setTargetAtTime(volOf('sfx'), ctx.currentTime, 0.05)); return demo; },
    get demo() { return demo; },
    /** Restaure la coupure mémorisée (true = son coupé). */
    setMuted(on) { muted = !!on; if (master) safe(() => master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.02)); return muted; },
    /** Volume d'un bus, 'music' ou 'sfx', de 0 à 1 par pas de 0,1 (courbe x²). Rend la valeur retenue ; valeur invalide ignorée. */
    setVolume(bus, x) {
      if (!(bus in vols) || !Number.isFinite(x)) return vols[bus];
      vols[bus] = Math.round(Math.min(1, Math.max(0, x)) / VSTEP) * VSTEP;
      vols[bus] = +vols[bus].toFixed(2);
      if (bus === 'sfx' && sfxBus) safe(() => { sfxBus.gain.setTargetAtTime(volOf('sfx'), ctx.currentTime, 0.02); music?.setStings?.(curve(vols.sfx)); });
      if (bus === 'music') safe(() => music?.setBed?.(curve(vols.music))); // le morceau seul : GO, tic et K.-O. suivent BRUITAGES
      return vols[bus];
    },
    /** Réglages courants, à mémoriser par le jeu : haptics / small = null (automatique) ou forcé. */
    /** Gains MUSIQUE (morceau seul) et signaux musicaux, pour les tests. */
    get musicLevels() { return music?.levels; },
    get settings() { return { music: vols.music, sfx: vols.sfx, muted, haptics: hapt, small }; },
    /** Noms des bruitages connus (tests : tout appel du jeu doit en faire partie). */
    sfxNames: Object.keys(SFX),
    /** Force (true / false) ou rend automatique (null) la correction « petit haut-parleur ». */
    setSmallSpeaker(on) { small = on; safe(voice); },
    /** Retour haptique : true / false = forcé (réglage du joueur, à mémoriser par le jeu), null = automatique. Couper arrête la vibration en cours. */
    setHaptics(on) { hapt = on; if (on === false) safe(() => { window.navigator?.vibrate?.(0); haptEnd = 0; }); },
    /** Vrai si un bruitage ferait vibrer l'appareil maintenant (faux sur iOS et au bureau : pas de navigator.vibrate). */
    get haptics() { return haptOn(); },
    /** Vrai une seule fois, juste après le déverrouillage du son : sert au « press start » du titre. */
    takeFresh() { const f = fresh; fresh = false; return f; },
  };
}
