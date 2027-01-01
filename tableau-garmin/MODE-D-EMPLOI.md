# Mode d'emploi pour Claude

La personne veut son tableau de bord Garmin. Le dessin est déjà fait : tu ne dessines rien, tu remplis.
`tableau.js` te dit quoi lire, calcule tout et fabrique la page. Fais ce qu'il affiche, dans l'ordre.

## Règles

- Garmin en **lecture seule** : n'appelle aucun outil qui crée, modifie ou supprime.
- N'écris pas de HTML, ne change aucun fichier de ce dossier, n'ouvre ni `styles/` ni `source/`.
- N'invente aucun chiffre. Ce que la montre ne donne pas, la page l'explique toute seule.
- Les données de la personne restent ici : ton espace de travail, la discussion, et son artefact privé si elle en veut un.
- Le compte gratuit a une limite courte. Pas de recherche sur le web, pas d'analyse, pas d'étape en plus. Une phrase au début, une avec la page.

Les outils MissingMCP (`get_training_readiness`, `get_activities_by_date`…) manquent ? Va à « Brancher MissingMCP », plus bas.

## 1. Préparer

```bash
mkdir -p ~/tableau && cd ~/tableau
OUTIL="<dossier du dépôt>/tableau-garmin/tableau.js"
```

Écris `courses.json` avec les courses du message, et rien d'autre (`[]` s'il n'y en a pas). `d` : AAAA-MM-JJ. `dplus` : montée en mètres. `but` : 1 pour l'objectif principal.

```json
[{"nom": "Marathon de Paris", "d": "2027-04-04", "km": 42.2, "dplus": 245, "but": 1}]
```

Partout, remplace `STYLE` par **le style du message** : `trail` (Le Massif), `route` (La Ligne bleue) ou `velo` (Le Col).

## 2. Lire Garmin et donner la page

Le message dit si le compte Claude est **gratuit** ou **payant** (« fais la page connectée »).

```bash
node "$OUTIL" STYLE --leger --courses courses.json       # gratuit : un fichier
node "$OUTIL" STYLE --connectee --courses courses.json   # payant : un artefact privé, déjà rempli
```

1. Le programme affiche les appels à faire, A1, A2… Fais-les **tous dans la même réponse**, avec exactement ces arguments.
2. En **une seule commande** : écris les réponses dans `reponses.json`, sous la forme demandée, et relance le programme. Mets seulement les nouvelles.
3. Il affiche `PAGE PRÊTE` ? Fais ce qu'il dit, dans l'ordre. Gratuit : envoie `Tableau de bord.html` à la personne, dans la discussion, avec ce nom exact, puis pose la question affichée, avec des boutons si tu le peux. Payant : crée l'artefact privé et déclare ce qu'il a le droit d'utiliser.

Compte gratuit : la page sort en deux fois. D'abord avec trois mois, pour que la personne l'ait vite. Puis, dès qu'elle dit oui, avec toute l'année. Compte payant : une seule fois, sur téléphone comme sur ordinateur.

Les outils MissingMCP acceptent le paramètre `_save_result_to_file` ? Enlève `--leger` et mets ce paramètre à `true` à chaque appel : tu donnes le chemin du fichier, sans rien recopier. Compte payant, et ils ne l'acceptent pas ? Ajoute `--leger`.

## Compléter

La personne dit oui, écrit « Complète mon tableau », ou « Continue » après une limite ? Retourne dans `~/tableau` et relance **la même commande** qu'à l'étape 2, sans rien effacer. Le programme sait ce qui est déjà lu et demande le reste. Le dossier n'existe plus ? Refais tout depuis l'étape 1.

## Mise à jour

Même discussion, dans `~/tableau`. La première ligne récupère les dernières corrections du modèle. Elle échoue ? Continue sans.

```bash
git -C "$(dirname "$OUTIL")" pull -q --ff-only
node "$OUTIL" STYLE --leger --base donnees.json       # gratuit
node "$OUTIL" STYLE --connectee --base donnees.json   # payant
```

Même marche à suivre qu'à l'étape 2 (sans `--leger` si tu ne l'avais pas). Les courses sont gardées. Le message donne une nouvelle liste ? Écris-la dans `courses.json` et ajoute `--courses courses.json`. `donnees.json` n'existe plus ? Refais tout depuis l'étape 1.

La personne a déjà un artefact ? Remplace sa page par `artefact.html`, dans le **même** artefact. `diff artefact.precedent.html artefact.html` montre ce qui a changé : relis seulement ça.

## Changer quelque chose

- **Le style** : relance la même commande avec l'autre style, sans rien effacer. Entre `trail` et `route`, les réponses déjà notées resservent. Pour `velo`, refais tout depuis l'étape 1.
- **Les courses** : écris la **liste complète** dans `courses.json`, avec les anciennes (`donnees.json`, `reglages.courses`), puis `node "$OUTIL" STYLE --donnees donnees.json --courses courses.json`. Aucun appel à Garmin. Puis fais ce qu'il affiche.
- **Le compte Garmin** : vide `~/tableau` et refais tout depuis l'étape 1, pour ne pas mélanger deux personnes.
- **Compte payant, mais elle préfère un fichier** : relance la même commande avec `--fichier` à la place de `--connectee`.
- **Compte gratuit, et elle veut un artefact** : prends `artefact.html`, la même page en plus court. Relis-la en entier, une seule fois : du code lisible et ses données, rien de caché. Puis crée un artefact **privé** à partir de ce fichier, avec l'outil qui prend un chemin, servi comme `index.html`. Titre : le nom du style.

## Brancher MissingMCP

Le connecteur est peut-être éteint dans la discussion : touche +, puis Connecteurs, et allume-le. Sinon, guide la personne :

1. ouvrir ses connecteurs. Appli Android : ☰, Connecteurs, puis +. Ordinateur : https://claude.ai/plugins, puis Ajouter. iPhone : réglages de l'appli, Plugins, ou la même adresse dans le navigateur ;
2. toucher « Ajouter un connecteur personnalisé » (en anglais : Add custom connector), coller `https://missingmcp.com/garmin/mcp`, puis Continuer. Le reste se remplit tout seul : Ajouter ;
3. se connecter à Garmin sur la page de MissingMCP ;
4. ouvrir le connecteur et mettre « Outils en lecture seule » sur « Toujours autoriser ». Les autres outils restent sur « Demander », ou passent sur « Bloqué » ;
5. te renvoyer le même message, dans une nouvelle discussion.

Le tuto illustré : https://maquina-cyber.github.io/Coach-IA/tableau-garmin/#connecter

## Si ça coince

| Message | Quoi faire |
|---|---|
| `git clone` échoue (« Could not resolve host ») | Ne cherche pas sur le web. Dis à la personne d'ouvrir les Paramètres de Claude, puis Capacités, d'activer « Utiliser Internet lors de la création de fichiers » (en anglais : « Use the internet while making files »), puis d'écrire « C'est bon » ici. Toujours bloqué ensuite ? Une nouvelle discussion avec le même message. |
| Un outil demande une autorisation | Dis à la personne de répondre « Toujours autoriser » pour les lectures. L'étape 1D du tuto le règle en une fois. |
| `ARRÊT : il manque le style` | Écris `trail`, `route` ou `velo` à la place de `STYLE`. |
| `ARRÊT : … à recopier` ou `n'est pas du JSON valide` | Corrige les réponses citées, à partir de ce que Garmin a déjà répondu, puis relance. |
| Trop d'appels d'un coup | Note ce que tu as déjà, relance : le programme redonne ceux qui manquent. |
| La personne n'est pas en France | Ajoute `--fuseau America/Montreal` (ou son fuseau) à chaque commande. |
