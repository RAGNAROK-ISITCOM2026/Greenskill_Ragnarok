"""Mesure avant/après pour RESEAU-BOUCLE et MODELE-PAR-REQUETE. Licence MIT.

Usage : python bench_reseau_modele.py
- Réseau : un petit serveur HTTP local compte les connexions TCP et les requêtes reçues.
  En local, il n'y a ni latence ni TLS : le temps mesuré SOUS-ESTIME le gain réel sur Internet.
- Modèle : faux modèle (tableau numpy de 1 million de nombres, ~8 Mo) sauvé avec pickle.
  Ce n'est pas un modèle scikit-learn : on mesure le coût du chargement, pas la prédiction.
"""
import os
import pickle
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import numpy as np
import requests

sys.stdout.reconfigure(encoding="utf-8")
N_OEUVRES, N_VISITEURS = 50, 20

# ---------- RESEAU-BOUCLE ----------
compteurs = {"connexions": 0, "requetes": 0}
verrou = threading.Lock()


class Serveur(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"  # permet de garder la connexion ouverte (keep-alive)

    def setup(self):  # appelé une fois par nouvelle connexion TCP
        super().setup()
        with verrou:
            compteurs["connexions"] += 1

    def do_GET(self):
        with verrou:
            compteurs["requetes"] += 1
        if self.path.startswith("/oeuvres?ids="):
            ids = self.path.split("=", 1)[1].split(",")
            corps = "[" + ",".join(f'{{"id": {i}}}' for i in ids) + "]"
        else:
            corps = f'{{"id": {self.path.rsplit("/", 1)[1]}}}'
        donnees = corps.encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(donnees)))
        self.end_headers()
        self.wfile.write(donnees)

    def log_message(self, *args):  # pas d'affichage à chaque requête
        pass


serveur = ThreadingHTTPServer(("127.0.0.1", 0), Serveur)
threading.Thread(target=serveur.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{serveur.server_address[1]}"
ids = list(range(N_OEUVRES))


def avant():  # une nouvelle connexion par œuvre
    return [requests.get(f"{URL}/oeuvre/{i}", timeout=5).json() for i in ids]


def avec_session():  # une connexion réutilisée, même nombre de requêtes
    with requests.Session() as s:
        return [s.get(f"{URL}/oeuvre/{i}", timeout=5).json() for i in ids]


def groupe():  # un seul appel groupé (si l'API le permet)
    return requests.get(f"{URL}/oeuvres?ids={','.join(map(str, ids))}", timeout=5).json()


def mesurer_reseau(fonction):
    compteurs.update(connexions=0, requetes=0)
    t0 = time.perf_counter()
    resultat = fonction()
    return resultat, (time.perf_counter() - t0) * 1000, dict(compteurs)


r0, t0, c0 = mesurer_reseau(avant)
r1, t1, c1 = mesurer_reseau(avec_session)
r2, t2, c2 = mesurer_reseau(groupe)
assert r0 == r1 == r2, "La correction change le résultat !"
print(f"RESEAU-BOUCLE ({N_OEUVRES} œuvres, serveur local) — résultat identique : oui")
for nom, t, c in (("avant (requests.get)", t0, c0), ("après (Session)", t1, c1), ("après (appel groupé)", t2, c2)):
    print(f"  {nom:22}: {c['connexions']:3} connexion(s), {c['requetes']:3} requête(s), {t:7.1f} ms")
serveur.shutdown()

# ---------- MODELE-PAR-REQUETE ----------
chemin = os.path.join(tempfile.mkdtemp(), "modele.pkl")
with open(chemin, "wb") as f:
    pickle.dump({"poids": np.random.default_rng(0).random(1_000_000)}, f)
x = np.random.default_rng(1).random(1_000_000)


def predire(modele):
    return float(modele["poids"] @ x)


def modele_avant():  # le modèle est relu sur le disque à chaque visiteur
    resultats = []
    for _ in range(N_VISITEURS):
        with open(chemin, "rb") as f:
            resultats.append(predire(pickle.load(f)))
    return resultats


def modele_apres():  # chargé une seule fois, gardé en mémoire
    with open(chemin, "rb") as f:
        modele = pickle.load(f)
    return [predire(modele) for _ in range(N_VISITEURS)]


temps = {}
for nom, fonction in (("avant", modele_avant), ("après", modele_apres)):
    t = time.perf_counter()
    temps[nom] = (fonction(), (time.perf_counter() - t) * 1000)
assert temps["avant"][0] == temps["après"][0], "La correction change le résultat !"
print(f"MODELE-PAR-REQUETE ({N_VISITEURS} visiteurs, modèle ~8 Mo) — résultat identique : oui")
print(f"  avant : {N_VISITEURS} chargements, {temps['avant'][1]:7.1f} ms")
print(f"  après :  1 chargement,  {temps['après'][1]:7.1f} ms")
