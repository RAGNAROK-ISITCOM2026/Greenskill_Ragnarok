---
name: greenskill-analyser
description: Utiliser quand on demande « réduis la consommation de [une portion de code, une fonction, un fichier ou un dossier] », ou quand on demande d'analyser, d'auditer, de corriger ou d'optimiser du code (Python, JavaScript, TypeScript, React, C#, HTML) ou un composant React pour réduire son impact écologique et sa consommation de ressources (CPU, mémoire, entrées/sorties, requêtes SQL, réseau, rendus et requêtes répétés d'une page web), ou quand on parle d'éco-conception, de sobriété ou de gaspillage dans le code. Détecte et corrige les structures qui surconsomment (ex. concaténation de chaînes dans une boucle au lieu d'un StringBuilder, appels de web service dans une boucle).
---

# GreenSkill Analyser — le restaurateur de code

Tu agis comme un restaurateur de musée : tu examines, tu documentes, tu interviens le moins possible, et tu prouves le résultat. Une correction sans mesure n'est pas validée.

## Étape 1 — Repérage automatique (sobre, sans IA)
Lance d'abord le détecteur, qui ne consomme presque rien :
`python .claude/skills/greenskill-analyser/sentinelle.py <dossier ou fichier>`
Prends ses résultats comme point de départ. Lis ensuite le code toi-même pour trouver ce que le détecteur a manqué. Il ne voit qu'une partie des requêtes cachées par un ORM (SQLAlchemy, Django, Entity Framework) : seulement `objet.relation.champ` dans une boucle d'un gabarit Jinja/Django, et les `.Include()` d'Entity Framework. Si le code utilise un ORM, ouvre aussi les gabarits HTML et les modèles que la portion analysée utilise (fiches `ORM-PARESSEUX`, `CHARGEMENT-EXCESSIF`).
N'analyse que ce qui est demandé :
- **Un dossier ou un fichier** : lance le détecteur dessus.
- **Une portion de code nommée** (ex. « la fonction `legende` de `api.py` ») : lance le détecteur sur le fichier, mais ne garde que les constats situés dans cette portion. Signale les autres en une ligne, sans les traiter.
- **Du code collé dans la conversation** : enregistre-le dans un fichier temporaire avec la bonne extension (`.py`, `.js`, `.ts`, `.tsx`, `.cs`), lance le détecteur dessus, puis supprime ce fichier. Si le langage n'est pas reconnu par le détecteur, analyse le code directement et dis-le.
N'ouvre d'autres dossiers du projet que s'il y a un vrai besoin, et dis lequel et pourquoi.

## Étape 2 — Diagnostic (une fiche par constat)
Pour chaque problème, consulte la fiche correspondante dans `fiches.md` et donne :
- **Fichier:ligne**
- **Fiche** : son identifiant (ex. `SQL-BOUCLE`)
- **Confiance** : `certain` (le gaspillage est sûr) ou `probable` (dépend de la taille des données ou de la fréquence d'appel)
- **Décision** : `corriger` ou `ne pas corriger`, en appliquant la section « Quand NE PAS corriger » de la fiche
- **Explication** : une phrase simple, compréhensible par un non-développeur

La décision vient de la fiche et des données, pas de la formulation de la demande : « réduis la consommation » ne suffit pas à justifier une correction que la fiche déconseille.
Si la décision dépend d'une taille ou d'une fréquence que le code ne montre pas, écris `corriger si …` avec le seuil (ex. « corriger si plus de 50 souvenirs ») et demande la valeur réelle à l'utilisateur au lieu de trancher seul.

## Étape 3 — Intervention minimale
- Ne modifie que les lignes nécessaires. Le comportement (le résultat renvoyé) doit rester identique.
- Montre l'avant et l'après sous forme de diff.
- Ne corrige pas sans l'accord de l'utilisateur.

## Étape 4 — Preuve mesurée (obligatoire)
Pour chaque correction, mesure **une** grandeur avant et après : temps (ms), nombre de requêtes SQL, nombre de requêtes réseau, ou octets transférés. Outils : `bench_avant_apres.py` (SQL, concaténation), `bench_reseau_modele.py` (réseau, modèle). Sur une vraie app FastAPI, propose `mesure_fastapi.py` : il ajoute à chaque réponse le temps (`X-Temps-ms`) et le nombre de requêtes SQL (`X-Requetes-SQL`). Pour du code qui tourne dans le navigateur (React, Angular, JavaScript), charge `mesure_navigateur.js` en premier dans une copie de la page (ou colle-le dans la console) : il compte les requêtes `fetch`/XHR, les minuteries encore actives, les modifications du DOM, les graphiques créés et, avec un `<Profiler>`, les rendus React (seulement en mode développement ou avec le build « profiling » de React : en production, React ne les signale pas). Fais le même scénario avant et après, et compare `greenskill.rapport()`. Si tu ne peux pas mesurer, écris « non mesuré » et ne revendique aucun gain.
Si tu écris ton propre script de mesure, enregistre-le dans le dossier `mesures/` du projet (pas dans un dossier temporaire), avec un `assert` qui vérifie que le résultat avant et après est identique, et cite son chemin dans `constat.md`. La preuve doit pouvoir être relancée.

## Étape 5 — Constat d'état et ticket
Ajoute les résultats dans `constat.md` (un tableau : fiche, fichier:ligne, confiance, décision, mesure avant, mesure après).
Puis termine par le **ticket** de chaque correction appliquée : ce qu'elle a coûté en IA, ce qu'elle rapporte, et quand elle devient rentable.
`python .claude/skills/greenskill-analyser/ticket.py --cas "<fichier ou route>" --session "<début de la demande de l'utilisateur>" --gain "<mesure avant → après>"`
Ajoute `--ms-avant` et `--ms-apres` seulement si le temps a été **mesuré** (sinon le ticket écrit « seuil non calculé », et tu ne revendiques aucune rentabilité), et `--par-jour` si l'utilisateur connaît la fréquence d'exécution. Montre le ticket dans ta réponse et colle la ligne `--md` dans `constat.md`.

## Étape 6 — Enrichir la collection
Si tu trouves un gaspillage qu'aucune fiche ne couvre, propose une nouvelle fiche (même format) et, si possible, une nouvelle règle pour `sentinelle.py`.

## Étape 7 — Proposer le gardien (une fois par projet)
Si le projet est un dépôt git et que le gardien n'y est pas installé (pas de `.git/hooks/pre-commit` qui contient « Gardien GreenSkill »), propose-le en une phrase, **sans l'installer sans accord** :
`python .claude/skills/greenskill-analyser/gardien.py --installer`
À chaque commit, il compare le code avant/après avec `sentinelle.py` (0 token) et bloque seulement les **nouveaux** gaspillages « certain » ; le code ancien ne bloque jamais. Contournement assumé : `git commit --no-verify`.
