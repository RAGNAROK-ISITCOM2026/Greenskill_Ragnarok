<div align="center">

<img src="docs/assets/banner.svg" alt="GreenSkill Analyser : le restaurateur de code" width="100%"/>

<br/>

[![Licence MIT](https://img.shields.io/badge/licence-MIT-3fd8b0?style=for-the-badge)](LICENSE)
[![Python 3.10+](https://img.shields.io/badge/python-3.10%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)](#installer)
[![Angular 22](https://img.shields.io/badge/angular-22-DD0031?style=for-the-badge&logo=angular&logoColor=white)](interface/README.md)
[![.NET 8](https://img.shields.io/badge/.NET-8-512BD4?style=for-the-badge&logo=dotnet&logoColor=white)](mesures/bench_profile_cs)
[![Détecteur 18/18](https://img.shields.io/badge/d%C3%A9tecteur-18%2F18%20pi%C3%A8ges-00a888?style=for-the-badge)](#-tests)

**La Nuit de l'Info 2026 · Défi GreenSkill (Salvia Développement) · Équipe RAGNAROK**

[Méthode](#-la-méthode) · [Résultats](#-résultats-mesurés) · [Interface](#-interface--le-musée-des-11-salles) · [Installer](#installer) · [Bilan tokens vs gain](BILAN.md) · [Démo 2 min](DEMO.md)

</div>

---

## En bref

**GreenSkill Analyser** est une skill pour Claude Code qui **détecte et corrige** le code qui gaspille des ressources (requêtes SQL, appels réseau, CPU, mémoire, rendus React), puis **mesure** le gain. Un restaurateur de musée ne repeint pas tout le tableau : il examine, documente, intervient le moins possible et prouve que son geste est utile. La skill suit la même règle.

> **Une correction sans mesure n'est pas validée.**

<table>
<tr>
<td align="center" width="25%"><h3>−99,95 %</h3>requêtes SQL<br/><sub>2 001 → 1 (SQL-BOUCLE)</sub></td>
<td align="center" width="25%"><h3>≥ ×700</h3>plus rapide<br/><sub>C# <code>+=</code> → <code>StringBuilder</code></sub></td>
<td align="center" width="25%"><h3>32 → 7</h3>requêtes SQL par page<br/><sub>microblog <code>/explore</code>, projet open source</sub></td>
<td align="center" width="25%"><h3>0 token</h3>pour détecter<br/><sub><code>sentinelle.py</code> en moins d'une seconde</sub></td>
</tr>
</table>

---

## 🧭 La méthode

<img src="docs/assets/pipeline.svg" alt="Les 7 étapes : repérage, diagnostic, correction, preuve, constat, collection, gardien" width="100%"/>

1. **Repérage sans IA** : `sentinelle.py` scanne le code en moins d'une seconde (0,15 à 0,4 s mesurés sur nos projets), sans consommer d'IA.
2. **Diagnostic** : pour chaque alerte, l'IA donne le `fichier:ligne`, une fiche, une confiance (`certain` ou `probable`) et une décision (`corriger` ou `ne pas corriger`).
3. **Correction minimale** : un diff avant/après. **Rien n'est modifié sans l'accord du développeur.**
4. **Preuve mesurée** : temps, nombre de requêtes SQL ou réseau. Sinon, elle écrit « non mesuré » et ne revendique aucun gain.
5. **Constat et ticket** : les résultats vont dans `constat.md`, avec un ticket par correction (tokens dépensés, gain mesuré, seuil de rentabilité).
6. **Enrichir la collection** : l'IA propose une nouvelle fiche si elle trouve un gaspillage inconnu.
7. **Le gardien** : un hook git qui bloque, à 0 token, tout **nouveau** gaspillage « certain » à chaque commit.

> **Pourquoi un détecteur sans IA ?** C'est notre choix d'éco-conception, il n'est pas demandé par le défi. Le tri rapide est gratuit, et l'IA ne réfléchit que sur ce qui a été signalé.

### Architecture

```mermaid
flowchart LR
    A[📁 Code du projet] -->|0 token| B(sentinelle.py)
    B --> C[(rapport.json)]
    C --> D[🏛️ Interface Angular<br/>Musée des 11 salles]
    D -->|prompt prêt à coller| E{{Claude Code<br/>skill greenskill-analyser}}
    C --> E
    E -->|diff + accord du dev| F[✅ Code corrigé]
    F --> G[📏 Mesure avant / après]
    G --> H[📄 constat.md + ticket.py]
    F --> I[🛡️ gardien.py<br/>hook git, 0 token]
    I -.->|bloque les nouveaux gaspillages| A

    classDef free fill:#0f2a24,stroke:#00a888,color:#e6edf3
    classDef ai fill:#211c3d,stroke:#9887ef,color:#e6edf3
    class B,I,D free
    class E ai
```

---

## 📊 Résultats mesurés

<img src="docs/assets/chart-ressources.svg" alt="Graphique : ressources consommées avant et après correction" width="100%"/>

<img src="docs/assets/chart-temps.svg" alt="Graphique : temps d'exécution avant et après correction, échelle logarithmique" width="100%"/>

<details>
<summary><b>Tableau détaillé des mesures</b></summary>

<br/>

Conditions : Python 3.10, Windows, SQLite en mémoire, données factices. Détails dans [`constat.md`](constat.md).

| Mesure | Avant | Après |
|---|---|---|
| SQL-BOUCLE, 2 000 œuvres | 2 001 requêtes | **1 requête** (résultat identique, vérifié par `assert`) |
| CONCAT-BOUCLE, 200 000 éléments | ~1 200 ms | **~40–85 ms** |
| RESEAU-BOUCLE, 50 œuvres (serveur local) | 50 connexions, 669–748 ms | `Session` : **1 connexion**, 92–111 ms · appel groupé : **1 requête**, 4,5–21 ms |
| CONCAT-BOUCLE **C#**, 50 000 éléments (.NET 8) | `+=` : 12–17 **s** | `StringBuilder` : **0,6–17 ms** |
| MODELE-PAR-REQUETE, 20 visiteurs (modèle ~8 Mo) | 20 chargements, 116–126 ms | **1 chargement**, 27–33 ms |
| CHARGEMENT-EXCESSIF **C#**, reproduction .NET 8 de `ProfileReader.cs` (200 abonnements × 500 abonnés) | 1 requête, **100 001** lectures de ligne, 158–186 ms | 2 requêtes `AnyAsync`, **4** lectures, 0,12–0,16 ms (résultat identique, 6 cas) |
| REACT-EFFET, démo React 19 (10 s, `mesures/demo_react/`) | 11 `fetch`, 3 minuteries actives, 19 rendus | **3 `fetch`**, **1 minuterie**, **11 rendus** (affichage identique) |
| microblog `/explore` (open source) | 32 requêtes SQL, 22,3 ms | **7 requêtes SQL**, 11,7 ms |
| Sujet national Chronicle Archive, `MuseumExperience.tsx:188` | 352 rendus par chasse de 90 s | **90 rendus** |

**Navigateur** (`mesure_navigateur.js`, page de démo `mesures/demo_navigateur/`, même scénario de 10 s) : requêtes `fetch` **30 → 4**, octets reçus 13 400 → 710, graphiques créés **10 → 1**, modifications du DOM 41 → 22 (dont ~20 dues au chargement de la page, dans les deux cas). Corrections écrites à la main pour tester l'outil, pas par le skill.

</details>

**Leçon 1 :** pour le SQL, le temps ne gagne qu'environ 10 % car la base est en mémoire. Le bon indicateur ici, c'est le **nombre de requêtes**.
**Leçon 2 :** pour 5 éléments, `join` est **plus lent** que `+=`. La skill décide donc « ne pas corriger » sur les petites listes.

### Le coût de l'IA, compté lui aussi

Chaque correction reçoit un **ticket** (`ticket.py`) : tokens dépensés, gain mesuré, et à partir de combien d'exécutions la correction rembourse l'énergie consommée par l'IA.

```text
│ Coût IA        : 70 206 tokens, 17 appels, 1,04 $        │
│ Énergie IA     : ≈ 5,1 à 42,5 Wh (hypothèses)            │
│ Gain mesuré    : 32 → 7 requêtes SQL                     │
│ Temps          : 22,3 → 11,7 ms par exécution            │
│ Rentable après : 87 000 à 722 000 exécutions (à          │
│                  1 000/jour : 3 mois à 2,0 ans)          │
```

Sans temps **mesuré**, il écrit « seuil non calculé » au lieu d'inventer une rentabilité. Formule et hypothèses sourcées : [`BILAN.md`](BILAN.md) (section 5).

---

## 🗂️ Les 11 fiches

| Fiche | Gaspillage | Langage |
|---|---|---|
| `SQL-BOUCLE` | Une requête SQL par élément (problème « N+1 ») | Python |
| `ORM-PARESSEUX` | Requête SQL cachée par l'ORM dans une boucle, souvent dans le gabarit HTML | Python, C# |
| `CHARGEMENT-EXCESSIF` | Collections entières chargées pour une réponse oui/non | C#, Python |
| `RESEAU-BOUCLE` | Un appel réseau par élément | Python, JS/TS, C# |
| `MODELE-PAR-REQUETE` | Modèle d'IA rechargé à chaque requête | Python |
| `CONCAT-BOUCLE` | Chaîne construite avec `+=` dans une boucle | Python, C# |
| `DOM-BOUCLE` | `innerHTML +=` dans une boucle | JS/TS |
| `GRAPHIQUE-RECREE` | `new Chart(...)` à chaque rafraîchissement | JS/TS |
| `RAFRAICHISSEMENT-TROP-FREQUENT` | `setInterval` de moins de 5 s | JS/TS |
| `CONNEXION-NON-REUTILISEE` | Nouvelle connexion HTTP à chaque appel (`requests` sans `Session`, `new HttpClient()`) | Python, C# |
| `REACT-EFFET` | `useEffect` sans tableau de dépendances qui appelle le réseau, ou `setInterval` sans `clearInterval` | React (JS/TS) |

Chaque fiche contient une section **« Quand NE PAS corriger »**, pour éviter les corrections inutiles.

---

## 🏛️ Interface : le Musée des 11 salles

Interface Angular 22, **sans serveur, sans API, sans appel à l'IA**. Elle affiche le rapport de `sentinelle.py`, allume une salle par fiche détectée et prépare un prompt à coller dans Claude Code.

<p align="center">
  <img src="docs/assets/interface-accueil.png" alt="Page d'accueil de l'interface GreenSkill" width="100%"/>
</p>

<table>
<tr>
<td width="50%"><img src="docs/assets/interface-rapport.png" alt="Rapport sentinelle chargé : 21 constats"/></td>
<td width="50%"><img src="docs/assets/interface-musee.png" alt="Les salles du musée, allumées selon les fiches détectées"/></td>
</tr>
<tr>
<td align="center"><sub>Rapport chargé : 21 constats sur les pièges de test</sub></td>
<td align="center"><sub>Une salle s'allume par fiche détectée</sub></td>
</tr>
</table>

```bash
cd interface
npm ci
npx ng serve
```

Vérifié dans un navigateur le 4 décembre : 21 constats, 9 salles sur 11 allumées avec le rapport des pièges, copie du prompt, rapport invalide refusé ; 6 tests automatiques passent. `sentinelle.py` ne trouve **aucun** gaspillage dans le code de l'interface. Détails : [`interface/README.md`](interface/README.md).

<details>
<summary><b>Produire et publier un rapport pour l'interface</b></summary>

<br/>

```bash
python .claude/skills/greenskill-analyser/sentinelle.py <dossier-du-projet> --json rapport.json
```

Puis charger `rapport.json` dans l'interface. Le fichier est écrit en UTF-8 par sentinelle lui-même (ne pas utiliser `> rapport.json` sous PowerShell : il écrit en UTF-16).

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

`fichier` est relatif au dossier analysé ; `fiche` est l'un des 11 identifiants de `fiches.md` (une fiche inconnue est acceptée : le constat s'affiche, sans allumer de salle) ; `confiance` vaut `certain` ou `probable`.

**Publier le rapport avec le site** (le jury le voit sans rien lancer) : écrire le rapport dans `public/`, puis reconstruire (`npx ng build`).

```bash
python .claude/skills/greenskill-analyser/sentinelle.py <dossier-du-projet> --json interface/public/rapport.json
```

**Fichiers de test** (`livraison/`) :
- `rapport-exemple.json` : vrai rapport de `pieges/` (21 constats, Python, JS, TypeScript/React, C#) ;
- `rapport-invalide.json` : mal formé → l'interface affiche « Rapport invalide : … » et garde le rapport précédent ;
- `rapport-test-securite.json` : du HTML et un `<script>` dans les textes → affichés comme du texte, sans rien exécuter ;
- `rapport-microblog.json` (2 constats) et `rapport-aspnetcore.json` (3 constats) : rapports de **vrais projets open source**. Dans le projet C#, l'alerte `ApiTests.cs:143` est dans un test : à ne pas corriger.

Dossiers ignorés : `.git`, `node_modules`, `venv`/`.venv*`, `bin`, `obj`, `__pycache__`, `dist`, `build`, `out`, `.next`, `.nuxt`, `.angular`, `coverage` ; fichiers `*.min.js`, `*.d.ts`, `*.map`.

**Limite à connaître** : relancer `sentinelle.py` sur un code corrigé ne fait pas toujours disparaître l'alerte. Sur microblog corrigé, `_post.html:4` reste signalé (« probable ») : la correction (`joinedload`) est dans la route. La preuve d'une correction, c'est la **mesure** (32 → 7 requêtes), pas le JSON.

</details>

---

## 🚀 Démarrage rapide

### Installer

Copier le dossier `.claude/skills/greenskill-analyser/` dans le dossier `.claude/skills/` du projet à analyser. Il faut **Python 3.10 ou plus**.

### Utiliser

**Avec l'IA** (Claude Code) :

```text
/greenskill-analyser <dossier>
```

ou simplement : *« Réduis la consommation de la fonction X dans le fichier Y »* (ou d'un dossier, ou d'un code collé). La skill se déclenche toute seule.

**Sans IA** (détection seule, 0 token) :

```bash
python .claude/skills/greenskill-analyser/sentinelle.py <dossier>
python .claude/skills/greenskill-analyser/sentinelle.py pieges --score
python .claude/skills/greenskill-analyser/sentinelle.py <dossier> --json rapport.json
python .claude/skills/greenskill-analyser/bench_avant_apres.py
python .claude/skills/greenskill-analyser/bench_reseau_modele.py
python .claude/skills/greenskill-analyser/ticket.py --help
python .claude/skills/greenskill-analyser/gardien.py --installer
```

### Le gardien (`gardien.py`)

```bash
python .claude/skills/greenskill-analyser/gardien.py --installer
```

À chaque `git commit`, il compare chaque fichier modifié avant/après avec `sentinelle.py`. Un **nouveau** constat « certain » bloque le commit et indique la fiche à lire ; un « probable » donne un simple avertissement ; le code ancien ne bloque jamais. Testé : code ancien accepté, `useEffect` sans dépendances bloqué puis accepté une fois corrigé, concaténation « probable » acceptée avec avertissement, `fetch` en boucle bloqué, `--no-verify` pour passer outre.

### Le ticket (`ticket.py`)

```bash
python .claude/skills/greenskill-analyser/ticket.py --cas "microblog /explore" \
  --session "Réduis la consommation de la route explore" \
  --gain "32 → 7 requêtes SQL" --ms-avant 22.3 --ms-apres 11.7 --par-jour 1000
```

`--session` lit les tokens dans le journal de Claude Code (via `cout_tokens.py`).

---

## 🇫🇷 Sujet national en une commande (`national.ps1`)

```powershell
powershell -ExecutionPolicy Bypass -File national.ps1 -Source "C:\chemin\vers\le\sujet" -Ouvrir
```

1. copie le code dans `sujet_national/` (original, jamais modifié) et `sujet_national-corrige/` (pour les corrections), sans `node_modules`, `.git`, `dist`, `build` ; ne réécrase jamais une copie existante ;
2. lance `sentinelle.py` → `livraison/rapport-national-avant.json` et `interface/public/rapport.json` ;
3. affiche le résumé par fiche, les 3 fichiers les plus touchés et la phrase à taper dans Claude Code ;
4. reconstruit l'interface et, avec `-Ouvrir`, l'ouvre dans le navigateur.

Testé sur le sujet national Chronicle Archive : 2 constats en 0,65 s ; `MuseumExperience.tsx:188` corrigé (compte à rebours : **352 → 90 rendus** par chasse de 90 s, reproduction `node mesures/bench_national_chasse.mjs 90`), `App.tsx:46` laissé volontairement (animation de 1,5 s). Détails : [`constat.md`](constat.md).

---

## 🔬 Relancer les preuves

<details>
<summary><b>Toutes les commandes de reproduction</b></summary>

<br/>

Depuis la racine du dépôt.

**Navigateur** : `python -m http.server 8765`, puis ouvrir `http://localhost:8765/mesures/demo_navigateur/avant.html` (puis `apres.html`), attendre 10 s et taper `greenskill.rapport()` dans la console (F12).

**React** (`mesures/demo_react/`) : même serveur, ouvrir `mesures/demo_react/avant.html` puis `apres.html`, attendre 10 s, `greenskill.rapport()`. Pour recompiler : `cd mesures/demo_react && npm ci && npm run build`.

**Musée** (`atelier/musee_api.py`, corrigé par le skill ; testé avec fastapi 0.162.5, requests 2.34.2) :

```bash
python -m pip install fastapi requests
python mesures/bench_musee_api.py
```

Ne pas lancer avec `python -I` si FastAPI est installé dans le dossier utilisateur (`-I` le masque).

**microblog** (open source, MIT), dans un environnement séparé :

```bash
python -m venv open_source/.venv-microblog
open_source/.venv-microblog/Scripts/python -m pip install -r mesures/requirements-microblog.txt
open_source/.venv-microblog/Scripts/python mesures/bench_microblog_n1.py
```

Sous Linux/macOS, remplacer `Scripts/python` par `bin/python`. Le `pip install` télécharge environ 40 paquets depuis PyPI (versions exactes, testées avec Python 3.10). `open_source/microblog/` est l'original (commit a975ef6) ; `open_source/microblog-corrige/` est la copie corrigée (seul `app/main/routes.py` change). Les deux gardent leur `LICENSE` d'origine (MIT, Miguel Grinberg).

**C#** : `cd mesures/bench_profile_cs && dotnet run -c Release` (.NET 8) ; `cd mesures/bench_concat_cs && dotnet run -c Release`.

**FastAPI réelle** : copier `mesure_fastapi.py` à côté de `main.py`, puis :

```python
from mesure_fastapi import MesureMiddleware, compter_sql
app.add_middleware(MesureMiddleware)
compter_sql(conn)   # pour chaque connexion sqlite3
```

Chaque réponse porte alors `X-Temps-ms` et `X-Requetes-SQL` (onglet Réseau, F12).

</details>

---

## ✅ Tests

| Test | Résultat |
|---|---|
| **Détecteur** (`--score` sur `pieges/`) | **18 / 18** pièges trouvés (Python, JS, TypeScript/React, C#), 0 fausse alerte inattendue sur ces fichiers |
| **Skill IA, à l'aveugle** (`test_aveugle/`, réponses hors de portée) | **5 / 5** : détecteur lancé, 10 alertes classées, 2 leurres en « ne pas corriger », accord demandé, mesure ou « non mesuré » |
| **Interface** | 6 tests automatiques passent ; rapport invalide refusé (vérifié) ; rapport piégé (HTML, `<script>`) fourni dans `livraison/` |

Détails honnêtes : leurre `galerie.tsx:29` signalé, l'IA doit dire « ne pas corriger » ; `galerie.js:24` signalé à tort en « certain » ; le leurre C# (`int total += v`) n'est pas signalé ; sur microblog, 1 faux positif connu (`field.widget`). Le test à l'aveugle a été fait avant l'ajout du C# et de `CONNEXION-NON-REUTILISEE` ; la skill y a aussi trouvé seule un appel `requests` sans `Session`, un risque XSS et 2 bugs.

---

## 📁 Contenu du dépôt

<details>
<summary><b>Arborescence commentée</b></summary>

<br/>

| Fichier | Rôle |
|---|---|
| `.claude/skills/greenskill-analyser/SKILL.md` | La méthode suivie par l'IA |
| `.claude/skills/greenskill-analyser/fiches.md` | Les 11 fiches |
| `.claude/skills/greenskill-analyser/sentinelle.py` | Détecteur sans IA |
| `.claude/skills/greenskill-analyser/bench_avant_apres.py` | Mesure avant/après (SQL, concaténation) |
| `.claude/skills/greenskill-analyser/bench_reseau_modele.py` | Mesure avant/après (réseau, modèle) |
| `.claude/skills/greenskill-analyser/mesure_navigateur.js` | Compteurs navigateur : requêtes, minuteries, DOM, graphiques, rendus React |
| `.claude/skills/greenskill-analyser/mesure_fastapi.py` | Middleware : temps et nombre de requêtes SQL par requête FastAPI |
| `.claude/skills/greenskill-analyser/ticket.py` | Ticket d'une correction : tokens, gain mesuré, seuil de rentabilité |
| `.claude/skills/greenskill-analyser/gardien.py` | Hook git : bloque les nouveaux gaspillages « certain » (0 token) |
| `interface/` | Interface web Angular (Musée des 11 salles) |
| `pieges/` | Code de test avec réponses (pour `--score`) |
| `test_aveugle/` | Même code sans les réponses |
| `atelier/` | Copie de `test_aveugle/` ; `musee_api.py` corrigé par le skill |
| `open_source/` | Projets open source analysés : originaux et copies corrigées |
| `mesures/` | Bancs d'essai et démos avant/après (Python, C#, React, navigateur) |
| `livraison/` | Rapports JSON de démonstration et de test pour l'interface |
| `docs/assets/` | Images et graphiques de ce README |
| `constat.md` | Rapport avec les mesures |
| `BILAN.md` | Restitution : coût en tokens vs gain mesuré |
| `DEMO.md` | Script de démo de 2 minutes |

</details>

---

## ⚠️ Limites

- **C#** : 4 règles (concaténation, appel HTTP en boucle, `new HttpClient`, `.Include()` d'une collection seulement testée ou comptée). Pas encore de règle pour une requête SQL en boucle en C#.
- **ORM** : le détecteur ne voit les requêtes cachées que dans les gabarits Jinja/Django et les `.Include()` d'Entity Framework. Ailleurs, c'est l'IA qui doit les trouver.
- **Langages** : Python, JavaScript, TypeScript, React, C#, gabarits HTML. Les autres (Java, PHP…) sont analysés par l'IA seule.
- **JS/TS** : `ids.map(id => fetch(...))` est repéré s'il tient sur **une** ligne. Le détecteur suit les accolades `{ }` et peut se tromper sur du code inhabituel ; l'IA vérifie derrière.
- **Mesures** : faites sur des données factices, pas en production.

---

<div align="center">

**Équipe RAGNAROK** · La Nuit de l'Info 2026

Distribué sous licence [MIT](LICENSE).

<sub>Graphiques générés à partir des mesures de <code>constat.md</code> ; captures de l'interface réelle chargée avec <code>livraison/rapport-exemple.json</code>.</sub>

</div>
