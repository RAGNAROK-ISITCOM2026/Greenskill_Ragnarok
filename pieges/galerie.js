// Fichier PIÈGE : faux front-end de la galerie, plein de gaspillages volontaires.

async function chargerGalerie(ids) {
  const galerie = document.getElementById("galerie");
  for (const id of ids) {
    const rep = await fetch(`/api/oeuvres/${id}`); // PIEGE RESEAU-BOUCLE
    const oeuvre = await rep.json();
    galerie.innerHTML += `<figure>${oeuvre.titre}</figure>`; // PIEGE DOM-BOUCLE
  }
}

function afficherMemoire(donnees) {
  const ctx = document.getElementById("memoire");
  new Chart(ctx, { type: "line", data: donnees }); // PIEGE GRAPHIQUE-RECREE
}

setInterval(async () => {
  const rep = await fetch("/api/memoire");
  afficherMemoire(await rep.json());
}, 1000); // PIEGE RAFRAICHISSEMENT-TROP-FREQUENT

const salles = ["Énergie", "Santé", "Espace"];
salles.forEach((nom) => {
  document.getElementById("menu").innerHTML += `<li>${nom}</li>`; // LEURRE DOM-BOUCLE
});
