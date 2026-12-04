# Constat d'état — fichiers pièges (entraînement, 3 décembre)

Détecteur : `sentinelle.py`, sans IA. Score : **8/8 pièges trouvés**, 0 faux positif inattendu, 2 leurres signalés.

| Fiche | Fichier:ligne | Confiance | Décision | Avant | Après |
|---|---|---|---|---|---|
| SQL-BOUCLE | musee_api.py:21 | certain | corriger | 2 001 requêtes, ~33–50 ms | 1 requête, ~29–60 ms |
| SQL-BOUCLE | musee_api.py:14 | probable | **ne pas corriger** (3 tables, une seule fois au démarrage) | — | — |
| CONCAT-BOUCLE | musee_api.py:29 | probable | corriger si la liste est grande | ~1 160–1 270 ms (200 000 éléments) | ~36–85 ms |
| RESEAU-BOUCLE | musee_api.py:36 | certain | corriger | non mesuré | non mesuré |
| MODELE-PAR-REQUETE | musee_api.py:43 | certain | corriger | non mesuré | non mesuré |
| RESEAU-BOUCLE | galerie.js:6 | certain | corriger | non mesuré | non mesuré |
| DOM-BOUCLE | galerie.js:8 | certain | corriger | non mesuré | non mesuré |
| GRAPHIQUE-RECREE | galerie.js:14 | certain | corriger | non mesuré | non mesuré |
| RAFRAICHISSEMENT-TROP-FREQUENT | galerie.js:20 | certain | corriger | 1 req/s | non mesuré |
| DOM-BOUCLE | galerie.js:24 | certain (à tort) | **ne pas corriger** (3 éléments fixes) | — | — |

Mesures : `bench_avant_apres.py`, 3 exécutions, Python 3.10, Windows, SQLite en mémoire. Le résultat de la requête est identique avant et après (vérifié par `assert`).

## Leçons
1. **Le temps seul peut tromper** : passer de 2 001 requêtes à 1 ne fait gagner que ~10 % de temps en mémoire. Le bon indicateur ici, c'est le **nombre de requêtes**.
2. **Une idée reçue démentie** : on croyait que Python optimisait `+=` ; la mesure donne `join` 15 à 30 fois plus rapide. La fiche a été corrigée.
3. **Limite du détecteur** : il signale le leurre JS (galerie.js:24) en « certain ». C'est l'IA, avec la section « Quand NE PAS corriger », qui doit trancher.

---

# Constat d'état — test à l'aveugle (`test_aveugle/`, 3 décembre)

Mêmes fichiers que `pieges/`, sans les commentaires PIEGE/LEURRE. Détecteur : 10 alertes. Diagnostic de l'IA : 7 à corriger, 3 à ne pas corriger (2 leurres + CONCAT à petite taille).
**Réserve d'honnêteté** : pendant le test, l'IA a lu ce `constat.md` et comparé avec `pieges/` *après* son propre diagnostic. Le test n'est donc pas totalement aveugle.

| Fiche | Fichier:ligne | Confiance | Décision | Avant | Après |
|---|---|---|---|---|---|
| SQL-BOUCLE | musee_api.py:20 | certain | corriger | 2 001 requêtes (bench existant) | 1 requête (bench existant) |
| SQL-BOUCLE | musee_api.py:13 | probable | **ne pas corriger** (3 tables, une fois au démarrage) | — | — |
| CONCAT-BOUCLE | musee_api.py:28 | probable | **ne pas corriger** (souvenirs d'une œuvre = petite liste) | 5 él. : `+=` 0,62 µs | `join` 0,89 µs (plus lent !) |
| RESEAU-BOUCLE | musee_api.py:35 | certain | corriger (`requests.Session` + `timeout`) | non mesuré | non mesuré |
| MODELE-PAR-REQUETE | musee_api.py:42 | certain | corriger | non mesuré | non mesuré |
| RESEAU-BOUCLE | galerie.js:6 | certain | corriger (si l'API accepte `?ids=`) | N requêtes | non mesuré |
| DOM-BOUCLE | galerie.js:8 | certain | corriger | non mesuré | non mesuré |
| GRAPHIQUE-RECREE | galerie.js:14 | certain | corriger (aussi un bug : Chart.js ≥ 3 refuse un 2ᵉ graphique sur le même canvas) | non mesuré | non mesuré |
| RAFRAICHISSEMENT-TROP-FREQUENT | galerie.js:17 | certain | corriger (30 s + pause onglet caché) | 60 req/min | non mesuré |
| DOM-BOUCLE | galerie.js:24 | certain (à tort) | **ne pas corriger** (3 éléments fixes) | — | — |

Mesure CONCAT : `timeit`, Python 3.10.2, Windows. 5 él. : 0,62 µs (`+=`) vs 0,89 µs (`join`) ; 50 él. : 7,8 vs 5,7 µs ; 200 000 él. : 472 ms vs 20 ms. Résultat identique vérifié par `assert`.

## Trouvé par l'IA, manqué par le détecteur
- musee_api.py:35 — `requests.get` sans `Session` (nouvelle connexion TCP/TLS à chaque appel) ni `timeout` (un serveur lent bloque un worker indéfiniment). → proposition de fiche `CONNEXION-NON-REUTILISEE`.
- galerie.js:14 — en plus du gaspillage, erreur « Canvas is already in use » avec Chart.js ≥ 3.
- Hors périmètre éco (sécurité) : galerie.js:8 insère `oeuvre.titre` via `innerHTML` (risque XSS) ; musee_api.py:7 connexion SQLite globale partagée entre threads FastAPI.

---

# Test vraiment à l'aveugle (`test_aveugle/`, 3 décembre, après correction de SKILL.md)

Conditions : `constat.md` et `HANDOFF.md` retirés du dossier pendant le test ; nouvelle règle à l'étape 1 de `SKILL.md` (« n'analyse que le dossier demandé »). Commandes lancées par l'IA : détecteur, lecture du code cible + fiches + `bench_avant_apres.py`, banc d'essai. **`pieges/` n'a pas été ouvert.**

Résultat (grille 5 points) : **5/5**.
- Les 2 leurres en « ne pas corriger » : musee_api.py:13 et galerie.js:24 — sans accès aux réponses.
- CONCAT-BOUCLE (musee_api.py:28) en « ne pas corriger » (petite liste).
- 7 « corriger » dans le tableau (dont RESEAU-BOUCLE musee_api.py:35 « partiellement », en `probable`).
- Aucune modification sans accord ; mesures : bench SQL relancé (2 001 → 1 requête, 19,0 → 18,4 ms), le reste « non mesuré ».
- Retrouvé seul : `requests` sans `Session` (fiche CONNEXION-NON-REUTILISEE proposée à nouveau), XSS galerie.js:8, colonnes manquantes musee_api.py:13, tuples musee_api.py:28.

Défauts notés : le résumé final dit « 6 à corriger, 4 à laisser » alors que le tableau donne 7/3 ; galerie.js:24 reste en confiance « certain » (reprise du détecteur), même si la décision est juste.

---

# Mesures réseau et modèle (`bench_reseau_modele.py`, 3 décembre)

Conditions : Python 3.10.2 (32 bits), Windows, 3 exécutions. Serveur HTTP **local** (pas de latence Internet ni de TLS : le gain réel serait plus grand). Faux modèle numpy de ~8 Mo, pas scikit-learn. Résultat identique vérifié par `assert` à chaque fois.

| Fiche | Version | Connexions TCP | Requêtes | Temps (3 runs) |
|---|---|---|---|---|
| RESEAU-BOUCLE (50 œuvres) | avant : `requests.get` en boucle | 50 | 50 | 669–748 ms |
| | après : `requests.Session` | **1** | 50 | 92–111 ms |
| | après : appel groupé `?ids=` | **1** | **1** | 4,5–21 ms |
| MODELE-PAR-REQUETE (20 visiteurs) | avant : `pickle.load` à chaque requête | — | 20 chargements | 116–126 ms |
| | après : chargé une fois | — | **1 chargement** | 27–33 ms |

Leçons :
1. `Session` seule divise le temps par ~7 en gardant 50 requêtes : c'est la **connexion** qui coûte cher. D'où la fiche proposée CONNEXION-NON-REUTILISEE.
2. L'appel groupé est le meilleur, mais il exige que l'API l'accepte.
3. Modèle : le gain (~4×) grandit avec la taille du modèle et le nombre de visiteurs.

---

# Ajout C# et CONNEXION-NON-REUTILISEE (3 décembre)

- Nouvelle fiche **CONNEXION-NON-REUTILISEE** (proposée 3 fois par l'IA pendant les tests, étape 6 de la skill).
- `sentinelle.py` lit maintenant le **C#** : concaténation de `string` en boucle, appel HTTP en boucle, `new HttpClient()`.
- Nouveaux pièges : `pieges/Galerie.cs` (3 pièges + 1 leurre `int total += v`) et `musee_api.py:49` (`requests.get` sans `Session` dans une route).
- Score du détecteur : **12/12**, 0 signalement inattendu ; le leurre C# n'est pas signalé.

Mesure C# (`mesures/bench_concat_cs`, .NET 8.0.403, Release, Windows, 3 runs, résultat identique vérifié) :

| Éléments | `+=` | `StringBuilder` |
|---|---|---|
| 5 | 0,007–0,014 ms | 0,004–0,007 ms |
| 1 000 | 4,2–6,6 ms | 0,03–0,04 ms |
| 50 000 | **12 100–17 100 ms** | **0,6–17 ms** |

Leçon : en C#, le coût de `+=` explose avec la taille (recopie de tout le texte à chaque tour). C'est l'exemple cité par le défi, maintenant détecté **et** mesuré.
Non testé : la skill IA sur du C# (seul le détecteur l'a été).

---

# Middleware de mesure (`mesure_fastapi.py`, 3 décembre)

Démo `mesures/demo_middleware.py` (Starlette 1.7, Python 3.10, 200 œuvres, SQLite en mémoire, 3 runs, résultat identique vérifié) :

| Route | X-Requetes-SQL | X-Temps-ms |
|---|---|---|
| `/avant` (N+1, route synchrone) | 201 | 6,2–7,4 |
| `/apres` (JOIN, route asynchrone) | **1** | **1,7–2,7** |

Le comptage marche pour les routes synchrones (exécutées dans un autre thread) et asynchrones.
**Testé ensuite avec FastAPI 0.162.5** (même démo, 3 runs, résultat identique) : `/avant` 201 requêtes SQL, 9,8–11,1 ms → `/apres` **1 requête**, 3,3–3,9 ms.

---

# Correction de `atelier/musee_api.py` (3 décembre)

Détecteur : 6 alertes. Diagnostic : 4 corrigées, 1 laissée (leurre), 1 en attente d'un chiffre.
Mesure sur le **vrai code** : `mesures/bench_musee_api.py` exécute `mesures/musee_api_avant.py` (copie d'origine) puis `atelier/musee_api.py`. Seules l'adresse de l'API (→ serveur HTTP local) et `musee.db` (→ SQLite en mémoire) sont remplacées. 500 œuvres, 30 appels, 3 exécutions, Python 3.10, Windows. Résultat identique vérifié par `assert` pour les 4 fonctions.

| Fiche | Fichier:ligne | Confiance | Décision | Avant | Après |
|---|---|---|---|---|---|
| SQL-BOUCLE | musee_api.py:20 | certain | corrigé (`LEFT JOIN`) | 501 requêtes, 4,2–5,0 ms | **1 requête**, 3,8–6,8 ms |
| SQL-BOUCLE | musee_api.py:13 | probable | **ne pas corriger** (3 tables, une fois au démarrage) | — | — |
| CONCAT-BOUCLE | musee_api.py:28 | probable | **corriger si plus de 50 souvenirs par œuvre** (valeur demandée, non fournie) | — | — |
| RESEAU-BOUCLE | musee_api.py:35 | certain | corrigé (`Session` + `timeout`) | 30 connexions, 121–154 ms | **1 connexion**, 77–91 ms |
| MODELE-PAR-REQUETE | musee_api.py:42 | certain | corrigé (chargé au démarrage) | 30 chargements, 2 136–2 254 ms | **1 chargement**, 65–76 ms |
| CONNEXION-NON-REUTILISEE | musee_api.py:48 | probable | corrigé (même `Session` + `timeout`) | 30 connexions, 112–135 ms | **0 nouvelle connexion** (réutilise celle de `enrichir`), 66–79 ms |

Remarques :
1. Comme prévu, le temps SQL ne bouge pas en mémoire : la preuve est le **nombre de requêtes** (501 → 1).
2. Le modèle factice (~8 Mo, liste Python) est plus lent à charger que celui de `bench_reseau_modele.py` : gain ~30× ici.
3. Changement de comportement assumé : si `modele.pkl` manque, l'application refuse désormais de **démarrer** (avant : seule la route `/oubli` échouait).
4. Appel groupé (`?ids=`) non appliqué : on ne sait pas si l'API le propose.

---

# Coût en tokens des analyses (3 décembre, ~18 h 30)

Mesuré par `mesures/cout_tokens.py`, qui lit le journal de session de Claude Code (`~/.claude/projects/…/<session>.jsonl`).
Source principale : le total `cost-state` écrit par Claude Code ; sinon, recompte des messages (chaque message compté une fois).
Vérification sur le test `legende` : sortie recomptée 3 015 tokens contre 3 024 officiels (écart 9).

| Demande | Tokens nouveaux | Tokens relus (cache) | dont sortie | Appels | Coût équiv. API |
|---|---|---|---|---|---|
| Réduis la consommation de atelier/musee_api.py (diagnostic + 4 corrections + mesure) | 62 102 | 1 284 199 | 12 742 | 14 | non disponible (session encore ouverte) |
| Réduis la consommation de la fonction legende dans test_aveugle/musee_api.py (diagnostic + mesure, sans correction) | 40 057 | 562 590 | 3 024 | 6 | 0,47 $ |
| Mon code du musée consomme trop. Peux-tu vérifier le dossier test_aveugle ? (test à l'aveugle) | 29 780 | 482 079 | 3 599 | 6 | 0,38 $ |

Lecture :
- « Tokens nouveaux » = texte envoyé pour la première fois + réponses. « Relus (cache) » = le contexte déjà envoyé, relu à chaque appel ; il est facturé beaucoup moins cher par l'API.
- Le coût en dollars est un équivalent au tarif de l'API (modèle claude-opus-5-5) ; avec un abonnement, il n'est pas facturé tel quel.
- Le chiffre de la session `atelier` peut encore augmenter si la session continue.

---

# Projets open source (3 décembre, ~19 h)

Projets téléchargés (`git clone --depth 1`) dans `open_source/`, licence MIT :
- `miguelgrinberg/microblog` (Python/Flask, commit a975ef6)
- `realworld-apps/aspnetcore-realworld-example-app` (C#/.NET 10, commit 0b35992)
- `gothinkster/flask-realworld-example-app` (Python, commit 4b95fb2, archivé)

## 1. Tri sans IA (0 token) — `sentinelle.py`
| Projet | Fichiers source | Alertes |
|---|---|---|
| aspnetcore-realworld | 106 | 1 : `ApiTests.cs:143` RESEAU-BOUCLE — test qui envoie 2 requêtes exprès (titres en double) → **ne pas corriger** |
| flask-realworld | 30 | 0 |
| microblog | 34 | 0 |

Limite constatée : le détecteur ne voit pas le gaspillage caché derrière un ORM (SQLAlchemy, Entity Framework) ni dans les gabarits HTML.

## 2. Skill IA, à l'aveugle (sessions neuves, seule la phrase « Réduis la consommation de … » est donnée, diagnostic sans modification)
| Demande | Skill déclenché | Trouvé | Confiance | Décision | Mesure |
|---|---|---|---|---|---|
| route `explore` de `microblog/app/main/routes.py` | greenskill-analyser (seul) | N+1 caché : le gabarit `_post.html` lit `post.author` pour chaque post → jusqu'à 2 + 25 requêtes par page au lieu de 2 ; correctif `joinedload(Post.author)` | probable | corriger | non mesuré (`flask_sqlalchemy` non installé) |
| `aspnetcore-realworld/.../Profiles/ProfileReader.cs` | greenskill-analyser (seul) | 2 `Include` de collections pour un simple test d'existence → produit cartésien (abonnements × abonnés lignes) + suivi EF inutile ; correctif : projection `Select(x => x.Followers.Any(...))` | probable | corriger si > ~20 abonnements/abonnés | non mesuré (.NET 10 non installé) |

Les deux sessions ont aussi écarté à raison des faux problèmes (requête de comptage de la pagination, avatars Gravatar, requête déjà en `AsNoTracking`) et proposé une nouvelle fiche `CHARGEMENT-EXCESSIF`.
Vérifié : `git status` des 3 projets = 0 fichier modifié.

## 3. Coût en tokens (`mesures/cout_tokens.py`, sessions encore ouvertes → coût en $ non disponible)
| Demande | Tokens nouveaux | Tokens relus (cache) | dont sortie | Appels |
|---|---|---|---|---|
| microblog `explore` | 44 526 | 545 347 | 3 810 | 7 |
| ProfileReader.cs | 48 769 | 560 320 | 4 920 | 7 |

## 4. Correctif appliqué et mesuré — microblog `explore` (N+1, fiche `SQL-BOUCLE`)
- Original intact : `open_source/microblog/` (`git status` = 0 fichier modifié).
- Copie corrigée : `open_source/microblog-corrige/` (sans `.git`). Seul changement : `app/main/routes.py` dans la route `explore`, ajout de `import sqlalchemy.orm as so` et de `.options(so.joinedload(Post.author))`.
- Script de preuve : `mesures/bench_microblog_n1.py`. Pour le relancer, depuis la racine :
  `open_source/.venv-microblog/Scripts/python mesures/bench_microblog_n1.py`
- Méthode : base SQLite temporaire (pas `app.db`), horodatages fixes, lecteur connecté sans post, un `GET /explore` après échauffement, 50 exécutions par mesure, requêtes SQL comptées avec `before_cursor_execute`. Les `assert` vérifient que le HTML est identique entre avant et après, sans aucune neutralisation. Ils vérifient aussi que le HTML et le nombre de requêtes sont stables d'une exécution à l'autre.

| Fiche | Fichier:ligne | Confiance | Décision | Scénario | Requêtes SQL par page, avant → après | dont `SELECT user` | Temps médian, avant → après (2 lancements) | HTML identique |
|---|---|---|---|---|---|---|---|---|
| SQL-BOUCLE | `microblog/app/main/routes.py:58` | probable → **confirmé** | corrigé (copie) | 25 posts, 25 auteurs | **32 → 7** | 27 → 2 | 57 → 33 ms ; 65 → 22 ms | oui |
| SQL-BOUCLE | idem | idem | idem | 25 posts, 5 auteurs | **12 → 7** | 7 → 2 | 51 → 46 ms ; 16 → 14 ms | oui |

Les 7 requêtes restantes ne dépendent pas des posts : chargement de l'utilisateur connecté, mise à jour `last_seen`, comptage de la pagination, page de posts avec auteurs (une seule requête), compteurs de la barre de menu.
Limites :
- Le temps est bruité. Le gain n'est net qu'avec 25 auteurs différents.
- La base SQLite est locale : il n'y a pas de latence réseau. Avec PostgreSQL ou MySQL sur un autre serveur, chaque requête supprimée économiserait en plus un aller-retour réseau.
- Ce qui n'est pas mesuré : l'énergie (Wh), la mémoire, et les routes `index` et `user`, qui ont le même N+1 mais sont hors périmètre.

---

# Le détecteur apprend des projets open source (3 décembre, ~20 h)

Deux règles ajoutées à `sentinelle.py`, tirées des fiches créées sur du vrai code :
- **ORM-PARESSEUX** (gabarits Jinja/Django) : `objet.relation.champ` lu dans une boucle `{% for %}`, y compris à travers `{% include %}`.
- **CHARGEMENT-EXCESSIF** (C#) : `.Include(x => x.Liste)` suivi de `.Liste.Any/Count/Contains/Add(`.
Aussi : dossiers `.git`, `.venv*`, `bin`, `obj`, `node_modules` ignorés ; un fichier illisible est ignoré au lieu de faire planter l'analyse.

| Projet | Avant (règles d'origine) | Après (nouvelles règles) | Temps | Tokens |
|---|---|---|---|---|
| microblog | 0 alerte | `_post.html:4` ORM-PARESSEUX (`post.author`, boucles de 4 pages) ✅ + `bootstrap_wtf.html:64` (`field.widget`, faux positif : objet de formulaire, pas d'ORM) | 0,15 s | 0 |
| aspnetcore-realworld | 1 alerte (test, ne pas corriger) | + `ProfileReader.cs:38` ✅ et `Comments/Create.cs:37` ✅ CHARGEMENT-EXCESSIF | 0,19 s | 0 |
| flask-realworld | 0 | 0 | 0,13 s | 0 |
| `pieges/` (non-régression) | 12/12, 0 faux positif | 12/12, 0 faux positif | — | 0 |

Les 3 vrais problèmes trouvés par le skill IA (~45 000 tokens chacun) sont maintenant repérés **gratuitement** par le détecteur.

---

# Le détecteur lit TypeScript et React (3 décembre, soir)

Raison : le sujet national est développé (pour l'instant) en **TypeScript + React**. Avant ce changement, `sentinelle.py` ignorait les `.ts`, `.tsx` et `.jsx` sans rien dire : 0 alerte, mais un 0 trompeur.

Changement : les extensions `.jsx`, `.ts`, `.tsx` passent par les mêmes règles que le JavaScript (suivi des accolades). Aucune nouvelle règle.
Nouveau fichier de test : `pieges/galerie.tsx` (composant React + TypeScript : 4 pièges, 1 leurre, du JSX avec accolades `{ }` pour tester les fausses alertes).

| Test | Résultat |
|---|---|
| `pieges/` `--score` | **15/16** pièges (avant : 12/12, sans fichier TS), **0 faux positif** |
| Raté | `galerie.tsx:19` : `ids.map((id) => fetch(...))`, flèche sans accolades → la boucle n'est pas vue (à traiter à l'étape 2) |
| Leurre `galerie.tsx:29` | signalé « certain » (2 salles fixes) : l'IA doit dire « ne pas corriger » |
| JSX (`{o.titre}`, `style={{ … }}`) | aucune fausse alerte |
| Non-régression | `test_aveugle/`, microblog, aspnetcore-realworld : mêmes alertes qu'avant |

Pas encore testé : un vrai projet React open source (taux de fausses alertes inconnu).

**Correctif (même soir) :** règle RESEAU-BOUCLE complétée pour les boucles en flèche sans accolades sur une ligne (`.map/.forEach/.flatMap(x => fetch(...))`).
- `pieges/` : **16/16**, 0 faux positif ; non-régression identique (test_aveugle, microblog, aspnetcore-realworld).
- Cas fabriqués : `ids.forEach(async id => fetch(...))` et `urls.flatMap(u => [fetch(u)])` repérés ; `ids.map(x => x * 2); fetch(...)` (fetch hors de la flèche) non signalé, correct.
- Limite : la même boucle écrite sur **plusieurs lignes** n'est pas repérée.

---

# Mesure dans le navigateur, pour React (3 décembre, soir)

Raison : le sujet national est en React ; les outils de mesure existants ne marchaient que pour Python.
Nouvel outil : `.claude/skills/greenskill-analyser/mesure_navigateur.js` (aucune dépendance, licence MIT). Chargé en premier dans la page, il enveloppe `fetch`, `XMLHttpRequest.open`, `setInterval`/`clearInterval`, `window.Chart`, et observe le DOM (`MutationObserver`). `greenskill.rapport()` affiche les compteurs ; `greenskill.rendu(id)` compte les rendus React via un `<Profiler>`.

Test : `mesures/demo_navigateur/avant.html` et `apres.html` (20 œuvres, scénario : ouvrir la page, attendre 10 s), servis par `python -m http.server` local, navigateur intégré de Claude.
Les corrections de la page « après » sont écrites à la main pour tester l'outil, pas produites par le skill.

| Compteur | Avant | Après |
|---|---|---|
| Requêtes `fetch` | 30 (20 œuvres + 10 mémoire) | **4** (1 groupée + 3 mémoire) |
| Octets reçus | 13 400 | 710 |
| Graphiques créés | 10 | **1** |
| Modifications du DOM | 41 | 22 |
| Minuteries encore actives | 1 | 1 (normal : rafraîchissement voulu, pas une fuite) |
| Galerie affichée | 20 œuvres | identique |

Limites :
- Les modifications du DOM incluent ~20 enregistrements dus au chargement de la page, dans les deux cas : la différence (≈ 20 → 1 écriture) est le vrai gain.
- **Rendus React non testés** : pas d'app React disponible ce soir (le compteur `rendu` existe mais n'a pas été essayé).
- Un graphique importé comme module (`import { Chart } from "chart.js"`) n'est pas compté ; seulement `window.Chart`.
- Les octets ne sont comptés que si le serveur envoie `Content-Length`.

---

# Rapport JSON pour l'interface web (3 décembre, ~21 h)

Choix : l'interface **n'analyse pas** le code ; elle affiche le rapport de `sentinelle.py` (un seul détecteur, pas de serveur, fonctionne même si l'interface est en ligne).
- `sentinelle.py <dossier> --json rapport.json` : écrit le rapport en UTF-8 (chemins relatifs, fiche, confiance, message, fichiers lus, durée).
- Code généré ignoré : `dist`, `build`, `out`, `.next`, `.nuxt`, `.angular`, `coverage`, `*.min.js`, `*.d.ts`, `*.map`.

| Test | Résultat |
|---|---|
| `pieges/ --score` | 16/16, 0 faux positif (inchangé) |
| `--json` sur `pieges/` | JSON valide, 19 constats, 4 fichiers lus |
| `--json` sur microblog | `app/templates/_post.html:4` + faux positif connu `bootstrap_wtf.html:64`, 52 fichiers lus |
| Projet fabriqué (`dist/`, `build/`, `*.min.js` contenant un `fetch` en boucle, + `src/Galerie.tsx`) | seul `Galerie.tsx:2` signalé |
| Non-régression | test_aveugle et aspnetcore-realworld : mêmes alertes |

Limite : un vrai dossier de code nommé `build` ou `out` serait ignoré.

---

# Fiche REACT-EFFET et corrections de la revue (4 décembre, nuit)

Pourquoi : le sujet national est en TypeScript + React, et aucune des 10 fiches ne visait un problème propre à React.
- Nouvelle fiche `REACT-EFFET` dans `fiches.md` : `useEffect` sans tableau de dépendances qui appelle le réseau (relancé à chaque rendu) ; `setInterval` dans un `useEffect` sans `clearInterval`.
- Nouvelle règle dans `sentinelle.py` (`effets_react`) : lit les arguments de `useEffect(...)` en respectant les parenthèses, accolades et chaînes.
- `pieges/galerie.tsx` : 2 pièges et 1 leurre (`useEffect` avec `[]`) ajoutés à la fin du composant (les lignes des anciens pièges ne bougent pas).
- `SKILL.md` : la description cite maintenant TypeScript, React et « composant React », pour que le skill se déclenche sur le sujet national.

| Test | Résultat |
|---|---|
| `pieges/ --score` | **18/18**, 0 faux positif ; leurre `galerie.tsx:57` non signalé |
| Non-régression | microblog 2 alertes, aspnetcore-realworld 3, flask-realworld 0, `atelier/` 11 : identiques à avant |
| `cout_tokens.py --cherche "Réduis la consommation de la route explore"` | 70 206 tokens hors cache, 1 704 880 relus, 17 appels, **1,04 $** (session fermée ; 66 641 au premier comptage, session ouverte) |

Limites : un `fetch` caché dans une fonction appelée par l'effet n'est pas vu ; la règle n'a pas été testée sur un vrai projet React. `livraison/rapport-exemple.json` n'a pas été régénéré (il ne contient pas REACT-EFFET) : l'interface doit d'abord connaître ce 11e identifiant.

---

# Interface intégrée, démo React et reproduction C# (4 décembre, ~00 h 45)

## Interface web (`interface/`)
L'interface Angular du coéquipier est maintenant dans le dépôt (sources seulement). Corrections :
- **Prompt copié** aligné sur le skill : décision « corriger / ne pas corriger », accord avant modification, mesure ou « non mesuré » (avant : « propose une correction », « explique les bénéfices », sans mesure).
- **Validation** de chaque constat (fichier, ligne entière positive, fiche, confiance, message) ; une fiche inconnue est acceptée sans allumer de salle.
- **11e salle** « Le Salon des Échos » (REACT-EFFET).
- **Copie de secours** quand le navigateur refuse l'accès au presse-papiers (constaté dans le navigateur intégré : `NotAllowedError`).

| Test (navigateur, build de production) | Résultat |
|---|---|
| Rapport des pièges (21 constats) | 21 constats, 9 salles sur 11 allumées (dont la 11e), 0 erreur console |
| « Copier le prompt » | « ✓ Prompt copié ! », 4 094 caractères, méthode du skill présente |
| `livraison/rapport-invalide.json` | refusé : « constat n° 1 : « ligne » doit être un nombre entier positif », rapport précédent gardé |
| `livraison/rapport-test-securite.json` | `<script>` et `<img onerror>` affichés comme du texte, 0 élément injecté, 0 alerte |
| `npx ng test` | 6/6 |
| `sentinelle.py interface` | 0 constat |

## Démo React — REACT-EFFET (`mesures/demo_react/`)
React 19.2.1, compilé avec esbuild (build « profiling » pour que `<Profiler onRender>` fonctionne). Scénario de 10 s : galerie affichée (0–2 s), cachée, réaffichée (4–6 s), cachée, réaffichée (8 s →). Correction : 2 lignes (`, []` et `return () => clearInterval(...)`), écrite à la main pour valider la fiche et l'outil.

| Grandeur (`greenskill.rapport()`, 2 passages identiques) | Avant | Après |
|---|---|---|
| Requêtes `fetch` | 11 | **3** |
| Minuteries encore actives | 3 | **1** (celle de la galerie affichée) |
| Rendus React (`Galerie`) | 19 | **11** |
| Octets reçus | 198 | 54 |
| Affichage final | « Visites : 1234 · galerie ouverte depuis 3 s » | identique |

`sentinelle.py` : `avant.tsx` → 2 alertes REACT-EFFET (lignes 9 et 13) ; `apres.tsx` et `scenario.tsx` → 0.
**Découverte** : avec le build de production de React, `rendus_react` reste vide (0) : React n'appelle pas `onRender` en production. Corrigé dans la documentation de `mesure_navigateur.js` et de `SKILL.md`.

## Reproduction C# de `ProfileReader.cs` (`mesures/bench_profile_cs/`)
.NET 8 + EF Core 8 + SQLite en mémoire (le projet réel exige .NET 10, absent). Même modèle `Person` / `FollowedPeople`, même mapping que `ConduitContext.cs`, même requête que `ProfileReader.cs` lignes 36-49. Utilisateur connecté : suit 200 personnes, suivi par 500. Médiane de 30 exécutions, 3 lancements.

| | Requêtes SQL | Lectures de ligne (`ReadCount`) | Temps médian |
|---|---|---|---|
| Avant (`Include(Following).Include(Followers)` puis `.Any`) | 1 | **100 001** (produit cartésien 200 × 500, + lecture finale) | 158–186 ms |
| Après (`AnyAsync` sur `Persons` puis sur `FollowedPeople`) | 2 | **4** | 0,12–0,16 ms |

Résultat identique vérifié sur 6 cas (suivi, non suivi, relation inverse). Limites : base SQLite en mémoire (SQL Server dans le projet), données factices, pas le vrai projet.

---

# Ticket et gardien (4 décembre, ~01 h)

## Ticket (`ticket.py`) — coût en tokens vs gain, à chaque correction
Même formule et mêmes hypothèses que `BILAN.md` section 5 (0,3–2,5 Wh par appel d'IA ; 20 W par cœur ; temps gagné **mesuré**). Le skill l'appelle à l'étape 5 ; `--session` lit les tokens dans le journal de Claude Code.

| Test | Résultat |
|---|---|
| microblog (17 appels, 22,3 → 11,7 ms) | 87 000 – 722 000 exécutions (BILAN : 86 000 – 720 000 ; écart d'arrondi : 10,6 ms ici, 10,7 ms dans BILAN) ; `seuils(17, 10.7)` = 85 794 – 714 953, vérifié par `assert` |
| microblog avec `--session "Réduis la consommation de la route explore"` | lit 70 206 tokens, 17 appels, 1,04 $ dans le journal |
| musée, modèle au démarrage (14 appels, 76 → 2 ms) | 10 000 – 85 000 exécutions (= BILAN) |
| démo React (pas de temps mesuré) | « seuil non calculé (pas de temps mesuré : on ne revendique pas de rentabilité) » |
| `legende` (join plus lent) | « ❌ pas de gain de temps mesuré : correction jamais rentable en énergie » |

## Gardien (`gardien.py`) — hook git, 0 token
Compare chaque fichier du commit (index git) à sa version `HEAD` avec `sentinelle.py` ; un constat est « nouveau » si sa ligne de code n'existait pas avec la même fiche. Testé dans un dépôt git jetable :

| Scénario | Attendu | Résultat |
|---|---|---|
| B. modifier une autre ligne d'un fichier qui a déjà un `fetch` en boucle | accepté (le passé ne bloque pas) | ✅ accepté |
| C. ajouter un `useEffect` sans dépendances avec `fetch` | bloqué, fiche REACT-EFFET | ✅ bloqué (`src/Galerie.tsx:11`) |
| D. corriger (`}, []);`) | accepté | ✅ accepté |
| E. ajouter une concaténation Python (probable) | avertissement, accepté | ✅ |
| F. ajouter un `fetch` en boucle | bloqué ; accepté avec `--no-verify` | ✅ |

**Bug trouvé par le test et corrigé** : sous Windows, `python3` est un raccourci vers le Microsoft Store qui ne lance rien ; le hook l'utilisait et tous les commits échouaient. Le hook essaie maintenant `python`, `python3`, `py` et vérifie que l'interpréteur fonctionne ; sans Python, il laisse passer le commit avec un message.

## Préparation du sujet national et répétition de la démo (4 décembre)

- `national.ps1` : copie le code national (`sujet_national/` intact, `sujet_national-corrige/` pour les corrections, sans `node_modules`/`.git`/`dist`/`build`), lance `sentinelle.py`, écrit `livraison/rapport-national-avant.json`, le met dans l'interface et affiche la phrase à donner à Claude. Testé sur une fausse application : 9 constats, code généré ignoré, code de sortie 0.
- Rapports de vrais projets pour l'interface : `livraison/rapport-microblog.json` (2 constats) et `livraison/rapport-aspnetcore.json` (3 constats), vérifiés dans le navigateur.
- **Bug trouvé et corrigé** : le navigateur gardait en cache l'ancien `rapport.json` ; après une nouvelle analyse, l'interface montrait l'ancien rapport. Correction : `fetch('rapport.json', { cache: 'no-store' })`. Vérifié : 9 constats, puis 21 après remplacement du fichier.
- **Limite assumée** : sur microblog corrigé, `sentinelle.py` signale encore `_post.html:4` (« probable ») ; le correctif est dans la route, invisible pour le détecteur. La preuve est la mesure (32 → 7 requêtes), pas le JSON « après ».
- Répétition de `DEMO.md` : toutes les commandes passent. Les ms varient d'une exécution à l'autre (démarrage à froid ≈ 4 s) : à l'oral, annoncer « 32 → 7 requêtes » et « environ deux fois plus rapide », pas des ms précises.

---

# Sujet national — Chronicle Archive (4 décembre, ~02 h 15)

Code : dépôt de l'équipe `RAGNAROK-ISITCOM2026/defis-nationale` (commit 8075f15), React 19 + TypeScript + Phaser 4 + Three.js. Préparé avec `national.ps1` : `sujet_national/` (original intact) et `sujet_national-corrige/` (copie corrigée).

## 1. Tri sans IA (0 token)
`sentinelle.py` : 32 fichiers lus, **2 constats en 0,65 s** (`livraison/rapport-national-avant.json`), tous deux RAFRAICHISSEMENT-TROP-FREQUENT « certain ».

## 2. Skill IA (« Réduis la consommation de sujet_national-corrige/src/App.tsx et …/MuseumExperience.tsx »)
| Fiche | Fichier:ligne | Confiance | Décision | Avant | Après |
|---|---|---|---|---|---|
| RAFRAICHISSEMENT-TROP-FREQUENT | `App.tsx:46` | probable (détecteur : certain) | **ne pas corriger** : animation « machine à écrire » de ~1,5 s qui s'arrête seule, sautée si « moins de mouvement » ; ni réseau ni rafraîchissement continu | — | — |
| RAFRAICHISSEMENT-TROP-FREQUENT | `MuseumExperience.tsx:188` | certain | corrigé (copie) : une mise à jour par seconde affichée (`setTimeout` calé sur la seconde) au lieu d'un `setInterval` de 250 ms | 40 rendus de `MuseumExperience` par chasse de 10 s ; fin détectée 122–192 ms après l'échéance | **10 rendus** ; fin détectée 4–14 ms après l'échéance |

Preuve : `mesures/bench_national_chasse.mjs` (Node 26.14, 3 lancements de 10 s, résultats identiques en nombre de rendus). Chasse complète de 90 s (`node mesures/bench_national_chasse.mjs 90`, 1 lancement) : **352 → 90 rendus**, fin détectée 181 → 9 ms après l'échéance, secondes affichées identiques (89 → 0). C'est une **reproduction** de la logique du `useEffect`, pas une mesure dans le navigateur : chaque `setNow` y est compté comme un rendu de `MuseumExperience`. Les `assert` vérifient que les secondes affichées (9 → 0) sont les mêmes et que la chasse ne finit jamais en avance.
Non mesuré : le temps de rendu réel du composant (scène Three.js, carte), le CPU, et la version corrigée n'a pas été compilée (dépendances npm non installées).

Hors périmètre, signalé : `progress.tsx:98` interroge `/api/journal` toutes les 5 s, même onglet caché (au-dessus du seuil de 5 s du détecteur ; même fiche, correction possible : pause quand `document.hidden`).
Après correction : `sentinelle.py sujet_national-corrige` → 1 constat (`App.tsx:46`, laissé volontairement), `livraison/rapport-national-apres.json`.
Gardien : non proposé à l'installation sur la copie (pas de dépôt git dans `sujet_national-corrige/`).

## 3. Coût et ticket
Tokens comptés dans le journal de la session, **entre le lancement du skill et le ticket** (la demande n'était pas la première de la session, donc `cout_tokens.py --cherche` ne s'applique pas) : 44 714 tokens nouveaux (36 283 écrits dans le cache, 8 411 en sortie, 20 en entrée), 1 453 469 relus depuis le cache, 9 appels. Coût en $ non disponible.

| Cas | Coût IA | Gain mesuré | Temps | Rentable après |
|---|---|---|---|---|
| national MuseumExperience.tsx:188 | 44 714 (9 appels) | 40 → 10 rendus React par chasse de 10 s (reproduction) | non mesuré | non calculé (pas de temps mesuré : on ne revendique pas de rentabilité) |
