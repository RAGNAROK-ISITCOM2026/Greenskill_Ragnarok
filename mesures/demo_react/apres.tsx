// APRÈS : correction minimale proposée par la fiche REACT-EFFET (2 lignes changées).
import { useEffect, useState } from "react";
import { lancer } from "./scenario";

function Galerie() {
  const [visites, setVisites] = useState<number | null>(null);
  const [secondes, setSecondes] = useState(0);

  useEffect(() => {
    fetch("visites.json").then((r) => r.json()).then((d) => setVisites(d.visites));
  }, []);

  useEffect(() => {
    const minuterie = setInterval(() => setSecondes((s) => s + 1), 1000);
    return () => clearInterval(minuterie);
  }, []);

  return <p id="galerie">Visites : {visites ?? "…"} · galerie ouverte depuis {secondes} s</p>;
}

lancer(Galerie);
