# DicteeNotes 🎸

Petit jeu d'entraînement à l'oreille musicale, fait pour les guitaristes : une note est jouée (son de corde pincée généré en Web Audio, sans aucun fichier audio) et tu dois retrouver laquelle parmi **A-La, B-Si, C-Do, D-Ré, E-Mi, F-Fa, G-Sol**.

## Jouer

👉 **https://xvic300x-ship-it.github.io/dicteenotes/**

## Fonctionnalités

- 🎵 Synthèse de corde pincée (algorithme Karplus-Strong) via la Web Audio API — zéro fichier audio
- 🔁 Bouton « Rejouer » pour réécouter la même note
- 🎚️ Choix de l'octave (2, 3, 4 ou aléatoire)
- ♯ Mode chromatique (avec les dièses) ou notes naturelles uniquement
- 🇫🇷 Nomination au choix : solfège (Do Ré Mi…) ou lettres (C D E…), avec les deux affichées sur les boutons
- 🎼 Onglet « Lecture de partition » : le nom d'une note s'affiche (ex. Do₄) et tu dois cliquer au bon endroit sur une portée en clé de sol (bonne ligne ou bon interligne), de Do₄ à Fa₅
- 🎵 Sous-mode « Mini partition » : les notes d'une courte mélodie (4 à 8 notes) s'affichent une par une, en notation réelle (hampe, dièse ♯, ligne supplémentaire), sans aucun son — nomme celle qui brille en bleu pour faire avancer la partition
- 🎯 Onglet « Intervalles » : tableau d'apprentissage des 12 intervalles (numéros 1 → 2b…, demi-tons, tons, notes, audio) pour n'importe quelle note de départ, plus 4 quiz : nommer un intervalle entre deux notes écrites, construire l'intervalle d'une note donnée, le reconnaître à l'oreille, et associer chaque intervalle à son nombre de demi-tons (dans les deux sens)
- 🔇 Mode « Sans son » : fiche éclair dans la dictée — la note s'affiche 1,3 s puis se cache, à retrouver de mémoire, pour s'entraîner en silence
- 🏆 Score, série en cours, meilleure série et précision, sauvegardés localement (localStorage)
- ⌨️ Raccourcis clavier (dictée audio) : `Espace` = nouvelle note, `R` = rejouer, `1–9` = répondre

## Lancer en local

Aucun build nécessaire, c'est un site 100 % statique :

```bash
# ouvrir simplement index.html dans un navigateur, ou :
python3 -m http.server 8000
# puis http://localhost:8000
```

## Déploiement

Le site est servi par **GitHub Pages** : le workflow `.github/workflows/pages.yml` active Pages et déploie automatiquement le site à chaque push sur `main`.
