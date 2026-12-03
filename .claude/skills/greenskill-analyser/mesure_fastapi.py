"""Mesure, pour chaque requête HTTP d'une app FastAPI (ou Starlette) : temps de réponse et nombre de requêtes SQL.

Licence MIT. Aucune dépendance en plus de FastAPI/Starlette.

Installation (copier ce fichier à côté de main.py) :

    from mesure_fastapi import MesureMiddleware, compter_sql
    app.add_middleware(MesureMiddleware)          # temps + nb SQL par requête
    compter_sql(conn)                             # sur chaque connexion sqlite3 créée

Résultat :
- deux en-têtes dans chaque réponse : X-Temps-ms et X-Requetes-SQL
  (visibles dans l'onglet Réseau des outils de développement du navigateur) ;
- une ligne par requête dans la console : « GET /oeuvres  12.3 ms  1 requête(s) SQL ».
- optionnel : app.add_middleware(MesureMiddleware, csv="mesures.csv") ajoute chaque mesure dans un fichier CSV.
"""
import contextvars
import time

_compteur = contextvars.ContextVar("compteur_sql", default=None)


def compter_sql(conn):
    """Compte chaque requête SQL exécutée sur cette connexion sqlite3 pendant une requête HTTP."""
    def trace(_sql):
        c = _compteur.get()
        if c is not None:
            c[0] += 1
    conn.set_trace_callback(trace)
    return conn


class MesureMiddleware:
    """Middleware ASGI : il entoure chaque requête, démarre un chrono et un compteur, puis ajoute le résultat."""

    def __init__(self, app, csv=None):
        self.app = app
        self.csv = csv

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        compteur = [0]  # liste partagée : les routes synchrones tournent dans un autre thread
        jeton = _compteur.set(compteur)
        debut = time.perf_counter()

        async def envoyer(message):
            if message["type"] == "http.response.start":
                ms = (time.perf_counter() - debut) * 1000
                entetes = list(message.get("headers", [])) + [
                    (b"x-temps-ms", f"{ms:.1f}".encode()),
                    (b"x-requetes-sql", str(compteur[0]).encode()),
                ]
                message = {**message, "headers": entetes}
                ligne = f"{scope['method']} {scope['path']}  {ms:.1f} ms  {compteur[0]} requête(s) SQL"
                print(ligne)
                if self.csv:
                    with open(self.csv, "a", encoding="utf-8") as f:
                        f.write(f"{scope['method']},{scope['path']},{ms:.1f},{compteur[0]}\n")
            await send(message)

        try:
            await self.app(scope, receive, envoyer)
        finally:
            _compteur.reset(jeton)
