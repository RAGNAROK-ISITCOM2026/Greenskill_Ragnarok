# Bilan GreenSkill — coût en tokens vs gain obtenu

Équipe RAGNAROK — Nuit de l'Info 2026 — état au 3 décembre, ~20 h.
Ce bilan répond au mode de restitution du défi : *« montrer comment le skill d'IA a permis de détecter des problèmes de performance de code dans un ou plusieurs projets open source, avec une évaluation du coût en token vs le gain obtenu sur la consommation du code »*.

Règle suivie partout : **mesuré** = relançable par un script du dépôt ; **hypothèse** = écrit comme tel, avec sa source.

---

## 1. La méthode (sobre par construction)

1. **Tri sans IA, 0 token** : `sentinelle.py` parcourt le dossier (≈ 0,2 s pour un projet de 100 fichiers).
2. **Skill IA, seulement sur ce qui est demandé** : « Réduis la consommation de [fichier, fonction, route] ». Le skill diagnostique avec ses fiches (dont « Quand NE PAS corriger »).
3. **Correction minimale, avec accord, sur une copie**, puis **preuve** : script dans `mesures/` avec un `assert` « résultat identique ».
4. **Coût en tokens** : `mesures/cout_tokens.py` lit le journal de session de Claude Code.
5. **Le détecteur apprend** : chaque nouveau cas trouvé par l'IA devient une fiche, puis une règle gratuite de `sentinelle.py`.
6. **Un ticket par correction** (`ticket.py`) : le skill affiche lui-même, à la fin de chaque correction, les tokens dépensés, le gain mesuré et le seuil de rentabilité ci-dessous (section 5). La question « coût en token vs gain » reçoit une réponse **à chaque usage**, pas seulement dans ce bilan.
7. **Le gardien** (`gardien.py`, hook git, 0 token) : une fois le code corrigé, tout **nouveau** gaspillage « certain » est bloqué au commit. Les tokens dépensés pour corriger ne sont pas perdus à la prochaine modification.

---

## 2. Projets open source analysés

| Projet | Langage | Licence | Taille |
|---|---|---|---|
| [miguelgrinberg/microblog](https://github.com/miguelgrinberg/microblog) (commit a975ef6) | Python / Flask / SQLAlchemy | MIT | 34 fichiers source |
| [realworld-apps/aspnetcore-realworld-example-app](https://github.com/realworld-apps/aspnetcore-realworld-example-app) (commit 0b35992) | C# / .NET 10 / EF Core | MIT | 106 fichiers source |
| [gothinkster/flask-realworld-example-app](https://github.com/gothinkster/flask-realworld-example-app) (commit 4b95fb2) | Python / Flask | MIT | 30 fichiers source |

Tous les tests IA ont été faits **à l'aveugle** : session neuve, seule la phrase « Réduis la consommation de … » est donnée. Le skill s'est déclenché seul à chaque fois.

---

## 3. Résultats : ce que le skill a trouvé, ce que ça a coûté, ce que ça rapporte

| Cas | Trouvé par le skill | Tokens nouveaux¹ | Coût équiv. API² | Gain mesuré | Statut |
|---|---|---|---|---|---|
| **microblog** — route `/explore` | N+1 caché : le gabarit `_post.html` lit `post.author` pour chaque post | **70 206** (diagnostic + correction + preuve, 17 appels)³ | 1,04 $ | **32 → 7 requêtes SQL** par page, **22,3 → 11,7 ms** (25 auteurs) ; 12 → 7 requêtes, 14,7 → 11,7 ms (5 auteurs) ; HTML identique | ✅ corrigé (copie) et mesuré |
| **aspnetcore-realworld** — `ProfileReader.cs` | 2 collections entières chargées pour un oui/non → produit cartésien (abonnements × abonnés lignes) | **51 407** (diagnostic, 7 appels) | 0,60 $ | **Reproduction .NET 8** (même modèle, même mapping, même requête ; 200 abonnements, 500 abonnés) : **100 001 → 4** lectures de ligne, **158–186 → 0,12–0,16 ms** ; résultat identique (6 cas). Projet réel non mesuré (.NET 10 absent) | ✅ diagnostiqué ; ⚠️ mesuré sur reproduction |
| **Musée (nos fichiers de test)** — `atelier/musee_api.py` | 4 problèmes, 1 leurre écarté, 1 « corriger si > 50 » | **66 284** (diagnostic + 4 corrections + preuve, 14 appels) | 0,98 $ | **501 → 1** requête SQL ; **30 → 1** chargement de modèle (2,28 s → 58 ms) ; 30 → 1 connexion | ✅ corrigé et mesuré |
| **Musée** — fonction `legende` | Concaténation en boucle, mais liste petite | **40 057** (6 appels) | 0,47 $ | `join` **plus lent** sur 5 éléments → décision **ne pas corriger** | ✅ correction inutile évitée |
| **Sujet national** — `MuseumExperience.tsx:188` | Compte à rebours relancé 4 fois par seconde pour un affichage à la seconde ; `App.tsx:46` laissé (animation courte) | **44 714** (9 appels, compté par fenêtre de temps dans la session) | non disponible | **40 → 10** rendus React par chasse de 10 s (reproduction Node), secondes affichées identiques | ✅ corrigé (copie) ; ⚠️ mesuré sur reproduction |

¹ Texte envoyé pour la première fois + réponses. S'y ajoutent ~0,5 à 1,5 million de tokens **relus depuis le cache** par session (l'historique renvoyé à chaque appel), facturés bien moins cher.
² Équivalent au tarif de l'API (modèle claude-opus-5-5), calculé par Claude Code ; non facturé tel quel avec un abonnement.
³ Recompté le 4 décembre avec `cout_tokens.py --cherche "microblog"`, session fermée : 70 206 tokens nouveaux, 1 704 880 relus depuis le cache, 11 750 en sortie. Le premier comptage (66 641) avait été fait pendant que la session était encore ouverte.

Scripts pour tout relancer :
```
python mesures/cout_tokens.py --cherche "Réduis la consommation de" --md
open_source/.venv-microblog/Scripts/python mesures/bench_microblog_n1.py
python mesures/bench_musee_api.py
```

---

## 4. Le détecteur apprend : les mêmes problèmes, ensuite, pour 0 token

| Projet | Règles d'origine | Après ajout des règles tirées des fiches | Temps | Tokens |
|---|---|---|---|---|
| microblog | 0 alerte | `_post.html:4` ORM-PARESSEUX ✅ (+ 1 faux positif connu : `field.widget`) | 0,15 s | 0 |
| aspnetcore-realworld | 1 alerte (test, à ne pas corriger) | + `ProfileReader.cs:38` ✅ et `Comments/Create.cs:37` ✅ CHARGEMENT-EXCESSIF | 0,19 s | 0 |
| `pieges/` (non-régression) | 12/12, 0 faux positif | 12/12, 0 faux positif ; puis **16/16** après l'ajout de TypeScript/React, puis **18/18** avec REACT-EFFET (voir ci-dessous) | — | 0 |

« 0 faux positif » vaut **sur nos fichiers pièges**, que nous avons écrits nous-mêmes. Sur microblog, le détecteur a **1 faux positif connu** (`field.widget`).

**TypeScript et React (3 décembre, soir).** Le sujet national est développé (pour l'instant) en TypeScript + React. `sentinelle.py` lit désormais les `.ts`, `.tsx` et `.jsx` avec les règles JavaScript, et repère aussi `ids.map(id => fetch(...))` écrit sur une ligne. Nouveau fichier de test `pieges/galerie.tsx` : **16/16** pièges au total, 0 faux positif, mêmes alertes qu'avant sur les autres projets. Pas encore testé sur un vrai projet React.

**Démo React mesurée (4 décembre).** `mesures/demo_react/` : un vrai composant React 19, scénario de 10 s (galerie affichée, cachée, réaffichée), mesuré avec `mesure_navigateur.js`, 2 passages identiques : requêtes `fetch` **11 → 3**, minuteries encore actives **3 → 1**, rendus React **19 → 11**, octets 198 → 54, affichage identique. Correction de 2 lignes (fiche REACT-EFFET), écrite à la main pour valider la fiche et l'outil, pas par le skill. Découverte : en build de **production**, React n'appelle pas `<Profiler onRender>` (0 rendu compté) ; il faut le build « profiling » ou le mode développement. C'est maintenant écrit dans l'outil.

**Fiche REACT-EFFET (4 décembre).** Nouvelle fiche et nouvelle règle : `useEffect` sans tableau de dépendances qui appelle le réseau (relancé à chaque rendu), et `setInterval` dans un `useEffect` sans `clearInterval`. Pièges : **18/18**, 0 faux positif ; un leurre (`useEffect` avec `[]`) n'est pas signalé ; alertes inchangées sur microblog, aspnetcore-realworld, flask-realworld et `atelier/`. Pas encore testée sur un vrai projet React.

Coût de la découverte : ~40 000 à 70 000 tokens par cas, **une fois**. Ensuite, le repérage est gratuit ; l'IA ne sert plus qu'à confirmer et corriger.

---

## 5. Seuil de rentabilité : quand la correction rembourse-t-elle les tokens ?

Les tokens et les requêtes SQL ne sont pas la même unité. Pour les comparer, on passe tout en énergie, **avec des hypothèses** :

- **Énergie d'un appel à l'IA (hypothèse)** : basse = **0,3 Wh** (estimation [Epoch AI](https://epoch.ai/gradient-updates/how-much-energy-does-chatgpt-use) pour une requête ChatGPT typique ; Google mesure [0,24 Wh](https://cloud.google.com/blog/products/infrastructure/measuring-the-environmental-impact-of-ai-inference) pour une requête Gemini médiane) ; haute = **2,5 Wh** (Epoch AI, requête avec ~10 000 tokens d'entrée). Nos appels relisent un long contexte (en cache) : la vraie valeur est probablement entre les deux, peut-être au-dessus. Non vérifiable de l'extérieur.
- **Énergie économisée par exécution (hypothèse)** : temps serveur gagné (**mesuré**) × **20 W** (un cœur de processeur actif).
- **Formule** : `seuil = (appels × Wh par appel) / (ms gagnées × 20 W)`.

| Correction | Énergie IA dépensée (basse – haute) | Gain par exécution | Seuil de rentabilité |
|---|---|---|---|
| microblog `/explore`, 25 auteurs | 5,1 – 42,5 Wh | 10,7 ms ≈ 59 µWh | **≈ 86 000 – 720 000 affichages** |
| microblog `/explore`, 5 auteurs | 5,1 – 42,5 Wh | 3,1 ms ≈ 17 µWh | ≈ 300 000 – 2,5 millions d'affichages |
| musée, modèle chargé au démarrage | 4,2 – 35 Wh | 74 ms ≈ 412 µWh | **≈ 10 000 – 85 000 requêtes** |

Lecture :
- **Ce sont des ordres de grandeur, pas des mesures** : l'énergie par appel d'IA et les 20 W sont des hypothèses. Le message à retenir : la correction de microblog est rentable après **quelques centaines de milliers d'affichages** (entre 10⁵ et 10⁶).
- Un site à **1 000 visites par jour** rembourse la correction de microblog en **3 mois à 2 ans** ; à **100 000 visites par jour**, en **1 à 7 jours**. Ensuite, chaque visite est un gain net, pour toujours.
- Ces gains sont **un minimum** : nos mesures utilisent SQLite sur le même disque. Avec une vraie base sur le réseau (PostgreSQL, cloud), chaque requête évitée économise aussi un aller-retour réseau et du CPU côté base : le seuil baisse fortement.
- Le cas `legende` montre l'inverse : sur une petite liste, la correction **ne serait jamais rentable**. Le skill l'a dit et n'a rien changé.

**Conclusion : une correction éco-conçue n'est pas toujours rentable.** Elle l'est sur le code exécuté souvent (routes web, boucles sur des données qui grossissent). C'est pourquoi le skill :
1. trie d'abord **sans IA** (0 token) ;
2. ne corrige que ce qui est demandé, avec une section **« Quand NE PAS corriger »** dans chaque fiche ;
3. **prouve** chaque gain par une mesure relançable ;
4. transforme chaque découverte en règle gratuite, pour que **le coût en tokens baisse à chaque utilisation**.

---

## 6. Ce qui n'est pas fait ou pas mesuré (honnêteté)

- Correction C# (`ProfileReader.cs`) : proposée par le skill, **non appliquée au projet** (il exige le SDK .NET 10). Elle est **mesurée sur une reproduction .NET 8** (`mesures/bench_profile_cs/`, même modèle et même mapping EF Core) : le gain réel dépend de la base (SQL Server dans le projet, SQLite en mémoire ici) et du nombre d'abonnés. Le script de reproduction a été écrit pendant la revue ; ses tokens ne sont pas comptés à part.
- Énergie de l'IA et du serveur : **hypothèses** publiques, pas des mesures. Le CO₂ n'est pas estimé (dépend du pays et du data center).
- Sujet national (Chronicle Archive, React + TypeScript + Three.js) : skill appliqué le 4 décembre sur 2 fichiers (voir `constat.md`). 1 correction (compte à rebours de la chasse : 40 → 10 rendus par chasse de 10 s) prouvée sur une **reproduction** Node, pas mesurée dans le navigateur ; temps non mesuré, donc seuil de rentabilité non calculé. Le comptage des rendus React de `mesure_navigateur.js` a été testé sur `mesures/demo_react/`, pas sur le sujet national.
- Nos fichiers de test (`pieges/`, `test_aveugle/`, `atelier/musee_api.py`) ont été écrits par nous : les résultats sur ces fichiers montrent que l'outil marche, pas qu'il est meilleur qu'un autre. Le résultat qui compte le plus est celui sur microblog, un projet que nous n'avons pas écrit.
- Le détecteur a un faux positif connu (`field.widget`) et ne sait pas si une relation est déjà chargée par `joinedload` : il dit « probable » et laisse l'IA décider.
