"""Mesure avant/après de deux corrections, sur une base SQLite factice en mémoire. Licence MIT.

Usage : python bench_avant_apres.py
"""
import sqlite3
import sys
import time

sys.stdout.reconfigure(encoding="utf-8")
N_OEUVRES, SOUVENIRS_PAR_OEUVRE, REPETITIONS = 2000, 5, 5

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE oeuvres (id INTEGER PRIMARY KEY, titre TEXT)")
conn.execute("CREATE TABLE souvenirs (oeuvre_id INTEGER, texte TEXT)")
conn.execute("CREATE INDEX idx ON souvenirs(oeuvre_id)")
conn.executemany("INSERT INTO oeuvres VALUES (?, ?)", [(i, f"Œuvre {i}") for i in range(N_OEUVRES)])
conn.executemany("INSERT INTO souvenirs VALUES (?, ?)",
                 [(i, f"souvenir {j}") for i in range(N_OEUVRES) for j in range(SOUVENIRS_PAR_OEUVRE)])

requetes = 0
def compter(_sql):
    global requetes
    requetes += 1
conn.set_trace_callback(compter)  # appelé à chaque requête SQL exécutée


def avant():  # N+1 : une requête par œuvre
    res = []
    for oid, titre in conn.execute("SELECT id, titre FROM oeuvres ORDER BY id").fetchall():
        souv = [t for (t,) in conn.execute("SELECT texte FROM souvenirs WHERE oeuvre_id=? ORDER BY rowid", (oid,))]
        res.append((titre, souv))
    return res


def apres():  # une seule requête avec JOIN, regroupement en Python
    res, courant = [], None
    for oid, titre, texte in conn.execute(
            "SELECT o.id, o.titre, s.texte FROM oeuvres o LEFT JOIN souvenirs s ON s.oeuvre_id=o.id "
            "ORDER BY o.id, s.rowid"):
        if courant is None or courant[0] != oid:
            courant = (oid, titre, [])
            res.append(courant)
        if texte is not None:
            courant[2].append(texte)
    return [(t, s) for _, t, s in res]


def mesurer(fonction):
    global requetes
    requetes = 0
    t0 = time.perf_counter()
    for _ in range(REPETITIONS):
        resultat = fonction()
    duree = (time.perf_counter() - t0) / REPETITIONS * 1000
    return resultat, duree, requetes // REPETITIONS


r1, t1, q1 = mesurer(avant)
r2, t2, q2 = mesurer(apres)
assert r1 == r2, "La correction change le résultat !"
print(f"SQL-BOUCLE ({N_OEUVRES} œuvres) — résultat identique : oui")
print(f"  avant : {q1} requêtes, {t1:.1f} ms")
print(f"  après : {q2} requête(s), {t2:.1f} ms   -> {t1 / t2:.1f}x plus rapide")

# CONCAT-BOUCLE en Python : on mesure AVANT de décider (voir la fiche)
souvenirs = [f"souvenir {i}" for i in range(200_000)]
def concat_avant():
    texte = ""
    for s in souvenirs:
        texte += s + " / "
    return texte
def concat_apres():
    return "".join(s + " / " for s in souvenirs)
for nom, f in (("avant (+=)", concat_avant), ("après (join)", concat_apres)):
    t0 = time.perf_counter(); f(); print(f"CONCAT-BOUCLE {nom} : {(time.perf_counter() - t0) * 1000:.1f} ms")
