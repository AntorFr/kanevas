// An INVENTED galaxy, around the relay of the example session (`src/outils/swn/seance/exemples/seance-exemple.ts`), for the tests
// and the captures: no campaign, no book. It holds one of everything a level may not read — a hidden system, a hidden PROMOTED
// system, a hidden zone with a density (it empties the GM's sky, not the players'), a private route, a reserved element, a sheet
// of the GM alone — and what the compositions treat apart: a set zone, a vanished star, a body without a seed, an override.
import type { AstreLu, ElementLu, FormationLue } from '../interieur.js';
import type { RouteLue, ZoneLue } from '../lignes.js';
import { FORMAT_CARTE, type PaquetCarte, type PaquetGalaxie } from '../paquet.js';

type Systeme = PaquetGalaxie['systemes'][number];
const systeme = (id: number, cle: string, nom: string, q: number, r: number, plus: Partial<Systeme> = {}): Systeme =>
  ({ id, cle, nom, q, r, taille: 0.45, couleur: null, classe: null, voile: null, notes: '', secret: 0, promu: 0, transition: null, version: 1, ...plus });

const astre = (systeme_id: number, cle: string, genre: AstreLu['genre'], type: string, nom: string | null, orbite: number | null, heure: number, taille: number, plus: Partial<AstreLu> = {}): AstreLu & { systeme_id: number } =>
  ({ systeme_id, cle, genre, parent_cle: null, etoile_rang: 0, type, nom, orbite, heure, taille, aspect: {}, version: 1, description: null, fiche_id: null, ...plus });

/** `sur` a body: the place is the body's, `autour` its own round it. */
const element = (systeme_id: number, cle: string, genre: ElementLu['genre'], nom: string, orbite: number | null, heure: number, couleur: string, plus: Partial<ElementLu> = {}): ElementLu & { systeme_id: number } =>
  ({ systeme_id, cle, genre, nom, sur: null, orbite, heure, autour_rang: null, autour_heure: null, aspect: { icone: genre, couleur }, version: 1, description: null, fiche_id: null, reserve: 0, ...plus });

const route = (id: number, depuis_id: number, vers_id: number, longueur: number, type_lien: string | null, publique = 1): RouteLue =>
  ({ id, depuis_id, vers_id, publique, longueur, version: 1, type_lien });

const zone = (id: number, cle: string, nom: string, couleur: string, plus: Partial<ZoneLue>): ZoneLue =>
  ({ id, cle, nom, contour: [], plages: null, couleur, densite: null, secret: 0, version: 1, affichage_defaut: 1, ...plus });

/** Rows of hexagons `[r, q0, q1]` around a centre: the shape of a set zone. */
const disque = (q: number, r: number, rayon: number): [number, number, number][] =>
  Array.from({ length: 2 * rayon + 1 }, (_, i) => i - rayon).map((dr) => [r + dr, q + Math.max(-rayon, -rayon - dr), q + Math.min(rayon, rayon - dr)]);

const [KESTREL, ALMADINE, VEYRE, CORVANNE, ONDRE, PHARE, NASSE, PUITS] = [1, 2, 3, 4, 5, 6, 7, 8];

/** The words of the sheets the GM alone reads, and of what is hidden: a player's reading holds none of them. */
export const MOTS_CACHES = ['Nasse', 'nasse', 'Puits', 'puits', 'Marche noire', 'marche-noire', 'Cache de La Mante', 'cache-mante', 'créancier', 'coupe-circuit', 'Dossier du relais'] as const;

const GALAXIE: PaquetGalaxie = {
  universId: 1,
  outil: { ouvert_joueurs: true, portee_saut: 5 },
  galaxie: { id: 1, titre: 'Le Bras d’Orme', visible: 1, graine: 'essai-orme', densite_defaut: 0.68, version: 3 },
  reglages: { versionGenerateur: 1, valeurs: '{}' },
  aspects: [['gazeuse', { palette: ['#c9a27a', '#8d5f43', '#e8d3b0'] }]],
  systemes: [
    systeme(KESTREL, 'kestrel', 'Kestrel', 0, 0, { taille: 0.7, classe: 'G', notes: 'Un système de passage : on y fait le plein, et l’on n’y reste pas.', transition: 13, voile: '#3a2f52' }),
    systeme(ALMADINE, 'almadine', 'Almadine', 5, -2, { taille: 0.55, classe: 'K', notes: 'Trois lunes habitées, un chantier naval.' }),
    systeme(VEYRE, 'veyre', 'Veyre', -4, 4, { taille: 0.4, classe: 'M' }),
    systeme(CORVANNE, 'corvanne', 'Corvanne', 2, 5, { taille: 0.8, classe: 'A', notes: 'Le marché des épaves.' }),
    systeme(ONDRE, 'ondre', 'Ondre', -5, -1, { taille: 0.5, couleur: '#f2a33c' }),
    systeme(PHARE, 'phare-eteint', 'Le Phare éteint', 9, 1, { taille: 0.35, classe: 'M' }),
    systeme(NASSE, 'la-nasse', 'La Nasse', 3, -6, { taille: 0.3, classe: 'M', notes: 'Là où La Mante se cache entre deux coups.', secret: 1 }),
    systeme(PUITS, 'puits', 'Le Puits', -8, 6, { taille: 0.3, notes: 'Personne n’en est revenu.', secret: 1, promu: 1 }),
  ],
  routes: [
    route(1, KESTREL, ALMADINE, 5, 'publique'), route(2, KESTREL, VEYRE, 4, 'publique'), route(3, KESTREL, CORVANNE, 7, 'pirate'), route(4, KESTREL, ONDRE, 6, null),
    route(5, ALMADINE, PHARE, 7, 'publique'), route(6, KESTREL, NASSE, 6, 'privée', 0), route(7, VEYRE, CORVANNE, 6, 'privée', 0), route(8, VEYRE, PUITS, 4, 'publique'),
  ],
  zones: [
    zone(1, 'ligue-des-quais', 'Ligue des quais', 'accent', { plages: disque(0, 0, 7) }),
    zone(2, 'marches-de-rhune', 'Marches de Rhune', 'ambre', { contour: [[3, -5], [11, -5], [11, 3], [3, 3]], affichage_defaut: 0 }),
    zone(3, 'marche-noire', 'Marche noire', 'danger', { contour: [[-13, 3], [-5, 3], [-5, 11], [-13, 11]], densite: 0, secret: 1 }),
  ],
  astres: [
    astre(KESTREL, 'kestrel-a', 'etoile', 'jaune', 'Kestrel', 0, 0, 0.3, { description: 'Une étoile tranquille.' }),
    astre(KESTREL, 'braise', 'planete', 'lave', 'Braise', 1.4, 8.5, 0.09),
    astre(KESTREL, 'ombrelle', 'planete', 'tellurique', 'Ombrelle', 3.1, 2.25, 0.16, { aspect: { mer: 0.55, nuages: 0.5, graine: 41 }, fiche_id: 11, description: 'Le gouverneur doit de l’argent à un créancier de Corvanne.' }),
    astre(KESTREL, 'ombrelle-1', 'lune', 'rocheux', 'Petite Ombrelle', null, 5, 0.05, { parent_cle: 'ombrelle' }),
    astre(KESTREL, 'baudry', 'planete', 'gazeuse', 'Baudry', 8.2, 9.5, 0.3, { fiche_id: 12 }),
    astre(KESTREL, 'baudry-1', 'lune', 'glace', 'Givrette', null, 2, 0.06, { parent_cle: 'baudry' }),
    astre(KESTREL, 'long-cours', 'comete', 'comete', 'Long-Cours', 10.6, 4.4, 0.05, { aspect: { perihelie: 2.2 } }),
    astre(ALMADINE, 'almadine-a', 'etoile', 'orange', 'Almadine', 0, 0, 0.25),
    astre(ALMADINE, 'forge', 'planete', 'rocheux', 'La Forge', 2.6, 7, 0.12),
    astre(CORVANNE, 'corvanne-a', 'etoile', 'blanche', 'Corvanne', 0, 0, 0.35),
    astre(CORVANNE, 'corvanne-b', 'etoile', 'naine_rouge', 'La Suivante', 9, 1, 0.12, { etoile_rang: 1 }),
    astre(CORVANNE, 'treuil', 'planete', 'verrouillee', 'Treuil', 3.4, 10.5, 0.14),
    astre(CORVANNE, 'singuliere', 'planete', 'anomalie', null, 6.5, 4, 0.1),
    astre(PHARE, 'phare-a', 'etoile', 'naine_rouge', 'Le Phare', 0, 0, 0.2, { aspect: { disparue: true } }),
    astre(NASSE, 'nasse-a', 'etoile', 'naine_rouge', 'La Nasse', 0, 0, 0.2),
  ],
  formations: [
    { systeme_id: KESTREL, cle: 'les-epaves', forme: 'anneau', nom: 'Les Épaves', parametres: { de: 5.2, a: 6.3 }, etoile_rang: 0, version: 1, description: 'Le cargo de tête transportait un coupe-circuit.', fiche_id: null },
    { systeme_id: CORVANNE, cle: 'brume-basse', forme: 'nuage', nom: 'Brume basse', parametres: { orbite: 11, heure: 7 }, etoile_rang: 0, version: 1, description: null, fiche_id: null },
  ],
  elements: [
    element(KESTREL, 'relais-kestrel', 'station', 'Relais Kestrel', 3.1, 2.25, 'accent', { sur: 'ombrelle', autour_rang: 1, autour_heure: 10, fiche_id: 13, description: 'Un quai, un bar, une balise.' }),
    element(KESTREL, 'port-ambre', 'ville', 'Port-Ambre', 3.1, 2.25, 'ambre', { sur: 'ombrelle' }),
    element(KESTREL, 'balise-morte', 'autre', 'Balise morte', 6.8, 6.2, 'neutre'),
    element(KESTREL, 'cache-mante', 'base', 'Cache de La Mante', 7, 1.4, 'danger', { reserve: 1, fiche_id: 14, description: 'Deux hangars dans la glace.' }),
    element(CORVANNE, 'champ-treuil', 'amas', 'Champ du Treuil', 5, 8, 'neutre', { aspect: { icone: 'amas', couleur: 'neutre', materiaux: [['fer', 2], ['glace', 1]] } }),
  ],
  fiches: [
    { id: 11, mj: { titre: 'Ombrelle', resume: 'Un monde d’îles basses, sous une brume qui ne se lève qu’à midi.' }, joueur: { titre: 'Ombrelle', resume: 'Un monde d’îles basses, sous une brume qui ne se lève qu’à midi.' } },
    { id: 12, mj: { titre: 'Baudry' }, joueur: { titre: 'Baudry' } },
    { id: 13, mj: { titre: 'Dossier du relais', resume: 'La balise est coupée de la passerelle, à la main.' }, joueur: null },
    { id: 14, mj: { titre: 'Cache de La Mante' }, joueur: null },
  ],
};

export const CARTE_EXEMPLE: PaquetCarte = { format: FORMAT_CARTE, galaxies: [GALAXIE] };
