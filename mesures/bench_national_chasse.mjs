// Preuve avant/après — sujet national, MuseumExperience.tsx:183-190 (compte à rebours de la « chasse »).
// Fiche RAFRAICHISSEMENT-TROP-FREQUENT. Reproduction de la logique du useEffect, sans React ni Three.js :
// chaque appel à setNow() provoque un nouveau rendu du composant MuseumExperience (la valeur change toujours).
// On compte ces rendus et on vérifie (assert) que l'affichage (secondes restantes) et la fin de la chasse sont identiques.
// Lancer depuis la racine : node mesures/bench_national_chasse.mjs   (Node 18 ou plus). Licence MIT.
import assert from 'node:assert/strict';

const DUREE_S = Number(process.argv[2] ?? 10); // la vraie chasse dure 90 s ; 10 s suffisent (la logique ne dépend pas de la durée)

// AVANT : copie de la logique d'origine (setInterval toutes les 250 ms).
function avant(hunt, setNow, finir) {
    const timer = setInterval(() => {
        const t = Date.now(); setNow(t);
        if (t >= hunt.endsAt) { finir(t); clearInterval(timer); }
    }, 250);
    return () => clearInterval(timer);
}

// APRÈS : une mise à jour à chaque changement de seconde affichée (et pile à la fin de la chasse).
function apres(hunt, setNow, finir) {
    let timer;
    const prochain = () => (hunt.endsAt - Date.now()) % 1000 || 1000;
    const tick = () => {
        const t = Date.now(); setNow(t);
        if (t >= hunt.endsAt) { finir(t); return; }
        timer = setTimeout(tick, prochain());
    };
    timer = setTimeout(tick, prochain());
    return () => clearTimeout(timer);
}

function scenario(version) {
    return new Promise(resolve => {
        const debut = Date.now();
        const hunt = { endsAt: debut + DUREE_S * 1000 };
        let rendus = 0;
        const affiches = []; // secondes affichées, dans l'ordre : Math.max(0, Math.ceil((endsAt - now) / 1000))
        const setNow = t => {
            rendus++;
            const s = Math.max(0, Math.ceil((hunt.endsAt - t) / 1000));
            if (affiches.at(-1) !== s) affiches.push(s);
        };
        version(hunt, setNow, t => resolve({ rendus, affiches, retardFinMs: t - hunt.endsAt }));
    });
}

const [a, b] = await Promise.all([scenario(avant), scenario(apres)]);
// Affichage identique : on ignore la valeur de départ affichée avant le premier tick (identique dans les deux cas).
assert.deepEqual(b.affiches.slice(-DUREE_S), a.affiches.slice(-DUREE_S), 'les secondes affichées doivent être les mêmes');
assert.equal(a.affiches.at(-1), 0); assert.equal(b.affiches.at(-1), 0);
assert.ok(b.retardFinMs >= 0 && a.retardFinMs >= 0, 'la chasse ne doit jamais finir en avance');

console.log(`Chasse de ${DUREE_S} s (reproduction Node ${process.version}) :`);
console.log(`  avant : ${a.rendus} rendus de MuseumExperience, fin détectée ${a.retardFinMs} ms après l'échéance`);
console.log(`  après : ${b.rendus} rendus de MuseumExperience, fin détectée ${b.retardFinMs} ms après l'échéance`);
console.log(`  secondes affichées identiques : ${b.affiches.slice(-DUREE_S).join(' ')}`);
