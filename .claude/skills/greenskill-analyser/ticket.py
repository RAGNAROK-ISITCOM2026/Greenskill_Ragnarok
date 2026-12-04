"""Ticket GreenSkill : ce qu'une correction a coûté en IA, ce qu'elle rapporte, et quand elle devient rentable.

Même formule que BILAN.md (section 5), avec les mêmes hypothèses sourcées :
  - énergie d'un appel à l'IA : 0,3 Wh (bas, Epoch AI / Google) à 2,5 Wh (haut, Epoch AI, ~10 000 tokens d'entrée) ;
  - énergie économisée par exécution : temps serveur gagné (MESURÉ) x 20 W (un cœur de processeur actif).
  seuil de rentabilité = (appels x Wh par appel) / (ms gagnées x 20 W)

Sans temps mesuré, le ticket n'invente rien : il affiche le gain mesuré tel quel et écrit
« seuil non calculé ».

Exemples :
  python ticket.py --cas "microblog /explore" --appels 17 --tokens 70206 --gain "32 → 7 requêtes SQL" --ms-avant 22.3 --ms-apres 11.7
  python ticket.py --cas "Galerie.tsx" --session "Réduis la consommation de src/Galerie.tsx" --gain "11 → 3 fetch" --par-jour 1000
  ... ajouter --md pour une ligne de tableau à coller dans constat.md
Licence MIT.
"""
import argparse
import sys
import textwrap
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")

WH_PAR_APPEL = (0.3, 2.5)   # hypothèses basse et haute (voir BILAN.md, section 5)
WATTS_CPU = 20              # hypothèse : un cœur de processeur actif


def wh_gagnes_par_execution(ms):
    """ms gagnées x 20 W, en Wh."""
    return ms / 1000 * WATTS_CPU / 3600


def seuils(appels, ms):
    """Nombre d'exécutions pour rembourser l'énergie de l'IA (bas, haut). None si pas de gain de temps."""
    if not ms or ms <= 0:
        return None
    gain = wh_gagnes_par_execution(ms)
    return tuple(appels * wh / gain for wh in WH_PAR_APPEL)


def depuis_session(texte, projet):
    """(tokens hors cache, appels, coût $) de la session Claude Code dont la première demande contient texte."""
    sys.path.insert(0, str(Path(__file__).parent))
    import cout_tokens as ct
    dossier = ct.dossier_projet(Path(projet))
    for f in sorted(dossier.glob("*.jsonl"), key=lambda f: f.stat().st_mtime, reverse=True):
        premiere, officiel, recompte, appels = ct.lire(f)
        if texte in (premiere or ""):
            t = ct.totaux_officiels(officiel) if officiel else dict(recompte, cout=0.0)
            return t["entree"] + t["cache_ecrit"] + t["sortie"], appels, (t["cout"] or None)
    sys.exit(f"Aucune session de {dossier} dont la première demande contient : {texte}")


def nombre(x):
    if x >= 1_000_000:
        return f"{x / 1_000_000:.1f} millions".replace(".", ",")
    return f"{round(x, -3) if x >= 10_000 else round(x):,.0f}".replace(",", " ")


def entier(x):
    return f"{x:,}".replace(",", " ")


def virgule(x):
    return f"{x:g}".replace(".", ",")


def duree(jours):
    if jours < 1:
        return "moins d'un jour"
    if jours < 60:
        return f"{jours:.0f} jours"
    if jours < 365:
        return f"{jours / 30:.0f} mois"
    return f"{jours / 365:.1f} ans".replace(".", ",")


def main():
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--cas", required=True, help="ce qui a été corrigé (fichier, route, fonction)")
    p.add_argument("--gain", required=True, help="le gain MESURÉ, en clair (ex. « 32 → 7 requêtes SQL »)")
    p.add_argument("--tokens", type=int, help="tokens dépensés hors relecture du cache")
    p.add_argument("--appels", type=int, help="nombre d'appels à l'IA")
    p.add_argument("--cout", type=float, help="coût équivalent API en $ (facultatif)")
    p.add_argument("--session", help="lire tokens, appels et coût dans la session Claude Code dont la "
                                     "première demande contient ce texte (au lieu de --tokens/--appels)")
    p.add_argument("--projet", default=".", help="racine du projet de la session (par défaut : dossier courant)")
    p.add_argument("--ms-avant", type=float, help="temps MESURÉ par exécution avant (ms)")
    p.add_argument("--ms-apres", type=float, help="temps MESURÉ par exécution après (ms)")
    p.add_argument("--par-jour", type=float, help="exécutions par jour (hypothèse d'usage, ex. visites)")
    p.add_argument("--md", action="store_true", help="une ligne de tableau Markdown pour constat.md")
    a = p.parse_args()

    if a.session:
        a.tokens, a.appels, cout = depuis_session(a.session, a.projet)
        a.cout = a.cout if a.cout is not None else cout
    if a.tokens is None or a.appels is None:
        p.error("donner --tokens et --appels, ou --session")

    ms = (a.ms_avant - a.ms_apres) if a.ms_avant is not None and a.ms_apres is not None else None
    s = seuils(a.appels, ms)
    ia_bas, ia_haut = (a.appels * wh for wh in WH_PAR_APPEL)

    if s is None:
        seuil_txt = "non calculé (pas de temps mesuré : on ne revendique pas de rentabilité)"
        verdict = "⏳ gain mesuré, rentabilité non chiffrée"
    else:
        seuil_txt = f"{nombre(s[0])} à {nombre(s[1])} exécutions"
        verdict = "✅ rentable si ce code tourne souvent (route web, boucle sur des données qui grossissent)"
        if a.par_jour:
            d_bas, d_haut = duree(s[0] / a.par_jour), duree(s[1] / a.par_jour)
            seuil_txt += f" (à {nombre(a.par_jour)}/jour : {d_bas if d_bas == d_haut else d_bas + ' à ' + d_haut})"
    if ms is not None and ms <= 0:
        verdict = "❌ pas de gain de temps mesuré : correction jamais rentable en énergie"

    if a.md:
        temps = f"{virgule(a.ms_avant)} → {virgule(a.ms_apres)} ms" if ms is not None else "non mesuré"
        print(f"| {a.cas} | {entier(a.tokens)} ({a.appels} appels) | {a.gain} | {temps} | {seuil_txt} |")
        return

    l = 58
    print("┌" + "─" * l + "┐")
    print(f"│ {'🧾 TICKET GREENSKILL':<{l - 2}}│")
    print(f"│ {a.cas[:l - 2]:<{l - 2}} │")
    print("├" + "─" * l + "┤")
    lignes = [
        ("Coût IA", f"{entier(a.tokens)} tokens, {a.appels} appels" + (f", {a.cout:.2f} $".replace(".", ",") if a.cout else "")),
        ("Énergie IA", f"≈ {ia_bas:.1f} à {ia_haut:.1f} Wh (hypothèses)".replace(".", ",")),
        ("Gain mesuré", a.gain),
        ("Temps", f"{virgule(a.ms_avant)} → {virgule(a.ms_apres)} ms par exécution" if ms is not None else "non mesuré"),
        ("Rentable après", seuil_txt),
    ]
    largeur = l - 2
    for etiquette, valeur in lignes:
        for ligne in textwrap.wrap(f"{etiquette:<15}: {valeur}", largeur, subsequent_indent=" " * 17):
            print(f"│ {ligne:<{largeur}} │")
    print("├" + "─" * l + "┤")
    for i, ligne in enumerate(textwrap.wrap(verdict, largeur - 1)):
        # le symbole du verdict occupe 2 colonnes à l'écran
        print(f"│ {ligne:<{largeur - (1 if i == 0 else 0)}} │")
    print("└" + "─" * l + "┘")
    print("Hypothèses : 0,3–2,5 Wh par appel d'IA (Epoch AI, Google) ; 20 W par cœur de processeur.")


if __name__ == "__main__":
    main()
