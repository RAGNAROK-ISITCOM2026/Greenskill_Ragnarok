# Démo GreenSkill — 2 minutes

Fil rouge : **un skill qui applique la sobriété à lui-même** (tri sans IA, correction seulement si c'est rentable, chaque gain prouvé et comparé à son coût en tokens).

## À préparer avant (5 min)

Tout se lance depuis la racine `greenskill-lab` (ou depuis le dossier `greenskill/` du zip, sauf l'étape C#, voir plus bas).

1. **Terminal 1** : prêt sur la racine.
2. **Environnement microblog** (une seule fois, télécharge ~40 paquets depuis PyPI) :
   ```
   python -m venv open_source/.venv-microblog
   open_source/.venv-microblog/Scripts/python -m pip install -r mesures/requirements-microblog.txt
   ```
   (Linux/macOS : `bin/python` au lieu de `Scripts/python`.)
3. **Lancer la preuve une fois à l'avance** (environ 1 minute) : si elle échoue en direct, on lit les chiffres déjà affichés.
4. **Claude Code** ouvert sur le dossier, avec le skill dans `.claude/skills/greenskill-analyser/`.
5. **BILAN.md** ouvert à la section 5 (seuil de rentabilité).
6. Copier les commandes ci-dessous dans un bloc-notes, pour ne rien taper à la main.

**Répétition du 4 décembre (toutes les commandes lancées)** : tri microblog ✅ (0,4 s), tri C# ✅ (0,4–0,5 s ; **4 s au tout premier lancement à froid** : lancer chaque commande une fois avant la démo), diff ✅, preuve microblog ✅ (environ 30 s : la lancer **avant** et garder le résultat à l'écran), ticket ✅, commande de secours `cout_tokens.py` ✅.

## Le déroulé

### 0:00 – 0:10 · Accroche
> « Notre skill détecte et corrige le code qui gaspille. Mais l'IA consomme aussi de l'énergie. Alors il trie d'abord sans IA, il ne corrige que si c'est rentable, et il prouve chaque gain. »

### 0:10 – 0:30 · Tri à 0 token (Python)
```
python .claude/skills/greenskill-analyser/sentinelle.py open_source/microblog
```
Ce qui s'affiche :
```
_post.html:4  [ORM-PARESSEUX] (probable)  post.author lu à chaque tour de boucle ...
bootstrap_wtf.html:64  [ORM-PARESSEUX] (probable)  field.widget lu à chaque tour de boucle ...
```
> « Moins d'une demi-seconde, 0 token. Il pointe la vraie fuite : `post.author` lu dans une boucle, une requête SQL cachée par post. La 2e ligne est un faux positif connu : c'est l'IA qui tranche ensuite. »

### 0:30 – 0:40 · Le C#, cité par le sujet
```
python .claude/skills/greenskill-analyser/sentinelle.py open_source/aspnetcore-realworld-example-app
```
Ce qui s'affiche (entre autres) :
```
ProfileReader.cs:38  [CHARGEMENT-EXCESSIF] (probable)  collection Followers chargée en entier pour un simple .Any() ...
```
> « Même chose en C#, 0 token : on charge tous les abonnés juste pour répondre oui ou non. Sur une reproduction .NET 8 du même code : 100 001 lignes lues contre 4 avec la correction. »

(Ce projet n'est pas dans le zip : il se lance depuis `greenskill-lab`. Correction proposée par le skill, mesurée sur une reproduction .NET 8 : `mesures/bench_profile_cs/`, pas dans le vrai projet.)

### 0:40 – 1:05 · Déclenchement par une phrase
Dans Claude Code, taper exactement :
> **Réduis la consommation de la route explore dans open_source/microblog/app/main/routes.py**

Montrer que le skill **greenskill-analyser** se charge tout seul, puis appuyer sur **Échap** (l'analyse complète coûte ~66 000 tokens et plusieurs minutes : on montre le résultat déjà obtenu).

Montrer la correction (2 lignes, `joinedload`) :
```
git diff --no-index open_source/microblog/app/main/routes.py open_source/microblog-corrige/app/main/routes.py
```
> « Le skill a trouvé que le gabarit HTML relance une requête pour chaque auteur. Correction : charger les auteurs avec les posts, en une fois. »

### 1:05 – 1:30 · La preuve
```
open_source/.venv-microblog/Scripts/python mesures/bench_microblog_n1.py
```
> « Même page, mêmes données, HTML identique. **32 requêtes SQL → 7** avec 25 auteurs, et le temps est à peu près divisé par deux. »

(Les millisecondes varient avec la charge de la machine : 22,3 → 11,7 ms au calme, 39–43 → 21–23 ms lors de la répétition du 4 décembre, avec d'autres programmes ouverts. Ne pas lire les ms à voix haute : annoncer « 32 → 7 requêtes » et « environ deux fois plus rapide ». Le nombre de requêtes, lui, ne bouge jamais.)

### 1:30 – 1:55 · Coût en tokens vs gain
```
python .claude/skills/greenskill-analyser/ticket.py --cas "microblog /explore" --session "Réduis la consommation de la route explore" --gain "32 → 7 requêtes SQL" --ms-avant 22.3 --ms-apres 11.7 --par-jour 1000
```
Ce qui s'affiche : le **ticket** (70 206 tokens, 17 appels, 1,04 $ ; ≈ 5,1 à 42,5 Wh ; rentable après 87 000 à 722 000 exécutions, soit 3 mois à 2 ans à 1 000 visites par jour). Le skill produit ce ticket lui-même à la fin de chaque correction.

Commande de secours (tokens seuls) : `python mesures/cout_tokens.py --cherche "Réduis la consommation de la route explore"`.

Puis BILAN.md, section 5 :
> « 70 206 tokens (1,04 $ au tarif de l'API), environ 5 à 42 Wh selon les hypothèses sourcées. Ordre de grandeur : rentable après **86 000 à 720 000 affichages** : 3 mois à 2 ans pour un site à 1 000 visites par jour. Et sur une petite liste, le skill a répondu « ne pas corriger » : jamais rentable. »

### 1:55 – 2:00 · Conclusion
> « Chaque problème découvert par l'IA devient une règle gratuite du détecteur. Le coût en tokens baisse à chaque utilisation. Et le gardien, un hook git à 0 token, empêche ces problèmes de revenir au prochain commit. »

## Option : l'interface web (30 s, si le jury le demande)
Préparer avant : `cd interface`, `npx ng build`, puis `python -m http.server 4200 --directory dist/greenskill/browser` et ouvrir `http://localhost:4200/`.
> « L'interface n'appelle aucune IA : elle affiche le rapport de sentinelle.py, une salle du musée par fiche, et prépare le prompt à coller dans Claude Code. Le prompt rappelle la méthode du skill : décider, demander l'accord, mesurer. »

Pour montrer de **vrais projets** : bouton de chargement → `livraison/rapport-microblog.json` (salle « Château ORM »), puis `livraison/rapport-aspnetcore.json` (« Bibliothèque Surchargée »). Cliquer « Copier le prompt » (« ✓ Prompt copié ! »). Pour la démo, mettre dans `interface/public/rapport.json` le rapport du projet présenté.

## Plan B (si une commande échoue en direct)

| Étape | Résultat à lire |
|---|---|
| Tri Python | `_post.html:4 [ORM-PARESSEUX]` + 1 faux positif connu (`field.widget`) |
| Tri C# | `ProfileReader.cs:38 [CHARGEMENT-EXCESSIF]` |
| Preuve | 25 auteurs : 32 → 7 requêtes, 22,3 → 11,7 ms · 5 auteurs : 12 → 7 requêtes, 14,7 → 11,7 ms · HTML identique |
| Coût | 70 206 tokens (17 appels, 1,04 $ au tarif de l'API), skill `greenskill-analyser` |
| Ticket | 70 206 tokens, 1,04 $ ; 87 000 – 722 000 exécutions (formule de BILAN.md, temps 22,3 → 11,7 ms) |
| Rentabilité | 86 000 – 720 000 affichages (hypothèses : 0,3 – 2,5 Wh par appel, 20 W par cœur CPU) |

## Ce qu'il ne faut pas dire
- Que le C# est corrigé ou mesuré **dans le projet** : il est diagnostiqué, et mesuré seulement sur une **reproduction** .NET 8.
- « 0 faux positif » sans préciser : c'est sur **nos** pièges ; sur microblog il y a 1 faux positif connu (`field.widget`).
- Que les Wh sont mesurés : ce sont des **hypothèses sourcées** (BILAN.md, section 5).
- Que la correction du sujet national est mesurée dans le navigateur : c'est une **reproduction** Node (352 → 90 rendus par chasse de 90 s).
