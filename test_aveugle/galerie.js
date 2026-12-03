// Fichier PIÈGE : faux front-end de la galerie, plein de gaspillages volontaires.

async function chargerGalerie(ids) {
  const galerie = document.getElementById("galerie");
  for (const id of ids) {
    const rep = await fetch(`/api/oeuvres/${id}`);
    const oeuvre = await rep.json();
    galerie.innerHTML += `<figure>${oeuvre.titre}</figure>`;
  }
}

function afficherMemoire(donnees) {
  const ctx = document.getElementById("memoire");
  new Chart(ctx, { type: "line", data: donnees });
}

setInterval(async () => {
  const rep = await fetch("/api/memoire");
  afficherMemoire(await rep.json());
}, 1000);

const salles = ["Énergie", "Santé", "Espace"];
salles.forEach((nom) => {
  document.getElementById("menu").innerHTML += `<li>${nom}</li>`;
});
