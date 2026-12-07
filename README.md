# NixMouks

![NixMouks — Baston sur le Quai Ouest](docs/entete.png)

**Beat’em up de poche façon affiche d’arcade : sept copains, quatre bandes rivales, trois boss, et un élan.**
Navigateur, téléphone en paysage, clavier ou manette. Hors ligne, sans compte, sans pub.

▶ **[JOUER](https://anand-helora.github.io/NiksMouks/)** — ou ouvre `dist/index.html` (garde `dist/assets/` à côté).

## En 30 secondes

| | Téléphone (paysage) | Clavier | Manette |
|---|---|---|---|
| Se déplacer | pouce gauche, n’importe où à gauche | flèches / ZQSD | stick gauche ou croix |
| Frapper | POING G · POING D | J · K | A · B |
| **Élan** : ruée-poing invulnérable | **marche vers l’ennemi ⅓ s, puis POING** | **J+K ensemble** | **X** |
| Super (demi-jauge) | SUPER | L | Y |
| Passer le relais (le jeu se fige) | ⇄ | TAB ou C | RB |
| Pause · réglages | touche ton portrait (en haut à gauche) | ÉCHAP · M (son) | START |

Commence en **COPAINS** : on continue sans fin. **ARCADE** : trois crédits, la 3e chute ouvre CONTINUER.

## Le combat en cinq lignes
1. **L’enchaînement** : trois poings de suite ; le troisième renverse.
2. **L’élan**, commun aux sept héros : invulnérable pendant la ruée, il **perce une attaque engagée** et l’armure de Bloc Noir. Au téléphone, l’anneau du stick et les deux POINGS s’allument quand il est armé.
3. **Le télégraphe** : un ennemi qui prépare son coup se teinte et fait « tic ». En ARCADE, un liseré bleu marque celui qui est **engagé** : un poing ne l’arrête plus, l’élan si.
4. **La profondeur** : on esquive en changeant de ligne. Les canettes de Vert Acide se renvoient d’un poing.
5. **Le relais** : chaque héros a sa vie ; toutes les 10 s, le nouveau venu tombe du ciel et renverse tout autour de lui.

La difficulté d’ARCADE **n’est pas réglable** : c’est une règle, la même pour tous, vérifiée à chaque modification par un robot de test (`tests/arcade-bornes.test.js`). COPAINS est verrouillé de la même façon (`tests/copains-lock.test.js`).

## Confort
Dans la **PAUSE** : musique et bruitages (séparés : couper la musique garde le « tic » et le GO), son, vibration,
effets réduits (suit aussi le réglage « réduire les animations » de l’appareil), plein écran, taille et opacité des
boutons, main gauche. Tout est retenu sur l’appareil.

**Records** : dix par mode, trois initiales, **sur cet appareil seulement** (rien n’est envoyé, pas de classement en ligne).

## Développer
```
npm ci && npm test        # règles, combat, verrou COPAINS, bornes ARCADE, audio, jetons, build, empreinte de combat
npm run build             # → dist/index.html (un seul fichier) + dist/assets/
python3 -I tests/premier-elan.e2e.py   # un inconnu au téléphone réussit son premier élan dans la minute
node tools/humanbot.mjs arcade 8 --verbe   # difficulté mesurée par un robot à latence humaine
```
HTML5 canvas et Web Audio, sans moteur ni dépendance à l’exécution. L’empreinte de combat et l’e2e utilisent Playwright (Python).

Écoute : [`docs/vitrine.ogg`](docs/vitrine.ogg) — 24 s du thème, rendues hors ligne depuis le code.

## Crédits et licence
Code et musique sous licence MIT (`LICENSE`). Personnages, illustrations « Quai Ouest » et polices : voir `CREDITS.md`
— les images **ne sont pas** sous licence libre et ne sont reproduites qu’avec l’accord écrit des personnes représentées.
