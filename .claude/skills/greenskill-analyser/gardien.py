"""Gardien GreenSkill : avant chaque commit, bloque les NOUVEAUX gaspillages certains (0 token, sans IA).

Il compare, pour chaque fichier modifié du commit, la version du commit (index git) à la version
précédente (HEAD), avec sentinelle.py. Seuls les constats qui n'existaient pas avant comptent :
le code ancien ne bloque jamais un commit (on ne punit pas le passé, on empêche la rechute).
  - nouveau constat « certain »  -> commit bloqué, avec la fiche à lire dans fiches.md ;
  - nouveau constat « probable » -> simple avertissement (l'IA ou le développeur décide).

Installer le hook (une fois, à la racine du dépôt git) :
  python .claude/skills/greenskill-analyser/gardien.py --installer
Lancer à la main :
  python .claude/skills/greenskill-analyser/gardien.py
Passer outre une fois (décision assumée) :
  git commit --no-verify
Licence MIT.
"""
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
sys.path.insert(0, str(Path(__file__).parent))
import sentinelle  # noqa: E402

EXTENSIONS = {".py", ".cs", ".html", ".jinja", ".j2", *sentinelle.EXT_JS}
HOOK = """#!/bin/sh
# Gardien GreenSkill : bloque les nouveaux gaspillages certains (voir gardien.py)
# Sous Windows, « python3 » peut n'être qu'un raccourci vers le Microsoft Store : on vérifie
# que l'interpréteur fonctionne vraiment avant de l'utiliser.
for p in python python3 py; do
  if command -v "$p" >/dev/null 2>&1 && "$p" -c "import sys" >/dev/null 2>&1; then
    exec "$p" "{chemin}"
  fi
done
echo "Gardien GreenSkill : Python introuvable, vérification sautée."
exit 0
"""


def git(*args, ok_erreur=False):
    r = subprocess.run(["git", *args], capture_output=True)
    if r.returncode and not ok_erreur:
        sys.exit(f"gardien : git {' '.join(args)} a échoué : {r.stderr.decode(errors='replace').strip()}")
    return r.stdout if r.returncode == 0 else None


def constats(contenu, nom, dossier):
    """Constats de sentinelle.py sur un contenu, avec pour clé la ligne de code (pas son numéro)."""
    if contenu is None:
        return []
    f = Path(dossier) / Path(nom).name
    f.write_bytes(contenu)
    lignes = contenu.decode("utf-8", errors="replace").splitlines()
    try:
        trouves = sentinelle.analyser(f)
    except Exception as e:  # fichier illisible pour le détecteur : on ne bloque pas
        print(f"  (ignoré : {nom} — {type(e).__name__})")
        return []
    finally:
        f.unlink()
    return [(c["fiche"], lignes[c["ligne"] - 1].strip() if c["ligne"] <= len(lignes) else "", c) for c in trouves]


def verifier():
    racine = git("rev-parse", "--show-toplevel").decode().strip()
    noms = git("diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z").decode("utf-8").split("\0")
    noms = [n for n in noms if n and Path(n).suffix in EXTENSIONS and not sentinelle.a_ignorer(Path(n))]
    if not noms:
        return 0
    bloquants, avertissements = [], []
    with tempfile.TemporaryDirectory() as tmp:
        for nom in noms:
            apres = constats(git("show", f":{nom}"), nom, tmp)
            avant = Counter((fiche, code) for fiche, code, _ in constats(git("show", f"HEAD:{nom}", ok_erreur=True), nom, tmp))
            for fiche, code, c in apres:
                if avant[(fiche, code)] > 0:  # déjà là avant ce commit
                    avant[(fiche, code)] -= 1
                    continue
                (bloquants if c["confiance"] == "certain" else avertissements).append((nom, c))
    for nom, c in avertissements:
        print(f"⚠️  {nom}:{c['ligne']}  [{c['fiche']}] (probable)  {c['message']}")
    if not bloquants:
        if avertissements:
            print("Gardien GreenSkill : avertissements seulement, commit accepté.")
        return 0
    print("🛑 Gardien GreenSkill : nouveau gaspillage dans ce commit")
    for nom, c in bloquants:
        print(f"   {nom}:{c['ligne']}  [{c['fiche']}]  {c['message']}")
    fiches = ", ".join(sorted({c["fiche"] for _, c in bloquants}))
    print(f"Lire la fiche ({fiches}) dans .claude/skills/greenskill-analyser/fiches.md,")
    print("ou demander à Claude : « Réduis la consommation de <fichier> ».")
    print("Si c'est voulu (voir « Quand NE PAS corriger ») : git commit --no-verify")
    print(f"(dépôt : {racine})")
    return 1


def installer():
    racine = Path(git("rev-parse", "--show-toplevel").decode().strip())
    dossier_hooks = Path(git("rev-parse", "--git-path", "hooks").decode().strip())
    if not dossier_hooks.is_absolute():
        dossier_hooks = Path.cwd() / dossier_hooks
    hook = dossier_hooks / "pre-commit"
    if hook.exists() and "Gardien GreenSkill" not in hook.read_text(encoding="utf-8", errors="replace"):
        sys.exit(f"gardien : un hook pre-commit existe déjà ({hook}) ; ajoutez-y à la main :\n"
                 f"  python {Path(__file__).resolve().relative_to(racine).as_posix()}")
    chemin = Path(__file__).resolve().relative_to(racine).as_posix()
    hook.parent.mkdir(parents=True, exist_ok=True)
    hook.write_text(HOOK.format(chemin=chemin), encoding="utf-8", newline="\n")
    hook.chmod(0o755)
    print(f"Gardien installé : {hook}")


if __name__ == "__main__":
    if "--installer" in sys.argv:
        installer()
    else:
        sys.exit(verifier())
