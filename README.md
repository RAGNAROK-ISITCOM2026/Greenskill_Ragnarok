# GreenSkill Analyser — le restaurateur de code (défi GreenSkill)

**La Nuit de l'Info 2026 · Défi GreenSkill (Salvia Développement) · Équipe RAGNAROK**

Une skill d'IA pour Claude Code qui **détecte et corrige** les structures de code qui surconsomment des ressources : requêtes SQL, appels réseau, CPU, mémoire.

## L'idée : soigner le code comme une œuvre de musée

Un restaurateur de musée ne repeint pas un tableau entier. Il **examine**, **documente**, **intervient le moins possible** et **prouve** que son geste est utile. La skill suit la même règle :

> Une correction sans mesure n'est pas validée.

## Comment ça marche (7 étapes)

1. **Repérage sans IA** : `sentinelle.py` scanne le code en moins d'une seconde (0,15 à 0,4 s mesurés sur nos projets), sans consommer d'IA.
2. **Diagnostic** : pour chaque alerte, l'IA donne le fichier:ligne, une fiche, une confiance (`certain` ou `probable`) et une décision (`corriger` ou `ne pas corriger`), avec une phrase simple.
3. **Correction minimale** : l'IA montre un diff avant/après. **Rien n'est modifié sans l'accord du développeur.**
4. **Preuve mesurée** : temps, nombre de requêtes SQL ou réseau. Sinon, elle écrit « non mesuré » et ne revendique aucun gain.
5. **Constat d'état et ticket** : les résultats vont dans `constat.md`, avec un **ticket** par correction : tokens dépensés, gain mesuré, et à partir de combien d'exécutions la correction rembourse l'énergie de l'IA.
6. **Enrichir la collection** : l'IA propose une nouvelle fiche si elle trouve un gaspillage inconnu.
7. **Le gardien** : l'IA propose d'installer un hook git qui bloque, à 0 token, tout **nouveau** gaspillage « certain » à chaque commit. Les problèmes corrigés ne reviennent pas.

### Le ticket de chaque correction (`ticket.py`)
```
python .claude/skills/greenskill-analyser/ticket.py --cas "microblog /explore" --session "Réduis la consommation de la route explore" --gain "32 → 7 requêtes SQL" --ms-avant 22.3 --ms-apres 11.7 --par-jour 1000
```
```
│ Coût IA        : 70 206 tokens, 17 appels, 1,04 $        │
│ Énergie IA     : ≈ 5,1 à 42,5 Wh (hypothèses)            │
│ Gain mesuré    : 32 → 7 requêtes SQL                     │
│ Temps          : 22,3 → 11,7 ms par exécution            │
│ Rentable après : 87 000 à 722 000 exécutions (à          │
│                  1 000/jour : 3 mois à 2,0 ans)          │
```
Même formule et mêmes hypothèses sourcées que `BILAN.md` (section 5). Sans temps **mesuré**, il écrit « seuil non calculé » au lieu d'inventer une rentabilité. `--session` lit les tokens dans le journal de Claude Code (via `cout_tokens.py`).

### Le gardien (`gardien.py`)
```
python .claude/skills/greenskill-analyser/gardien.py --installer
```
À chaque `git commit`, il compare chaque fichier modifié avant/après avec `sentinelle.py`. Un **nouveau** constat « certain » bloque le commit et indique la fiche à lire ; un « probable » donne un simple avertissement ; le code ancien ne bloque jamais. Testé dans un dépôt de test : code ancien accepté, `useEffect` sans dépendances bloqué puis accepté une fois corrigé, concaténation « probable » acceptée avec avertissement, `fetch` en boucle bloqué, `--no-verify` pour passer outre.

**Pourquoi un détecteur sans IA ?** C'est notre choix d'éco-conception, il n'est pas demandé par le défi. Le tri rapide est gratuit, et l'IA ne réfléchit que sur ce qui a été signalé.

## Les 11 fiches (`fiches.md`)

| Fiche | Gaspillage | Langage |
|---|---|---|
| SQL-BOUCLE | Une requête SQL par élément (problème « N+1 ») | Python |
| ORM-PARESSEUX | Requête SQL cachée par l'ORM dans une boucle, souvent dans le gabarit HTML (trouvée sur le projet open source microblog) | Python, C# |
| CHARGEMENT-EXCESSIF | Collections entières chargées pour une réponse oui/non (proposée par le skill sur un projet open source C#) | C#, Python |
| RESEAU-BOUCLE | Un appel réseau par élément | Python, JS/TS, C# |
| MODELE-PAR-REQUETE | Modèle d'IA rechargé à chaque requête | Python |
| CONCAT-BOUCLE | Chaîne construite avec `+=` dans une boucle | Python, C# |
| DOM-BOUCLE | `innerHTML +=` dans une boucle | JS/TS |
| GRAPHIQUE-RECREE | `new Chart(...)` à chaque rafraîchissement | JS/TS |
| RAFRAICHISSEMENT-TROP-FREQUENT | `setInterval` de moins de 5 s | JS/TS |
| CONNEXION-NON-REUTILISEE | Nouvelle connexion HTTP à chaque appel (`requests` sans `Session`, `new HttpClient()`) | Python, C# |
| REACT-EFFET | `useEffect` sans tableau de dépendances qui appelle le réseau, ou `setInterval` sans `clearInterval` | React (JS/TS) |

Chaque fiche contient une section **« Quand NE PAS corriger »**, pour éviter les corrections inutiles.

## Installer

Copier le dossier `.claude/skills/greenskill-analyser/` dans le dossier `.claude/skills/` du projet à analyser. Il faut Python 3.10 ou plus.

## Utiliser

**Avec l'IA** (Claude Code) :
```
/greenskill-analyser <dossier>
```
ou simplement : « Réduis la consommation de la fonction X dans le fichier Y » (ou d'un dossier, ou d'un code collé). La skill se déclenche toute seule.

**Sans IA** (détection seule) :
```
python .claude/skills/greenskill-analyser/sentinelle.py <dossier>
python .claude/skills/greenskill-analyser/sentinelle.py pieges --score
python .claude/skills/greenskill-analyser/sentinelle.py <dossier> --json rapport.json
python .claude/skills/greenskill-analyser/bench_avant_apres.py
python .claude/skills/greenskill-analyser/bench_reseau_modele.py
python .claude/skills/greenskill-analyser/ticket.py --help
python .claude/skills/greenskill-analyser/gardien.py --installer
```

## Interface web : le Musée des 11 salles (`interface/`)

Interface Angular 22, **sans serveur, sans API, sans appel à l'IA**. Elle n'analyse pas le code elle-même : elle affiche le rapport de `sentinelle.py` (un seul détecteur, celui qui est testé à 18/18), allume une salle par fiche détectée, et prépare un prompt à coller dans Claude Code (« Réduis la consommation de … » + constats + méthode du skill : décider, demander l'accord, mesurer). Détails, lancement et tests : [`interface/README.md`](interface/README.md).
```
cd interface
npm ci
npx ng serve
```
Vérifié dans un navigateur le 4 décembre : 21 constats, 9 salles sur 11 allumées avec le rapport des pièges, copie du prompt, rapport invalide refusé ; 6 tests automatiques passent. `sentinelle.py` ne trouve **aucun** gaspillage dans le code de l'interface.

Produire un rapport :
```
python .claude/skills/greenskill-analyser/sentinelle.py <dossier-du-projet> --json rapport.json
```
Puis charger `rapport.json` dans l'interface. Le fichier est écrit en UTF-8 par sentinelle lui-même (ne pas utiliser `> rapport.json` sous PowerShell : il écrit en UTF-16).
Format :
```json
{
  "outil": "sentinelle.py (GreenSkill, sans IA, 0 token)",
  "dossier": "projet", "date": "2026-12-03T21:00:18", "duree_s": 0.3,
  "fichiers_lus": 42, "fichiers_illisibles": [],
  "constats": [
    {"fichier": "src/components/Galerie.tsx", "ligne": 19, "fiche": "RESEAU-BOUCLE",
     "confiance": "certain", "message": "fetch() dans un .map/.forEach en flèche (une requête par élément)"}
  ]
}
```
`fichier` est relatif au dossier analysé ; `fiche` est l'un des 11 identifiants de `fiches.md` (une fiche inconnue est acceptée par l'interface : le constat s'affiche, sans allumer de salle) ; `confiance` vaut `certain` ou `probable`.

**Publier le rapport avec le site** (le jury le voit sans rien lancer) : écrire le rapport directement dans le dossier `public/` de l'interface Angular, puis reconstruire le site (`npx ng build`). À refaire chaque fois que le code analysé change.
```
python .claude/skills/greenskill-analyser/sentinelle.py <dossier-du-projet> --json interface/public/rapport.json
```
**Fichiers de test pour l'interface** (`livraison/`) :
- `rapport-exemple.json` : vrai rapport de `pieges/` (21 constats, Python, JS, TypeScript/React, C#) ;
- `rapport-invalide.json` : mal formé (ligne non numérique, fiche inconnue, champs manquants) → l'interface affiche « Rapport invalide : … » avec la raison et garde le rapport précédent (vérifié) ;
- `rapport-test-securite.json` : bien formé, mais du HTML et un `<script>` dans les textes → ils doivent s'afficher comme du texte, sans rien exécuter.
Dossiers ignorés : `.git`, `node_modules`, `venv`/`.venv*`, `bin`, `obj`, `__pycache__`, et le code généré `dist`, `build`, `out`, `.next`, `.nuxt`, `.angular`, `coverage` ; fichiers `*.min.js`, `*.d.ts`, `*.map`.

- `rapport-microblog.json` (2 constats, salle « Château ORM ») et `rapport-aspnetcore.json` (3 constats, salles « Bibliothèque Surchargée » et « Labyrinthe Réseau ») : rapports de **vrais projets open source**, à charger avec le bouton pour la démo (vérifiés dans l'interface). Dans le projet C#, l'alerte `ApiTests.cs:143` est dans un test : à ne pas corriger.

**Limite à connaître** : relancer `sentinelle.py` sur un code corrigé ne fait pas toujours disparaître l'alerte. Sur microblog corrigé, `_post.html:4` reste signalé (« probable ») : la correction (`joinedload`) est dans la route, et le détecteur ne sait pas qu'une relation est déjà chargée. La preuve d'une correction, c'est la **mesure** (32 → 7 requêtes), pas le JSON.

## Sujet national : tout préparer en une commande (`national.ps1`)

```
powershell -ExecutionPolicy Bypass -File national.ps1 -Source "C:\cheminerspp-nationale" -Ouvrir
```
1. copie le code dans `sujet_national/` (original, jamais modifié) et `sujet_national-corrige/` (pour les corrections), sans `node_modules`, `.git`, `dist`, `build` ; ne réécrase jamais une copie existante ;
2. lance `sentinelle.py` → `livraison/rapport-national-avant.json` et `interface/public/rapport.json` ;
3. affiche le résumé par fiche, les 3 fichiers les plus touchés et la phrase à taper dans Claude Code (« Réduis la consommation de sujet_national-corrige/… ») ;
4. reconstruit l'interface et, avec `-Ouvrir`, l'ouvre dans le navigateur.

Testé le 4 décembre sur une fausse application (9 constats), puis sur le sujet national Chronicle Archive : 2 constats en 0,65 s ; `MuseumExperience.tsx:188` corrigé dans `sujet_national-corrige/` (compte à rebours : **352 → 90 rendus** par chasse de 90 s, reproduction `node mesures/bench_national_chasse.mjs 90`), `App.tsx:46` laissé volontairement (animation de 1,5 s). Détails : `constat.md`.

## Mesurer sur une vraie app FastAPI

Copier `mesure_fastapi.py` à côté de `main.py`, puis :
```python
from mesure_fastapi import MesureMiddleware, compter_sql
app.add_middleware(MesureMiddleware)
compter_sql(conn)   # pour chaque connexion sqlite3
```
Chaque réponse porte alors `X-Temps-ms` et `X-Requetes-SQL` (visibles dans l'onglet Réseau du navigateur, F12), et la console affiche une ligne par requête.

## Bilan open source : coût en tokens vs gain

Voir **[`BILAN.md`](BILAN.md)** : le skill testé à l'aveugle sur 3 projets open source (microblog, aspnetcore-realworld, flask-realworld). Exemple : microblog `/explore` passe de **32 à 7 requêtes SQL** par page (22 → 12 ms) pour ~70 000 tokens dépensés une fois (1,04 $ au tarif de l'API), avec le seuil de rentabilité calculé (hypothèses sourcées).

## Relancer les preuves

**Navigateur** : `python -m http.server 8765` à la racine, puis ouvrir `http://localhost:8765/mesures/demo_navigateur/avant.html` (puis `apres.html`), attendre 10 s et taper `greenskill.rapport()` dans la console (F12).

Depuis la racine du dossier (là où se trouve ce README) :

**Musée** (`atelier/musee_api.py`, corrigé par le skill) : le code importe `fastapi` et `requests` (testé avec fastapi 0.162.5, requests 2.34.2).
```
python -m pip install fastapi requests
python mesures/bench_musee_api.py
```
Ne pas lancer avec `python -I` si FastAPI est installé dans le dossier utilisateur (`-I` le masque).

**microblog** (open source, MIT) : il faut Flask et SQLAlchemy, dans un environnement séparé.
```
python -m venv open_source/.venv-microblog
open_source/.venv-microblog/Scripts/python -m pip install -r mesures/requirements-microblog.txt
open_source/.venv-microblog/Scripts/python mesures/bench_microblog_n1.py
```
Sous Linux/macOS, remplacer `Scripts/python` par `bin/python`. Le `pip install` télécharge environ 40 paquets depuis PyPI (versions exactes, testées avec Python 3.10).
`open_source/microblog/` est l'original (commit a975ef6) ; `open_source/microblog-corrige/` est la copie corrigée (seul `app/main/routes.py` change). Les deux gardent leur `LICENSE` d'origine (MIT, Miguel Grinberg).

## Résultats mesurés

Conditions : Python 3.10, Windows, SQLite en mémoire, données factices. Détails dans `constat.md`.

| Mesure | Avant | Après |
|---|---|---|
| SQL-BOUCLE, 2 000 œuvres | 2 001 requêtes | **1 requête** (résultat identique, vérifié par `assert`) |
| CONCAT-BOUCLE, 200 000 éléments | ~1 200 ms | **~40–85 ms** |
| RESEAU-BOUCLE, 50 œuvres (serveur local) | 50 connexions, 669–748 ms | `Session` : **1 connexion**, 92–111 ms · appel groupé : **1 requête**, 4,5–21 ms |
| CONCAT-BOUCLE **C#**, 50 000 éléments (.NET 8) | `+=` : 12–17 **s** | `StringBuilder` : **0,6–17 ms** |
| MODELE-PAR-REQUETE, 20 visiteurs (modèle ~8 Mo) | 20 chargements, 116–126 ms | **1 chargement**, 27–33 ms |
| CHARGEMENT-EXCESSIF **C#**, reproduction .NET 8 de `ProfileReader.cs` (200 abonnements × 500 abonnés) | 1 requête, **100 001** lectures de ligne, 158–186 ms | 2 requêtes `AnyAsync`, **4** lectures, 0,12–0,16 ms (résultat identique, 6 cas) |
| REACT-EFFET, démo React 19 (10 s, `mesures/demo_react/`) | 11 `fetch`, 3 minuteries actives, 19 rendus | **3 `fetch`**, **1 minuterie**, **11 rendus** (affichage identique) |

**Leçon 1 :** pour le SQL, le temps ne gagne qu'environ 10 % car la base est en mémoire. Le bon indicateur ici, c'est le **nombre de requêtes**.

**Leçon 2 :** pour 5 éléments, `join` est **plus lent** que `+=`. La skill décide donc « ne pas corriger » sur les petites listes.

**React** (`mesures/demo_react/`) : `python -m http.server 8765` à la racine, ouvrir `http://localhost:8765/mesures/demo_react/avant.html` (puis `apres.html`), attendre 10 s, `greenskill.rapport()`. Pour recompiler : `cd mesures/demo_react`, `npm ci`, `npm run build`.

**C#** (`ProfileReader.cs`, reproduction) : `cd mesures/bench_profile_cs` puis `dotnet run -c Release` (.NET 8).

**Navigateur** (`mesure_navigateur.js`, page de démo `mesures/demo_navigateur/`, même scénario de 10 s, même galerie affichée) : requêtes `fetch` **30 → 4**, octets reçus 13 400 → 710, graphiques créés **10 → 1**, modifications du DOM 41 → 22 (dont ~20 dues au chargement de la page, dans les deux cas). Corrections écrites à la main pour tester l'outil, pas par le skill.

## Tests

- **Détecteur** (`--score` sur `pieges/`) : **18 pièges sur 18** trouvés (Python, JS, TypeScript/React, C#), 0 fausse alerte inattendue sur ces fichiers (écrits par nous ; sur microblog, 1 faux positif connu). Leurre `galerie.tsx:29` (2 salles fixes) signalé : l'IA doit dire « ne pas corriger ». Leurres : `galerie.js:24` signalé à tort en « certain » ; le leurre C# (`int total += v`) n'est pas signalé.
- **Skill IA, test vraiment à l'aveugle** (fait avant l'ajout du C# et de CONNEXION-NON-REUTILISEE) (`test_aveugle/` : mêmes fichiers sans les réponses ; `constat.md`, `HANDOFF.md` et `pieges/` hors de portée) : **5/5**. Elle a lancé le détecteur, classé les 10 alertes, mis les 2 leurres en « ne pas corriger », demandé avant de modifier et mesuré ou écrit « non mesuré ». En plus, elle a trouvé seule un appel `requests` sans `Session`, un risque XSS et 2 bugs.

## Contenu du dossier

| Fichier | Rôle |
|---|---|
| `.claude/skills/greenskill-analyser/SKILL.md` | La méthode suivie par l'IA |
| `.claude/skills/greenskill-analyser/fiches.md` | Les 11 fiches |
| `.claude/skills/greenskill-analyser/sentinelle.py` | Détecteur sans IA |
| `.claude/skills/greenskill-analyser/bench_avant_apres.py` | Mesure avant/après (SQL, concaténation) |
| `.claude/skills/greenskill-analyser/bench_reseau_modele.py` | Mesure avant/après (réseau, modèle) |
| `.claude/skills/greenskill-analyser/mesure_navigateur.js` | Compteurs dans le navigateur (React, Angular, JS) : requêtes, minuteries, DOM, graphiques, rendus React |
| `.claude/skills/greenskill-analyser/mesure_fastapi.py` | Middleware : temps et nombre de requêtes SQL pour chaque requête d'une app FastAPI |
| `mesures/demo_middleware.py` | Démo du middleware sur une route avant/après |
| `mesures/bench_concat_cs/` | Mesure C# `+=` contre `StringBuilder` (`dotnet run -c Release`) |
| `mesures/bench_profile_cs/` | Reproduction .NET 8 de `ProfileReader.cs` : lignes lues avant/après (`dotnet run -c Release`) |
| `mesures/demo_react/` | Démo React avant/après de REACT-EFFET (`avant.html`, `apres.html` ; bundles compilés `*.min.js`), mesurée avec `mesure_navigateur.js` |
| `pieges/` | Code de test avec réponses (pour `--score`) |
| `test_aveugle/` | Même code sans les réponses |
| `atelier/` | Copie de `test_aveugle/` ; `musee_api.py` corrigé par le skill |
| `interface/` | Interface web Angular (Musée des 11 salles) : affiche le rapport de `sentinelle.py`, copie le prompt |
| `mesures/bench_musee_api.py` | Preuve avant/après de la correction de `atelier/musee_api.py` |
| `open_source/microblog/`, `open_source/microblog-corrige/` | Projet open source analysé : original et copie corrigée |
| `mesures/bench_microblog_n1.py`, `mesures/requirements-microblog.txt` | Preuve avant/après sur microblog `/explore`, et ses dépendances |
| `mesures/cout_tokens.py` | Coût en tokens d'une session Claude Code (copie dans le skill : `cout_tokens.py`) |
| `.claude/skills/greenskill-analyser/ticket.py` | Ticket d'une correction : tokens, gain mesuré, seuil de rentabilité |
| `.claude/skills/greenskill-analyser/gardien.py` | Hook git : bloque les nouveaux gaspillages « certain » à chaque commit (0 token) |
| `constat.md` | Rapport avec les mesures |
| `BILAN.md` | Restitution : coût en tokens vs gain mesuré |
| `DEMO.md` | Script de démo de 2 minutes |

## Limites

- C# : 4 règles (concaténation, appel HTTP en boucle, `new HttpClient`, `.Include()` d'une collection seulement testée ou comptée) ; Python et JavaScript sont mieux couverts. Pas encore de règle pour une requête SQL en boucle en C#.
- Requêtes cachées par un ORM : le détecteur ne les voit que dans les gabarits Jinja/Django (`objet.relation.champ` dans un `{% for %}`) et dans les `.Include()` d'Entity Framework. Ailleurs (ex. `post.author` lu dans une boucle Python), c'est l'IA qui doit les trouver. Faux positif connu : `field.widget` (microblog).
- Langages couverts par le détecteur : Python, JavaScript, TypeScript et React (`.ts`, `.tsx`, `.jsx`, mêmes règles que le JS), C#, gabarits HTML. Les autres (Java, PHP…) sont analysés par l'IA seule.
- JS/TS : `ids.map(id => fetch(...))` (flèche sans accolades) est repéré s'il tient sur **une** ligne ; écrit sur plusieurs lignes, il ne l'est pas encore.
- Le détecteur JS suit les accolades `{ }`, il peut se tromper sur du code inhabituel. L'IA vérifie derrière.
- Les mesures sont faites sur des données factices, pas en production.

## Licence

MIT, voir `LICENSE`.
