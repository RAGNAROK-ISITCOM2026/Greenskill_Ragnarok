"""Coût en tokens d'une session Claude Code (pour le bilan « coût en tokens vs gain »).

Claude Code enregistre chaque session dans un journal :
    ~/.claude/projects/<dossier-du-projet>/<id-de-session>.jsonl
Ce script lit ce journal et additionne les tokens réellement consommés.

Deux sources, croisées :
  1. « cost-state » : le total que Claude Code calcule lui-même (source principale).
  2. La somme des messages de l'IA, chaque message compté une seule fois
     (le journal répète parfois le même message) : sert de vérification.

Utilisation (depuis la racine du projet) :
    python mesures/cout_tokens.py --liste
    python mesures/cout_tokens.py --cherche "atelier/musee_api.py"
    python mesures/cout_tokens.py <chemin/vers/session.jsonl>
    ... ajouter --md pour obtenir une ligne de tableau à coller dans constat.md

Le coût en dollars est un équivalent au tarif de l'API : avec un abonnement
(Pro, Max), il n'est pas facturé tel quel.
"""
import argparse
import json
import re
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")


def dossier_projet(racine: Path) -> Path:
    """C:\\Users\\x\\mon-projet -> ~/.claude/projects/C--Users-x-mon-projet"""
    nom = re.sub(r"[^A-Za-z0-9]", "-", str(racine.resolve()))
    return Path.home() / ".claude" / "projects" / nom


def lire(chemin: Path):
    """Renvoie (première demande, totaux officiels, totaux recomptés, nb d'appels)."""
    premiere, officiel = None, None
    vus, recompte = set(), {"entree": 0, "cache_ecrit": 0, "cache_lu": 0, "sortie": 0, "modeles": set(), "skills": set()}
    fichiers = [chemin] + sorted((chemin.parent / chemin.stem / "subagents").glob("*.jsonl"))
    for f in fichiers:
        for ligne in f.open(encoding="utf-8"):
            try:
                d = json.loads(ligne)
            except json.JSONDecodeError:
                continue
            if f == chemin and d.get("type") == "cost-state":
                officiel = d  # cumulatif : on garde le dernier
            if f == chemin and d.get("type") == "user":
                c = d.get("message", {}).get("content")
                brut = json.dumps(c, ensure_ascii=False)
                for s in re.findall(r"Launching skill: ([\w:-]+)|<command-name>/([\w:-]+)", brut):
                    recompte["skills"].add(s[0] or s[1])
                if premiere is None:
                    if isinstance(c, list):
                        c = " ".join(x.get("text", "") for x in c if isinstance(x, dict))
                    c = re.sub(r"<system-reminder>.*?</system-reminder>", "", str(c), flags=re.S)
                    premiere = c.strip() or None  # vide = note système : on continue
            m = d.get("message")
            if isinstance(m, dict) and m.get("usage"):
                cle = (m.get("id"), d.get("requestId"))
                if cle in vus:
                    continue
                vus.add(cle)
                recompte["modeles"].add(m.get("model", "?"))
                u = m["usage"]
                recompte["entree"] += u.get("input_tokens", 0)
                recompte["cache_ecrit"] += u.get("cache_creation_input_tokens", 0)
                recompte["cache_lu"] += u.get("cache_read_input_tokens", 0)
                recompte["sortie"] += u.get("output_tokens", 0)
    return premiere, officiel, recompte, len(vus)


def totaux_officiels(officiel):
    t = {"entree": 0, "cache_ecrit": 0, "cache_lu": 0, "sortie": 0, "cout": 0.0}
    for u in (officiel or {}).get("modelUsage", {}).values():
        t["entree"] += u.get("inputTokens", 0)
        t["cache_ecrit"] += u.get("cacheCreationInputTokens", 0)
        t["cache_lu"] += u.get("cacheReadInputTokens", 0)
        t["sortie"] += u.get("outputTokens", 0)
        t["cout"] += u.get("costUSD", 0.0)
    return t


def n(x):
    return f"{x:,}".replace(",", " ")


def resume(texte, cherche=None):
    """La consigne de la demande : une commande /skill, le paragraphe qui contient le texte
    cherché, sinon le dernier paragraphe (la consigne vient après un éventuel contexte)."""
    if not texte:
        return "?"
    cmd = re.search(r"<command-name>(/[\w:-]+)</command-name>.*?<command-args>(.*?)</command-args>", texte, re.S)
    if cmd:
        return f"{cmd.group(1)} {cmd.group(2).strip()}"[:90]
    paragraphes = [p for p in re.split(r"\n\s*\n", texte) if p.strip()]
    choix = [p for p in paragraphes if cherche and cherche in p] or paragraphes
    return " ".join(choix[-1].split())[:90]


def afficher(chemin: Path, md: bool, cherche=None):
    premiere, officiel, recompte, appels = lire(chemin)
    premiere = resume(premiere, cherche)
    skills = ", ".join(sorted(recompte["skills"])) or "aucun"
    t = totaux_officiels(officiel)
    source = "cost-state (Claude Code)"
    if not officiel:
        t = dict(recompte, cout=0.0)
        source = "recompte des messages (pas encore de cost-state : session ouverte ?)"
    total = t["entree"] + t["cache_ecrit"] + t["cache_lu"] + t["sortie"]
    nouveaux = t["entree"] + t["cache_ecrit"] + t["sortie"]  # hors relecture du cache
    modeles = ", ".join((officiel or {}).get("modelUsage", {}) or sorted(recompte["modeles"])) or "?"
    duree = (officiel or {}).get("totalDuration", 0) / 1000
    cout = f"{t['cout']:.2f} $" if officiel else "non disponible"
    if md:
        print(f"| {premiere} | {skills} | {n(nouveaux)} | {n(t['cache_lu'])} | {n(t['sortie'])} | "
              f"{appels} | {cout} |")
        return
    print(f"Session   : {chemin.stem}")
    print(f"Demande   : {premiere}")
    print(f"Skill(s)  : {skills}")
    print(f"Modèle(s) : {modeles}   |   appels à l'IA : {appels}   |   "
          f"durée : {f'{duree:.0f} s' if officiel else 'non disponible'}")
    print(f"Source    : {source}")
    print(f"  entrée (nouveau texte)      : {n(t['entree']):>12}")
    print(f"  écriture dans le cache      : {n(t['cache_ecrit']):>12}")
    print(f"  lecture du cache (relu)     : {n(t['cache_lu']):>12}")
    print(f"  sortie (réponses, réflexion): {n(t['sortie']):>12}")
    print(f"  TOTAL                       : {n(total):>12}")
    print(f"  dont hors relecture du cache: {n(nouveaux):>12}")
    if t["cout"]:
        print(f"  coût équivalent API         : {t['cout']:.2f} $ (non facturé avec un abonnement)")
    if officiel:
        ecart = recompte["sortie"] - t["sortie"]
        print(f"Vérification : sortie recomptée message par message = {n(recompte['sortie'])} "
              f"(écart {ecart:+,}).".replace(",", " "))


def main():
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("journal", nargs="?", help="chemin d'un fichier .jsonl de session")
    p.add_argument("--liste", action="store_true", help="lister les sessions du projet")
    p.add_argument("--cherche", help="texte présent dans la première demande de la session")
    p.add_argument("--projet", default=".", help="racine du projet (par défaut : dossier courant)")
    p.add_argument("--md", action="store_true", help="sortie en ligne de tableau Markdown")
    a = p.parse_args()

    if a.journal:
        afficher(Path(a.journal), a.md)
        return
    dossier = dossier_projet(Path(a.projet))
    journaux = sorted(dossier.glob("*.jsonl"), key=lambda f: f.stat().st_mtime, reverse=True)
    if not journaux:
        sys.exit(f"Aucun journal trouvé dans {dossier}")
    if a.liste:
        for f in journaux:
            premiere, *_ = lire(f)
            print(f"{f.stem}  {premiere}")
        return
    if a.cherche:
        trouves = [f for f in journaux if a.cherche in (lire(f)[0] or "")]
        if not trouves:
            sys.exit(f"Aucune session dont la première demande contient : {a.cherche}")
        if a.md:
            print("| Demande | Skill | Tokens nouveaux | Tokens relus (cache) | dont sortie | Appels | Coût équiv. API |")
            print("|---|---|---|---|---|---|---|")
        for f in trouves:
            afficher(f, a.md, a.cherche)
            if not a.md:
                print()
        return
    p.print_help()


if __name__ == "__main__":
    main()
