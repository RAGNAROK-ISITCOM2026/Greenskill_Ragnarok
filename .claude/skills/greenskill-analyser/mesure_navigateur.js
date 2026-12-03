/* GreenSkill — mesure avant/après dans le navigateur (React, Angular, JavaScript). Licence MIT.
 * Aucune dépendance. Compte ce que la page fait vraiment pendant un scénario.
 *
 * Utilisation (sur une COPIE de test de l'app) :
 *   1. Charger ce fichier EN PREMIER : <script src="mesure_navigateur.js"></script> en haut de index.html
 *      (mesure dès le chargement). Ou le coller dans la console (F12) : il ne compte alors qu'à partir
 *      de ce moment, donc faire un scénario sans rechargement (clics, navigation interne, attente).
 *   2. Faire le scénario (ex. ouvrir la page, attendre 10 s).
 *   3. Dans la console : greenskill.rapport()
 *   4. Même scénario sur la version corrigée, comparer les deux rapports.
 *
 * Rendus React (optionnel) : entourer le composant mesuré d'un Profiler :
 *   import { Profiler } from "react";
 *   <Profiler id="Galerie" onRender={() => window.greenskill?.rendu("Galerie")}> <Galerie /> </Profiler>
 *   ATTENTION : en build de PRODUCTION, React n'appelle pas onRender (0 rendu compté). Mesurer en mode
 *   développement, ou avec le build « profiling » (esbuild : --alias:react-dom/client=react-dom/profiling).
 *   Testé le 4 décembre (React 19.2.1, mesures/demo_react/) : 0 rendu en production, 19 → 11 en profiling.
 *
 * Limites : un graphique importé comme module (import { Chart } from "chart.js") n'est pas compté,
 * seulement window.Chart. Les octets ne sont comptés que si le serveur envoie Content-Length.
 */
(() => {
  if (window.greenskill) return;
  const c = {};
  const actifs = new Set();
  const zero = () => {
    Object.assign(c, { fetch: 0, xhr: 0, parUrl: {}, octets: 0, intervalles: 0, mutationsDom: 0,
                       graphiques: 0, rendus: {}, debut: performance.now() });
  };
  zero();
  const chemin = (u) => {
    try { return new URL(typeof u === "string" ? u : u.url, location.href).pathname; } catch (e) { return String(u); }
  };
  const compterUrl = (u) => { const p = chemin(u); c.parUrl[p] = (c.parUrl[p] || 0) + 1; };

  // Requêtes réseau : fetch et XMLHttpRequest (utilisé par axios et Angular HttpClient)
  const vraiFetch = window.fetch.bind(window);
  window.fetch = async (entree, init) => {
    c.fetch++; compterUrl(entree);
    const rep = await vraiFetch(entree, init);
    const taille = Number(rep.headers.get("content-length"));
    if (taille) c.octets += taille;
    return rep;
  };
  const vraiOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (methode, u, ...reste) {
    c.xhr++; compterUrl(u);
    return vraiOpen.call(this, methode, u, ...reste);
  };

  // Minuteries : créées, et encore actives (une minuterie jamais arrêtée = fuite)
  const vraiSet = window.setInterval.bind(window), vraiClear = window.clearInterval.bind(window);
  window.setInterval = (f, ms, ...args) => { const id = vraiSet(f, ms, ...args); c.intervalles++; actifs.add(id); return id; };
  window.clearInterval = (id) => { actifs.delete(id); return vraiClear(id); };

  // Travail sur le DOM : nombre de modifications (ajouts, textes, attributs)
  new MutationObserver((liste) => { c.mutationsDom += liste.length; })
    .observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true });

  // Graphiques Chart.js créés via window.Chart
  const envelopper = (C) => C && new Proxy(C, {
    construct(cible, args, nouvelle) { c.graphiques++; return Reflect.construct(cible, args, nouvelle); },
  });
  let chartEnveloppe = envelopper(window.Chart);
  Object.defineProperty(window, "Chart", {
    configurable: true, get: () => chartEnveloppe, set: (v) => { chartEnveloppe = envelopper(v); },
  });

  window.greenskill = {
    zero,
    rendu: (id) => { c.rendus[id] = (c.rendus[id] || 0) + 1; },
    rapport() {
      const r = {
        duree_s: +((performance.now() - c.debut) / 1000).toFixed(1),
        requetes_fetch: c.fetch,
        requetes_xhr: c.xhr,
        requetes_par_url: { ...c.parUrl },
        octets_recus: c.octets || "inconnu (pas de Content-Length)",
        minuteries_creees: c.intervalles,
        minuteries_encore_actives: actifs.size,
        modifications_dom: c.mutationsDom,
        graphiques_crees: c.graphiques,
        rendus_react: { ...c.rendus },
      };
      console.table(r);
      return r;
    },
  };
  console.info("GreenSkill : mesure active. Faites le scénario, puis greenskill.rapport()");
})();
