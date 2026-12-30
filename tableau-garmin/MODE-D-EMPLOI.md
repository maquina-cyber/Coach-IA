# Mode d'emploi pour Claude

La personne veut son tableau de bord Garmin. Le dessin est déjà fait : tu ne dessines rien, tu remplis.
`tableau.js` te dit quoi lire, calcule tout et fabrique la page. Suis les étapes dans l'ordre.

## Règles

- Garmin en **lecture seule** : n'appelle aucun outil qui crée, modifie ou supprime.
- N'écris pas de HTML et ne change aucun fichier de ce dossier. N'ouvre pas `styles/` : ces fichiers sont gros et tu n'en as pas besoin.
- N'invente aucun chiffre. Ce que la montre ne donne pas, la page l'explique toute seule.
- Les données de la personne restent dans ton espace de travail et dans son artefact privé. Ne les envoie nulle part ailleurs.
- Parle peu : une phrase au début, une à la fin.

## 0. Le connecteur

Cherche les outils MissingMCP (`get_training_readiness`, `get_activities_by_date`…). S'ils manquent, arrête-toi. MissingMCP est peut-être éteint dans la discussion : touche +, puis Connecteurs, et allume-le. Sinon, guide la personne, sur ordinateur :
1. ouvrir https://claude.ai/plugins, cliquer sur Ajouter, puis Ajouter un connecteur personnalisé (en anglais : Add custom connector) ;
2. adresse : `https://missingmcp.com/garmin/mcp`, puis Continuer ; nom : `MissingMCP` ; connexion : OAuth ; puis Ajouter ;
3. se connecter à Garmin sur la page de MissingMCP ;
4. onglet Autorisations : outils en lecture seule sur « Toujours autoriser », tous les autres sur « Bloqué » ;
5. te renvoyer le même message, dans une nouvelle discussion.

Le tuto illustré : https://maquina-cyber.github.io/Coach-IA/tableau-garmin/#connecter

## 1. Préparer

```bash
mkdir -p ~/tableau && cd ~/tableau
OUTIL="<dossier du dépôt>/tableau-garmin/tableau.js"
```

Écris `courses.json` avec les courses données dans le message (liste vide `[]` s'il n'y en a pas) :

```json
[{"nom": "Semi des Ponts", "d": "2027-03-07", "km": 21.1, "dplus": 95, "but": 1}]
```

`d` : AAAA-MM-JJ. `dplus` : montée en mètres. `but` : 1 pour l'objectif principal. Ne mets que ce que la personne a donné.

Style : `trail` (Le Massif), `route` (La Ligne bleue) ou `velo` (Le Col).

## 2. Compte payant : la page connectée

```bash
node "$OUTIL" route --connectee --courses courses.json
```

Suis ce qu'il affiche : créer l'artefact à partir de `tableau.html`, puis déclarer le connecteur et le stockage. La page lira Garmin toute seule à chaque ouverture. Va à l'étape 4.

## 3. Compte gratuit : la page remplie

```bash
node "$OUTIL" route --courses courses.json
```

Il affiche les appels à faire, numérotés A1, A2… Pour chacun, appelle l'outil MissingMCP avec **exactement** ces arguments, puis note la réponse dans `reponses.json` :

```json
{"A1": {"la réponse courte": "telle quelle"}, "A3": "/chemin/du/fichier/enregistré", "A7": null}
```

- Si les outils acceptent `_save_result_to_file`, mets-le à `true` : tu donnes le chemin du fichier, sans rien recopier.
- Fais les appels par groupes. N'analyse pas les réponses, ne les commente pas.
- `null` : pas de donnée, erreur ou outil absent.

Relance la même commande. Il demande encore quelques appels (le détail des sorties), puis affiche `PAGE PRÊTE`. En général : trois passages, une trentaine d'appels.

Les longues réponses s'affichent en entier dans la conversation ? Repars avec `--leger` : moins d'appels, et des lignes courtes à recopier. Le programme donne le format.

## 4. Donner la page

- Crée un **artefact privé** à partir du fichier `tableau.html`, avec l'outil qui prend un chemin de fichier, servi comme `index.html`. Titre : le nom du style.
- N'affiche pas ce fichier et ne le recopie pas : il est gros et déjà complet.
- Tu n'as pas d'outil qui prend un fichier ? Envoie `tableau.html` à la personne : il s'ouvre dans n'importe quel navigateur, sans internet.

Termine par une phrase. Page remplie : « Pour la mettre à jour, dis-moi : mets à jour mon tableau. » Page connectée : « Ouvre-la sur ordinateur, clique sur Mettre mes données et autorise MissingMCP. »

## Mise à jour

Même discussion, dans `~/tableau` :

```bash
rm -f appels.json reponses.json
node "$OUTIL" route --base donnees.json
```

Il demande moins d'appels. Les courses sont gardées. Le message donne une nouvelle liste de courses ? Écris-la dans `courses.json`, comme à l'étape 1, et ajoute `--courses courses.json` à la commande. Remplace ensuite la page dans le **même** artefact. `donnees.json` n'existe plus ? Refais l'étape 3.

## Si ça coince

| Message | Quoi faire |
|---|---|
| `git clone` échoue | Demande à la personne d'activer l'accès à internet pour les fichiers : réglages de Claude, Capacités (en anglais : « Use the internet while making files »), puis une nouvelle discussion. |
| Un outil demande une autorisation | Dis à la personne de répondre « Toujours autoriser » pour les lectures. L'étape 1D du tuto le règle en une fois. |
| `ARRÊT : … JSON illisible` | Corrige la réponse citée dans `reponses.json`, puis relance. |
| Trop d'appels d'un coup | Attends une minute, reprends là où tu en étais : ce qui est déjà noté reste. |
| La personne n'est pas en France | Ajoute `--fuseau America/Montreal` (ou son fuseau). |
