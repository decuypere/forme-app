# Forme

Application de remise en forme (PWA) : 26 semaines, 3 séances par semaine, kettlebell 8 kg et élastiques en boucle.
Les données restent sur le téléphone (IndexedDB), sans compte ni serveur.

    npm install
    npm run dev     # développement
    npm test        # tests
    npm run build   # version à publier

## Modifier le contenu sans toucher au code

- `src/data/exercices.json` : fiches et illustrations (positions des articulations sur une grille 100 × 100).
- `src/data/programme.json` : phases, séances, échauffement, semaines allégées.
- `src/data/elastiques.json` : boucles et limite d'étirement.
- `src/data/regles.json` : seuils de progression, blocage de phase, reprise, swing, kettlebell plus lourde.
- `src/data/glossaire.json` : définitions affichées au toucher.

## État

- [x] 1. Données et séance guidée
- [x] 2. Règles de progression et simulation de 26 semaines
- [x] 3. Suivi, graphiques, calendrier, cardio
- [x] 4. Hors ligne et finitions
