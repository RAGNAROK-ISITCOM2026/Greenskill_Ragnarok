# Checklist GreenSkill — livrables ↔ texte officiel du défi

État au 4 décembre. Basée sur le texte officiel (objectif, éléments attendus, mode de restitution).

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
| « structures du code développé pour le **sujet national** » | Chronicle Archive (React 19 + TypeScript) : sentinelle 2 constats en 0,65 s ; skill : 1 corrigé (`MuseumExperience.tsx:188`), 1 laissé (`App.tsx:46`) | ✅ 352 → 90 rendus par chasse de 90 s (reproduction Node `mesures/bench_national_chasse.mjs`) ; 44 714 tokens ; ⚠️ pas mesuré dans le navigateur |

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
| `constat.md` avec mesures réelles | ✅ (sujet national inclus) |
| `BILAN.md` (restitution officielle) | ✅ |
| `DEMO.md` (script de 2 minutes) | ✅ |
| Ticket par correction (`ticket.py`) : tokens vs gain vs seuil, produit par le skill (étape 5) | ✅ testé : microblog 87 000 – 722 000 (= BILAN), musée 10 000 – 85 000 (= BILAN), « seuil non calculé » sans temps mesuré |
| Script `national.ps1` (code national → copies, JSON, résumé, interface) | ✅ testé sur une fausse application puis sur le sujet national |
| Répétition de `DEMO.md` (4 décembre) | ✅ toutes les commandes passent ; ms variables : annoncer « 32 → 7 requêtes » et « environ 2× plus rapide » |
| Gardien (`gardien.py`, hook git, 0 token) | ✅ testé dans un dépôt de test (6 scénarios) ; bug Windows corrigé (`python3` du Microsoft Store) |
| Interface web `interface/` (Angular, Musée des 11 salles) dans le dépôt | ✅ 6 tests, vérifiée dans un navigateur (copie du prompt, rapport invalide refusé) |
| Zip `livraison/greenskill-secours.zip` (175 fichiers), testé : s'ouvre, sentinelle et les 2 preuves tournent depuis l'archive | ⚠️ ancien zip (avant le sujet national) ; le dépôt GitHub est la version finale |
| Dépôt : seule Hadil (cheffe d'équipe) dépose | ⏳ Hadil dépose le lien du dépôt et le rapport |

## 4. Reste à faire, par priorité
1. ✅ **Sujet national** : analysé, 1 correction prouvée sur reproduction (`constat.md`, `BILAN.md`).
2. **Mesure React** : ✅ testée sur `mesures/demo_react/`. Pas refaite dans le navigateur sur le sujet national (dépendances npm non installées).
3. ✅ Rapport du sujet national dans `interface/public/rapport.json`. Reste : le rapport final (Hadil dépose).
4. Optionnel : .NET 10 pour mesurer `ProfileReader.cs` dans le vrai projet ; tester sentinelle sur un vrai projet React open source.
