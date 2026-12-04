# GreenSkill — interface web (Musée des 11 salles)

Interface Angular 22 du skill **greenskill-analyser** (équipe RAGNAROK, Nuit de l'Info 2026, défi GreenSkill).

Elle **n'analyse pas le code** et **n'appelle aucune IA** : elle affiche le rapport produit par `sentinelle.py` (détecteur sans IA, 0 token), allume une salle du musée par fiche détectée, et prépare un prompt à coller dans Claude Code. Pas de serveur, pas d'API, gratuite.

## Lancer

```
npm ci
npx ng serve
```
Puis ouvrir `http://localhost:4200/`.

Version compilée : `npx ng build`, puis servir `dist/greenskill/browser/` (par exemple `python -m http.server 4200 --directory dist/greenskill/browser`).

## Afficher le rapport d'un projet

Depuis le dossier du skill :
```
python .claude/skills/greenskill-analyser/sentinelle.py <dossier-du-projet> --json <dossier-interface>/public/rapport.json
```
Puis reconstruire (`npx ng build`) ou recharger `ng serve`. On peut aussi charger un rapport avec le bouton de l'interface (le rapport reste sur l'ordinateur).

Le rapport fourni (`public/rapport.json`) est celui du sujet national (2 constats, écrit par `national.ps1`). Pour un autre projet, le remplacer par son rapport.

## Ce que fait l'interface

- **Rapport** : chaque constat est vérifié (fichier, ligne entière positive, fiche, confiance `certain`/`probable`, message). Un rapport mal formé est refusé avec la raison (« Rapport invalide : … ») et le rapport précédent reste affiché. Une fiche inconnue est acceptée : le constat s'affiche, sans allumer de salle.
- **Musée** : 11 salles, une par fiche de `fiches.md` (dont REACT-EFFET, « Le Salon des Échos »).
- **Copier le prompt** : « Réduis la consommation de <fichiers> » + les constats, et la méthode du skill (décider « corriger » ou « ne pas corriger », demander l'accord, mesurer ou écrire « non mesuré »). Si le navigateur refuse l'accès au presse-papiers, une méthode de secours copie quand même.
- **Sécurité** : les textes du rapport sont affichés comme du texte (`{{ }}`), jamais comme du HTML.

## Tests

```
npx ng test --watch=false
```
6 tests : création, 11 salles (une par fiche), contenu du prompt, rapports valides acceptés, rapports invalides refusés.

Vérifié le 4 décembre dans un navigateur : 21 constats, 9 salles allumées sur 11 avec le rapport des pièges, copie du prompt (4 094 caractères), rapport invalide refusé.
