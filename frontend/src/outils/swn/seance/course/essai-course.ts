// The example session with a SECOND race, complete (warm-up, standing start, patrol, crates, arrival), played for real by the engine of
// the page with the module of the race: for the tests of this folder alone, never imported by a screen. The first race is the one of
// the example, its first stage already run. Everything here is INVENTED, and belongs to no campaign and to no book.
import { SCENES } from '../../../../../../src/outils/table/seance/exemples/seance-exemple';
import type { Bail, Paquet } from '../../../../../../src/outils/table/seance/paquet';
import type { ElementCourse } from '../../../../../../src/outils/swn/seance/elements-course';
import { depotMemoire } from '../../../table/seance/donnees/depot-memoire';
import { monterJeu } from '../../../table/seance/donnees/jeu';
import { accesMoteur } from '../../../table/seance/donnees/moteur';
import type { AccesSeance } from '../../../table/seance/donnees/port';
import type { OutilSeance } from '../../../table/seance/modules';
import { CONTEXTE_ESSAI as DE_POSTE, OUTIL_ESSAI, paquetEssai } from '../espace/essai-espace';

/** The catalogue with the skills the posts of a ship roll: without them every post counts as untrained, and the screen says so. */
export const CONTEXTE_ESSAI = DE_POSTE;

export const COURSE_JOUEE = 'course-des-epaves';
export const COURSE_ESSAI = 'course-du-chenal';
const ELEMENT: ElementCourse = {
  titre: 'La course du chenal', bareme: [6, 4, 3, 2, 1], zero_pv: { points: 2, pv: 5 },
  patrouille: { nom: 'La garde du port', ca: 15, toucher: 2, arme: { nom: 'Canon léger', degats: '2d4' } },
  concurrents: [
    { cle: 'colibri', nom: 'Le Colibri', source: { participant: 'vaisseau.le-colibri' }, a_nous: true },
    { cle: 'mante', nom: 'La Mante', source: { combat: 'la-mante' }, bonus_course: 1, profil: 'champion' },
    { cle: 'butor', nom: 'Le Butor', source: { combat: 'le-butor' }, seul: true },
    { cle: 'heron', nom: 'Le Héron', source: { combat: 'le-butor' }, profil: 'favori' },
    { cle: 'luciole', nom: 'La Luciole', source: { combat: 'la-mante' }, profil: 'brute' },
  ],
  etapes: [
    { cle: 'tour', titre: 'Le tour de rade', court: 'Rade', lire: 'Les moteurs chauffent. Au bout de la jetée, une lampe passe au vert.', drapeaux: { chauffe: true }, routes: [{ cle: 'large', bonus: 0 }] },
    { cle: 'portes', titre: 'Les portes du chenal', court: 'Portes', lire: 'Deux battants d’acier, et entre eux de quoi passer une aile.', regles: 'Départ arrêté : booster abîme la coque.', obstacle: 'les portes', drapeaux: { depart: true, patrouille: 'deux' }, routes: [{ cle: 'dessus', nom: 'Par-dessus', bonus: 0 }, { cle: 'entre', nom: 'Entre les portes', bonus: 2, choc: 12 }] },
    { cle: 'balises', titre: 'Le champ de balises', court: 'Balises', obstacle: 'les balises', drapeaux: { caisses: 3, rocher: true, double: true }, routes: [{ cle: 'large', nom: 'Au large', bonus: 0 }, { cle: 'dedans', nom: 'Entre les balises', bonus: 1, choc: 10 }] },
    { cle: 'arrivee', titre: 'La ligne du phare', court: 'Le phare', scene: SCENES.relais, drapeaux: { fin: true }, routes: [] },
  ],
  cartes: [
    { cle: 'poussee', nom: 'Poussée', texte: '+2 au jet de course de cette étape.', effet: { t: 'jet', n: 2 }, exemplaires: 3 },
    { cle: 'parasites', nom: 'Parasites', texte: '2 PC de moins à un concurrent.', effet: { t: 'brouiller', n: 2 }, exemplaires: 3 },
  ],
};

/** The key of the long race: six ships, two of the players, eight stages, the size of a real evening. */
export const COURSE_LONGUE = 'le-tour-de-la-rade';
const LONGUE: ElementCourse = {
  ...ELEMENT, titre: 'Le tour de la rade', bareme: [6, 5, 4, 3, 2, 1], patrouille: undefined,
  concurrents: [
    { cle: 'colibri', nom: 'Le Colibri', source: { participant: 'vaisseau.le-colibri' }, a_nous: true, ajustements: { equipiers: [{ participant: 'pj.ilse-varn', postes: ['passerelle', 'ingenierie'] }, { participant: 'pj.dorian-hale', postes: ['artillerie', 'capitaine'] }] } },
    { cle: 'mante', nom: 'La Mante', source: { combat: 'la-mante' }, bonus_course: 1, profil: 'champion' },
    { cle: 'cormoran', nom: 'Le Cormoran', source: { combat: 'le-colibri' }, a_nous: true, ajustements: { equipiers: [{ participant: 'pj.mina-ostrow', postes: ['passerelle', 'comms'] }, { participant: 'pj.teo-brandt', postes: ['artillerie', 'ingenierie'] }] } },
    { cle: 'butor', nom: 'Le Butor', source: { combat: 'le-butor' }, seul: true },
    { cle: 'heron', nom: 'Le Héron', source: { combat: 'le-butor' }, profil: 'favori' },
    { cle: 'luciole', nom: 'La Luciole', source: { combat: 'la-mante' }, profil: 'brute' },
  ],
  etapes: [
    { ...ELEMENT.etapes[0]!, scene: SCENES.quai },
    { ...ELEMENT.etapes[1]!, drapeaux: { depart: true } },
    { ...ELEMENT.etapes[2]!, scene: SCENES.sillage },
    { cle: 'lanterne', titre: 'La nuit, derrière la vieille lanterne', court: 'Lanterne', scene: SCENES.sillage, lire: 'Plus une lumière, sauf celles des autres.', obstacle: 'la lanterne', drapeaux: { aveugle: true }, routes: [{ cle: 'large', nom: 'Au large', bonus: 0 }, { cle: 'pied', nom: 'Au pied', bonus: 2, choc: 13 }] },
    { cle: 'brume', titre: 'Le banc de brume', court: 'Brume', drapeaux: { caisses: 2 }, routes: [{ cle: 'large', bonus: 0 }] },
    { cle: 'recifs', titre: 'Les récifs', court: 'Récifs', obstacle: 'un récif', drapeaux: {}, routes: [{ cle: 'large', nom: 'Au large', bonus: 0 }, { cle: 'dedans', nom: 'Entre les récifs', bonus: 1, choc: 11 }] },
    { cle: 'droite', titre: 'La dernière ligne droite', court: 'Droite', drapeaux: { double: true }, routes: [{ cle: 'large', bonus: 0 }] },
    { cle: 'arrivee', titre: 'La jetée', court: 'La jetée', drapeaux: { fin: true }, routes: [], regles: '- La coupe de la rade, au premier.\n- Une lampe de cuivre pour chaque équipage.\n- Au dernier, la tournée du port.' },
  ],
};

/** The pure rules of the game system as the page registers them (`reglesSwn`): they bring the race and its measures with the entities. */
export const OUTIL_COURSE: OutilSeance = { ...OUTIL_ESSAI };

/** `longue`: with the long race too. */
export function paquetCourse(paquet: Paquet, longue = false): Paquet {
  const p = paquetEssai(paquet);
  return { ...p, elements: [
    ...p.elements,
    // The last stage launches a scene whose picture is kept as a surprise: leaving for it asks first.
    { cle: 'surprise-du-relais', genre: 'image', section: 'le-relais-kestrel', position: 910, forme: 1, version: 1, donnees: { fichier: 'relais-kestrel', titre: 'Le relais Kestrel', surprise: true } },
    { cle: COURSE_ESSAI, genre: 'swn/course', section: 'le-sillage', position: 910, forme: 1, version: 1, donnees: ELEMENT as unknown as Record<string, unknown> },
    ...(longue ? [{ cle: COURSE_LONGUE, genre: 'swn/course', section: 'le-sillage', position: 920, forme: 1, version: 1, donnees: LONGUE as unknown as Record<string, unknown> }] : []),
  ] };
}

/** The access of the GM on that package, played by the page. */
export function accesCourse(paquet: Paquet, bail: Bail, options: { univers?: number; adresseMedia?: (ref: string) => string; longue?: boolean } = {}): AccesSeance {
  const depot = depotMemoire({ univers: options.univers ?? 1, paquet: paquetCourse(paquet, options.longue), bail, ...(options.adresseMedia ? { adresseMedia: options.adresseMedia } : {}) });
  return accesMoteur({ depot, monter: (p) => monterJeu(p, [OUTIL_COURSE]) });
}
