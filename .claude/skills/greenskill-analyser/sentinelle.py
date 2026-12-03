"""Sentinelle : détecteur sobre (sans IA) de gaspillages dans du code Python, JavaScript et C#.

Usage :
  python sentinelle.py <fichier ou dossier>            -> liste des constats
  python sentinelle.py <dossier> --score               -> score sur les fichiers pièges (PIEGE / LEURRE)
  python sentinelle.py <dossier> --json rapport.json   -> rapport JSON (UTF-8) pour l'interface web
Licence MIT.
"""
import ast
import json
import re
import time
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")

SQL_CALLS = {"execute", "executemany"}
HTTP_VERBES = {"get", "post", "put", "delete", "patch"}
NET_CALLS = {(lib, v) for lib in ("requests", "httpx") for v in HTTP_VERBES}
MODEL_CALLS = {("pickle", "load"), ("joblib", "load")}
ROUTE_DECORATORS = {"get", "post", "put", "delete", "patch"}


def constat(fichier, ligne, fiche, confiance, message):
    return {"fichier": str(fichier), "ligne": ligne, "fiche": fiche, "confiance": confiance, "message": message}


# ---------------------------------------------------------------- Python (arbre syntaxique)
class AnalyseurPython(ast.NodeVisitor):
    def __init__(self, fichier):
        self.fichier = fichier
        self.boucles = []          # pile des boucles englobantes
        self.dans_route = False    # sommes-nous dans une route FastAPI ?
        self.constats = []

    def _boucle(self, node):
        self.boucles.append(node)
        self.generic_visit(node)
        self.boucles.pop()

    visit_For = visit_While = visit_AsyncFor = _boucle

    def visit_FunctionDef(self, node):
        avant = self.dans_route
        self.dans_route = any(
            isinstance(d, ast.Call) and isinstance(d.func, ast.Attribute) and d.func.attr in ROUTE_DECORATORS
            for d in node.decorator_list
        )
        self.generic_visit(node)
        self.dans_route = avant

    visit_AsyncFunctionDef = visit_FunctionDef

    def visit_Call(self, node):
        f = node.func
        if isinstance(f, ast.Attribute):
            base = f.value.id if isinstance(f.value, ast.Name) else None
            if self.boucles and f.attr in SQL_CALLS:
                # Boucle sur une liste écrite en dur (ex. 3 tables) : probablement sans gravité.
                fixe = isinstance(getattr(self.boucles[-1], "iter", None), (ast.Tuple, ast.List))
                self.constats.append(constat(self.fichier, node.lineno, "SQL-BOUCLE",
                                             "probable" if fixe else "certain", "Requête SQL dans une boucle"))
            if self.boucles and (base, f.attr) in NET_CALLS:
                self.constats.append(constat(self.fichier, node.lineno, "RESEAU-BOUCLE", "certain",
                                             "Appel réseau dans une boucle"))
            elif self.dans_route and (base, f.attr) in NET_CALLS:
                # Hors boucle, mais rejoué à chaque visiteur : nouvelle connexion à chaque fois.
                self.constats.append(constat(self.fichier, node.lineno, "CONNEXION-NON-REUTILISEE", "probable",
                                             f"{base}.{f.attr}() sans Session dans une route"))
            if self.dans_route and ((base, f.attr) in MODEL_CALLS or f.attr == "fit"):
                self.constats.append(constat(self.fichier, node.lineno, "MODELE-PAR-REQUETE", "certain",
                                             "Modèle chargé/entraîné à chaque requête"))
        self.generic_visit(node)

    def visit_AugAssign(self, node):
        texte = any(isinstance(n, ast.JoinedStr) or (isinstance(n, ast.Constant) and isinstance(n.value, str))
                    for n in ast.walk(node.value))
        if self.boucles and isinstance(node.op, ast.Add) and texte:
            self.constats.append(constat(self.fichier, node.lineno, "CONCAT-BOUCLE", "probable",
                                         "Concaténation de chaînes dans une boucle"))
        self.generic_visit(node)


def analyser_python(fichier):
    a = AnalyseurPython(fichier)
    a.visit(ast.parse(fichier.read_text(encoding="utf-8")))
    return a.constats


# ---------------------------------------------------------------- JavaScript / TypeScript / React (suivi des accolades)
EXT_JS = (".js", ".jsx", ".ts", ".tsx")  # TypeScript et JSX passent par les mêmes règles que le JS
RE_BOUCLE = re.compile(r"\bfor\s*\(|\bwhile\s*\(|\.forEach\s*\(|\.map\s*\(")
# Boucle en flèche SANS accolades, sur une ligne : ids.map((id) => fetch(...)) — invisible pour le suivi des { }
RE_FETCH_FLECHE = re.compile(r"\.(?:map|forEach|flatMap)\s*\([^;]*?=>\s*(?!\{)[^;]*\bfetch\s*\(")
RE_REPETE = re.compile(r"\bsetInterval\s*\(")
RE_FONCTION = re.compile(r"\bfunction\s+(\w+)")


RE_EFFET = re.compile(r"\b(?:React\.)?useEffect\s*\(")
RE_RESEAU_JS = re.compile(r"\bfetch\s*\(|\baxios\s*[.(]")


def arguments(texte, debut):
    """Renvoie les arguments de l'appel qui commence juste après la parenthèse ouvrante d'indice debut,
    découpés aux virgules de premier niveau (les chaînes et les blocs imbriqués sont respectés)."""
    profondeur, args, courant, guillemet, i = 0, [], "", None, debut
    while i < len(texte):
        c = texte[i]
        if guillemet:
            if c == "\\":
                courant += texte[i:i + 2]
                i += 2
                continue
            if c == guillemet:
                guillemet = None
        elif c in "\"'`":
            guillemet = c
        elif c in "([{":
            profondeur += 1
        elif c in ")]}":
            if profondeur == 0:
                return args + [courant]
            profondeur -= 1
        elif c == "," and profondeur == 0:
            args.append(courant)
            courant = ""
            i += 1
            continue
        courant += c
        i += 1
    return args + [courant]


def effets_react(fichier, lignes):
    """REACT-EFFET : useEffect sans tableau de dépendances qui appelle le réseau (relancé à chaque rendu),
    ou setInterval lancé dans un useEffect sans clearInterval (minuterie jamais arrêtée)."""
    texte = "\n".join(lignes)
    constats = []
    for m in RE_EFFET.finditer(texte):
        n = texte.count("\n", 0, m.start()) + 1
        args = [a for a in arguments(texte, m.end()) if a.strip()]
        if not args:
            continue
        corps = args[0]
        if len(args) == 1 and RE_RESEAU_JS.search(corps):
            constats.append(constat(fichier, n, "REACT-EFFET", "certain",
                                    "useEffect sans tableau de dépendances : requête réseau relancée à chaque rendu"))
        if "setInterval(" in corps.replace(" ", "") and "clearInterval" not in corps:
            constats.append(constat(fichier, n, "REACT-EFFET", "certain",
                                    "setInterval dans un useEffect sans clearInterval : minuterie jamais arrêtée"))
    return constats


def analyser_js(fichier):
    lignes = [re.sub(r"(^|\s)//.*$", "", l) for l in fichier.read_text(encoding="utf-8").splitlines()]
    pile, constats, appels_repetes, charts = [], [], set(), []
    debut = ""  # texte depuis la dernière accolade ou le dernier ';'
    for n, ligne in enumerate(lignes, 1):
        contexte = {k for k, _ in pile}
        repetitif = "boucle" in contexte or "repete" in contexte
        fonction = next((nom for k, nom in reversed(pile) if k == "fonction"), None)

        if "boucle" in contexte and re.search(r"\bfetch\s*\(", ligne):
            constats.append(constat(fichier, n, "RESEAU-BOUCLE", "certain", "fetch() dans une boucle"))
        elif RE_FETCH_FLECHE.search(ligne):
            constats.append(constat(fichier, n, "RESEAU-BOUCLE", "certain",
                                    "fetch() dans un .map/.forEach en flèche (une requête par élément)"))
        if "boucle" in contexte and "innerHTML +=" in ligne:
            constats.append(constat(fichier, n, "DOM-BOUCLE", "certain", "innerHTML += dans une boucle"))
        if "new Chart(" in ligne:
            charts.append((n, fonction, repetitif))
        if repetitif:
            appels_repetes.update(re.findall(r"\b(\w+)\s*\(", ligne))

        for c in ligne:
            if c == "{":
                if RE_BOUCLE.search(debut):
                    pile.append(("boucle", None))
                elif RE_REPETE.search(debut):
                    pile.append(("repete", None))
                elif m := RE_FONCTION.search(debut):
                    pile.append(("fonction", m.group(1)))
                else:
                    pile.append(("autre", None))
                debut = ""
            elif c == "}":
                genre = pile.pop()[0] if pile else None
                if genre == "repete":
                    m = re.search(r"\}\s*,\s*(\d+)\s*\)", ligne)
                    if m and int(m.group(1)) < 5000:
                        constats.append(constat(fichier, n, "RAFRAICHISSEMENT-TROP-FREQUENT", "certain",
                                                f"setInterval toutes les {m.group(1)} ms"))
                debut = ""
            elif c == ";":
                debut = ""
            else:
                debut += c
        debut += " "

    for n, fonction, repetitif in charts:
        if repetitif or fonction in appels_repetes:
            constats.append(constat(fichier, n, "GRAPHIQUE-RECREE", "certain",
                                    "Graphique recréé à chaque appel répété"))
    constats += effets_react(fichier, lignes)
    return constats


# ---------------------------------------------------------------- C# (suivi des accolades et des parenthèses)
RE_BOUCLE_CS = re.compile(r"\b(for|foreach|while)\s*\(|\bdo\s*$")
RE_STRING_CS = re.compile(r"\bstring\s+(\w+)\s*[=;]|\bvar\s+(\w+)\s*=\s*\$?@?\"")
RE_CONCAT_CS = re.compile(r"\b(\w+)\s*\+=")
RE_RESEAU_CS = re.compile(r"\.(Get|Post|Put|Delete|Send)(String|ByteArray|Stream|FromJson)?Async\s*\(")
RE_INCLUDE_CS = re.compile(r"\.(?:Then)?Include\(\s*(\w+)\s*=>\s*\1\.(\w+)\s*\)")
FENETRE_INCLUDE = 25  # lignes après l'Include où l'on cherche l'usage de la collection


def charges_excessifs_cs(fichier, lignes):
    """CHARGEMENT-EXCESSIF : une collection chargée par .Include(x => x.Liste) puis seulement
    testée, comptée ou complétée (.Liste.Any/Count/Contains/Add) un peu plus bas."""
    constats = []
    for n, ligne in enumerate(lignes, 1):
        for m in RE_INCLUDE_CS.finditer(ligne):
            prop = m.group(2)
            suite = lignes[n:n + FENETRE_INCLUDE]
            usage = re.compile(rf"\.{prop}\s*\.\s*(Any|Count|Contains|Add)\s*\(")
            for k, l in enumerate(suite, n + 1):
                if u := usage.search(l):
                    plusieurs = len(RE_INCLUDE_CS.findall(" ".join(lignes[max(0, n - 3):n + 3]))) > 1
                    constats.append(constat(
                        fichier, n, "CHARGEMENT-EXCESSIF", "probable",
                        f"collection {prop} chargée en entier pour un simple .{u.group(1)}() (ligne {k})"
                        + (" ; plusieurs Include : produit cartésien possible" if plusieurs else "")))
                    break
    return constats


def analyser_cs(fichier):
    constats, chaines = [], set()
    pile, debut, parentheses = [], "", 0
    texte = fichier.read_text(encoding="utf-8")
    constats += charges_excessifs_cs(fichier, [re.sub(r"//.*$", "", l) for l in texte.splitlines()])
    for n, brute in enumerate(texte.splitlines(), 1):
        ligne = re.sub(r"//.*$", "", brute)
        code = re.sub(r'"(?:\\.|[^"\\])*"', '""', ligne)  # vide les chaînes (accolades de $"{x}")
        for m in RE_STRING_CS.finditer(ligne):
            chaines.add(m.group(1) or m.group(2))
        boucle = any(k == "boucle" for k in pile)

        if boucle and (m := RE_CONCAT_CS.search(code)):
            if m.group(1) in chaines:
                constats.append(constat(fichier, n, "CONCAT-BOUCLE", "certain",
                                        f"string {m.group(1)} += dans une boucle (StringBuilder ?)"))
            elif '"' in ligne:
                constats.append(constat(fichier, n, "CONCAT-BOUCLE", "probable",
                                        "Concaténation de chaînes dans une boucle"))
        if boucle and RE_RESEAU_CS.search(code):
            constats.append(constat(fichier, n, "RESEAU-BOUCLE", "certain", "Appel HTTP dans une boucle"))
        if "new HttpClient(" in code:
            constats.append(constat(fichier, n, "CONNEXION-NON-REUTILISEE", "certain" if boucle else "probable",
                                    "new HttpClient() " + ("dans une boucle" if boucle else "dans une méthode")))

        for c in code:
            if c == "(":
                parentheses += 1
            elif c == ")":
                parentheses -= 1
            if c == "{":
                pile.append("boucle" if RE_BOUCLE_CS.search(debut.strip()) else "autre")
                debut = ""
            elif c == "}":
                if pile:
                    pile.pop()
                debut = ""
            elif c == ";" and parentheses == 0:  # le ; d'un for(...;...;...) ne coupe pas
                debut = ""
            else:
                debut += c
        debut += " "
    return constats


# ---------------------------------------------------------------- Gabarits HTML Jinja / Django
RE_FOR_TPL = re.compile(r"\{%-?\s*for\s+(\w+)\s+in\s+[^%]+%\}")
RE_ENDFOR_TPL = re.compile(r"\{%-?\s*endfor\s*-?%\}")
RE_INCLUDE_TPL = re.compile(r"\{%-?\s*include\s+['\"]([^'\"]+)['\"]")


def relations_lues(fichier, lignes, variables, origine, constats):
    """ORM-PARESSEUX : objet.relation.champ lu pour chaque tour de boucle (ex. post.author.username)."""
    vus = set()
    for n, ligne in enumerate(lignes, 1):
        for v in variables:
            for m in re.finditer(rf"\b{v}\.(\w+)\.\w+", ligne):
                if (n, m.group(1)) in vus:
                    continue
                vus.add((n, m.group(1)))
                constats.append(constat(fichier, n, "ORM-PARESSEUX", "probable",
                                        f"{v}.{m.group(1)} lu à chaque tour de la boucle {origine} "
                                        "(requête cachée par l'ORM ? vérifier joinedload / select_related)"))


def analyser_gabarits(gabarits):
    """Suit les boucles {% for x in ... %} et les {% include %} qu'elles contiennent."""
    par_nom = {}
    for g in gabarits:
        par_nom.setdefault(g.name, g)
    constats = []
    for g in gabarits:
        lignes = g.read_text(encoding="utf-8", errors="replace").splitlines()
        pile = []  # (variable, ligne du for)
        for n, ligne in enumerate(lignes, 1):
            for m in RE_FOR_TPL.finditer(ligne):
                pile.append((m.group(1), n))
            if pile:
                variables = {v for v, _ in pile}
                origine = f"{g.name}:{pile[-1][1]}"
                relations_lues(g, [""] * (n - 1) + [ligne], variables, origine, constats)
                for inc in RE_INCLUDE_TPL.findall(ligne):
                    cible = par_nom.get(Path(inc).name)
                    if cible:
                        relations_lues(cible, cible.read_text(encoding="utf-8", errors="replace").splitlines(),
                                       variables, origine, constats)
            for _ in RE_ENDFOR_TPL.findall(ligne):
                if pile:
                    pile.pop()
    # Regroupe : une alerte par (gabarit, objet.relation), avec ses lignes et les boucles concernées.
    groupes = {}
    for c in constats:
        relation, boucle = re.match(r"(\S+) lu à chaque tour de la boucle (\S+)", c["message"]).groups()
        g = groupes.setdefault((c["fichier"], relation), {"lignes": set(), "boucles": set()})
        g["lignes"].add(c["ligne"])
        g["boucles"].add(boucle)
    return [constat(f, min(g["lignes"]), "ORM-PARESSEUX", "probable",
                    f"{rel} lu à chaque tour de boucle (lignes {', '.join(map(str, sorted(g['lignes'])))} ; "
                    f"boucles {', '.join(sorted(g['boucles']))}) : requête cachée par l'ORM ? "
                    "vérifier joinedload / select_related")
            for (f, rel), g in groupes.items()]


# ---------------------------------------------------------------- Programme principal
IGNORES = {".git", "node_modules", "__pycache__", "bin", "obj", "venv", ".venv", "site-packages",
           "dist", "build", "out", ".next", ".nuxt", ".angular", "coverage"}  # code compilé ou généré
GENERES = (".min.js", ".d.ts", ".map")  # fichiers minifiés, de types ou de correspondance


def a_ignorer(f):
    return any(p in IGNORES or p.startswith(".venv") for p in f.parts) or f.name.endswith(GENERES)


EXT_LUES = {".py", ".cs", ".html", ".jinja", ".j2"}  # complété par EXT_JS


def analyser(chemin):
    fichiers = [chemin] if chemin.is_file() else sorted(f for f in chemin.rglob("*") if not a_ignorer(f))
    analyser.stats = {"fichiers_lus": sum(f.is_file() and f.suffix in EXT_LUES | set(EXT_JS) for f in fichiers),
                      "fichiers_illisibles": []}
    constats = []
    for f in fichiers:
        try:
            if f.suffix == ".py":
                constats += analyser_python(f)
            elif f.suffix in EXT_JS:
                constats += analyser_js(f)
            elif f.suffix == ".cs":
                constats += analyser_cs(f)
        except (SyntaxError, UnicodeDecodeError) as e:
            print(f"(ignoré, illisible : {f} — {type(e).__name__})", file=sys.stderr)
            analyser.stats["fichiers_illisibles"].append(f)
    gabarits = [f for f in fichiers if f.suffix in (".html", ".jinja", ".j2") and f.is_file()]
    constats += analyser_gabarits(gabarits)
    return sorted(constats, key=lambda c: (c["fichier"], c["ligne"]))


def score(chemin, constats):
    attendus = []  # (fichier, ligne, fiche, genre)
    for f in sorted(chemin.rglob("*")):
        if f.suffix in (".py", ".cs", *EXT_JS):
            for n, l in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
                if m := re.search(r"(PIEGE|LEURRE) ([A-Z-]+)", l):
                    attendus.append((str(f), n, m.group(2), m.group(1)))
    trouves = {(c["fichier"], c["ligne"], c["fiche"]): c for c in constats}
    pieges = [a for a in attendus if a[3] == "PIEGE"]
    ok = [a for a in pieges if a[:3] in trouves]
    print(f"\nPièges détectés : {len(ok)}/{len(pieges)}")
    for a in pieges:
        print(f"  {'OK ' if a[:3] in trouves else 'RATÉ'}  {Path(a[0]).name}:{a[1]}  {a[2]}")
    print("Leurres (le détecteur peut les signaler ; l'IA doit décider « ne pas corriger ») :")
    for a in (a for a in attendus if a[3] == "LEURRE"):
        c = trouves.get(a[:3])
        etat = f"signalé, confiance {c['confiance']}" if c else "non signalé"
        print(f"  {Path(a[0]).name}:{a[1]}  {a[2]}  -> {etat}")
    attendus_cles = {a[:3] for a in attendus}
    fp = [c for k, c in trouves.items() if k not in attendus_cles]
    print(f"Signalements inattendus (faux positifs) : {len(fp)}")


def ecrire_json(cible, resultats, duree, sortie):
    """Rapport pour l'interface web : chemins relatifs au dossier analysé, en UTF-8."""
    def relatif(f):
        f = Path(f)
        return f.name if cible.is_file() else f.relative_to(cible).as_posix()
    rapport = {
        "outil": "sentinelle.py (GreenSkill, sans IA, 0 token)",
        "dossier": cible.resolve().name,
        "date": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "duree_s": round(duree, 2),
        "fichiers_lus": analyser.stats["fichiers_lus"],
        "fichiers_illisibles": [relatif(f) for f in analyser.stats["fichiers_illisibles"]],
        "constats": [{**c, "fichier": relatif(c["fichier"])} for c in resultats],
    }
    Path(sortie).write_text(json.dumps(rapport, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Rapport écrit : {sortie} ({len(resultats)} constat(s), {rapport['fichiers_lus']} fichier(s) lu(s))")


if __name__ == "__main__":
    cible = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
    debut = time.perf_counter()
    resultats = analyser(cible)
    if "--json" in sys.argv:
        i = sys.argv.index("--json")
        sortie = sys.argv[i + 1] if i + 1 < len(sys.argv) else "rapport.json"
        ecrire_json(cible, resultats, time.perf_counter() - debut, sortie)
        sys.exit(0)
    for c in resultats:
        print(f"{Path(c['fichier']).name}:{c['ligne']}  [{c['fiche']}] ({c['confiance']})  {c['message']}")
    if "--score" in sys.argv:
        score(cible, resultats)
