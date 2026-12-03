# Fichier PIÈGE : faux back-end du musée, plein de gaspillages volontaires.
import sqlite3
import pickle
import requests
from fastapi import FastAPI

app = FastAPI()
conn = sqlite3.connect("musee.db")
session = requests.Session()  # une connexion réutilisée pour tous les appels HTTP
with open("modele.pkl", "rb") as f:  # modèle chargé une seule fois, au démarrage
    modele = pickle.load(f)


def init_db():
    for table in ("oeuvres", "souvenirs", "visiteurs"):
        conn.execute(f"CREATE TABLE IF NOT EXISTS {table} (id INTEGER)")


def oeuvres_avec_souvenirs():
    resultat, par_id = [], {}
    for oid, titre, texte in conn.execute(  # une seule requête au lieu de 1 + N
            "SELECT o.id, o.titre, s.texte FROM oeuvres o "
            "LEFT JOIN souvenirs s ON s.oeuvre_id = o.id ORDER BY o.rowid, s.rowid"):
        if oid not in par_id:
            par_id[oid] = []
            resultat.append((titre, par_id[oid]))
        if texte is not None:
            par_id[oid].append((texte,))
    return resultat


def legende(souvenirs):
    texte = ""
    for s in souvenirs:
        texte += s + " / "
    return texte


def enrichir(oeuvre_ids):
    infos = []
    for oid in oeuvre_ids:
        infos.append(session.get(f"https://api.exemple.org/oeuvre/{oid}", timeout=10).json())
    return infos


@app.get("/oubli/{oid}")
def prediction_oubli(oid: int):
    return {"oubli": float(modele.predict([[oid]])[0])}


@app.get("/meteo")
def meteo():
    return session.get("https://api.exemple.org/meteo", timeout=10).json()
