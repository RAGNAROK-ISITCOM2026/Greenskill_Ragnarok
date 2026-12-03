import { TestBed } from '@angular/core/testing';
import { AppComponent, erreurRapport } from './app';

const constatValide = {
  fichier: 'src/Galerie.tsx',
  ligne: 12,
  fiche: 'RESEAU-BOUCLE',
  confiance: 'certain',
  message: 'fetch() dans une boucle',
};

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should define the 11 museum rooms, one per fiche', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app.rooms.length).toBe(11);
    expect(new Set(app.rooms.map(r => r.fiche)).size).toBe(11);
    expect(app.rooms.some(r => r.fiche === 'REACT-EFFET')).toBe(true);
  });

  it('should ask the skill method (decision, consent, measure) in the copied prompt', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    app.rapport = {
      outil: 'sentinelle.py', dossier: 'test', date: '', duree_s: 0,
      fichiers_lus: 1, fichiers_illisibles: [], constats: [constatValide as never],
    };
    const prompt = app.generatePrompt();
    expect(prompt.startsWith('Réduis la consommation de src/Galerie.tsx.')).toBe(true);
    expect(prompt).toContain('ne pas corriger');
    expect(prompt).toContain('sans mon accord');
    expect(prompt).toContain('non mesuré');
  });
});

describe('erreurRapport', () => {
  it('accepts a valid report', () => {
    expect(erreurRapport({ constats: [constatValide] })).toBeNull();
  });

  it('accepts an unknown fiche (shown, but lights no room)', () => {
    expect(erreurRapport({ constats: [{ ...constatValide, fiche: 'NOUVELLE-FICHE' }] })).toBeNull();
  });

  it('rejects livraison/rapport-invalide.json style reports', () => {
    expect(erreurRapport(null)).not.toBeNull();
    expect(erreurRapport({})).not.toBeNull();
    expect(erreurRapport({ constats: [{ ...constatValide, ligne: 'douze' }] })).toContain('ligne');
    expect(erreurRapport({ constats: [{ ...constatValide, confiance: 'peut-etre' }] })).toContain('confiance');
    expect(erreurRapport({ constats: [{ ligne: 4, fiche: 'SQL-BOUCLE' }] })).toContain('fichier');
  });
});
