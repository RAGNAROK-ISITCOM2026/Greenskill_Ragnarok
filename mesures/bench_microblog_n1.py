"""Preuve avant/après du correctif N+1 sur la route /explore de microblog. Licence MIT.

Usage (depuis la racine greenskill-lab) :
    open_source/.venv-microblog/Scripts/python mesures/bench_microblog_n1.py

- « avant » = open_source/microblog (original, non modifié)
- « après » = open_source/microblog-corrige (copie + joinedload(Post.author) dans explore)
- Chaque variante tourne dans son propre processus (les deux s'appellent le paquet `app`),
  sur une base SQLite TEMPORAIRE (jamais app.db), avec des données identiques et
  des horodatages fixes.
- On compte les requêtes SQL envoyées pendant UNE requête GET /explore
  (événement SQLAlchemy `before_cursor_execute`), toutes requêtes confondues :
  chargement de l'utilisateur connecté, mise à jour last_seen, pagination, auteurs,
  compteurs de la barre de menu.
- Le lecteur connecté est un utilisateur SANS post : il n'est pas un des auteurs, sinon
  la carte d'identité de SQLAlchemy cacherait une requête.
- SQLite local, en fichier : pas de réseau, donc le temps SOUS-ESTIME le gain réel
  avec PostgreSQL/MySQL sur un autre serveur. La preuve principale = nombre de requêtes.
"""
import json
import os
import statistics
import subprocess
import sys
import tempfile
import time

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
VARIANTES = {
    "avant": os.path.join(RACINE, "open_source", "microblog"),
    "apres": os.path.join(RACINE, "open_source", "microblog-corrige"),
}
SCENARIOS = {"25 posts / 25 auteurs": 25, "25 posts / 5 auteurs": 5}
N_POSTS, N_RUNS = 25, 50


def enfant(dossier, n_auteurs):
    """Exécuté dans un sous-processus : mesure une variante pour un scénario."""
    fd, chemin_db = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    os.environ["DATABASE_URL"] = "sqlite:///" + chemin_db.replace("\\", "/")
    os.environ.pop("ELASTICSEARCH_URL", None)
    sys.path.insert(0, dossier)
    from datetime import datetime, timedelta, timezone

    import sqlalchemy as sa
    from config import Config
    from app import create_app, db
    from app.models import Post, User

    class ConfigBench(Config):
        TESTING = True
        WTF_CSRF_ENABLED = False

    app = create_app(ConfigBench)
    assert app.config["SQLALCHEMY_DATABASE_URI"].endswith(os.path.basename(chemin_db))
    try:
        with app.app_context():
            db.create_all()
            base = datetime(2026, 1, 1, tzinfo=timezone.utc)
            auteurs = [User(username=f"auteur{i}", email=f"auteur{i}@exemple.test")
                       for i in range(n_auteurs)]
            lecteur = User(username="lecteur", email="lecteur@exemple.test")
            db.session.add_all(auteurs + [lecteur])
            for i in range(N_POSTS):
                db.session.add(Post(body=f"post {i}", author=auteurs[i % n_auteurs],
                                    language="", timestamp=base + timedelta(minutes=i)))
            db.session.commit()
            id_lecteur = lecteur.id

            compteur = {"n": 0, "user": 0}

            @sa.event.listens_for(db.engine, "before_cursor_execute")
            def _compte(conn, cursor, sql, params, context, executemany):
                compteur["n"] += 1
                s = sql.lower()
                if s.lstrip().startswith("select") and "from user" in s \
                        and "from post" not in s:
                    compteur["user"] += 1

        client = app.test_client()
        with client.session_transaction() as sess:
            sess["_user_id"] = str(id_lecteur)
            sess["_fresh"] = True

        def une_requete():
            compteur["n"] = compteur["user"] = 0
            t0 = time.perf_counter()
            rep = client.get("/explore")
            dt = (time.perf_counter() - t0) * 1000
            assert rep.status_code == 200, rep.status_code
            return rep.get_data(as_text=True), compteur["n"], compteur["user"], dt

        une_requete()  # échauffement (compilation des gabarits, caches)
        mesures = [une_requete() for _ in range(N_RUNS)]
        htmls = {m[0] for m in mesures}
        assert len(htmls) == 1, "le HTML varie d'une exécution à l'autre"
        nb = {m[1] for m in mesures}
        assert len(nb) == 1, "le nombre de requêtes varie d'une exécution à l'autre"
        print(json.dumps({
            "html": mesures[0][0],
            "requetes": mesures[0][1],
            "requetes_user": mesures[0][2],
            "ms_median": statistics.median(m[3] for m in mesures),
        }))
    finally:
        with app.app_context():
            db.engine.dispose()
        os.remove(chemin_db)


def lancer(variante, n_auteurs):
    sortie = subprocess.run(
        [sys.executable, os.path.abspath(__file__), "--enfant", VARIANTES[variante], str(n_auteurs)],
        capture_output=True, text=True, encoding="utf-8", check=True)
    return json.loads(sortie.stdout.strip().splitlines()[-1])


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    print(f"GET /explore, {N_RUNS} exécutions par mesure (médiane), SQLite fichier temporaire\n")
    print(f"{'scénario':<24}{'req. avant':>11}{'req. après':>11}"
          f"{'dont SELECT user':>18}{'ms avant':>10}{'ms après':>10}  HTML identique")
    for nom, n_auteurs in SCENARIOS.items():
        av, ap = lancer("avant", n_auteurs), lancer("apres", n_auteurs)
        identique = av["html"] == ap["html"]
        assert identique, f"{nom} : le HTML diffère entre avant et après"
        assert ap["requetes"] < av["requetes"]
        print(f"{nom:<24}{av['requetes']:>11}{ap['requetes']:>11}"
              f"{str(av['requetes_user']) + ' -> ' + str(ap['requetes_user']):>18}"
              f"{av['ms_median']:>10.2f}{ap['ms_median']:>10.2f}  {'oui' if identique else 'NON'}")


if __name__ == "__main__":
    if len(sys.argv) == 4 and sys.argv[1] == "--enfant":
        enfant(sys.argv[2], int(sys.argv[3]))
    else:
        main()
