# Mode d'emploi pour Claude

La personne veut son tableau de bord Garmin. Le dessin est déjà fait : tu ne dessines rien, tu remplis.
`tableau.js` te dit quoi lire, calcule tout et fabrique la page. Suis les étapes dans l'ordre.

## Règles

- Garmin en **lecture seule** : n'appelle aucun outil qui crée, modifie ou supprime.
- N'écris pas de HTML et ne change aucun fichier de ce dossier. N'ouvre pas `styles/` : ces fichiers sont gros et tu n'en as pas besoin.
- N'invente aucun chiffre. Ce que la montre ne donne pas, la page l'explique toute seule.
- Les données de la personne restent ici : ton espace de travail, la discussion, et son artefact privé si elle en veut un. Ne les envoie nulle part ailleurs.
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
[{"nom": "Marathon de Paris", "d": "2027-04-04", "km": 42.2, "dplus": 245, "but": 1}]
```

`d` : AAAA-MM-JJ. `dplus` : montée en mètres. `but` : 1 pour l'objectif principal. Ne mets que ce que la personne a donné.

Dans toutes les commandes qui suivent, remplace `STYLE` par **le style écrit dans le message** : `trail` (Le Massif), `route` (La Ligne bleue) ou `velo` (Le Col). Le programme rappelle le style choisi : vérifie que c'est bien celui du message.

## 2. La page connectée

Seulement si le message dit « fais la page connectée » : compte payant, sur ordinateur.

```bash
node "$OUTIL" STYLE --connectee --courses courses.json
```

Suis ce qu'il affiche : créer l'artefact à partir de `tableau.html`, puis déclarer le connecteur et le stockage. La page lira Garmin toute seule à chaque ouverture. Va à l'étape 4.

## 3. La page remplie

Pour tous les autres : compte gratuit, ou téléphone.

```bash
node "$OUTIL" STYLE --leger --courses courses.json
```

Les outils MissingMCP acceptent le paramètre `_save_result_to_file` ? Enlève `--leger` et mets ce paramètre à `true` à chaque appel : tu donnes le chemin du fichier, sans rien recopier. Sinon, garde `--leger` dans toutes les commandes.

Le programme affiche les appels à faire, numérotés A1, A2… Pour chacun, appelle l'outil MissingMCP avec **exactement** ces arguments, puis note la réponse dans `reponses.json` :

```json
{"A1": [61, 82], "A3": "/chemin/du/fichier/enregistré", "A7": null}
```

- Fais les appels par groupes, sans analyser ni commenter les réponses. Note chaque groupe dans `reponses.json` avant de passer au suivant.
- Avec `--leger`, le programme donne pour chaque outil la forme à écrire. Suis-la à la lettre : seulement ces valeurs, dans cet ordre, sans rien inventer. Une valeur absente s'écrit `null`.
- `null` à la place de la réponse : pas de donnée, erreur ou outil absent.

Relance la même commande. Il demande encore quelques appels (le détail des sorties et des séances), puis affiche `PAGE PRÊTE`. En général : deux ou trois passages, environ quarante appels courts.

## 4. Donner la page

**Page remplie** : envoie le fichier `Tableau de bord.html` à la personne, dans la discussion. Garde ce nom, avec ses espaces : c'est celui qu'elle voit. C'est sa page complète. Elle le touche, il s'ouvre, sur téléphone comme sur ordinateur. C'est fini : ne le relis pas, ne recopie pas son contenu, ne crée rien d'autre.

Termine par : « Touche le fichier pour ouvrir ta page. Pour la mettre à jour, dis-moi : mets à jour mon tableau. »

**La personne demande un artefact ?** Prends `artefact.html` : la même page, plus courte. Relis-la d'abord en entier, une seule fois : du code lisible et ses données, rien de caché. Puis crée un artefact **privé** à partir de ce fichier, avec l'outil qui prend un chemin, servi comme `index.html`. Titre : le nom du style.

**Page connectée** : crée l'artefact privé et déclare ses droits, comme le programme l'indique. Relis le fichier avant, une seule fois. Termine par : « Ouvre-la sur ordinateur, clique sur Mettre mes données et autorise MissingMCP. »

## Reprendre après une limite

La personne revient et écrit « Continue ». Tout est resté dans `~/tableau`, et un relevé commencé reste valable six heures.

- `Tableau de bord.html` est là ? Envoie-le, c'est fini.
- Sinon, relance la même commande : elle redonne seulement les appels qui manquent.

## Mise à jour

Même discussion, dans `~/tableau`. Ajoute `--leger` si tu l'avais la première fois :

```bash
rm -f appels.json reponses.json
node "$OUTIL" STYLE --base donnees.json
```

Il demande moins d'appels. Les courses sont gardées. Le message donne une nouvelle liste de courses ? Écris-la dans `courses.json`, comme à l'étape 1, et ajoute `--courses courses.json` à la commande.

Envoie le nouveau fichier. C'est fini, sauf si la personne a déjà un artefact : remplace alors sa page par `artefact.html`, dans le **même** artefact. Tu as relu l'ancienne page dans cette discussion ? `diff artefact.precedent.html artefact.html` montre tout ce qui a changé : relis seulement ça.

`donnees.json` n'existe plus ? Refais l'étape 3.

## Changer de style

La personne veut un autre style, ou tu t'es trompé ? Relance la **même commande** avec l'autre style, sans rien effacer : entre `trail` et `route`, les réponses déjà notées resservent pendant six heures. Plus tard, fais une mise à jour avec l'autre style. Pour passer à `velo`, ou en revenir, refais l'étape 3.

## Changer les courses

La personne ajoute, corrige ou retire une course ? Écris la **liste complète** dans `courses.json`, avec les anciennes (elles sont dans `donnees.json`, `reglages.courses`), puis :

```bash
node "$OUTIL" STYLE --donnees donnees.json --courses courses.json
```

Aucun appel à Garmin. Envoie le nouveau fichier.

## Si ça coince

| Message | Quoi faire |
|---|---|
| `git clone` échoue (« Could not resolve host ») | Ne cherche pas sur le web. Dis à la personne d'ouvrir les Paramètres de Claude, puis Capacités, d'activer « Utiliser Internet lors de la création de fichiers » (en anglais : « Use the internet while making files »), puis d'écrire « C'est bon » ici. Toujours bloqué ensuite ? Une nouvelle discussion avec le même message. |
| Un outil demande une autorisation | Dis à la personne de répondre « Toujours autoriser » pour les lectures. L'étape 1D du tuto le règle en une fois. |
| `ARRÊT : il manque le style` | Tu as laissé le mot `STYLE` dans la commande : écris à la place `trail`, `route` ou `velo`, celui du message. |
| `ARRÊT : … à recopier de nouveau` ou `JSON illisible` | Corrige les réponses citées dans `reponses.json`, à partir de ce que Garmin a déjà répondu, puis relance. |
| Trop d'appels d'un coup | Attends une minute, reprends là où tu en étais : ce qui est déjà noté reste. |
| La personne n'est pas en France | Ajoute `--fuseau America/Montreal` (ou son fuseau). |
