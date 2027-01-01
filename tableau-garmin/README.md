# Ton tableau de bord Garmin, avec Claude

Tes données Garmin deviennent un décor. Trois styles, un par sport.

| Le Massif | La Ligne bleue | Le Col |
|---|---|---|
| ![Le Massif](apercus/trail-jour.jpg) | ![La Ligne bleue](apercus/route-jour.jpg) | ![Le Col](apercus/velo-jour.jpg) |
| **Trail** : chaque semaine est une montagne | **Route**, du 5 km au marathon : chaque semaine est une tour | **Vélo** : chaque semaine est un col |

En lignes d'or : tes prochaines courses.

**Le tuto, avec les trois démonstrations : https://maquina-cyber.github.io/Coach-IA/tableau-garmin/**

## Ce que tu vois

Sept écrans : forme du jour, sommeil, ta sortie rejouée kilomètre par kilomètre, performance, entraînement, saison, année. Sur ordinateur et sur téléphone.

Glisse ton doigt sur une courbe : chaque valeur s'affiche. Touche une paire de chaussures : tu vois son compteur.

## Comment faire

1. **Connecte MissingMCP** à Claude : `https://missingmcp.com/garmin/mcp`. Gratuit, à faire une seule fois, sur téléphone ou sur ordinateur.
2. **Choisis ton style et tes objectifs**, copie le message et colle-le dans Claude. Il lit tes données et t'envoie ta page dans un fichier : tu le touches, elle s'ouvre. Avec un compte gratuit, elle arrive d'abord avec tes trois derniers mois, puis avec toute ton année. Avec un compte Pro ou Max, elle arrive en artefact privé, déjà remplie, et se met à jour toute seule quand tu l'ouvres. Tout peut se faire dans l'appli Claude, sans ordinateur.
3. **Plus tard**, écris « mets à jour mon tableau » dans la même discussion : Claude relit Garmin et récupère aussi les dernières corrections du modèle. Une page Pro ou Max relit tes chiffres toute seule, mais garde son modèle du premier jour : pour avoir le dernier, recolle le message du tuto.

Le tuto montre chaque écran : ouvre le lien ci-dessus.

## Tes données

- Ce dépôt sert seulement de modèle : Claude le copie, il n'y écrit rien. Il ne contient que des sportifs inventés ; les courses et les marques sont citées pour l'exemple, sans partenariat.
- Garmin est lu en lecture seule. L'étape 1D du tuto autorise la lecture. Les outils qui modifient ou suppriment restent bloqués, ou te demandent ton accord.
- Ta page est pour toi seul : un fichier dans ta discussion, ou un artefact privé. Elle n'envoie rien : aucune mesure d'audience, aucun script extérieur. En artefact, seule la police d'écriture vient de Google Fonts.
- Les pages publiques de ce dossier interdisent au navigateur toute connexion vers l'extérieur.
- MissingMCP est un service indépendant : c'est lui qui garde ta connexion à Garmin, et Garmin ne l'autorise pas officiellement. Lis ses explications avant de te connecter.

## Pour les curieux

- `styles/` : les trois pages, prêtes à l'emploi, un seul fichier chacune.
- `tableau.js` : dit à Claude quoi lire, calcule et fabrique la page.
- `MODE-D-EMPLOI.md` : les consignes suivies par Claude.
- `source/` : le code d'origine. `python3 source/construire.py` refabrique `styles/`.

Fait par [@yo.maquina](https://www.instagram.com/yo.maquina/). Licence : voir `LICENCE.md`.
