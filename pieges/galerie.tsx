// Fichier PIÈGE : faux composant React + TypeScript de la galerie, gaspillages volontaires.
import { useEffect, useState } from "react";

interface Oeuvre {
  id: number;
  titre: string;
}

async function chargerOeuvres(ids: number[]): Promise<Oeuvre[]> {
  const oeuvres: Oeuvre[] = [];
  for (const id of ids) {
    const rep = await fetch(`/api/oeuvres/${id}`); // PIEGE RESEAU-BOUCLE
    oeuvres.push(await rep.json());
  }
  return oeuvres;
}

async function chargerAuteurs(ids: number[]): Promise<Response[]> {
  return Promise.all(ids.map((id) => fetch(`/api/auteurs/${id}`))); // PIEGE RESEAU-BOUCLE
}

function afficherMemoire(donnees: number[]): void {
  const ctx = document.getElementById("memoire") as HTMLCanvasElement;
  new Chart(ctx, { type: "line", data: donnees }); // PIEGE GRAPHIQUE-RECREE
}

async function chargerSalles(): Promise<void> {
  for (const salle of ["energie", "sante"]) {
    await fetch(`/api/salles/${salle}`); // LEURRE RESEAU-BOUCLE
  }
}

export function Galerie({ ids }: { ids: number[] }) {
  const [oeuvres, setOeuvres] = useState<Oeuvre[]>([]);
  const [visites, setVisites] = useState(0);
  const [heure, setHeure] = useState(Date.now());

  useEffect(() => {
    chargerOeuvres(ids).then(setOeuvres);
  }, [ids]);

  useEffect(() => {
    const minuterie = setInterval(async () => {
      afficherMemoire(await (await fetch("/api/memoire")).json());
    }, 1000); // PIEGE RAFRAICHISSEMENT-TROP-FREQUENT
    return () => clearInterval(minuterie);
  }, []);

  useEffect(() => { // PIEGE REACT-EFFET
    fetch("/api/visites").then((r) => r.json()).then(setVisites);
  });

  useEffect(() => { // PIEGE REACT-EFFET
    setInterval(() => setHeure(Date.now()), 60000);
  }, []);

  useEffect(() => { // LEURRE REACT-EFFET
    fetch("/api/visites").then((r) => r.json()).then(setVisites);
  }, []);

  return (
    <ul>
      {oeuvres.map((o) => (
        <li key={o.id} style={{ color: "green" }}>
          {o.titre}
        </li>
      ))}
    </ul>
  );
}
