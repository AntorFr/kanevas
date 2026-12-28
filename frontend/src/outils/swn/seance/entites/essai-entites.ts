// The characters of the example session made COMPLETE, and that session played for real by the engine of the page: for the
// tests of this folder alone, never imported by a screen. The example files characters without a catalogue; everything added
// here (skills, classes, powers, objects, the words about Rhea Maddox) is INVENTED, and belongs to no campaign and to no book.
import type { Bail, Paquet } from '../../../../../../src/outils/table/seance/paquet';
import { CLE_PJ, MESURES_PJ, modulePj, type AmorcePj, type ContextePj, type EtatPj } from '../../../../../../src/outils/swn/seance/pj';
import { MODULE_PNJ, pnj } from '../../../../../../src/outils/swn/seance/pnj';
import { MESURES_VAISSEAU, MODULE_VAISSEAU, vaisseau } from '../../../../../../src/outils/swn/seance/vaisseau';
import type { ModuleSeance } from '../../../../../../src/outils/table/seance/contrat';
import { lireJournal } from '../../../../../../src/outils/table/seance/appliquer';
import { replier } from '../../../../../../src/outils/table/seance/plier';
import { depotMemoire } from '../../../table/seance/donnees/depot-memoire';
import { monterJeu } from '../../../table/seance/donnees/jeu';
import { accesMoteur } from '../../../table/seance/donnees/moteur';
import type { AccesSeance } from '../../../table/seance/donnees/port';
import type { OutilSeance } from '../../../table/seance/modules';

const e = (cle: string, nom: string, donnees: Record<string, unknown> = {}, resume?: string) => ({ cle, nom, donnees, ...(resume === undefined ? {} : { resume }) });
/** An invented catalogue of characters, and its settings. */
export const CONTEXTE_ESSAI = {
  personnages: {
    catalogue: {
      version: 'essai',
      natures: {
        competences: [
          e('visee', 'Visée', { combat: true }), e('corps-a-corps', 'Corps à corps', { combat: true }), e('bricolage', 'Bricolage', { entretien: true }), e('discretion', 'Discrétion'),
          e('conduite', 'Conduite'), e('negoce', 'Négoce'), e('soins', 'Soins'), e('vigilance', 'Vigilance'), e('resonance', 'Résonance', { psychique: true }),
        ],
        classes: [
          e('expert', 'Expert', { code: 'expert', relance_competence: true }), e('guerrier', 'Guerrier', { code: 'guerrier', rate_touche: true }), e('psychique', 'Psychique', { code: 'psychique' }),
        ],
        disciplines: [e('resonance', 'Résonance', { effort_seuils: [1] })],
        techniques: [
          e('echo', 'Écho', { discipline: 'resonance', base: true }, 'Sent l’humeur de quelqu’un en vue.'), e('nappe', 'Nappe de calme', { discipline: 'resonance', niveau: 1 }, 'Apaise un petit groupe, une minute.'),
          e('contrechant', 'Contre-chant', { discipline: 'resonance', niveau: 1 }, 'Couvre un bruit que l’on vient de faire.'), e('fil', 'Le fil', { discipline: 'resonance', niveau: 2 }, 'Garde le contact avec un proche, à travers les murs.'),
        ],
        equipement: [
          e('pistolet-court', 'Pistolet court', { categorie: 'arme_distance', degats: '1d6', attribut: 'DEX', competence: 'visee', enc: 1, portee: '30/100', charges: 6 }),
          e('fusil-d-assaut', 'Fusil d’assaut', { categorie: 'arme_distance', degats: '1d10', attribut: 'DEX', competence: 'visee', enc: 2, portee: '100/300' }),
          e('grenade', 'Grenade', { categorie: 'arme_lourde', degats: '2d6', degats_fixes: true, sans_jet: true, enc: 1, portee: '10/30' }),
          e('lame-de-quai', 'Lame de quai', { categorie: 'arme_melee', degats: '1d4', attribut: 'FOR/DEX', competence: 'corps-a-corps', enc: 1 }),
          e('combinaison', 'Combinaison', { categorie: 'armure', ca: 13, enc: 1 }), e('plastron', 'Plastron', { categorie: 'armure', ca: 15, enc: 2 }),
          e('trousse-de-soin', 'Trousse de soin', { categorie: 'divers', enc: 1, charges: 3 }), e('outils', 'Outils', { categorie: 'divers', enc: 1 }),
          e('lampe', 'Lampe', { categorie: 'divers', enc: 1 }), e('corde', 'Corde', { categorie: 'divers', enc: 1 }), e('radio', 'Radio de bord', { categorie: 'divers', enc: 1 }),
        ],
      },
    },
    reglages: { version: '1' },
  },
} as unknown as ContextePj;

type Depart = { classe: string; attributs: [number, number, number, number, number, number]; competences: Record<string, number>; techniques?: string[]; pv: number; credits: number; equipement: string[]; jeu?: AmorcePj['jeu'] };
const DEPARTS: Record<string, Depart> = {
  'ilse-varn': { classe: 'expert', attributs: [9, 14, 12, 13, 10, 12], competences: { conduite: 1, vigilance: 1, visee: 0, discretion: 0, negoce: 0 }, pv: 14, credits: 220, equipement: ['pistolet-court', 'combinaison', 'radio', 'lampe'], jeu: { lignes: { 4: { etat: 'range' } } } as never },
  'dorian-hale': { classe: 'guerrier', attributs: [14, 14, 14, 9, 10, 8], competences: { visee: 1, 'corps-a-corps': 1, vigilance: 0 }, pv: 22, credits: 90, equipement: ['fusil-d-assaut', 'grenade', 'plastron', 'lame-de-quai', 'corde'], jeu: { lignes: { 4: { etat: 'range' }, 5: { etat: 'bord' } } } as never },
  'mina-ostrow': { classe: 'psychique', attributs: [8, 11, 14, 12, 15, 10], competences: { resonance: 1, soins: 1, discretion: 0 }, techniques: ['echo', 'nappe', 'contrechant', 'fil'], pv: 11, credits: 150, equipement: ['trousse-de-soin', 'combinaison'] },
  'teo-brandt': { classe: 'expert', attributs: [10, 12, 10, 15, 11, 12], competences: { bricolage: 2, visee: 0, soins: 0, negoce: 1 }, pv: 12, credits: 310, equipement: ['outils', 'pistolet-court', 'combinaison'] },
};
const ATTRIBUTS = ['FOR', 'DEX', 'CON', 'INT', 'SAG', 'CHA'];
/** A character of the example as the session files it at its opening, computed by its module. */
function etatEssai(cle: string, id: number): EtatPj {
  const d = DEPARTS[cle]!;
  const amorce = {
    source: { outil: 'swn/personnages', cle, id, version: 12, version_jeu: 31, catalogue: 'essai', reglages: '1' },
    histoire: {
      classe: d.classe,
      creation: { methode: 'import', instantane: {
        niveau: 2, attributs: Object.fromEntries(ATTRIBUTS.map((a, i) => [a, d.attributs[i]])), competences: d.competences, talents: [], techniques: d.techniques ?? [], pv_max: d.pv, ameliorations_attributs: 0, points_gardes: 0,
      } },
      equipement: d.equipement.map((x, i) => ({ ligne: i + 1, id: x, ...(x === 'grenade' ? { qte: 2 } : {}) })),
    },
    xp: 3, credits: d.credits, libre: false, jeu: d.jeu ?? {},
  };
  return modulePj.vide(amorce as never, CONTEXTE_ESSAI);
}

/** What the notes say of the one who holds the relay, and a reminder: the example has none for them. */
const ELEMENTS_AJOUTES = [
  {
    cle: 'celle-du-relais', genre: 'hote', section: 'le-relais-kestrel', position: 900, forme: 1, version: 1,
    donnees: {
      fiche: 'rhea-maddox', fonction: 'Tient le relais',
      revele: [{ quoi: 'Elle attend La Mante, avant l’aube.', comment: 'Si on lui parle du vaisseau, ou en fouillant son poste.' }, { quoi: 'La balise est coupée d’ici, à la main.', comment: 'Elle le dit pour qu’on renonce.', jet: { cle: 'negoce', seuil: 9, libelle: 'Négoce' } }],
      jouer: ['Elle parle depuis la passerelle, sans descendre.', 'Dès qu’un garde tombe, elle recule vers le hangar.'],
      mene: [{ quoi: 'Le hangar, et le sas de La Mante.', vers: 'vers-le-relais' }],
      interpreter: { voix: 'Sèche, sans hausser le ton.', maniere: 'Compte à voix basse quand elle hésite.', phrases: ['« Vous avez dit deux minutes. Il en reste une. »'], pousse: 'Partir avec ce qu’elle a volé, et ses gens.', tait: 'Le nom de celui qui l’a payée.' },
      demandes: [{ question: 'Pourquoi couper la balise ?', reponse: 'Pour que personne ne compte les vaisseaux.' }],
    },
  },
  { cle: 'dette-d-ilse', genre: 'rappel', section: null, position: 901, forme: 1, version: 1, donnees: { participant: 'pj.ilse-varn', titre: 'Sa dette', texte: 'Le créancier la connaît de vue : il la salue par son nom.' } },
];

/** The package of the example with these characters. */
export function paquetEssai(paquet: Paquet): Paquet {
  const etats = { ...paquet.etats };
  // The state, the base of the fold and the opening gesture say the same thing: an undo folds the journal again.
  const nouveaux: Record<string, EtatPj> = {};
  Object.keys(DEPARTS).forEach((cle, i) => {
    const espace = `entite:pj.${cle}`;
    const etat = nouveaux[espace] = etatEssai(cle, 41 + i);
    etats[espace] = { ...etats[espace]!, etat, pli: etat, depart: etat };
  });
  const entrees = paquet.journal.entrees.map((ligne) => {
    const entree = ligne.entree as { sorte?: string; ecarts?: { espace: string; chemin: string; apres?: unknown }[] };
    if (entree.sorte !== 'table/socle:ouvrir') return ligne;
    return { ...ligne, entree: { ...entree, ecarts: entree.ecarts!.map((x) => (x.chemin === '' && nouveaux[x.espace] ? { ...x, apres: nouveaux[x.espace] } : x)) } };
  });
  // What the journal of the example did to these characters (Effort spent, wounds) is folded again on the new base, as an undo
  // would: no state is written by hand here, so the example may gain gestures without this file knowing them.
  const journal = lireJournal(entrees);
  for (const espace of Object.keys(nouveaux)) etats[espace] = { ...etats[espace]!, etat: replier(journal, espace, etats[espace]!) };
  // Two of the four have a picture that bears their name.
  const visage = (n: number, nom: string) => ({ cle: `essai-visage-${n}`, media: String(n).repeat(64), nom });
  return {
    ...paquet, etats, journal: { ...paquet.journal, entrees }, elements: [...paquet.elements, ...ELEMENTS_AJOUTES], fichiers: [...paquet.fichiers, visage(3, 'Ilse Varn'), visage(7, 'Mina Ostrow')],
    contributions: { ...paquet.contributions, 'swn/seance': { ...(paquet.contributions['swn/seance'] as object), ...CONTEXTE_ESSAI } },
  };
}

/** The entities of the game system, with their pure rules, as the page will register them. */
export const OUTIL_ESSAI: OutilSeance = {
  outil: 'swn/seance', modules: {},
  regles: async () => ({
    modules: () => [modulePj, pnj, vaisseau] as unknown as ModuleSeance[],
    mesures: [...MESURES_PJ, ...MESURES_VAISSEAU],
    genresParticipant: [{ genre: CLE_PJ, module: CLE_PJ, libelle: 'Personnage', joueurs: true }, { genre: MODULE_PNJ, module: MODULE_PNJ, libelle: 'PNJ' }, { genre: MODULE_VAISSEAU, module: MODULE_VAISSEAU, libelle: 'Vaisseau' }],
    joueurs: ({ genre, etat }) => (genre === MODULE_VAISSEAU ? (etat as { camp?: string } | undefined)?.camp === 'joueurs' : undefined),
    contexte: (part) => part,
  }),
};

/** The access of the GM on that package, played by the page. */
export function accesEssai(paquet: Paquet, bail: Bail, options: { univers?: number; adresseMedia?: (ref: string) => string } = {}): AccesSeance {
  const depot = depotMemoire({ univers: options.univers ?? 1, paquet: paquetEssai(paquet), bail, ...(options.adresseMedia ? { adresseMedia: options.adresseMedia } : {}) });
  return accesMoteur({ depot, monter: (p) => monterJeu(p, [OUTIL_ESSAI]) });
}
