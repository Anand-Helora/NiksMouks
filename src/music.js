// Musique de fond NixMouks : moteur Web Audio + compositions originales. Aucun fichier audio, aucune dépendance.
// v2.2 (TR2) : + morceaux « continue » et « records », stingers « phase », « record », « tick » (boucle d'arcade H, boss G).
// v2.3 (TR3) : « Dernière Chance » à 120 BPM (1 s = 2 temps : le tic du compte tombe sur la grille) ; tic non accordé ;
//   « record » sans tierce et transposé ; stingers différables mis en file (plus de « record » + « go » superposés) ;
//   untilBeat(n) : délai jusqu'au prochain multiple de n temps du morceau (ondes de DJ Kickbass sur le temps).
// v3.0 (S2-T1, musique-a) : motif de Laurence (« hero:laurence »), jingle « renvoi » (canette renvoyée) ;
//   « Toit de Minuit » et « Alerte Rouge » reçoivent un vrai refrain : cellule rythmique répétée (question-réponse),
//   et le refrain du toit cite le motif du titre (quinte montante puis descente) : un seul air relie titre, toit, victoire.
//
//   const music = createMusic(ctx, bus);   // bus : le GainNode « musique » du jeu (ou ctx.destination)
//   music.play('stage1'); music.setIntensity(0.8); music.stinger('hero:max'); music.stop();
//
// Ordonnanceur à anticipation : un minuteur (25 ms) ne fait que réveiller pump() ; chaque note est placée
// sur l'horloge audio (ctx.currentTime), en avance de LOOKAHEAD. Pas de gigue liée à l'image, pas de dérive.
// Si le fil principal a dormi (onglet caché, ramage), les pas en retard sont sautés : jamais de rafale.
//
// ---------- Notation des morceaux ----------
// Piste de batterie (clé 'dr', 'dr2'…) : un caractère par double-croche, 16 par mesure.
//   k grosse caisse · s caisse claire · c clap · h charleston · o charleston ouvert · x crash
//   t u l toms aigu, médium, grave · b cloche · m tôle · w scratch · z laser · g sonnette · f roue libre
//   majuscule = accent · '.' silence · espaces et '|' ignorés.
// Piste mélodique (bass, lead, arp, pad, stab, gtr, pluck) : jetons séparés par des espaces, 16 par mesure.
//   'e2' (c4 = do central), 'f#3', 'bb2' · accord 'c4+eb4+g4' · '-' prolonge · '.' silence
//   suffixe '!' accent, '?' note fantôme · préfixe '~' glissando depuis la note précédente
//   'x*n' répète un jeton, '(…)*n' répète un groupe. Une piste plus courte que sa section boucle.
// Suffixe de clé '@1' / '@2' : couche jouée seulement si l'intensité atteint 0,34 / 0,67 (décidé à chaque mesure).
// 'arp' reçoit un accord tenu et l'égrène en double-croches (montée-descente).

const BAR = '................';
const chug = (a, b, c) => `${a}! ${a}? ${a}? . ${a}! ${a}? . ${a}! . ${a}? ${a}! . ${b}! - ${c}! -`;
const tres = (ch) => `(${ch} . .)*2 ${ch} . . . ${ch} .*5`; // 3-3-4 façon électro-funk
const deepFreeze = (o) => { Object.values(o).forEach((v) => v && typeof v === 'object' && deepFreeze(v)); return Object.freeze(o); };

export const SONGS = deepFreeze({
  // Écran titre — « Néons du Quai » : hymne synthwave, la mineur, i-VI-III-VII puis iv-VI-i-V.
  title: { name: 'Néons du Quai', bpm: 116, key: 9, swing: 0, form: ['intro', 'A', 'A2', 'B', 'A2'], loop: 1, sections: {
    intro: { tracks: { pad: 'a3+c4+e4 -*15 | a3+c4+f4 -*15', arp: '.*16 | a4+c5+f5+a5 -*15',
      lead: 'a4! -*2 e5 -*2 d5 - c5 -*3 b4 - c5 - | a4 -*7 .*8',
      dr: `x............... k.......k...sSsS` } },
    A: { tracks: {
      dr: 'k...s...k.k.s...', 'dr2@1': '(h.)*8', 'dr3@2': '(..o.)*4',
      bass: '(a2 . a3 .)*4 | (f2 . f3 .)*4 | (c3 . c4 .)*4 | (g2 . g3 .)*4',
      pad: 'a3+c4+e4 -*15 | a3+c4+f4 -*15 | g3+c4+e4 -*15 | g3+b3+d4 -*15',
      'arp@1': 'e4+a4+c5 -*15 | f4+a4+c5 -*15 | e4+g4+c5 -*15 | d4+g4+b4 -*15',
      lead: 'a4 -*2 e5 -*2 d5 - c5 -*3 b4 - c5 - | a4 -*7 . . f4 - a4 - c5 - | g4 -*2 c5 -*2 e5 - g5 -*3 e5 - d5 - | d5 -*5 b4 -*3 g4 -*3 . .' } },
    A2: { from: 'A', tracks: { dr4: `x...............${BAR.repeat(3)}`,
      lead: 'a4 -*2 e5 -*2 d5 - c5 -*3 b4 - c5 - | a4 -*7 . . f4 - a4 - c5 - | g4 -*2 c5 -*2 e5 - g5 -*3 e5 - d5 - | d5 -*3 e5 -*3 g5 -*5 . .' } },
    B: { tracks: {
      dr: 'k...s...k.k.s...k...s...k.k.s...k...s...k.k.s...k...s...k.s.sSsS', 'dr2@1': '(h.)*6 h.o.',
      bass: '(d3 . d2 .)*4 | (f2 . f3 .)*4 | (a2 . a3 .)*4 | (e2 . e3 .)*4',
      pad: 'a3+d4+f4 -*15 | a3+c4+f4 -*15 | a3+c4+e4 -*15 | g#3+b3+e4 -*15',
      'arp@1': 'd4+f4+a4 -*15 | f4+a4+c5 -*15 | e4+a4+c5 -*15 | e4+g#4+b4 -*15',
      lead: 'f5 -*3 e5 - d5 -*3 a4 -*3 d5 - | c5 -*3 a4 -*3 f4 -*3 a4 - c5 - | e5 -*5 d5 - c5 -*3 b4 - a4 - | g#4 -*7 b4 -*3 e5 -*3' } },
  } },
  // Sélection — « Choisis ton Mouk » : funk ré dorien, slap, clavinette en contretemps, cloche à fond.
  select: { name: 'Choisis ton Mouk', bpm: 124, key: 2, swing: 0.12, form: ['A', 'B'], loop: 0, sections: {
    A: { tracks: {
      dr: 'k..ks.k...k.s...', 'dr2@1': 'h.hhh.h.h.hhh.h.',
      bass: 'd2! . d3? d2 . . c3 . d3 . a2 . c3 - d3? . | g2! . g3? g2 . . f3 . g3 . d3 . f3 - g3? .',
      stab: '. . d4+f4+c5 . . . d4+f4+c5 . . d4+f4+c5 . . . . d4+f4+c5 . | . . f4+b4+d5 . . . f4+b4+d5 . . f4+b4+d5 . . . . f4+b4+d5 .',
      lead: 'a5 - . a5 g5 - f5 - d5 -*3 .*4 | .*4 b4 - d5 - f5 - e5 - d5 -*3 | a5 - . a5 g5 - f5 - g5 - a5 - c6 -*3 | b5 -*3 a5 - g5 - f5 -*3 d5 -*3' } },
    B: { tracks: {
      dr: '(k..ks.k...k.s...)*3 k..ks.k.s.s.sSsS', 'dr2@1': 'h.hhh.h.h.hhh.h.', 'dr3@2': '..b...b...b.b...',
      bass: 'bb2! . bb3? bb2 . . f3 . bb3 . f3 . a3 - bb3? . | c3! . c4? c3 . . g3 . c4 . g3 . bb3 - c4? . | d3! . d4? d3 . . c4 . d4 . a3 . c4 - d4? . | a2! . a3? a2 . . g3 . a3 . e3 . g3 - c#3? .',
      stab: '. . d4+f4+a4 . . . d4+f4+a4 . . d4+f4+a4 .*4 d4+f4+a4 . | . . e4+g4+c5 . . . e4+g4+c5 . . e4+g4+c5 .*4 e4+g4+c5 . | . . d4+f4+c5 . . . d4+f4+c5 . . d4+f4+c5 .*4 d4+f4+c5 . | . . e4+g4+c#5 . . . e4+g4+c#5 . . e4+g4+c#5 .*4 e4+g4+c#5 .',
      lead: 'd5 -*3 f5 -*3 a5 -*3 g5 - f5 - | e5 -*3 g5 -*3 c6 -*3 bb5 - g5 - | a5 -*7 f5 - d5 -*3 . . | c#5 -*3 e5 -*3 g5 -*3 a5 -*3' } },
  } },
  // Niveau 1, Quai Ouest — « Docker Funk » : électro-funk mi mineur, basse syncopée, cuivres en B, pause en C.
  stage1: { name: 'Docker Funk', bpm: 112, key: 4, swing: 0.08, form: ['intro', 'A', 'A2', 'B', 'A', 'A2', 'C'], loop: 1, sections: {
    intro: { tracks: { dr: 'k...s..k..k.s... k...s..k..k.sSsS', dr2: '(h.)*8',
      bass: '.*16 | e2! . . e2 . e3? . e2 . . d3 . e3 - b2 .' } },
    A: { tracks: {
      dr: 'k...s..k..k.s...', 'dr2@1': 'h.h.h.h.h.h.h.oh', 'dr3@2': '....c.......c..c',
      bass: 'e2! . . e2 . e3? . e2 . . d3 . e3 - b2 . | e2! . . e2 . e3? . e2 . . g2 . a2 - b2 . | c2! . . c2 . c3? . c2 . . g2 . c3 - b2 . | d2! . . d2 . d3? . d2 . . a2 . d3 - f#2 .',
      'pad@1': 'g3+b3+d4+f#4 -*31 | g3+c4+e4+b4 -*15 | f#3+a3+d4 -*15',
      lead: '. . b4 - d5 - e5 - . . e5 d5 b4 - . . | g5 -*3 e5 - d5 - e5 -*3 .*4 | . . b4 - d5 - e5 - . . g5 - f#5 - e5 - | d5 -*5 a4 -*3 b4 -*5' } },
    A2: { from: 'A', tracks: {
      lead: '. . b4 - d5 - e5 - . . e5 d5 b4 - . . | g5 -*3 e5 - d5 - e5 -*3 .*4 | . . b4 - d5 - e5 - . . g5 - a5 - b5 - | a5 -*3 f#5 -*3 d5 -*3 e5 -*3' } },
    B: { tracks: {
      dr: '(k...s..k..k.s...)*3 k...s..k.ks.sSsS', 'dr2@1': 'h.h.h.h.h.h.h.oh', 'dr3@2': '....c.......c..c', dr4: `x...............${BAR.repeat(3)}`,
      bass: 'a2! . . a2 . a3? . a2 . . e3 . a3 - g2 . | b2! . . b2 . b3? . b2 . . f#3 . b3 - a2 . | c3! . . c3 . c4? . c3 . . g3 . c4 - b2 . | d3! . . d3 . d4? . d3 . . a2 . d3 - d#3 .',
      stab: 'a3+c4+e4 . . a3+c4+e4 - .*11 | b3+d4+f#4 . . b3+d4+f#4 - .*11 | c4+e4+g4 . . c4+e4+g4 - .*11 | d4+f#4+a4 . . d4+f#4+a4 - .*11',
      lead: 'e5 -*5 . . c5 - d5 - e5 - . . | f#5 -*5 . . d5 - e5 - f#5 - . . | g5 -*5 . . e5 - f#5 - g5 - a5 - | b5 -*7 a5 -*3 f#5 -*3' } },
    C: { tracks: {
      dr: `(k.......k.......)*3 k.......k.s.sSsS`, 'dr2@1': '(..h.)*4',
      bass: 'e2! .*7 e2 .*5 d2 . | e2! .*7 e2 .*5 g2 . | c2! .*7 c2 .*5 b1 . | b1! .*7 b1 .*3 d#2 - f#2 -',
      pad: 'e3+g3+b3+d4 -*31 | g3+c4+e4 -*15 | f#3+a3+b3+d#4 -*15',
      arp: 'e4+g4+b4+d5 -*31 | e4+g4+c5 -*15 | d#4+f#4+a4+b4 -*15' } },
  } },
  // Niveau 2, L'Entrepôt — « Tôle et Néon » : industriel fa mineur phrygien, basse-machine, tôle frappée.
  stage2: { name: 'Tôle et Néon', bpm: 122, key: 5, swing: 0, form: ['intro', 'A', 'A2', 'B', 'C', 'A2', 'B'], loop: 1, sections: {
    intro: { tracks: { dr: 'm..m..m...m..m.. m..m..m...m..m..', dr2: `${BAR} k...k...k...kkKK`,
      bass: '.*16 | f2! f2? f3 f2? f2! f2? eb3 f2? f2! f2? f3 f2? c3 - eb3 .' } },
    A: { tracks: {
      dr: '(k...)*4', dr2: '....c.......c...', 'dr3@1': '(..o.)*4', 'dr4@2': 'm..m..m...m..m..',
      bass: 'f2! f2? f3 f2? f2! f2? eb3 f2? f2! f2? f3 f2? c3 - eb3 . | f2! f2? f3 f2? f2! f2? eb3 f2? f2! f2? f3 f2? ab2 - bb2 . | gb2! gb2? gb3 gb2? gb2! gb2? f3 gb2? gb2! gb2? gb3 gb2? db3 - f3 . | f2! f2? f3 f2? f2! f2? eb3 f2? f2! f2? f3 f2? c3 - e2 .',
      'pad@1': 'f3+ab3+c4 -*31 | gb3+bb3+db4 -*15 | f3+ab3+c4 -*15',
      'lead@1': 'c5 -*3 . . ab4 - c5 - db5 - c5 -*3 | bb4 -*3 ab4 - g4 - ab4 -*5 . . | db5 -*3 . . bb4 - db5 - eb5 - db5 -*3 | c5 -*7 .*8' } },
    A2: { from: 'A', tracks: { 'lead@1': null,
      lead: 'c5 -*3 . . ab4 - c5 - db5 - c5 -*3 | bb4 -*3 ab4 - g4 - ab4 -*5 . . | db5 -*3 . . bb4 - db5 - eb5 - f5 -*3 | g5 -*3 f5 - e5 - f5 -*7' } },
    B: { tracks: {
      dr: '(k...)*4', dr2: '....c.......c...', 'dr3@1': '(..o.)*4', 'dr4@1': `x...............${BAR.repeat(3)}`,
      bass: 'db2! db2? db3 db2? db2! db2? ab2 db2? db2! db2? db3 db2? ab2 - c3 . | eb2! eb2? eb3 eb2? eb2! eb2? bb2 eb2? eb2! eb2? eb3 eb2? bb2 - db3 . | f2! f2? f3 f2? f2! f2? eb3 f2? f2! f2? f3 f2? c3 - eb3 . | c2! c2? c3 c2? c2! c2? g2 c2? c2! c2? c3 c2? e2 - g2 .',
      stab: `${tres('f4+ab4+db5')} | ${tres('g4+bb4+eb5')} | ${tres('ab4+c5+f5')} | ${tres('g4+c5+e5')}`,
      lead: 'f5 -*7 ab5 -*3 f5 - eb5 - | g5 -*7 bb5 -*3 g5 - f5 - | ab5 -*3 g5 - f5 - c5 -*3 f5 -*3 | e5 -*7 g5 -*7' } },
    C: { tracks: {
      dr: 'k.......k.......', dr2: 'm..m..m...m..m..', 'dr3@1': '(..h.)*4',
      bass: 'f2! .*5 f2 .*3 eb2 . f2 .*3 | gb2! .*5 gb2 .*3 f2 . gb2 .*3 | f2! .*5 f2 .*3 eb2 . f2 .*3 | c2! .*5 c2 .*3 e2 . g2 .*3',
      pad: 'f3+ab3+c4 -*15 | gb3+bb3+db4 -*15 | f3+ab3+c4 -*15 | e3+g3+c4 -*15',
      'arp@1': 'f4+ab4+c5 -*15 | gb4+bb4+db5 -*15 | f4+ab4+c5 -*15 | e4+g4+c5 -*15' } },
  } },
  // Niveau 3, Le Toit du Quai — « Toit de Minuit » : synthwave sol mineur, basse au galop, arpèges, toms.
  stage3: { name: 'Toit de Minuit', bpm: 132, key: 7, swing: 0, form: ['intro', 'A', 'A2', 'B', 'D', 'A2', 'B'], loop: 1, sections: {
    intro: { tracks: { pad: 'g3+bb3+d4 -*15 | eb3+g3+bb3 -*15', arp: 'g4+bb4+d5+g5 -*15 | eb4+g4+bb4+eb5 -*15',
      dr: `${BAR} ........s.s.sSSS` } },
    A: { tracks: {
      dr: 'k...S...k.k.S...', 'dr2@1': '(h.)*8', 'dr3@2': '(.h)*8',
      bass: '(g2 . g2 g2)*4 | (eb2 . eb2 eb2)*4 | (bb2 . bb2 bb2)*4 | (f2 . f2 f2)*4',
      pad: 'g3+bb3+d4 -*15 | g3+bb3+eb4 -*15 | f3+bb3+d4 -*15 | f3+a3+c4 -*15',
      arp: 'g4+bb4+d5 -*15 | g4+bb4+eb5 -*15 | f4+bb4+d5 -*15 | f4+a4+c5 -*15',
      lead: 'd5 -*2 g5 -*2 f5 - d5 - bb4 - d5 -*3 | eb5 -*2 d5 -*2 bb4 - g4 -*7 | d5 -*2 bb5 -*2 a5 - f5 - d5 - f5 -*3 | g5 -*2 f5 -*2 c5 - a4 -*5 . .' } },
    A2: { from: 'A', tracks: { 'dr4@1': `x...............${BAR.repeat(3)}`,
      lead: 'd5 -*2 g5 -*2 f5 - d5 - bb4 - d5 -*3 | eb5 -*2 d5 -*2 bb4 - g4 -*7 | d5 -*2 bb5 -*2 a5 - f5 - d5 - f5 -*3 | a5 -*2 c6 -*2 a5 - f5 - a5 - c6 -*3' } },
    B: { tracks: {
      dr: '(k...S...k.k.S...)*3 k...S.t.t.u.lSlS', 'dr2@1': '(h.)*8', 'dr3@2': '(.h)*8',
      bass: '(c3 . c3 c3)*4 | (eb2 . eb2 eb2)*4 | (d2 . d2 d2)*4 | (d2 . d3 d2)*2 d2 . c3 . a2 . f#2 .',
      pad: 'c4+eb4+g4 -*15 | bb3+eb4+g4 -*15 | a3+d4+f#4 -*15 | a3+c4+f#4 -*15',
      arp: 'c5+eb5+g5 -*15 | bb4+eb5+g5 -*15 | a4+d5+f#5 -*15 | a4+c5+f#5 -*15',
      lead: 'c5 -*2 g5 -*2 f5 - eb5 -*3 d5 - eb5 - | bb4 -*7 . . g4 - bb4 - eb5 - | d5 -*2 a5 -*2 g5 - f#5 -*3 eb5 - f#5 - | a5 -*7 c6 -*3 d6 -*3' } },
    D: { from: 'A', tracks: { dr: '(k...)*4', 'dr3@2': null, lead: null,
      bass: 'g2 -*15 | eb2 -*15 | bb1 -*15 | f2 -*11 f2 f2 f2 f2' } },
  } },
  // Boss — « Alerte Rouge » : do mineur phrygien, guitare saturée en palm-mute, sirène en intro.
  boss: { name: 'Alerte Rouge', bpm: 140, key: 0, swing: 0, form: ['intro', 'A', 'A2', 'B', 'A2', 'B'], loop: 1, sections: {
    intro: { tracks: { lead: '(c5 - f#5 -)*8', dr: 'x...k...k...k... k.k.k.k.kkkkSSSS',
      gtr: '.*24 c3+g3? c3+g3? c3+g3? c3+g3? c3+g3! -*3' } },
    A: { tracks: {
      dr: 'k.k.S.k.k.k.S.kk', 'dr2@1': '(h.)*8', 'dr3@2': `xh.h.h.h.h.h.h.h(.h)*24`,
      gtr: `${chug('c3+g3', 'eb3+bb3', 'd3+a3')} | ${chug('c3+g3', 'eb3+bb3', 'd3+a3')} | ${chug('db3+ab3', 'f3+c4', 'eb3+bb3')} | ${chug('c3+g3', 'eb3+bb3', 'd3+a3')}`,
      bass: `${chug('c2', 'eb2', 'd2')} | ${chug('c2', 'eb2', 'd2')} | ${chug('db2', 'f2', 'eb2')} | ${chug('c2', 'eb2', 'd2')}`,
      'lead@1': 'c5! - eb5 g5 -*2 f5 - eb5 - c5 - eb5 -*3 | c5! - eb5 g5 -*2 f5 - eb5 - g5 - bb5 -*3 | db5! - f5 ab5 -*2 g5 - f5 - db5 - f5 -*3 | g5! - f5 eb5 -*2 d5 - eb5 - c5 -*3 . .' } },
    A2: { from: 'A', tracks: { 'lead@1': null,
      lead: 'c5! - eb5 g5 -*2 f5 - eb5 - c5 - eb5 -*3 | c5! - eb5 g5 -*2 f5 - eb5 - g5 - bb5 -*3 | db5! - f5 ab5 -*2 g5 - f5 - db5 - f5 -*3 | g5! - f5 eb5 -*2 d5 - eb5 - g5 - c6 -*3' } },
    B: { tracks: {
      dr: '(k.k.S.k.k.k.S.kk)*3 k.k.S.k.SSSSkkkk', 'dr2@1': `x.h.h.h.h.h.h.h.(h.)*24`,
      gtr: `${chug('ab2+eb3', 'ab2+eb3', 'bb2+f3')} | ${chug('bb2+f3', 'bb2+f3', 'c3+g3')} | ${chug('c3+g3', 'eb3+bb3', 'd3+a3')} | c3+g3! -*7 b2+f#3! -*3 c3+g3! -*3`,
      bass: `${chug('ab1', 'ab1', 'bb1')} | ${chug('bb1', 'bb1', 'c2')} | ${chug('c2', 'eb2', 'd2')} | c2! -*7 b1! -*3 c2! -*3`,
      lead: 'c5 -*7 eb5 -*3 c5 -*3 | d5 -*7 f5 -*3 d5 -*3 | eb5 -*5 d5 - c5 -*3 b4 -*3 | c5 -*7 g4 -*3 c5 -*3' } },
  } },
  // v3.3 (S2-T3) — ARCADE, boss en phase 2 : « Surchauffe ». Même air, plus vite, plus haut ; P = 16 pas = stinger « phase ».
  boss2: { name: 'Surchauffe', bpm: 150, key: 0, swing: 0, form: ['P', 'A', 'B'], loop: 1, sections: {
    P: { tracks: { gtr: 'c3+g3! -*7 c3+g3? c3+g3? c3+g3! c3+g3? c3+g3! c3+g3! c3+g3! c3+g3!',
      bass: 'c2! -*7 c2? c2? c2! c2? c2! c2! c2! c2!' } },
    A: { tracks: {
      dr: 'k.k.S.k.k.k.S.kk', dr2: '(hh)*8', 'dr3@1': `x${BAR.slice(1)}${BAR.repeat(3)}`,
      gtr: `${chug('c3+g3', 'db3+ab3', 'c3+g3')} | ${chug('c3+g3', 'eb3+bb3', 'f3+c4')} | ${chug('ab2+eb3', 'bb2+f3', 'b2+f#3')} | ${chug('c3+g3', 'db3+ab3', 'b2+f#3')}`,
      bass: `${chug('c2', 'db2', 'c2')} | ${chug('c2', 'eb2', 'f2')} | ${chug('ab1', 'bb1', 'b1')} | ${chug('c2', 'db2', 'b1')}`,
      lead: 'c6! - eb6 g6 -*2 f6 - eb6 - db6 - c6 -*3 | c6! - eb6 g6 -*2 ab6 - g6 - f6 - eb6 -*3 | ab5! - c6 eb6 -*2 db6 - c6 - bb5 - ab5 -*3 | g5! - ab5 b5 -*2 c6 - db6 - c6 -*3 . .',
      stab: '.*12 c4+eb4+g4! . c4+eb4+g4! . | .*12 c4+eb4+ab4! . c4+eb4+ab4! . | .*12 ab3+c4+eb4! . bb3+db4+f4! . | .*12 b3+f4+ab4! . b3+f4+ab4! .' } },
    B: { tracks: {
      dr: '(k.k.S.k.k.k.S.kk)*3 k.k.S.k.SSSSkkkk', dr2: '(hh)*8',
      gtr: `${chug('c3+g3', 'c3+g3', 'db3+ab3')} | ${chug('c3+g3', 'eb3+bb3', 'f3+c4')} | ${chug('ab2+eb3', 'ab2+eb3', 'bb2+f3')} | c3+g3! -*3 db3+ab3! -*3 b2+f#3! -*3 c3+g3! -*3`,
      bass: `${chug('c2', 'c2', 'db2')} | ${chug('c2', 'eb2', 'f2')} | ${chug('ab1', 'ab1', 'bb1')} | c2! -*3 db2! -*3 b1! -*3 c2! -*3`,
      lead: '(c6! - f#5 -)*4 | (c6! - f#5 -)*2 c6! - db6 - eb6 - f6 - | g6! -*7 f6 - eb6 - db6 - c6 - | b5! -*3 c6! -*3 db6! -*3 c6! -*3' } },
  } },
  // Victoire — « Le Quai est à nous » : le motif du titre passé en do majeur, fanfare puis boucle.
  victoire: { name: 'Le Quai est à nous', bpm: 120, key: 0, swing: 0, form: ['intro', 'A', 'B'], loop: 1, sections: {
    intro: { tracks: {
      lead: 'c5! . . g4 c5 . e5 . g5 -*5 e5 - | g5 -*7 c6 -*7',
      stab: 'c4+e4+g4! .*3 c4+e4+g4 .*3 c4+e4+g4! -*7 | e4+g4+c5! -*15',
      dr: 'k...k...k.k.x... sSsSsSsSsSsSx...', bass: 'c3! .*3 c3 .*3 c3 .*7 | c3 -*7 c2 -*7' } },
    A: { tracks: {
      dr: 'k...s...k.k.s...', 'dr2@1': '(h.)*8', dr3: `x...............${BAR.repeat(3)}`,
      bass: '(c2 . c3 .)*4 | (a2 . a3 .)*4 | (f2 . f3 .)*4 | (g2 . g3 .)*4',
      pad: 'c4+e4+g4 -*15 | c4+e4+a4 -*15 | c4+f4+a4 -*15 | b3+d4+g4 -*15',
      'arp@1': 'e4+g4+c5 -*15 | e4+a4+c5 -*15 | f4+a4+c5 -*15 | d4+g4+b4 -*15',
      lead: 'c5 -*2 g5 -*2 f5 - e5 -*3 d5 - e5 - | c5 -*7 . . a4 - c5 - e5 - | f5 -*2 a5 -*2 g5 - f5 -*3 e5 - f5 - | g5 -*5 d5 -*3 b4 -*3 . .' } },
    B: { tracks: {
      dr: '(k...s...k.k.s...)*3 k...s...k.s.sSsS', 'dr2@1': '(h.)*8',
      bass: '(f2 . f3 .)*4 | (g2 . g3 .)*4 | (e2 . e3 .)*4 | (g2 . g3 .)*2 g2 . a2 . b2 . d3 .',
      pad: 'c4+f4+a4 -*15 | b3+d4+g4 -*15 | b3+e4+g4 -*15 | b3+d4+g4 -*15',
      'arp@1': 'f4+a4+c5 -*15 | d4+g4+b4 -*15 | e4+g4+b4 -*15 | d4+g4+b4 -*15',
      lead: 'a5 -*3 g5 - f5 -*3 c5 -*3 f5 - | g5 -*3 f5 - e5 -*3 d5 -*3 g5 - | e5 -*5 d5 - c5 -*3 b4 - g4 - | g4 -*3 b4 -*3 d5 -*3 g5 -*3' } },
  } },
  // Game over — « Rideau » : complainte la mineur, battement de cœur, puis boîte à musique en attente.
  gameover: { name: 'Rideau', bpm: 80, key: 9, swing: 0, gain: 0.8, form: ['intro', 'L'], loop: 1, sections: {
    intro: { tracks: {
      dr: 'k..k............', pad: 'a3+c4+e4 -*15 | a3+c4+f4 -*15 | a3+d4+f4 -*15 | g#3+b3+e4 -*15',
      bass: 'a2 -*15 | f2 -*15 | d2 -*15 | e2 -*15',
      lead: 'e5 -*7 d5 -*3 c5 -*3 | c5 -*7 b4 -*3 a4 -*3 | a4 -*7 g4 -*3 f4 -*3 | e4 -*11 g#4 -*3' } },
    L: { tracks: { pad: 'a3+c4+e4 -*15 | f3+a3+c4 -*15', bass: 'a2 -*15 | f2 -*15', arp: 'a4+c5+e5 -*15 | f4+a4+c5 -*15' } },
  } },
  // v2.3 — Continue — « Dernière Chance » : la mineur, 120 BPM, 5 mesures = 10,0 s pile (compte à rebours 9 → 0).
  // Une seconde = deux temps : la grosse caisse et l'horloge accentuée (F) tombent sur chaque seconde, comme le tic du jeu.
  // Montée chromatique Am → Bb → B° → C+ → E7 : la dernière mesure reste suspendue sur la dominante (« Rideau » ou reprise).
  continue: { name: 'Dernière Chance', bpm: 120, key: 9, swing: 0, gain: 0.85, form: ['A'], loop: 0, sections: {
    A: { tracks: {
      dr: '(k.......k.......)*4 k...k...k.k.kkkk', dr2: '(F...f...)*10', 'dr3@1': '(..h.)*20',
      bass: '(a2! -*3 a2 -*3)*2 | (bb2! -*3 bb2 -*3)*2 | (b2! -*3 b2 -*3)*2 | (c3! -*3 c3 -*3)*2 | (e2! e2 e2 e2)*4',
      pad: 'a3+c4+e4 -*15 | bb3+d4+f4 -*15 | b3+d4+f4 -*15 | c4+e4+g#4 -*15 | e3+g#3+b3+d4 -*15',
      'arp@2': 'a4+c5+e5 -*15 | bb4+d5+f5 -*15 | b4+d5+f5 -*15 | c5+e5+g#5 -*15 | g#4+b4+d5+e5 -*15',
      lead: 'a5 -*3 .*4 e5 -*3 .*4 | bb5 -*3 .*4 f5 -*3 .*4 | b5 -*3 .*4 f5 -*3 .*4 | c6 -*3 .*4 g#5 -*3 .*4 | b5 - g#5 - e5 - d5 - b4 - g#4 - e4 -*3' } },
  } },
  // v2.2 — Records — « Inscris ton nom » : funk fa majeur (I-vi-IV-V), slap et clavinette, pour la saisie des initiales.
  records: { name: 'Inscris ton nom', bpm: 118, key: 5, swing: 0.1, form: ['A', 'B'], loop: 0, sections: {
    A: { tracks: {
      dr: 'k...s..k..k.s...', 'dr2@1': 'h.hhh.h.h.hhh.h.', 'dr4@2': '....c.......c..c',
      bass: 'f2! . f3? f2 . . c3 . f3 . c3 . eb3 - f3? . | d2! . d3? d2 . . a2 . d3 . a2 . c3 - d3? . | bb1! . bb2? bb1 . . f2 . bb2 . f2 . ab2 - bb2? . | c2! . c3? c2 . . g2 . c3 . g2 . bb2 - e2 .',
      stab: '. . f4+a4+c5 . . . f4+a4+c5 . . f4+a4+c5 .*4 f4+a4+c5 . | . . d4+f4+a4 . . . d4+f4+a4 . . d4+f4+a4 .*4 d4+f4+a4 . | . . d4+f4+bb4 . . . d4+f4+bb4 . . d4+f4+bb4 .*4 d4+f4+bb4 . | . . e4+g4+c5 . . . e4+g4+c5 . . e4+g4+c5 .*4 e4+g4+c5 .',
      lead: 'c5 - f5 - a5 -*3 g5 - f5 - d5 -*3 | a4 -*3 d5 - f5 - a5 -*5 g5 - | bb4 - d5 - f5 -*3 bb5 -*3 a5 - g5 - | g5 -*5 e5 - c5 -*3 .*4' } },
    B: { from: 'A', tracks: {
      dr: '(k...s..k..k.s...)*3 k...s..k.ks.sSsS', dr3: '..b...b...b.b...',
      lead: 'f5 -*3 a5 -*3 c6 -*5 a5 - | d6 -*3 c6 - a5 - f5 -*7 | f5 -*3 d5 - f5 - bb5 -*7 | c6 -*7 bb5 - a5 - g5 -*3' } },
  } },
  // v3.5 (S2-T5) — Générique — « Tout le Quai » : la mineur, 116 BPM (le tempo du titre). L'appel du titre, puis le DÉFILÉ :
  // une mesure par héros (ordre de config.js), son motif hero:* transposé en la (do → la), dans SA voix ; la 8e mesure,
  // c'est tout le monde sur le motif du Quai. Puis le refrain du titre (A) et celui de la victoire (B), et ça reboucle sur le défilé.
  // Défilé = 8 mesures = 16,55 s : le générique peut faire défiler un héros toutes les 2,07 s (music.untilBeat(4)).
  generique: { name: 'Tout le Quai', bpm: 116, key: 9, swing: 0, form: ['intro', 'H', 'A', 'B'], loop: 1, sections: {
    intro: { tracks: { pad: 'a3+c4+e4 -*15 | a3+c4+f4 -*15', 'arp@1': '.*16 | a4+c5+f5+a5 -*15',
      lead: 'a4! -*2 e5 -*2 d5 - c5 -*3 b4 - c5 - | a4 -*7 .*8',
      dr: 'x............... ........s.s.sSsS' } },
    H: { tracks: {
      dr: 'k...s...k.k.s...', 'dr3@1': '(h.)*8',
      dr2: '................ | w.wwW........... | .......m........ | K.K.K.tulKX..... | G.g.ffffff...... | K...K..K..X..... | K.....k......... | x...............',
      bass: 'a2! . a3! . c3 d3 a3! . g3 - a2! - .*4 | (f2 . f3 .)*4 | (c3 . c4 .)*4 | (g2 . g3 .)*4 | (e2 . e3 .)*4 | (a2 . a3 .)*4 | (f2 . f3 .)*4 | (a2 . a3 .)*2 (e2 . e3 .)*2',
      stab: '.*16 | .*6 a3+c4+e4+g4! . a3+c4+e4+g4! -*3 .*4 | .*16 | .*16 | .*16 | .*16 | .*7 e4+a4! . e4+a4! - . .*4 | .*16',
      pluck: '.*16 | .*16 | a3 c4 e4 g4 a4 c5 e5 a5! -*4 .*4 | .*16 | .*16 | .*16 | .*16 | .*16',
      gtr: '.*16 | .*16 | .*16 | .*16 | .*16 | a2+e3! a2+e3? a2+e3? a2+e3? c3+g3! - . d3+a3! - . a3+e4! -*3 . . | .*16 | .*16',
      lead: '.*16 | .*16 | .*16 | .*16 | .*4 a4 b4 c5 d5 e5 g#5 a5! - .*4 | .*16 | a3! ~a4 - ~e4 ~e5 - ~a4 ~a5! -*4 .*4 | a4! - e5 - d5 - c5 - b4 -*3 g#4 -*3',
      'pad@1': 'a3+c4+e4 -*15 | a3+c4+f4 -*15 | g3+c4+e4 -*15 | g3+b3+d4 -*15 | g#3+b3+e4 -*15 | a3+c4+e4 -*15 | a3+c4+f4 -*15 | a3+c4+e4 -*7 g#3+b3+e4 -*7' } },
    A: { tracks: {
      dr: 'k...s...k.k.s...', 'dr2@1': '(h.)*8', 'dr3@2': '(..o.)*4',
      bass: '(a2 . a3 .)*4 | (f2 . f3 .)*4 | (c3 . c4 .)*4 | (g2 . g3 .)*4',
      pad: 'a3+c4+e4 -*15 | a3+c4+f4 -*15 | g3+c4+e4 -*15 | g3+b3+d4 -*15',
      'arp@1': 'e4+a4+c5 -*15 | f4+a4+c5 -*15 | e4+g4+c5 -*15 | d4+g4+b4 -*15',
      lead: 'a4 -*2 e5 -*2 d5 - c5 -*3 b4 - c5 - | a4 -*7 . . f4 - a4 - c5 - | g4 -*2 c5 -*2 e5 - g5 -*3 e5 - d5 - | d5 -*5 b4 -*3 g4 -*3 . .' } },
    B: { tracks: {
      dr: '(k...s...k.k.s...)*3 k...s...k.s.sSsS', 'dr2@1': '(h.)*8',
      bass: '(c2 . c3 .)*4 | (a2 . a3 .)*4 | (f2 . f3 .)*4 | g2 . g3 . g2 . g3 . e2 . e3 . g#2 . b2 .',
      pad: 'c4+e4+g4 -*15 | c4+e4+a4 -*15 | c4+f4+a4 -*15 | b3+d4+g4 -*7 g#3+b3+e4 -*7',
      'arp@1': 'e4+g4+c5 -*15 | e4+a4+c5 -*15 | f4+a4+c5 -*15 | d4+g4+b4 -*7 e4+g#4+b4 -*7',
      lead: 'c5 -*2 g5 -*2 f5 - e5 -*3 d5 - e5 - | c5 -*7 . . a4 - c5 - e5 - | f5 -*2 a5 -*2 g5 - f5 -*3 e5 - f5 - | g5 -*5 d5 -*3 b4 -*3 . .' } },
  } },
  // v3.5 (S2-T5) — Attraction — « Vitrine du Quai » : la mineur, 116 BPM, accords du titre en groove de quai (le funk du niveau 1).
  // D (démo) = 16 mesures = 33,1 s : s'ouvre sur l'appel d'« affiche » (en la), puis le refrain du titre une fois sur deux.
  // S (scores) = 8 mesures = 16,55 s, posé, le motif du Quai au ralenti. loop 0 : D-S-D-S… ; l'écran change sur la mesure.
  attraction: { name: 'Vitrine du Quai', bpm: 116, key: 9, swing: 0.06, gain: 0.8, form: ['D', 'S'], loop: 0, sections: {
    D: { tracks: {
      dr: 'k...s..k..k.s...', 'dr2@1': 'h.h.h.h.h.h.h.oh', 'dr3@2': '....c.......c..c',
      bass: 'a2! . . a2 . a3? . a2 . . g2 . a2 - e2 . | f2! . . f2 . f3? . f2 . . c3 . f3 - e2 . | c3! . . c3 . c4? . c3 . . g2 . c3 - b2 . | g2! . . g2 . g3? . g2 . . d3 . g3 - g#2 .',
      'pad@1': 'a3+c4+e4 -*15 | a3+c4+f4 -*15 | g3+c4+e4 -*15 | g3+b3+d4 -*15',
      lead: 'a4! -*2 e5 -*2 d5 - e5 - a5! - .*4 | .*48 | a4 -*2 e5 -*2 d5 - c5 -*3 b4 - c5 - | a4 -*7 . . f4 - a4 - c5 - | g4 -*2 c5 -*2 e5 - g5 -*3 e5 - d5 - | d5 -*5 b4 -*3 g4 -*3 . . | .*64 | a4 -*2 e5 -*2 d5 - c5 -*3 b4 - c5 - | a4 -*7 . . f4 - a4 - c5 - | g4 -*2 c5 -*2 e5 - g5 -*3 e5 - d5 - | d5 -*3 e5 -*3 g5 -*5 . .' } },
    S: { tracks: {
      dr: 'k.......k.......', 'dr2@2': '(..h.)*4',
      bass: 'a2 -*15 | f2 -*15 | c3 -*15 | g2 -*7 e2 -*7',
      pad: 'a3+c4+e4 -*15 | a3+c4+f4 -*15 | g3+c4+e4 -*15 | g3+b3+d4 -*7 g#3+b3+e4 -*7',
      'arp@1': 'e4+a4+c5 -*15 | f4+a4+c5 -*15 | e4+g4+c5 -*15 | d4+g4+b4 -*7 e4+g#4+b4 -*7',
      lead: 'a4 -*7 e5 -*7 | d5 -*3 c5 -*3 a4 -*7 | g4 -*7 c5 -*7 | b4 -*7 g#4 -*7 | .*64' } },
  } },
});

// Phrases courtes jouées par-dessus la musique (écrites en do, transposées dans la tonalité du morceau en cours).
export const STINGERS = deepFreeze({
  'hero:salva': { tracks: { bass: 'c3! . c4! . eb3 f3 c4! . bb3 - c3! -' } }, // slap de basse
  'hero:alban': { tracks: { dr: 'w.wwW.......', stab: '.*6 c4+eb4+g4+bb4! . c4+eb4+g4+bb4! -*3' } }, // scratch + stab
  'hero:pilou': { tracks: { pluck: 'c4 eb4 g4 bb4 c5 eb5 g5 c6! -*4', dr: '.......m....' } }, // la cordée monte, mousqueton
  'hero:yo': { tracks: { dr: 'K.K.K.tulKX.' } }, // grosse caisse, toms, crash
  'hero:choco': { tracks: { dr: 'G.g.ffffff..', lead: '.*4 c5 d5 eb5 f5 g5 b5 c6! -' } }, // sonnette, roue libre, sprint
  'hero:max': { tracks: { gtr: 'c3+g3! c3+g3? c3+g3? c3+g3? eb3+bb3! - . f3+c4! - . c4+g4! -*3', dr: 'K...K..K..X...' } }, // riff
  // v3.0 — Laurence : le pare-chocs encaisse (grosse caisse), le ressort rebondit d'octave en octave (glissandos), deux coups de klaxon en quarte.
  'hero:laurence': { tracks: { lead: 'c4! ~c5 - ~g4 ~g5 - ~c5 ~c6! -*4', stab: '.*7 g4+c5! . g4+c5! - .', dr: 'K.....k.....' } },
  boss: { tracks: { lead: '(c5! f#5)*4', dr: 'X.......' } },
  // v3.5 (S2-T5) : dans la tonalité du niveau (le groove continue dessous) ; motif du Quai en entier, réponse à « affiche ».
  clear: { defer: true, tracks: { lead: 'c5! g5! -*2 f5 eb5 - f5 - g5 - c6! -*4', dr: 'k.......k...X...' } },
  go: { defer: true, tracks: { pluck: 'g4 c5 e5! -*3' } },
  ko: { tracks: { lead: 'g4 - f#4 - f4 -*5' } },
  // v2.2 — boss à 50 % (passe en couche @2) · nouveau record · seconde du compte à rebours du continue
  phase: { tracks: { lead: '(c5! f#5 c6! f#5)*2 c6! -*7', dr: 'X...k.k.kkkkSSSS' } },
  // v2.3 : sans tierce (quinte-octave), donc juste en majeur comme en mineur ; transposé dans la tonalité du morceau.
  record: { defer: true, tracks: { lead: 'c5! g5 c6! . g5 c6 g6! -*9', dr: 'k.k.k...X.......' } },
  // v2.3 : tic non accordé (il tombait en fa#/do# sur la mineur), calé sur le temps le plus proche, jamais mis en file.
  tick: { snap: 4, tracks: { dr: 'F.m.' } },
  // v3.0 — canette renvoyée : quinte-octave dans la tonalité du morceau, calée sur la croche, sans baisser la musique (snap).
  renvoi: { snap: 2, tracks: { pluck: 'c5 g5 c6! -', dr: 'm...' } },
  // v3.2 — jingle d'affiche (bandeau de niveau) : la quinte du Quai, sans tierce, dans la tonalité du morceau.
  affiche: { defer: true, tracks: { lead: 'c5! -*2 g5 -*2 f5 - g5 - c6! -', dr: 'K.....k...X.' } }, // 12 pas (verdict S2-T2 J3)
  // v3.3 (S2-T3) — survol de la sélection (1er toucher, flèches, chiffres) : tête du motif du héros, 4 pas sur la croche.
  'sel:salva': { snap: 2, tracks: { bass: 'c3! . c4! bb3' } }, // slap à l'octave, qui monte
  'sel:alban': { snap: 2, tracks: { dr: 'w.W.', stab: '. . c4+eb4+g4+bb4! -' } }, // scratch, stab sur la croche
  'sel:pilou': { snap: 2, tracks: { pluck: 'eb4 g4 c5! -' } }, // la cordée arrive au relais
  'sel:yo': { snap: 2, tracks: { dr: 'K.tl' } }, // grosse caisse, toms qui descendent
  'sel:choco': { snap: 2, tracks: { dr: 'G.f.', lead: 'g5 b5 c6! -' } }, // sonnette, arrivée du sprint (pas la quinte du renvoi)
  'sel:max': { snap: 2, tracks: { gtr: 'c3+g3! c3+g3? eb3+bb3! -' } }, // riff
  'sel:laurence': { snap: 2, tracks: { dr: 'K...', lead: 'c4! ~g4 ~c6! -' } }, // ressort (BOÏNG) qui retombe sur la croche
  // v3.3 (S2-T3) — le verbe nouveau QUI TOUCHE (pas à l'appui) : la chute du motif, l'impact sur le temps 0.
  'verbe:salva': { snap: 2, tracks: { bass: 'c4! . c3! .' } }, // slap qui tombe d'une octave
  'verbe:alban': { snap: 2, tracks: { dr: 'W.w.', stab: 'c4+eb4+g4+bb4! . . .' } }, // stab d'abord, scratch retour
  'verbe:pilou': { snap: 2, tracks: { pluck: 'c6! g5 eb5 c5', dr: '..m.' } }, // descente en rappel, mousqueton
  'verbe:yo': { snap: 2, tracks: { dr: 'KtUl' } }, // fla de toms
  'verbe:choco': { snap: 2, tracks: { dr: 'G.g.', lead: 'c6! b5? c6 .' } }, // dérapage, double sonnette
  'verbe:max': { snap: 2, tracks: { gtr: 'f3+c4! . c4+g4! -' } }, // fin du riff
  'verbe:laurence': { snap: 2, tracks: { dr: 'K...', lead: 'c5! . ~c6! -' } }, // pare-chocs puis rebond
});

const NOTE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const DRUM_KEYS = 'kschoxtulbmwzgf';
const MELODIC = ['bass', 'lead', 'arp', 'pad', 'stab', 'gtr', 'pluck'];
const LEVELS = [0.34, 0.67];
const LOOKAHEAD = 0.2, TICK_MS = 25;
// Mixage : niveaux relatifs (avant compresseur). Basse et grosse caisse portent le morceau, la mélodie reste
// sous les bruitages, charleston discret pour limiter la fatigue d'écoute.
const MIX = { kick: 0.8, snare: 0.36, clap: 0.3, hat: 0.07, ohat: 0.06, crash: 0.08, tom: 0.4, cowbell: 0.05, metal: 0.035,
  scratch: 0.18, zap: 0.05, bell: 0.1, tick: 0.12, bass: 0.22, lead: 0.085, arp: 0.045, pad: 0.022, stab: 0.05, gtr: 0.07, pluck: 0.08 };

const levelOf = (x) => (x >= LEVELS[1] ? 2 : x >= LEVELS[0] ? 1 : 0);
export const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

function expand(src) {
  let s = src, prev;
  do { prev = s; s = s.replace(/\(([^()]*)\)\*(\d+)/g, (_, body, n) => Array(+n).fill(body).join(' ')); } while (s !== prev);
  return s;
}
function tokens(src) {
  const out = [];
  for (const tok of expand(src).split(/\s+/)) {
    if (!tok || tok === '|') continue;
    const m = /^(.+)\*(\d+)$/.exec(tok);
    for (let i = 0, n = m ? +m[2] : 1; i < n; i++) out.push(m ? m[1] : tok);
  }
  return out;
}
export function parseNote(s) {
  const m = /^([a-g])(#|b)?(\d)$/.exec(s);
  if (!m) throw new Error(`note illisible « ${s} »`);
  return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
function melodic(voice, level, src) {
  const toks = tokens(src), evs = [];
  toks.forEach((tok, i) => {
    if (tok === '.' || tok === '-') return;
    let t = tok, vel = 0.75, glide = false;
    if (t[0] === '~') { glide = true; t = t.slice(1); }
    if (t.endsWith('!')) { vel = 1; t = t.slice(0, -1); } else if (t.endsWith('?')) { vel = 0.4; t = t.slice(0, -1); }
    let dur = 1; while (toks[i + dur] === '-') dur++;
    evs.push({ step: i, voice, level, notes: t.split('+').map(parseNote), dur, vel, glide });
  });
  return { len: toks.length, evs };
}
function drums(level, src) {
  const chars = [...expand(src).replace(/[\s|]/g, '')], evs = [];
  chars.forEach((ch, i) => {
    if (ch === '.') return;
    const k = ch.toLowerCase();
    if (!DRUM_KEYS.includes(k)) throw new Error(`batterie : caractère inconnu « ${ch} »`);
    evs.push({ step: i, voice: 'drum', level, drum: k, vel: ch === k ? 0.75 : 1 });
  });
  return { len: chars.length, evs };
}
function track(key, src) {
  const m = /^([a-z]+)\d*(?:@([12]))?$/.exec(key);
  if (!m || (m[1] !== 'dr' && !MELODIC.includes(m[1]))) throw new Error(`piste inconnue « ${key} »`);
  return { key, ...(m[1] === 'dr' ? drums(+(m[2] || 0), src) : melodic(m[1], +(m[2] || 0), src)) };
}

/** Compile un morceau : sections → tableau de pas (16 par mesure) contenant les événements. Lève une erreur claire. */
export function compileSong(id, def) {
  const resolve = (name, seen = []) => {
    const s = def.sections[name];
    if (!s || seen.includes(name)) throw new Error(`${id} : section « ${name} » absente ou cyclique`);
    const merged = s.from ? { ...resolve(s.from, [...seen, name]), ...s.tracks } : { ...s.tracks };
    return Object.fromEntries(Object.entries(merged).filter(([, v]) => v != null));
  };
  const sections = {};
  for (const name of Object.keys(def.sections)) {
    const where = `${id}.${name}`;
    const tracks = Object.entries(resolve(name)).map(([k, src]) => {
      try { return track(k, src); } catch (err) { throw new Error(`${where}.${k} : ${err.message}`); }
    });
    const n = Math.max(...tracks.map((t) => t.len));
    for (const t of tracks) {
      if (!t.len || t.len % 16) throw new Error(`${where}.${t.key} : ${t.len} pas (multiple de 16 attendu)`);
      if (n % t.len) throw new Error(`${where}.${t.key} : ${t.len / 16} mesure(s) ne divise pas ${n / 16}`);
    }
    const steps = Array.from({ length: n }, () => []);
    for (const t of tracks) for (let r = 0; r < n; r += t.len) for (const e of t.evs) steps[r + e.step].push(e);
    sections[name] = { bars: n / 16, steps };
  }
  for (const f of def.form) if (!sections[f]) throw new Error(`${id} : forme → section « ${f} » absente`);
  return { id, ...def, sections, stepDur: 60 / def.bpm / 4 };
}
export function compileStinger(name, def) {
  const tracks = Object.entries(def.tracks).map(([k, src]) => track(k, src));
  const len = Math.max(...tracks.map((t) => t.len));
  const steps = Array.from({ length: len }, () => []);
  for (const t of tracks) for (const e of t.evs) steps[e.step].push(e);
  return { name, key: def.key ?? 0, bpm: def.bpm ?? 120, transpose: def.transpose !== false, steps, len, defer: !!def.defer, snap: def.snap || 0 };
}

/** Voix synthétisées. Chaque fonction crée ses nœuds, les branche sur `dst` et programme leur arrêt. */
function createVoices(ctx, state) {
  let seed = 7;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = rand() * 2 - 1;
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 511.5 - 1) * 5);

  const gain = (dst) => { const g = ctx.createGain(); g.gain.value = 0; g.connect(dst); return g; };
  const perc = (g, t, v, d) => { g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0005, t + d); };
  const filt = (type, f, q, dst) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(dst); return b; };
  function osc(type, f, t, end, dst, detune = 0) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (detune) o.detune.setValueAtTime(detune, t);
    o.connect(dst); o.start(t); o.stop(end); return o;
  }
  function hiss(t, d, dst) { const s = ctx.createBufferSource(); s.buffer = noise; s.connect(dst); s.start(t, rand() * 0.5); s.stop(t + d); }
  function sweep(type, f0, f1, ramp, t, d, v, dst) { const g = gain(dst); perc(g, t, v, d); osc(type, f0, t, t + d + 0.02, g).frequency.exponentialRampToValueAtTime(f1, t + ramp); }
  function noiseHit(t, v, d, type, f, q, dst) { const g = gain(dst); perc(g, t, v, d); hiss(t, d + 0.02, filt(type, f, q, g)); }

  const drum = {
    k: (t, v, d) => { sweep('sine', 150, 42, 0.12, t, 0.32, v * MIX.kick, d); sweep('triangle', 900, 120, 0.02, t, 0.025, v * MIX.kick * 0.25, d); },
    s: (t, v, d) => { noiseHit(t, v * MIX.snare, 0.18, 'highpass', 1700, 0.7, d); sweep('triangle', 190, 140, 0.08, t, 0.09, v * MIX.snare * 0.7, d); },
    c: (t, v, d) => {
      const g = gain(d), a = v * MIX.clap;
      for (const dt of [0, 0.011, 0.022]) { g.gain.setValueAtTime(a, t + dt); g.gain.exponentialRampToValueAtTime(a * 0.15, t + dt + 0.009); }
      g.gain.setValueAtTime(a, t + 0.031); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.2);
      hiss(t, 0.22, filt('bandpass', 1150, 1.4, g));
    },
    h: (t, v, d) => noiseHit(t, v * MIX.hat * (0.8 + 0.4 * rand()), 0.04, 'highpass', 7800, 0.7, d),
    o: (t, v, d) => noiseHit(t, v * MIX.ohat, 0.26, 'highpass', 7000, 0.7, d),
    x: (t, v, d) => noiseHit(t, v * MIX.crash, 1.3, 'highpass', 4200, 0.5, d),
    t: (t, v, d) => sweep('sine', 240, 150, 0.25, t, 0.28, v * MIX.tom, d),
    u: (t, v, d) => sweep('sine', 175, 110, 0.25, t, 0.3, v * MIX.tom, d),
    l: (t, v, d) => sweep('sine', 120, 75, 0.25, t, 0.34, v * MIX.tom, d),
    b: (t, v, d) => { const g = gain(d); perc(g, t, v * MIX.cowbell, 0.22); const bp = filt('bandpass', 800, 2, g); osc('square', 540, t, t + 0.24, bp); osc('square', 800, t, t + 0.24, bp); },
    m: (t, v, d) => { const g = gain(d); perc(g, t, v * MIX.metal, 0.35); const hp = filt('highpass', 700, 0.7, g); for (const f of [317, 469, 742, 1109]) osc('square', f, t, t + 0.37, hp); },
    w: (t, v, d) => {
      const g = gain(d), a = v * MIX.scratch;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.01); g.gain.setValueAtTime(a, t + 0.08); g.gain.linearRampToValueAtTime(0, t + 0.12);
      const bp = filt('bandpass', 1400, 1.5, g), s = osc('sawtooth', 160, t, t + 0.13, bp);
      s.frequency.linearRampToValueAtTime(560, t + 0.05); s.frequency.linearRampToValueAtTime(130, t + 0.11);
    },
    z: (t, v, d) => sweep('square', 1800, 110, 0.12, t, 0.13, v * MIX.zap, d),
    g: (t, v, d) => { for (const [r, len, a] of [[1, 0.9, 1], [2.32, 0.5, 0.5], [4.1, 0.25, 0.3]]) { const g = gain(d); perc(g, t, v * MIX.bell * a, len); osc('sine', 2150 * r, t, t + len + 0.02, g); } },
    f: (t, v, d) => noiseHit(t, v * MIX.tick, 0.015, 'bandpass', 5200, 6, d),
  };

  // Enveloppe des voix tenues : attaque, déclin vers `sus`, relâchement doux (pas de clic).
  function env(dst, t, a, att, sus, dec, off, rel) {
    const g = gain(dst);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + att);
    g.gain.setTargetAtTime(a * sus, t + att, dec); g.gain.setTargetAtTime(0, Math.max(t + att, off), rel / 4);
    return g;
  }
  function glide(o, from, f, t) { if (from) { o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.07); } }
  const voice = {
    bass(t, n, d, v, dst, from) {
      const f = mtof(n[0]), off = t + d * 0.9, top = (450 + 2400 * v) * (0.7 + 0.6 * state.intensity);
      const lp = filt('lowpass', top, 6, env(dst, t, v * MIX.bass, 0.004, 0.6, 0.12, off, 0.06));
      lp.frequency.setValueAtTime(top, t); lp.frequency.exponentialRampToValueAtTime(Math.max(220, top * 0.15), t + 0.16);
      for (const [type, det] of [['sawtooth', -6], ['square', 6]]) glide(osc(type, f, t, off + 0.08, lp, det), from, f, t);
    },
    lead(t, n, d, v, dst, from) {
      const f = mtof(n[0]), off = t + d * 0.95, end = off + 0.12;
      const lp = filt('lowpass', 3800, 1, env(dst, t, v * MIX.lead, 0.008, 0.7, 0.2, off, 0.08));
      const os = [-7, 7].map((det) => { const o = osc('square', f, t, end, lp, det); glide(o, from, f, t); return o; });
      if (d < 0.3) return;
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = 5.5; depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(22, t + Math.min(d, 0.5));
      lfo.connect(depth); os.forEach((o) => depth.connect(o.detune)); lfo.start(t); lfo.stop(end);
    },
    pluck(t, n, d, v, dst) {
      const g = gain(dst); perc(g, t, v * MIX.pluck, Math.min(0.5, 0.1 + d));
      osc('square', mtof(n[0]), t, t + Math.min(0.5, 0.1 + d) + 0.02, filt('lowpass', 2600, 1, g));
    },
    arp(t, n, d, v, dst, _from, at, sd) {
      const seq = n.length > 2 ? [...n, ...n.slice(1, -1).reverse()] : n;
      for (let k = 0, c = Math.max(1, Math.round(d / sd)); k < c; k++) voice.pluckA(at(k), seq[k % seq.length], v * (k % 4 ? 0.7 : 1), dst);
    },
    pluckA(t, m, v, dst) { const g = gain(dst); perc(g, t, v * MIX.arp, 0.13); osc('square', mtof(m), t, t + 0.15, filt('lowpass', 3000, 1, g)); },
    pad(t, n, d, v, dst) {
      const lp = filt('lowpass', 1300, 0.8, env(dst, t, v * MIX.pad, Math.min(0.25, d * 0.3), 0.85, 0.5, t + d, 0.4));
      for (const m of n) for (const det of [-9, 9]) osc('sawtooth', mtof(m), t, t + d + 0.5, lp, det);
    },
    stab(t, n, d, v, dst) {
      const len = Math.min(d, 0.25), lp = filt('lowpass', 3500, 2, env(dst, t, v * MIX.stab, 0.006, 0.3, len / 3, t + len, 0.06));
      lp.frequency.setValueAtTime(3500, t); lp.frequency.exponentialRampToValueAtTime(700, t + 0.18);
      for (const m of n) for (const det of [-5, 5]) osc('sawtooth', mtof(m), t, t + len + 0.1, lp, det);
    },
    gtr(t, n, d, v, dst) {
      const mute = v < 0.6, len = mute ? Math.min(d, 0.09) : d;
      const lp = filt('lowpass', mute ? 1400 : 3200, 0.9, env(dst, t, v * MIX.gtr, 0.004, 0.75, 0.3, t + len, 0.05));
      const ws = ctx.createWaveShaper(), pre = ctx.createGain();
      ws.curve = curve; ws.oversample = '2x'; ws.connect(lp); pre.gain.value = 0.6; pre.connect(ws);
      for (const m of n) for (const [type, det] of [['sawtooth', -8], ['square', 8]]) osc(type, mtof(m), t, t + len + 0.1, pre, det);
    },
  };
  function heartbeat(t, sd, dst) { for (const [dt, a] of [[0, 1], [sd * 3, 0.6]]) sweep('sine', 68, 44, 0.18, t + dt, 0.22, a * MIX.kick * 0.55, dst); }
  return { drum, voice, heartbeat };
}

/**
 * Crée le lecteur de musique. `destination` : nœud de sortie (bus musique du jeu).
 * opts.volume (0..1, défaut 0.45 : lit musical vers -21 dBFS RMS, sous les bruitages) · opts.timer : false pour piloter soi-même renderTo() (rendu hors ligne, tests).
 */
export function createMusic(ctx, destination = ctx.destination, opts = {}) {
  const songs = Object.fromEntries(Object.entries(SONGS).map(([id, d]) => [id, compileSong(id, d)]));
  const stings = Object.fromEntries(Object.entries(STINGERS).map(([n, d]) => [n, compileStinger(n, d)]));
  const state = { intensity: 0.5 };
  const stats = { notes: {}, skipped: 0, stingers: 0 };
  const { drum, voice, heartbeat } = createVoices(ctx, state);

  // Chaîne : morceau → duck (stingers) → filtre pause → compresseur → volume → sortie. Stingers → compresseur.
  const duck = ctx.createGain(), lp = ctx.createBiquadFilter(), pauseGain = ctx.createGain();
  const comp = ctx.createDynamicsCompressor(), out = ctx.createGain(), stingBus = ctx.createGain();
  lp.type = 'lowpass'; lp.frequency.value = 18000; lp.Q.value = 0.7;
  comp.threshold.value = -14; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.2;
  out.gain.value = opts.volume ?? 0.45;
  // S2-T4 J3 : `bed` (volume MUSIQUE du joueur) porte le morceau seul ; les signaux (GO, tic, K.-O., fanfares) suivent BRUITAGES
  const bed = ctx.createGain(); bed.gain.value = opts.bed ?? 1; stingBus.gain.value = opts.stings ?? 1; // S2-T5 : réglages relus nés au bon niveau
  duck.connect(lp); lp.connect(pauseGain); pauseGain.connect(bed); bed.connect(comp); stingBus.connect(comp); comp.connect(out); out.connect(destination);

  let paused = false, cur = null, formIdx = 0, stepIdx = 0, nextT = 0, anchor = 0, songGain = null, level = 1, danger = false, timer = null;
  let busyUntil = 0; // fin du dernier stinger « différable » (go, clear, record) : le suivant attend son tour
  const last = {};

  function trigger(ev, t, sd, dst, tr, at) {
    stats.notes[ev.voice === 'drum' ? ev.drum : ev.voice] = (stats.notes[ev.voice === 'drum' ? ev.drum : ev.voice] || 0) + 1;
    if (ev.voice === 'drum') return drum[ev.drum](t, ev.vel, dst);
    const notes = tr ? ev.notes.map((n) => n + tr) : ev.notes;
    voice[ev.voice](t, notes, ev.dur * sd, ev.vel, dst, ev.glide ? last[ev.voice] : null, at, sd);
    last[ev.voice] = mtof(notes[0]);
  }
  function playStep(t) {
    const sec = cur.sections[cur.form[formIdx]], sd = cur.stepDur, sw = (cur.swing || 0) * sd, i = stepIdx;
    if (i % 16 === 0) level = levelOf(state.intensity);
    const at = (k) => t + k * sd + ((i + k) % 2 ? sw : 0);
    for (const ev of sec.steps[i]) if (ev.level <= level) trigger(ev, at(0), sd, songGain, 0, at);
    if (danger && !paused && i % 16 === 0) heartbeat(t, sd, stingBus); // S2-T5 : le cœur est un signal de jeu, il suit BRUITAGES
  }
  function advance() {
    nextT += cur.stepDur;
    if (++stepIdx < cur.sections[cur.form[formIdx]].steps.length) return;
    stepIdx = 0;
    if (++formIdx < cur.form.length) return;
    if (cur.loop == null) { cur = null; stopTimer(); } else formIdx = cur.loop;
  }
  /** Programme tous les pas jusqu'à `until` (secondes, horloge audio). Les pas déjà passés sont sautés. */
  function pump(until) {
    const now = ctx.currentTime;
    while (cur && nextT < until) {
      if (nextT >= now - 0.01) playStep(nextT); else stats.skipped++;
      advance();
    }
  }
  function startTimer() {
    if (timer || opts.timer === false) return;
    timer = setInterval(() => {
      try { pump(ctx.currentTime + LOOKAHEAD); } catch (err) { console.warn('musique', err); stop(0.1); }
    }, TICK_MS);
  }
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
  function release(fade) {
    if (!songGain) return;
    const g = songGain, now = ctx.currentTime;
    g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(g.gain.value, now); g.gain.linearRampToValueAtTime(0, now + fade);
    if (opts.timer !== false) setTimeout(() => g.disconnect(), (fade + 3) * 1000);
    songGain = null;
  }

  function play(id, { restart = false } = {}) {
    const song = songs[id];
    if (!song) { console.warn(`musique : morceau inconnu « ${id} »`); return false; }
    if (cur === song && !restart) return true;
    release(0.15);
    cur = song; formIdx = 0; stepIdx = 0; level = levelOf(state.intensity);
    songGain = ctx.createGain(); songGain.gain.value = song.gain ?? 1; songGain.connect(duck);
    nextT = anchor = ctx.currentTime + 0.05;
    pump(ctx.currentTime + LOOKAHEAD); startTimer();
    return true;
  }
  function stop(fade = 0.4) { release(fade); cur = null; stopTimer(); }
  /** Secondes jusqu'au prochain multiple de `n` temps (noires) du morceau en cours, au moins `min` plus tard ; null sans morceau. */
  function untilBeat(n = 1, min = 0) {
    if (!cur) return null;
    const g = n * 4 * cur.stepDur, now = ctx.currentTime;
    return anchor + Math.ceil((now + min - anchor) / g - 1e-6) * g - now;
  }

  /** Joue une phrase courte, calée sur la croche suivante du morceau en cours. Renvoie sa durée (s). */
  function stinger(name) {
    const s = stings[name];
    if (!s) { console.warn(`musique : stinger inconnu « ${name} »`); return 0; }
    const now = ctx.currentTime, sd = cur ? cur.stepDur : 60 / s.bpm / 4;
    let t = now + 0.03;
    if (cur && s.snap) { // temps le plus proche (même un peu passé : joué tout de suite), sinon croche suivante
      const g = s.snap * sd, near = anchor + Math.round((now - anchor) / g) * g;
      t = Math.abs(near - now) < 0.09 ? Math.max(near, now + 0.005) : anchor + Math.ceil((t - anchor) / (2 * sd)) * 2 * sd;
    } else if (cur) t = anchor + Math.ceil((t - anchor) / (2 * sd)) * 2 * sd;
    if (s.defer && busyUntil > t) { // déjà un stinger différable en cours : on attend sa fin (≤ 2,5 s), sinon on renonce
      if (busyUntil - now > 2.5) return 0;
      t = cur ? anchor + Math.ceil((busyUntil - anchor) / (2 * sd)) * 2 * sd : busyUntil;
    }
    const tr = cur && s.transpose ? ((((cur.key - s.key) % 12) + 18) % 12) - 6 : 0, len = s.len * sd;
    const sw = cur && s.snap ? (cur.swing || 0) * sd : 0; // v3.3 (S2-T3) : un stinger calé suit le swing du morceau (t est sur la croche)
    const at = (k) => t + k * sd + (k % 2 ? sw : 0);
    for (let i = 0; i < s.len; i++) for (const ev of s.steps[i]) trigger(ev, at(i), sd, stingBus, tr, (k) => at(i + k));
    if (!s.snap) duck.gain.cancelScheduledValues(Math.max(now, t - 0.03));
    if (!s.snap) { duck.gain.setTargetAtTime(0.35, Math.max(now, t - 0.03), 0.02); duck.gain.setTargetAtTime(1, t + len, 0.25); }
    if (s.defer) busyUntil = t + len;
    stats.stingers++;
    return t + len - now;
  }
  function setPaused(p) {
    paused = !!p; const now = ctx.currentTime;
    lp.frequency.setTargetAtTime(p ? 650 : 18000, now, 0.08); pauseGain.gain.setTargetAtTime(p ? 0.6 : 1, now, 0.08);
  }

  return {
    play, stop, stinger, setPaused, untilBeat,
    setIntensity(x) { state.intensity = Math.min(1, Math.max(0, Number(x) || 0)); },
    setDanger(on) { danger = !!on; },
    setVolume(v) { out.gain.setTargetAtTime(Math.min(1, Math.max(0, v)), ctx.currentTime, 0.05); },
    /** Volume du morceau seul (réglage MUSIQUE) et des signaux musicaux (réglage BRUITAGES), 0..1 en gain. */
    setBed(v) { bed.gain.setTargetAtTime(Math.min(1, Math.max(0, v)), ctx.currentTime, 0.02); },
    /** Gains du morceau et des signaux (lecture seule, pour les tests). */
    get levels() { return { bed: bed.gain, stings: stingBus.gain }; },
    setStings(v) { stingBus.gain.setTargetAtTime(Math.min(1, Math.max(0, v)), ctx.currentTime, 0.02); },
    renderTo: pump,
    get current() { return cur ? cur.id : null; },
    get intensity() { return state.intensity; },
    stats, songs: Object.keys(songs), stingers: Object.keys(stings),
  };
}
