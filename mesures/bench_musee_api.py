"""Mesure avant/après des corrections de atelier/musee_api.py, sur le VRAI code. Licence MIT.

Usage : python mesures/bench_musee_api.py
- « avant » = mesures/musee_api_avant.py (copie du fichier d'origine), « après » = atelier/musee_api.py.
- Seules deux chaînes sont remplacées au chargement : l'adresse de l'API (-> serveur HTTP local
  qui compte les connexions) et "musee.db" (-> base SQLite en mémoire). Le reste du code est exécuté tel quel.
- En local, pas de latence Internet ni de TLS : le temps réseau SOUS-ESTIME le gain réel.
"""
import os
import pickle
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.stdout.reconfigure(encoding="utf-8")
ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
N_OEUVRES, SOUV_PAR_OEUVRE, N_APPELS = 500, 5, 30

# ---------- serveur HTTP local : compte connexions TCP et requêtes ----------
compteurs = {"connexions": 0, "requetes": 0}
verrou = threading.Lock()


class Serveur(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def setup(self):
        super().setup()
        with verrou:
            compteurs["connexions"] += 1

    def do_GET(self):
        with verrou:
            compteurs["requetes"] += 1
        corps = ('{"temps": "beau"}' if self.path == "/meteo"
                 else f'{{"id": {self.path.rsplit("/", 1)[1]}}}').encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(corps)))
        self.end_headers()
        self.wfile.write(corps)

    def log_message(self, *args):
        pass


serveur = ThreadingHTTPServer(("127.0.0.1", 0), Serveur)
threading.Thread(target=serveur.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{serveur.server_address[1]}"

# ---------- faux modèle (~8 Mo) qui compte ses chargements ----------
dossier = tempfile.mkdtemp()
with open(os.path.join(dossier, "faux_modele.py"), "w", encoding="utf-8") as f:
    f.write("CHARGEMENTS = [0]\n"
            "class Modele:\n"
            "    def __init__(self): self.poids = [0.5] * 1_000_000\n"
            "    def __setstate__(self, etat):\n"
            "        CHARGEMENTS[0] += 1\n"
            "        self.__dict__.update(etat)\n"
            "    def predict(self, X): return [x[0] * self.poids[0] for x in X]\n")
sys.path.insert(0, dossier)
import faux_modele  # noqa: E402

with open(os.path.join(dossier, "modele.pkl"), "wb") as f:
    pickle.dump(faux_modele.Modele(), f)
os.chdir(dossier)  # le code lit "modele.pkl" dans le dossier courant


def charger(chemin, nom):
    """Exécute le vrai fichier ; seules l'adresse de l'API et la base sont remplacées."""
    source = open(chemin, encoding="utf-8").read()
    source = source.replace("https://api.exemple.org", URL).replace('"musee.db"', '":memory:"')
    module = type(sys)(nom)
    t0 = time.perf_counter()
    exec(compile(source, chemin, "exec"), module.__dict__)
    module.duree_import_ms = (time.perf_counter() - t0) * 1000
    return module


def remplir(conn):
    conn.execute("CREATE TABLE oeuvres (id INTEGER, titre TEXT)")
    conn.execute("CREATE TABLE souvenirs (oeuvre_id INTEGER, texte TEXT)")
    conn.execute("CREATE INDEX idx ON souvenirs(oeuvre_id)")
    conn.executemany("INSERT INTO oeuvres VALUES (?, ?)", [(i, f"Œuvre {i}") for i in range(N_OEUVRES)])
    # souvenirs mélangés entre œuvres ; les œuvres multiples de 7 n'ont aucun souvenir
    conn.executemany("INSERT INTO souvenirs VALUES (?, ?)",
                     [(i, f"souvenir {j} de {i}") for j in range(SOUV_PAR_OEUVRE)
                      for i in range(N_OEUVRES) if i % 7])


def mesurer(module):
    res = {}
    # SQL
    remplir(module.conn)
    requetes = [0]
    module.conn.set_trace_callback(lambda _sql: requetes.__setitem__(0, requetes[0] + 1))
    t0 = time.perf_counter()
    res["sql"] = module.oeuvres_avec_souvenirs()
    res["sql_mesure"] = (requetes[0], (time.perf_counter() - t0) * 1000)
    module.conn.set_trace_callback(None)
    # Réseau : enrichir() puis /meteo
    for cle, appel in (("enrichir", lambda: module.enrichir(range(N_APPELS))),
                       ("meteo", lambda: [module.meteo() for _ in range(N_APPELS)])):
        compteurs.update(connexions=0, requetes=0)
        t0 = time.perf_counter()
        res[cle] = appel()
        res[cle + "_mesure"] = (compteurs["connexions"], compteurs["requetes"], (time.perf_counter() - t0) * 1000)
    # Modèle : N_APPELS prédictions (le chargement au démarrage compte pour « après »)
    t0 = time.perf_counter()
    res["oubli"] = [module.prediction_oubli(i) for i in range(N_APPELS)]
    res["oubli_mesure"] = (faux_modele.CHARGEMENTS[0], (time.perf_counter() - t0) * 1000)
    return res


faux_modele.CHARGEMENTS[0] = 0
av = mesurer(charger(os.path.join(ICI, "musee_api_avant.py"), "avant"))
faux_modele.CHARGEMENTS[0] = 0
mod_ap = charger(os.path.join(RACINE, "atelier", "musee_api.py"), "apres")
ap = mesurer(mod_ap)
ap["oubli_mesure"] = (ap["oubli_mesure"][0], ap["oubli_mesure"][1] + mod_ap.duree_import_ms)

for cle in ("sql", "enrichir", "meteo", "oubli"):
    assert av[cle] == ap[cle], f"La correction change le résultat de {cle} !"

print(f"Résultats identiques avant/après : oui ({N_OEUVRES} œuvres, {N_APPELS} appels)")
print(f"SQL-BOUCLE        avant : {av['sql_mesure'][0]:4d} requêtes SQL, {av['sql_mesure'][1]:7.1f} ms")
print(f"                  après : {ap['sql_mesure'][0]:4d} requête(s) SQL, {ap['sql_mesure'][1]:7.1f} ms")
for cle, fiche in (("enrichir", "RESEAU-BOUCLE"), ("meteo", "CONNEXION /meteo")):
    for nom, r in (("avant", av), ("après", ap)):
        c, q, t = r[cle + "_mesure"]
        print(f"{fiche if nom == 'avant' else '':17s} {nom} : {c:4d} connexion(s), {q:3d} requêtes, {t:7.1f} ms")
print(f"MODELE-PAR-REQUETE avant : {av['oubli_mesure'][0]:3d} chargements, {av['oubli_mesure'][1]:7.1f} ms")
print(f"                   après : {ap['oubli_mesure'][0]:3d} chargement,  {ap['oubli_mesure'][1]:7.1f} ms (chargement au démarrage inclus)")
serveur.shutdown()
