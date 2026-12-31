# Mode d'emploi pour Claude

La personne veut son tableau de bord Garmin. Le dessin est déjà fait : tu ne dessines rien, tu remplis.
`tableau.js` te dit quoi lire, calcule tout et fabrique la page. Suis les étapes dans l'ordre.

## Règles

- Garmin en **lecture seule** : n'appelle aucun outil qui crée, modifie ou supprime.
- N'écris pas de HTML et ne change aucun fichier de ce dossier. N'ouvre pas `styles/` : ces fichiers sont gros et tu n'en as pas besoin.
- N'invente aucun chiffre. Ce que la montre ne donne pas, la page l'explique toute seule.
- Les données de la personne restent dans ton espace de travail, dans la discussion et dans son artefact privé. Ne les envoie nulle part ailleurs.
- Va droit au but : le compte gratuit a une limite courte. Pas de recherche sur le web, pas d'analyse, pas d'étape en plus.
- Parle peu : une phrase au début, une à la fin.

## 0. Le connecteur

Cherche les outils MissingMCP (`get_training_readiness`, `get_activities_by_date`…). S'ils manquent, arrête-toi. MissingMCP est peut-être éteint dans la discussion : touche +, puis Connecteurs, et allume-le. Sinon, guide la personne :

1. ouvrir ses connecteurs. Appli Android : ☰, Connecteurs, puis +. Ordinateur : https://claude.ai/plugins, puis Ajouter. iPhone : réglages de l'appli, Plugins, ou la même adresse dans le navigateur ;
2. toucher « Ajouter un connecteur personnalisé » (en anglais : Add custom connector), coller `https://missingmcp.com/garmin/mcp`, puis Continuer. Le nom et la connexion OAuth se remplissent tout seuls : Ajouter ;
3. se connecter à Garmin sur la page de MissingMCP ;
4. ouvrir le connecteur et mettre « Outils en lecture seule » sur « Toujours autoriser ». Les autres outils restent sur « Demander », ou passent sur « Bloqué » ;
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

## 2. La page connectée

Seulement si le message dit « fais la page connectée » : compte payant, sur ordinateur.

```bash
node "$OUTIL" route --connectee --courses courses.json
```

Suis ce qu'il affiche : créer l'artefact à partir de `tableau.html`, puis déclarer le connecteur et le stockage. La page lira Garmin toute seule à chaque ouverture. Va à l'étape 4.

## 3. La page remplie

Pour tous les autres : compte gratuit, ou téléphone.

```bash
node "$OUTIL" route --leger --courses courses.json
```

Les outils MissingMCP acceptent le paramètre `_save_result_to_file` ? Enlève `--leger` et mets ce paramètre à `true` à chaque appel : tu donnes le chemin du fichier, sans rien recopier. Sinon, garde `--leger` dans toutes les commandes.

Le programme affiche les appels à faire, numérotés A1, A2… Pour chacun, appelle l'outil MissingMCP avec **exactement** ces arguments, puis note la réponse dans `reponses.json` :

```json
{"A1": {"la réponse courte": "telle quelle"}, "A3": "/chemin/du/fichier/enregistré", "A7": null}
```

- Fais les appels par groupes, sans analyser ni commenter les réponses. Note chaque groupe dans `reponses.json` avant de passer au suivant.
- Longue réponse affichée dans la discussion : recopie-la en lignes courtes. Le programme donne le format.
- `null` : pas de donnée, erreur ou outil absent.

Relance la même commande. Il demande encore quelques appels (le détail des sorties), puis affiche `PAGE PRÊTE`. En général : deux ou trois passages, moins de trente appels.

## 4. Donner la page

Page remplie : envoie d'abord le fichier `tableau.html` à la personne, dans la discussion. C'est déjà sa page complète, elle s'ouvre tout de suite dans n'importe quel navigateur.

Ensuite, crée un **artefact privé** à partir du même fichier, avec l'outil qui prend un chemin de fichier, servi comme `index.html`. Titre : le nom du style.

- Relis le fichier avant, une seule fois et d'une traite : du code lisible et les données de la personne, rien de caché. Pas d'autre contrôle, le programme a déjà vérifié les données.
- Tu n'as pas d'outil qui prend un fichier ? Le fichier envoyé suffit. Ne recopie pas son contenu.

Termine par une phrase. Page remplie : « Pour la mettre à jour, dis-moi : mets à jour mon tableau. » Page connectée : « Ouvre-la sur ordinateur, clique sur Mettre mes données et autorise MissingMCP. »

## Reprendre après une limite

La personne revient et écrit « Continue ». Tout est resté dans `~/tableau`, et un relevé commencé reste valable six heures.

- `tableau.html` est là ? Va à l'étape 4.
- Sinon, relance la même commande : elle redonne seulement les appels qui manquent.

## Mise à jour

Même discussion, dans `~/tableau`. Ajoute `--leger` si tu l'avais la première fois :

```bash
rm -f appels.json reponses.json
node "$OUTIL" route --base donnees.json
```

Il demande moins d'appels. Les courses sont gardées. Le message donne une nouvelle liste de courses ? Écris-la dans `courses.json`, comme à l'étape 1, et ajoute `--courses courses.json` à la commande.

Envoie le nouveau fichier, puis remplace la page dans le **même** artefact. Tu as déjà relu l'ancienne page dans cette discussion ? `diff tableau.precedent.html tableau.html` montre tout ce qui a changé : relis seulement ça. `donnees.json` n'existe plus ? Refais l'étape 3.

## Si ça coince

| Message | Quoi faire |
|---|---|
| `git clone` échoue (« Could not resolve host ») | Ne cherche pas sur le web. Dis à la personne d'ouvrir les Paramètres de Claude, puis Capacités, d'activer « Utiliser Internet lors de la création de fichiers » (en anglais : « Use the internet while making files »), puis d'écrire « C'est bon » ici. Toujours bloqué ensuite ? Une nouvelle discussion avec le même message. |
| Un outil demande une autorisation | Dis à la personne de répondre « Toujours autoriser » pour les lectures. L'étape 1D du tuto le règle en une fois. |
| `ARRÊT : … JSON illisible` | Corrige la réponse citée dans `reponses.json`, puis relance. |
| Trop d'appels d'un coup | Attends une minute, reprends là où tu en étais : ce qui est déjà noté reste. |
| La personne n'est pas en France | Ajoute `--fuseau America/Montreal` (ou son fuseau). |
