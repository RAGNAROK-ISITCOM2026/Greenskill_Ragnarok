# Fiches de restauration

## SQL-BOUCLE — requête SQL dans une boucle (problème « N+1 »)
- **Repérer** : `execute(...)` à l'intérieur d'un `for` ou `while`.
- **Pourquoi c'est coûteux** : 100 œuvres = 101 requêtes au lieu d'une. Chaque requête coûte du CPU et des accès disque.
- **Corriger** : une seule requête avec `JOIN` ou `WHERE id IN (...)`, puis regrouper en Python.
- **Quand NE PAS corriger** : boucle courte et fixe (ex. 3 tables créées au démarrage, exécutée une seule fois).
- **Mesure de référence** : avec SQLite en mémoire, 2 001 requêtes → 1, mais le temps ne baisse que de ~10 % (pas de réseau ni de disque). Le gain en temps est bien plus grand avec une vraie base sur disque ou sur le réseau. Prouver avec le **nombre de requêtes**, pas seulement le temps.

## ORM-PARESSEUX — requête SQL cachée dans une boucle (N+1 par chargement paresseux)
- **Repérer** : une requête qui charge une liste d'objets via un ORM, puis une boucle qui lit une **relation** de chaque objet. La boucle est souvent dans un **gabarit HTML**, pas dans la route : `{% for post in posts %} … {{ post.author.username }}` (Jinja/Django), `@foreach (var a in articles) { @a.Author.Name }` (Razor). Ouvrir le gabarit rendu par la route. `sentinelle.py` signale `objet.relation.champ` lu dans une boucle `{% for %}` de gabarit Jinja/Django, y compris à travers un `{% include %}` ; il ne sait pas si la relation est déjà chargée (`joinedload`) : à vérifier dans la requête. Faux positif connu : un objet qui n'est pas un modèle d'ORM (ex. `field.widget` d'un formulaire) → ne pas corriger.
  - SQLAlchemy : `relationship(...)` sans `lazy=` explicite → paresseux par défaut.
  - Django : `obj.cle_etrangere` dans une boucle sans `select_related` / `prefetch_related`.
  - Entity Framework (C#) : navigation lue dans une boucle avec le chargement paresseux activé (`UseLazyLoadingProxies`), sans `Include`.
- **Pourquoi c'est coûteux** : on ne voit qu'une requête dans le code, mais l'ORM en envoie une de plus pour chaque objet (ou chaque objet lié différent) : 25 posts = jusqu'à 25 requêtes en plus.
- **Corriger** : charger la relation avec la liste. SQLAlchemy `.options(so.joinedload(Post.author))` pour une relation vers **un** objet, `selectinload` pour une **collection** ; Django `select_related` / `prefetch_related` ; EF Core `.Include(x => x.Author)`.
- **Quand NE PAS corriger** : la relation n'est pas lue dans la boucle ; ou la liste fait 1 ou 2 éléments ; ou c'est une collection volumineuse qu'on n'affiche pas en entier (charger tout serait pire, voir CHARGEMENT-EXCESSIF). Ne pas utiliser `joinedload` sur une collection avec une pagination `LIMIT` : il multiplie les lignes (préférer `selectinload`).
- **Mesure de référence** (`mesures/bench_microblog_n1.py`, projet open source microblog, page `/explore`, 25 posts, médiane de 50 rendus) : 25 auteurs différents : 32 → **7 requêtes**, 22 → 12 ms ; 5 auteurs : 12 → 7 requêtes, 15 → 12 ms ; HTML identique. Compter les requêtes avec l'événement SQLAlchemy `before_cursor_execute`.

## CHARGEMENT-EXCESSIF — charger des collections entières pour une petite réponse
- **Repérer** : des collections chargées en entier puis seulement testées ou comptées en mémoire.
  - C# : `.Include(x => x.Liste)` suivi seulement de `.Any(...)`, `.Count()` ou `.Contains(...)` ; ou `.Include(x => x.Commentaires)` juste pour **ajouter** un élément.
  - Python : `len(obj.relation)`, `x in obj.relation`, `any(... for x in obj.relation)` sur une relation chargée ; `query.all()` puis `len(...)`.
- **Pourquoi c'est coûteux** : toutes les lignes liées sont lues, transférées et transformées en objets. Avec **deux** `Include` de collections dans une même requête, la base renvoie un produit cartésien : 200 abonnements × 500 abonnés = 100 000 lignes pour un seul oui/non. En EF Core, sans `AsNoTracking`, chaque objet est en plus suivi en mémoire.
- **Corriger** : poser la question à la base. C# `AnyAsync(...)`, `CountAsync(...)`, ou projection `Select(x => x.Liste.Any(...))` ; pour ajouter un élément, renseigner la clé étrangère (`ArticleId = …`) au lieu de charger la collection. Python : `sa.select(sa.func.count())…`, `exists()`, ou une requête filtrée.
- **Quand NE PAS corriger** : les collections chargées sont réutilisées ensuite dans la même requête HTTP, ou elles restent toujours minuscules (2-3 éléments).
- **Mesure** : compter les **lignes lues** (intercepteur EF Core `DbCommandInterceptor`, ou `cursor.rowcount` / nombre d'objets créés), pas seulement le temps ni le nombre de requêtes (souvent 1 avant comme après).
- **Détecteur** : `sentinelle.py` (C#) signale un `.Include(x => x.Liste)` suivi, dans les 25 lignes, de `.Liste.Any/Count/Contains/Add(`, et prévient d'un produit cartésien possible si plusieurs `Include` se suivent.
- **Exemple réel** : `aspnetcore-realworld-example-app`, `Profiles/ProfileReader.cs` (2 `Include` pour un test d'existence) et `Comments/Create.cs` (tous les commentaires chargés pour en ajouter un). Projet réel non mesuré (.NET 10) ; **reproduction .NET 8** de `ProfileReader.cs` (`mesures/bench_profile_cs/`, 200 abonnements × 500 abonnés) : 1 requête et **100 001** lectures de ligne → 2 requêtes `AnyAsync` et **4** lectures ; 158–186 ms → 0,12–0,16 ms ; résultat identique.

## RESEAU-BOUCLE — appel réseau dans une boucle
- **Repérer** : `fetch(`, `requests.get(`, `urlopen(` (JS, Python), `client.GetAsync(`, `GetStringAsync(` (C#) dans une boucle.
- **Pourquoi** : chaque appel = connexion, latence, octets transférés.
- **Corriger** : un seul appel groupé (ex. `/api/oeuvres?ids=1,2,3`), ou mise en cache. Si l'API n'a pas d'appel groupé : au moins réutiliser la connexion (voir CONNEXION-NON-REUTILISEE).
- **Quand NE PAS corriger** : l'API ne propose pas d'appel groupé et la liste fait 2 ou 3 éléments.
- **Mesure de référence** (`bench_reseau_modele.py`, serveur local, 50 œuvres) : 50 connexions et 669–748 ms → `Session` : 1 connexion, 92–111 ms → appel groupé : 1 requête, 4,5–21 ms.

## CONNEXION-NON-REUTILISEE — nouvelle connexion à chaque appel HTTP
- **Repérer** : Python `requests.get(` / `requests.post(` appelé directement (sans `requests.Session()`) dans une route ou une boucle ; C# `new HttpClient(` dans une méthode ou une boucle.
- **Pourquoi c'est coûteux** : chaque appel ouvre une nouvelle connexion TCP (et TLS en HTTPS) : plusieurs allers-retours réseau et du CPU avant même d'envoyer la question. En C#, créer un `HttpClient` par appel peut aussi épuiser les ports du serveur.
- **Corriger** : Python, une `requests.Session()` créée une fois et réutilisée ; C#, un seul `HttpClient` partagé (`static readonly`) ou `IHttpClientFactory`. Ajouter un `timeout` (Python) pour qu'un serveur lent ne bloque pas tout.
- **Quand NE PAS corriger** : un seul appel dans un script lancé une fois.
- **Mesure de référence** : passer à `Session` fait tomber 50 connexions à 1 et le temps de ~700 ms à ~100 ms (serveur local, sans TLS : le gain réel est plus grand).

## MODELE-PAR-REQUETE — modèle d'IA entraîné ou chargé à chaque requête
- **Repérer** : `.fit(`, `joblib.load(`, `pickle.load(` dans une fonction de route FastAPI (`@app.get`, `@app.post`).
- **Pourquoi** : on refait un travail lourd à chaque visiteur.
- **Corriger** : charger ou entraîner une fois au démarrage, garder le modèle en mémoire.
- **Quand NE PAS corriger** : le modèle doit vraiment changer à chaque appel (rare).

## CONCAT-BOUCLE — concaténation de chaînes dans une boucle
- **Repérer** : `texte += ...` dans une boucle (Python, C#, Java). En C#, seulement si `texte` est une `string` (un `int total += v` n'est pas concerné).
- **Pourquoi** : en C# ou Java, une chaîne ne peut pas être modifiée : chaque `+=` crée une nouvelle chaîne et recopie tout le texte déjà construit. Avec n tours, on recopie environ n²/2 caractères (d'où le `StringBuilder`).
- **Corriger** : Python `"".join(liste)` ; C# `var sb = new StringBuilder();` puis `sb.Append(s).Append(" / ");` dans la boucle et `sb.ToString()` à la fin, ou `string.Join(" / ", liste)`.
- **Quand NE PAS corriger** : petite liste (quelques dizaines d'éléments). On dit parfois que Python optimise `+=` : notre mesure (200 000 éléments, Python 3.10, Windows) donne pourtant ~1 200 ms avec `+=` contre ~40–85 ms avec `join`. Toujours mesurer.
- **Mesure C#** (`mesures/bench_concat_cs`, .NET 8, 3 runs) : 1 000 éléments : `+=` 4–7 ms contre `StringBuilder` 0,03–0,04 ms ; 50 000 éléments : `+=` 12–17 **secondes** contre 0,6–17 ms. 5 éléments : différence négligeable (< 0,01 ms).

## DOM-BOUCLE — `innerHTML +=` dans une boucle (JavaScript)
- **Pourquoi** : le navigateur relit et redessine tout le contenu à chaque tour.
- **Corriger** : construire une chaîne (ou un `DocumentFragment`) et l'écrire une seule fois.
- **Quand NE PAS corriger** : 2 ou 3 éléments seulement.

## GRAPHIQUE-RECREE — `new Chart(...)` à chaque rafraîchissement
- **Pourquoi** : on détruit et reconstruit tout le graphique, et l'ancien peut rester en mémoire.
- **Corriger** : créer le graphique une fois, puis modifier `chart.data` et appeler `chart.update()`.
- **Quand NE PAS corriger** : le graphique est créé une seule fois au chargement.

## REACT-EFFET — `useEffect` qui se relance ou ne s'arrête jamais (React)
- **Repérer** :
  - `useEffect(() => { … fetch(…) … })` **sans** tableau de dépendances (pas de `, [...]` à la fin) : l'effet se relance après **chaque** rendu ;
  - `setInterval(…)` lancé dans un `useEffect` **sans** `return () => clearInterval(…)` : la minuterie continue après la disparition du composant, et une nouvelle s'ajoute à chaque montage.
  - `sentinelle.py` signale ces deux cas quand le `fetch` / `axios` / `setInterval` est écrit **dans** l'effet. Il ne voit pas un `fetch` caché dans une fonction appelée par l'effet : à vérifier à la main.
- **Pourquoi c'est coûteux** : une requête réseau à chaque rendu (et si la réponse met à jour l'état, elle provoque un nouveau rendu, donc une nouvelle requête : boucle sans fin) ; des minuteries qui s'accumulent en mémoire et en CPU.
- **Corriger** : ajouter le tableau de dépendances (`[]` pour une seule fois au montage, `[id]` si l'effet dépend de `id`) ; renvoyer une fonction de nettoyage `return () => clearInterval(minuterie);`.
- **Quand NE PAS corriger** : l'effet sans dépendances ne fait qu'un travail local très léger (ex. changer le titre de la page) ; la minuterie est déjà arrêtée ailleurs (ex. `clearInterval` dans un autre gestionnaire).
- **Mesure** : `mesure_navigateur.js` : comparer le nombre de requêtes `fetch`, de minuteries actives et de rendus pour le même scénario avant/après. Démo `mesures/demo_react/` (React 19, 10 s, galerie affichée/cachée/réaffichée) : `fetch` **11 → 3**, minuteries actives **3 → 1**, rendus **19 → 11**, affichage identique. Pour compter les rendus, utiliser le build « profiling » de React ou le mode développement (en production, `onRender` n'est pas appelé). Pas encore mesuré sur un vrai projet.

## RAFRAICHISSEMENT-TROP-FREQUENT — `setInterval` < 5 s
- **Pourquoi** : des requêtes en continu, même quand rien ne change ou que l'onglet est caché.
- **Corriger** : intervalle plus long, et pause quand `document.hidden` est vrai.
- **Quand NE PAS corriger** : vraie donnée temps réel nécessaire (rare dans un musée).
