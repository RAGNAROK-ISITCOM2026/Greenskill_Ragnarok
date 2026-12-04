# Checklist GreenSkill — livrables ↔ texte officiel du défi

État au 3 décembre, soir. Basée sur le texte officiel (objectif, éléments attendus, mode de restitution).

## 1. Ce que demande le défi
| Phrase du défi | Notre preuve | État |
|---|---|---|
| « un ou plusieurs skills d'IA » | `.claude/skills/greenskill-analyser/` (1 skill, 11 fiches) | ✅ |
| Activé par « réduis la consommation de [portion de code] » ou par une commande | Déclenchement automatique testé à l'aveugle (5/5, puis microblog et C#) ; commande `/greenskill-analyser` | ✅ |
| « **détecter** » | `sentinelle.py` : **18/18** pièges (Python, JS, TypeScript/React, C#), 0 faux positif sur nos pièges (1 faux positif connu sur microblog) ; IA à l'aveugle 5/5 | ✅ |
| « et **corriger** » | Corrections **appliquées** et mesurées : `atelier/musee_api.py` (501 → 1 requête SQL, 30 → 1 chargement de modèle) ; microblog `/explore` sur une copie (32 → 7 requêtes SQL, HTML identique) | ✅ |
| « mémoire, cycles CPU, entrées/sorties » | 11 fiches : SQL, ORM, réseau (E/S) ; concaténation, modèle, effet React (CPU) ; graphique, chargement excessif (mémoire) | ✅ |
| Exemple : concaténation au lieu de `StringBuilder` en C# | Fiche CONCAT-BOUCLE + détecteur C# + mesure (50 000 éléments : 12–17 s → 0,6–17 ms) | ✅ |
| Exemple : appels en boucle à un service web | RESEAU-BOUCLE + CONNEXION-NON-REUTILISEE, mesurés (50 connexions → 1) | ✅ |
| Skill IA sur du C# | `ProfileReader.cs` (open source) diagnostiqué à l'aveugle, correction proposée | ⚠️ non appliquée au projet (.NET 10 absent) ; ✅ mesurée sur reproduction .NET 8 : 100 001 → 4 lectures de ligne |
| « structures du code développé pour le **sujet national** » | Sujet en TypeScript + React (pour l'instant) : le détecteur lit `.ts/.tsx/.jsx` | ⏳ code de l'équipe pas encore disponible ; fiche REACT-EFFET ajoutée ; mesure navigateur prête (`mesure_navigateur.js`), comptage des rendus React non testé |

## 2. Mode de restitution : open source + coût en tokens vs gain
| Élément | État |
|---|---|
| Projets open source analysés (microblog, aspnetcore-realworld, flask-realworld, tous MIT) | ✅ `BILAN.md` |
| Coût en tokens de chaque analyse (`mesures/cout_tokens.py`) | ✅ (microblog : 70 206 tokens, 17 appels, 1,04 $ au tarif de l'API) |
| Gain mesuré et relançable | ✅ microblog et musée ; ✅ C# sur reproduction .NET 8 ; ✅ démo React (REACT-EFFET : fetch 11 → 3, rendus 19 → 11) |
| Seuil de rentabilité (énergie) | ✅ avec hypothèses sourcées (Epoch AI, Google, 20 W par cœur) |

## 3. Rendu
| Élément | État |
|---|---|
| `README.md` en français | ✅ |
| `LICENSE` MIT (Équipe RAGNAROK) ; LICENSE de microblog gardée dans les 2 copies | ✅ |
| `constat.md` avec mesures réelles | ✅ (à compléter avec le sujet national) |
| `BILAN.md` (restitution officielle) | ✅ |
| `DEMO.md` (script de 2 minutes) | ✅ |
| Ticket par correction (`ticket.py`) : tokens vs gain vs seuil, produit par le skill (étape 5) | ✅ testé : microblog 87 000 – 722 000 (= BILAN), musée 10 000 – 85 000 (= BILAN), « seuil non calculé » sans temps mesuré |
| Script `national.ps1` (code national → copies, JSON, résumé, interface) | ✅ testé sur une fausse application ; prêt pour le vrai code |
| Répétition de `DEMO.md` (4 décembre) | ✅ toutes les commandes passent ; ms variables : annoncer « 32 → 7 requêtes » et « environ 2× plus rapide » |
| Gardien (`gardien.py`, hook git, 0 token) | ✅ testé dans un dépôt de test (6 scénarios) ; bug Windows corrigé (`python3` du Microsoft Store) |
| Interface web `interface/` (Angular, Musée des 11 salles) dans le dépôt | ✅ 6 tests, vérifiée dans un navigateur (copie du prompt, rapport invalide refusé) |
| Zip `livraison/greenskill-secours.zip` (175 fichiers), testé : s'ouvre, sentinelle et les 2 preuves tournent depuis l'archive | ✅ à refaire après le sujet national |
| Dépôt : seule Hadil (cheffe d'équipe) dépose | ⏳ donner le zip final à Hadil |

## 4. Reste à faire, par priorité
1. **Sujet national** : demander à Hadil le dossier, puis `powershell -ExecutionPolicy Bypass -File national.ps1 -Source <dossier> -Ouvrir` ; sentinelle (0 token) → « Réduis la consommation de … » sur les zones signalées → correction sur une copie avec preuve → `cout_tokens.py` → `constat.md` et `BILAN.md`.
2. **Mesure React** : ✅ testée sur `mesures/demo_react/` (rendus comptés avec le build « profiling » de React ; en production, 0). À refaire sur le sujet national.
3. Refaire le zip final, le vérifier, le donner à Hadil. Mettre le rapport du sujet national dans `interface/public/rapport.json` et reconstruire l'interface.
4. Optionnel : .NET 10 pour mesurer `ProfileReader.cs` dans le vrai projet ; tester sentinelle sur un vrai projet React open source.
