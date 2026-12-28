// The example session with a SECOND race, complete (warm-up, standing start, patrol, crates, arrival), played for real by the engine of
// the page with the module of the race: for the tests of this folder alone, never imported by a screen. The first race is the one of
// the example, its first stage already run. Everything here is INVENTED, and belongs to no campaign and to no book.
import type { ModuleSeance } from '../../../../../../src/outils/table/seance/contrat';
import { SCENES } from '../../../../../../src/outils/table/seance/exemples/seance-exemple';
import type { Bail, Paquet } from '../../../../../../src/outils/table/seance/paquet';
import { MESURES_COURSE, course } from '../../../../../../src/outils/swn/seance/course';
import type { ElementCourse } from '../../../../../../src/outils/swn/seance/elements-course';
import { depotMemoire } from '../../../table/seance/donnees/depot-memoire';
import { monterJeu } from '../../../table/seance/donnees/jeu';
import { accesMoteur } from '../../../table/seance/donnees/moteur';
import type { AccesSeance } from '../../../table/seance/donnees/port';
import type { OutilSeance } from '../../../table/seance/modules';
import { OUTIL_ESSAI, paquetEssai } from '../entites/essai-entites';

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

export const OUTIL_COURSE: OutilSeance = {
  ...OUTIL_ESSAI,
  regles: async () => {
    const r = await OUTIL_ESSAI.regles!();
    return { ...r, modules: () => [...r.modules(), course as unknown as ModuleSeance], mesures: [...r.mesures, ...MESURES_COURSE] };
  },
};

export function paquetCourse(paquet: Paquet): Paquet {
  const p = paquetEssai(paquet);
  return { ...p, elements: [
    ...p.elements,
    // The last stage launches a scene whose picture is kept as a surprise: leaving for it asks first.
    { cle: 'surprise-du-relais', genre: 'image', section: 'le-relais-kestrel', position: 910, forme: 1, version: 1, donnees: { fichier: 'relais-kestrel', titre: 'Le relais Kestrel', surprise: true } },
    { cle: COURSE_ESSAI, genre: 'swn/course', section: 'le-sillage', position: 910, forme: 1, version: 1, donnees: ELEMENT as unknown as Record<string, unknown> },
  ] };
}

/** The access of the GM on that package, played by the page. */
export function accesCourse(paquet: Paquet, bail: Bail, options: { univers?: number; adresseMedia?: (ref: string) => string } = {}): AccesSeance {
  const depot = depotMemoire({ univers: options.univers ?? 1, paquet: paquetCourse(paquet), bail, ...(options.adresseMedia ? { adresseMedia: options.adresseMedia } : {}) });
  return accesMoteur({ depot, monter: (p) => monterJeu(p, [OUTIL_COURSE]) });
}
