// Scénario commun aux deux versions (démo GreenSkill, licence MIT).
// Pendant 10 s, la galerie est affichée, cachée, réaffichée (comme une navigation entre pages) :
// affichée de 0 à 2 s, de 4 à 6 s et à partir de 8 s. Chaque rendu est compté par un <Profiler>.
import { Profiler, useEffect, useState, type ComponentType } from "react";
import { createRoot } from "react-dom/client";

declare global {
  interface Window { greenskill?: { rendu: (id: string) => void }; scenarioFini?: boolean }
}

function App({ Galerie }: { Galerie: ComponentType }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const etapes = [2000, 4000, 6000, 8000].map((ms, i) => setTimeout(() => setVisible(i % 2 === 1), ms));
    const fin = setTimeout(() => { window.scenarioFini = true; }, 10000);
    return () => [...etapes, fin].forEach(clearTimeout);
  }, []);
  return visible ? (
    <Profiler id="Galerie" onRender={() => window.greenskill?.rendu("Galerie")}>
      <Galerie />
    </Profiler>
  ) : <p id="galerie">(galerie cachée)</p>;
}

export function lancer(Galerie: ComponentType) {
  createRoot(document.getElementById("app")!).render(<App Galerie={Galerie} />);
}
