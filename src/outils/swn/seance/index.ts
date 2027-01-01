import { natureVaisseauxCombat, stockageVaisseauxCombat, verifierElementCombat } from '../../../services/swn/catalogue-combat.js';
import { composerCatalogue, natureProfils } from '../../../services/swn/catalogue-seance.js';
import { paquetCarte } from '../../../services/swn/paquet-carte.js';
import { proposerReportPersonnage, reporterPersonnage } from '../../../services/swn/report-personnages.js';
import { amorcerPersonnage, descendrePersonnages, imagesPersonnages, personnagesLies, reservePersonnages } from '../../../services/swn/table-personnages.js';
import { amorcerPnj, descendrePnj, donneesPnj, proposerReportPnj, reporterPnj, reservePnj } from '../../../services/swn/table-pnj.js';
import {
  amorcerVaisseau, compterEtatsVaisseaux, compterRetraitsSeance, effacerEtatsVaisseaux, effacerRetraitsSeance, poserRetraitSeance,
  proposerReportVaisseau, reporterVaisseau, reserveVaisseaux, retraitsSeance, type LireCombats,
} from '../../../services/swn/table-vaisseaux.js';
import { vueCarteServeur } from '../../../services/swn/vue-carte.js';
import type { DeclarationAide } from '../../declaration.js';
import type { ModuleSeance } from '../../table/seance/contrat.js';
import { outilsSeanceSwn } from './assistant.js';
import { blocCombat } from './blocs-fiche.js';
import { MESURES_COURSE, course } from './course.js';
import { genreCourse } from './elements-course.js';
import { genreEngagement } from './elements-espace.js';
import { genreRencontre } from './elements-sol.js';
import { espace } from './espace.js';
import { jetsSwn } from './jets.js';
import { CLE_PJ, MESURES_PJ, ecartsRafraichir as rafraichirPj, modulePj, type ContextePj, type EtatPj } from './pj.js';
import { MODULE_PNJ, pnj } from './pnj.js';
import { sol } from './sol.js';
import {
  MESURES_VAISSEAU, MODULE_VAISSEAU, ecartsRafraichir as rafraichirVaisseau, schemaAmorceVaisseau, vaisseau, type EtatVaisseau,
} from './vaisseau.js';

/**
 * The reader of the combat sheets of the ships (`lireCombats` of `services/swn/lecture-combat.ts`), handed over once the
 * application is up: that file reads the designs, whose service reaches the sheets and the registry, so this declaration
 * cannot import it (a cycle). The module `swn` lays it when it registers its routes; a test that starts a ship without
 * them lays it itself.
 */
let lireCombats: LireCombats | undefined;
export function brancherLectureCombats(lire: LireCombats): void { lireCombats = lire; }
const combats: LireCombats = (db, acteur, universId, cles) => {
  if (!lireCombats) throw new Error('The reader of the combat sheets is not laid: call brancherLectureCombats first.');
  return lireCombats(db, acteur, universId, cles);
};

/**
 * The rules of the game system for the session of play (AD-seance-1): entities, episodes, the combat profile of an NPC,
 * the combat sheet of a ship, the report. It needs the characters and the ships, whose sheets it reads through their own
 * functions. It brings the three entities (a character, an NPC or a squad, a ship) and the two natures of its catalogue
 * (`profils`, `vaisseaux_combat`), the three episodes (the fight on the ground, the fight in space, the race) and the genre of
 * element each one is born of. The contribution is what holds the activation rule: this tool is never active without the core
 * of the session.
 */
export const swnSeance: DeclarationAide = {
  cle: 'swn/seance', libelle: 'Règles de séance', description: 'Les règles de Stars Without Number pour la séance de jeu : personnages, PNJ, vaisseaux, combats, course.',
  type: 'aide', portee: 'avec-systeme', dependances: ['swn/personnages', 'swn/vaisseaux'],
  visibiliteParDefaut: { mj: true, joueur: false }, usages: [], reglages: {},
  ecran: { libelle: 'Règles de séance', icone: 'Swords', phrase: 'Les règles du système pour mener une séance', groupe: 'systeme' },
  // The withdrawals of the two natures are in one table, held by one service: the composition hands it to both.
  catalogue: composerCatalogue(
    [natureProfils, { nature: natureVaisseauxCombat, stockage: stockageVaisseauxCombat, verifier: verifierElementCombat }],
    { lister: retraitsSeance, poser: poserRetraitSeance, compter: compterRetraitsSeance, effacer: effacerRetraitsSeance },
  ),
  // The tools of an agent for the two catalogues: it prepares and reads back, it never plays.
  outilsAssistant: outilsSeanceSwn,
  // On a lore sheet: the profile and the combat sheet that ARE this sheet, and those that belong to it.
  blocsFiche: blocCombat,
  // What the tool keeps besides its catalogue: the durable states of the named NPCs and of the ships.
  donnees: {
    compter: (db, portee) => [
      ...donneesPnj.compter(db, portee),
      ...(portee.niveau === 'univers' ? [{
        cle: 'etats-vaisseaux', singulier: 'état gardé de vaisseau', pluriel: 'états gardés de vaisseaux', nombre: compterEtatsVaisseaux(db, portee.universId),
      }] : []),
    ],
    effacer: (db, portee) => {
      donneesPnj.effacer(db, portee);
      if (portee.niveau === 'univers') effacerEtatsVaisseaux(db, portee.universId);
    },
  },
  seance: {
    modules: () => [
      modulePj as unknown as ModuleSeance, pnj as unknown as ModuleSeance, vaisseau as unknown as ModuleSeance,
      sol as unknown as ModuleSeance, espace as unknown as ModuleSeance, course as unknown as ModuleSeance,
    ],
    // The hit points lost and given back are one measure for a character and for an NPC: declared once.
    mesures: [...MESURES_PJ, ...MESURES_VAISSEAU, ...MESURES_COURSE],
    // Only the characters are the players' own kind: a ship is theirs or their opponents', which its state says, not its kind.
    genresParticipant: [
      { genre: CLE_PJ, module: CLE_PJ, libelle: 'Personnage', joueurs: true, images: 'pj' },
      { genre: MODULE_PNJ, module: MODULE_PNJ, libelle: 'PNJ' },
      { genre: MODULE_VAISSEAU, module: MODULE_VAISSEAU, libelle: 'Vaisseau' },
    ],
    // A ship is the players' while its state says so (one of theirs aboard makes it theirs); the other kinds follow their mark.
    joueurs: ({ genre, etat }) => (genre === MODULE_VAISSEAU ? (etat as EtatVaisseau | undefined)?.camp === 'joueurs' : undefined),
    // A sheet changed during the play: a character and a ship read it again. The profile of an NPC is frozen when it comes in
    // (session model § 6.5): nothing of it is ever read again.
    rafraichir: ({ genre, espace, etat, amorce }, contexte) => {
      if (genre === CLE_PJ) return rafraichirPj(espace, etat as EtatPj, amorce, contexte as ContextePj);
      if (genre === MODULE_VAISSEAU) return rafraichirVaisseau(espace, etat as EtatVaisseau, schemaAmorceVaisseau.parse(amorce));
      return [];
    },
    // The rolls cited in a text: a skill of the loaded catalogue, for the characters alone.
    jets: jetsSwn,
    // The star map shown to the players (`carte-montree.ts`).
    vues: [vueCarteServeur],
    // What each episode is born of: an encounter (`swn/sol`), an engagement (`swn/espace`), a race (`swn/course`).
    genresElement: [genreRencontre, genreEngagement, genreCourse],
    // A ship is held by those aboard (`participants` of its module), an NPC by nobody.
    lies: (db, universId, compteId) => personnagesLies(db, universId, compteId),
    amorcer: (db, acteur, universId, { genre, source }) => {
      if (genre === CLE_PJ) return amorcerPersonnage(db, acteur, universId, source);
      if (genre === MODULE_PNJ) return amorcerPnj(db, acteur, universId, source);
      if (genre === MODULE_VAISSEAU) return amorcerVaisseau(db, acteur, universId, source, combats);
      return null;
    },
    reserve: (db, acteur, universId) => [
      ...reservePersonnages(db, acteur, universId), ...reservePnj(db, acteur, universId), ...reserveVaisseaux(db, acteur, universId, combats),
    ],
    // `vaisseaux`: the start of every combat sheet that has its figures, by its key. The fight in space is born of them and the
    // race copies their figures; without them a line that names a combat sheet cannot come in. `carte`: the whole star map of the
    // universe, for the tab of the GM in the app; no module reads it.
    descendre: (db, acteur, universId, participants) => ({
      // First: a ship or an NPC of the same key must not lend a character its picture. Its kind alone reads it (`images`).
      pj: imagesPersonnages(db, universId, participants),
      ...descendrePnj(db, acteur, universId), personnages: descendrePersonnages(db, acteur, universId),
      vaisseaux: Object.fromEntries(reserveVaisseaux(db, acteur, universId, combats).map((r) => [r.source, r.amorce])),
      carte: paquetCarte(db, acteur, universId),
    }),
    contexte: (part) => part,
    proposerReport: (db, acteur, universId, p) => {
      if (p.genre === CLE_PJ) return proposerReportPersonnage(db, acteur, universId, p);
      if (p.genre === MODULE_PNJ) return proposerReportPnj(db, acteur, universId, p);
      if (p.genre === MODULE_VAISSEAU) return proposerReportVaisseau(db, acteur, universId, p);
      return [];
    },
    reporter: (db, acteur, universId, p, choix) => {
      if (p.genre === CLE_PJ) return reporterPersonnage(db, acteur, universId, p, choix);
      if (p.genre === MODULE_PNJ) return reporterPnj(db, acteur, universId, p, choix);
      if (p.genre === MODULE_VAISSEAU) return reporterVaisseau(db, acteur, universId, p, choix);
      return { ecarts: [], durables: [] };
    },
  },
};
