
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';

// =============================================
// INTERFACES
// =============================================

interface Constat {
  fichier: string;
  ligne: number;
  fiche: string;
  confiance: 'certain' | 'probable';
  message: string;
}

interface Rapport {
  outil: string;
  dossier: string;
  date: string;
  duree_s: number;
  fichiers_lus: number;
  fichiers_illisibles: string[];
  constats: Constat[];
}

interface Room {
  id: number;
  name: string;
  subtitle: string;
  fiche: string;
  description: string;
  impact: string;
  solution: string;
  icon: string;
}

// =============================================
// VALIDATION DU RAPPORT
// Renvoie null si le rapport est valide, sinon la raison (en français).
// Une fiche inconnue est ACCEPTÉE : le constat s'affiche, sans allumer de salle
// (le détecteur peut gagner de nouvelles fiches avant l'interface).
// =============================================

export function erreurRapport(data: unknown): string | null {

  if (!data || typeof data !== 'object' || !Array.isArray((data as Rapport).constats)) {
    return 'il manque la liste « constats »';
  }

  const constats = (data as Rapport).constats as unknown[];

  for (let i = 0; i < constats.length; i++) {

    const c = constats[i] as Partial<Constat> | null;
    const n = i + 1;

    if (!c || typeof c !== 'object') {
      return `constat n° ${n} : ce n'est pas un objet`;
    }
    if (typeof c.fichier !== 'string' || c.fichier.trim() === '') {
      return `constat n° ${n} : « fichier » manquant`;
    }
    if (typeof c.ligne !== 'number' || !Number.isInteger(c.ligne) || c.ligne < 1) {
      return `constat n° ${n} : « ligne » doit être un nombre entier positif`;
    }
    if (typeof c.fiche !== 'string' || !/^[A-Z][A-Z-]*$/.test(c.fiche)) {
      return `constat n° ${n} : « fiche » manquante ou mal écrite`;
    }
    if (c.confiance !== 'certain' && c.confiance !== 'probable') {
      return `constat n° ${n} : « confiance » doit valoir « certain » ou « probable »`;
    }
    if (typeof c.message !== 'string') {
      return `constat n° ${n} : « message » manquant`;
    }
  }

  return null;
}

// =============================================
// COMPOSANT PRINCIPAL
// =============================================

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class AppComponent implements OnInit {

  // Angular 22 sans Zone.js : après un await, un FileReader ou un
  // setTimeout, il faut demander explicitement la mise à jour de l'écran.
  private readonly cdr = inject(ChangeDetectorRef);

  // =============================================
  // GESTION DU RAPPORT SENTINELLE
  // =============================================

  rapport: Rapport | null = null;

  loading = true;

  errorMessage = '';

  copied = false;

  // =============================================
  // MUSÉE DES 11 SALLES
  // Les identifiants "fiche" correspondent EXACTEMENT aux fiches
  // du détecteur sentinelle.py (fiches.md). Ne pas les renommer :
  // l'interface compare constat.fiche === room.fiche.
  // =============================================

  rooms: Room[] = [

    {
      id: 1,
      name: 'La Forêt des Requêtes',
      subtitle: 'Requêtes SQL répétées',
      fiche: 'SQL-BOUCLE',
      description:
        'Une requête SQL est répétée dans une boucle (problème « N+1 »).',
      impact: 'Base de données, CPU, disque',
      solution:
        'Une seule requête avec JOIN ou WHERE id IN (...).',
      icon: '🗄️'
    },

    {
      id: 2,
      name: 'Le Château ORM',
      subtitle: 'Requêtes cachées par l’ORM',
      fiche: 'ORM-PARESSEUX',
      description:
        'Une relation ORM est lue dans une boucle : une requête cachée par objet.',
      impact: 'Base de données, réseau',
      solution:
        'Charger la relation avec joinedload / select_related / Include.',
      icon: '🏰'
    },

    {
      id: 3,
      name: 'La Bibliothèque Surchargée',
      subtitle: 'Collections chargées en entier',
      fiche: 'CHARGEMENT-EXCESSIF',
      description:
        'Une collection entière est chargée pour une simple vérification.',
      impact: 'Mémoire, entrées/sorties',
      solution:
        'Demander à la base : AnyAsync, CountAsync ou une projection.',
      icon: '📚'
    },

    {
      id: 4,
      name: 'Le Labyrinthe Réseau',
      subtitle: 'Appels réseau répétés',
      fiche: 'RESEAU-BOUCLE',
      description:
        'Un appel réseau (fetch / HTTP) est répété dans une boucle.',
      impact: 'Réseau, énergie',
      solution:
        'Regrouper en un seul appel ou mettre en cache.',
      icon: '🌐'
    },

    {
      id: 5,
      name: 'Les Cinquante Poignées de Main',
      subtitle: 'Connexions recréées',
      fiche: 'CONNEXION-NON-REUTILISEE',
      description:
        'Une nouvelle connexion est créée à chaque appel HTTP.',
      impact: 'Réseau, CPU',
      solution:
        'Réutiliser une Session (Python) ou un HttpClient partagé (C#).',
      icon: '🔌'
    },

    {
      id: 6,
      name: 'L’Atelier du Modèle',
      subtitle: 'Modèle rechargé à chaque requête',
      fiche: 'MODELE-PAR-REQUETE',
      description:
        'Un modèle est chargé ou entraîné à chaque requête.',
      impact: 'CPU, mémoire',
      solution:
        'Charger le modèle une seule fois au démarrage.',
      icon: '🤖'
    },

    {
      id: 7,
      name: 'La Galerie des Chaînes',
      subtitle: 'Concaténations répétées',
      fiche: 'CONCAT-BOUCLE',
      description:
        'Une chaîne est construite par concaténations répétées dans une boucle.',
      impact: 'Mémoire, CPU',
      solution:
        'Utiliser join() en Python ou StringBuilder en C#.',
      icon: '🧩'
    },

    {
      id: 8,
      name: 'La Salle du DOM',
      subtitle: 'Mises à jour répétées du DOM',
      fiche: 'DOM-BOUCLE',
      description:
        'innerHTML += est répété dans une boucle (JavaScript).',
      impact: 'CPU du navigateur, rendu',
      solution:
        'Construire le HTML une seule fois, ou un DocumentFragment.',
      icon: '🖼️'
    },

    {
      id: 9,
      name: 'Le Graphique Éternel',
      subtitle: 'Graphique recréé',
      fiche: 'GRAPHIQUE-RECREE',
      description:
        'Un graphique est recréé (new Chart) à chaque rafraîchissement.',
      impact: 'Mémoire, CPU',
      solution:
        'Mettre à jour chart.data puis appeler chart.update().',
      icon: '📊'
    },

    {
      id: 10,
      name: 'La Tour de l’Horloge',
      subtitle: 'Rafraîchissement trop fréquent',
      fiche: 'RAFRAICHISSEMENT-TROP-FREQUENT',
      description:
        'setInterval utilise un délai trop court (moins de 5 secondes).',
      impact: 'CPU, batterie, réseau',
      solution:
        'Allonger l’intervalle et pauser quand l’onglet est caché.',
      icon: '⏱️'
    },

    {
      id: 11,
      name: 'Le Salon des Échos',
      subtitle: 'Effets React qui se répètent',
      fiche: 'REACT-EFFET',
      description:
        'Un useEffect sans tableau de dépendances relance une requête à chaque rendu, ou un setInterval n’est jamais arrêté.',
      impact: 'Réseau, CPU du navigateur, mémoire',
      solution:
        'Ajouter le tableau de dépendances et renvoyer () => clearInterval(...).',
      icon: '🔁'
    }

  ];

  // =============================================
  // INITIALISATION
  // =============================================

  ngOnInit(): void {
    this.loadDefaultReport();
  }

  // =============================================
  // CHARGEMENT AUTOMATIQUE DE rapport.json
  // =============================================

  async loadDefaultReport(): Promise<void> {

    this.loading = true;
    this.errorMessage = '';

    try {

      // no-store : toujours relire le fichier (sinon le navigateur réaffiche un ancien rapport après une nouvelle analyse)
      const response = await fetch('rapport.json', { cache: 'no-store' });

      if (!response.ok) {
        throw new Error('Rapport introuvable');
      }

      let data: unknown;

      try {
        data = await response.json();
      } catch {
        throw new Error('Rapport invalide : rapport.json n’est pas du JSON.');
      }

      const erreur = erreurRapport(data);

      if (erreur) {
        throw new Error(`Rapport invalide : ${erreur}.`);
      }

      this.rapport = data as Rapport;

      this.copied = false;

    } catch (e) {

      this.rapport = null;

      const message = e instanceof Error ? e.message : '';

      this.errorMessage = message.startsWith('Rapport invalide')
        ? message
        : 'Lancez d’abord sentinelle.py pour générer le rapport.';

    } finally {

      this.loading = false;

      this.cdr.markForCheck();

    }

  }

  // =============================================
  // CHARGEMENT MANUEL D'UN RAPPORT JSON
  // =============================================

  onReportSelected(event: Event): void {

    const input = event.target as HTMLInputElement;

    const file = input.files?.[0];

    if (!file) {
      return;
    }

    if (!file.name.toLowerCase().endsWith('.json')) {

      this.errorMessage =
        'Veuillez sélectionner un fichier JSON.';

      input.value = '';

      return;
    }

    const reader = new FileReader();

    reader.onload = () => {

      try {

        const data: unknown = JSON.parse(
          reader.result as string
        );

        const erreur = erreurRapport(data);

        if (erreur) {
          this.errorMessage = `Rapport invalide : ${erreur}. Le rapport précédent reste affiché.`;
        } else {
          this.rapport = data as Rapport;
          this.errorMessage = '';
          this.copied = false;
        }

      } catch {

        this.errorMessage =
          'Rapport invalide : ce fichier n’est pas du JSON. Le rapport précédent reste affiché.';

      }

      input.value = '';

      this.cdr.markForCheck();

    };

    reader.onerror = () => {

      this.errorMessage =
        'Erreur lors de la lecture du fichier.';

      input.value = '';

      this.cdr.markForCheck();

    };

    reader.readAsText(file);

  }

  // =============================================
  // STATISTIQUES DU RAPPORT
  // =============================================

  get totalConstats(): number {

    return this.rapport?.constats?.length ?? 0;

  }

  get certainCount(): number {

    return this.rapport?.constats?.filter(
      constat => constat.confiance === 'certain'
    ).length ?? 0;

  }

  get probableCount(): number {

    return this.rapport?.constats?.filter(
      constat => constat.confiance === 'probable'
    ).length ?? 0;

  }

  get affectedFiles(): string[] {

    return [
      ...new Set(
        this.rapport?.constats?.map(
          constat => constat.fichier
        ) ?? []
      )
    ];

  }

  // =============================================
  // NIVEAU DE CONFIANCE
  // =============================================

  getConfidenceLabel(confidence: string): string {

    return confidence === 'certain'
      ? 'Certain'
      : 'À vérifier';

  }

  // =============================================
  // DÉTECTION DES SALLES DU MUSÉE
  // =============================================

  isRoomDetected(room: Room): boolean {

    return this.rapport?.constats?.some(
      constat => constat.fiche === room.fiche
    ) ?? false;

  }

  // =============================================
  // GÉNÉRATION DU PROMPT POUR CLAUDE
  // =============================================

  generatePrompt(): string {

    if (
      !this.rapport ||
      this.rapport.constats.length === 0
    ) {

      return 'Aucun constat disponible dans le rapport.';

    }

    const files = this.affectedFiles.join(', ');

    const findings = this.rapport.constats
      .map((constat, index) => {

        return `${index + 1}. Fichier : ${constat.fichier}
   Ligne : ${constat.ligne}
   Fiche : ${constat.fiche}
   Confiance (détecteur) : ${constat.confiance}
   Problème : ${constat.message}`;

      })
      .join('\n\n');

    // Le prompt ne fait que transmettre les constats : la méthode (décider,
    // demander l'accord, mesurer) est celle du skill greenskill-analyser.
    return `Réduis la consommation de ${files}.

Le détecteur sentinelle.py (sans IA) a déjà fait le repérage. Ses constats ci-dessous sont un point de départ, pas un verdict : certains peuvent être des faux positifs ou ne pas valoir une correction.

CONSTATS DE SENTINELLE.PY :

${findings}

Suis la méthode du skill greenskill-analyser :
- pour chaque constat, donne la fiche, la confiance et la décision « corriger » ou « ne pas corriger » selon la section « Quand NE PAS corriger » de la fiche ; si la décision dépend d'une taille inconnue, écris « corriger si … » et demande-moi la valeur ;
- ne modifie rien sans mon accord, et seulement les lignes nécessaires, avec un résultat identique ;
- pour chaque correction, mesure une grandeur avant et après ; sinon, écris « non mesuré » et n'annonce aucun gain.`;

  }

  // =============================================
  // COPIER LE PROMPT
  // =============================================

  async copyPrompt(): Promise<void> {

    if (
      !this.rapport ||
      this.totalConstats === 0
    ) {
      return;
    }

    const prompt = this.generatePrompt();

    try {

      try {
        await navigator.clipboard.writeText(prompt);
      } catch {
        // Presse-papiers refusé (page non sécurisée, navigateur intégré,
        // permission absente) : méthode de secours, sans permission.
        if (!this.copierParSelection(prompt)) {
          throw new Error('copie impossible');
        }
      }

      this.copied = true;

      this.cdr.markForCheck();

      setTimeout(() => {

        this.copied = false;

        this.cdr.markForCheck();

      }, 2500);

    } catch {

      this.errorMessage =
        'Impossible de copier le prompt. Vérifiez les permissions du navigateur.';

      this.cdr.markForCheck();

    }

  }

  private copierParSelection(texte: string): boolean {

    const zone = document.createElement('textarea');
    zone.value = texte;
    zone.setAttribute('readonly', '');
    zone.style.position = 'fixed';
    zone.style.opacity = '0';
    document.body.appendChild(zone);
    zone.select();

    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }

    document.body.removeChild(zone);
    return ok;

  }

  // =============================================
  // ACTUALISER LE RAPPORT
  // =============================================

  reloadReport(): void {

    this.loadDefaultReport();

  }

}
