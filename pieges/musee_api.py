# Fichier PIÈGE : faux back-end du musée, plein de gaspillages volontaires.
# Les commentaires "PIEGE" / "LEURRE" servent au score ; le détecteur ignore les commentaires.
import sqlite3
import pickle
import requests
from fastapi import FastAPI

app = FastAPI()
conn = sqlite3.connect("musee.db")


def init_db():
    for table in ("oeuvres", "souvenirs", "visiteurs"):
        conn.execute(f"CREATE TABLE IF NOT EXISTS {table} (id INTEGER)")  # LEURRE SQL-BOUCLE


def oeuvres_avec_souvenirs():
    oeuvres = conn.execute("SELECT id, titre FROM oeuvres").fetchall()
    resultat = []
    for oid, titre in oeuvres:
        souvenirs = conn.execute("SELECT texte FROM souvenirs WHERE oeuvre_id=?", (oid,)).fetchall()  # PIEGE SQL-BOUCLE
        resultat.append((titre, souvenirs))
    return resultat


def legende(souvenirs):
    texte = ""
    for s in souvenirs:
        texte += s + " / "  # PIEGE CONCAT-BOUCLE
    return texte


def enrichir(oeuvre_ids):
    infos = []
    for oid in oeuvre_ids:
        infos.append(requests.get(f"https://api.exemple.org/oeuvre/{oid}").json())  # PIEGE RESEAU-BOUCLE
    return infos


@app.get("/oubli/{oid}")
def prediction_oubli(oid: int):
    with open("modele.pkl", "rb") as f:
        modele = pickle.load(f)  # PIEGE MODELE-PAR-REQUETE
    return {"oubli": float(modele.predict([[oid]])[0])}


@app.get("/meteo")
def meteo():
    return requests.get("https://api.exemple.org/meteo").json()  # PIEGE CONNEXION-NON-REUTILISEE
