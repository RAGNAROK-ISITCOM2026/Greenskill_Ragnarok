"""Démo de mesure_fastapi.py : la même route avant (N+1) et après (JOIN), mesurée par le middleware. Licence MIT.

Usage : python mesures/demo_middleware.py
Testé avec FastAPI 0.162.5.
"""
import sqlite3
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".claude" / "skills" / "greenskill-analyser"))

from fastapi import FastAPI
from fastapi.testclient import TestClient

from mesure_fastapi import MesureMiddleware, compter_sql

conn = sqlite3.connect(":memory:", check_same_thread=False)
conn.execute("CREATE TABLE oeuvres (id INTEGER PRIMARY KEY, titre TEXT)")
conn.execute("CREATE TABLE souvenirs (oeuvre_id INTEGER, texte TEXT)")
conn.executemany("INSERT INTO oeuvres VALUES (?, ?)", [(i, f"Œuvre {i}") for i in range(200)])
conn.executemany("INSERT INTO souvenirs VALUES (?, ?)", [(i, f"souvenir {j}") for i in range(200) for j in range(3)])
compter_sql(conn)


app = FastAPI()
app.add_middleware(MesureMiddleware)


@app.get("/avant")
def avant():  # N+1 : une requête par œuvre (route synchrone -> exécutée dans un autre thread)
    res = []
    for oid, titre in conn.execute("SELECT id, titre FROM oeuvres ORDER BY id").fetchall():
        souv = [t for (t,) in conn.execute("SELECT texte FROM souvenirs WHERE oeuvre_id=? ORDER BY rowid", (oid,))]
        res.append([titre, souv])
    return res


@app.get("/apres")
async def apres():  # une seule requête avec JOIN (route asynchrone)
    res, courant = [], None
    for oid, titre, texte in conn.execute(
            "SELECT o.id, o.titre, s.texte FROM oeuvres o LEFT JOIN souvenirs s ON s.oeuvre_id=o.id "
            "ORDER BY o.id, s.rowid"):
        if courant is None or courant[0] != oid:
            courant = [oid, titre, []]
            res.append(courant)
        if texte is not None:
            courant[2].append(texte)
    return [[t, s] for _, t, s in res]


with TestClient(app) as client:
    r1, r2 = client.get("/avant"), client.get("/apres")
    assert r1.json() == r2.json(), "La correction change le résultat !"
    print("Résultat identique : oui")
    for nom, r in (("avant", r1), ("après", r2)):
        print(f"  {nom} : X-Requetes-SQL = {r.headers['x-requetes-sql']}, X-Temps-ms = {r.headers['x-temps-ms']}")
