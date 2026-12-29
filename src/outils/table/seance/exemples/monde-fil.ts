import { z } from 'zod';

import type { ModuleSeance } from '../contrat.js';
import type { OutilFil, PreparationFil, VueOutil } from '../effets.js';
import { moduleFil } from '../fil.js';
import { assemblerRegles, type Regles } from '../frontiere.js';
import { MODULES_ESSAI, Partie, type Duel } from '../monde-noyau.js';
import { decideurSocle } from '../socle.js';
import type { EtatFil } from '../types-fil.js';
import type { ParticipantAjouter } from '../types-socle.js';
import { ARTEFACT_EXEMPLE, ELEMENTS_SOCLE_EXEMPLE, FICHIERS_SOCLE_EXEMPLE, MANIFESTE_EXEMPLE, PARTICIPANTS_EXEMPLE, SCENES_EXEMPLE } from './seance-exemple.js';

/**
 * An invented world for the tests of the thread: the scenes, the elements and the files of the example session, played by the
 * REAL thread and the REAL decider of the core, with the invented duel of `monde-noyau.ts` as the only episode. The
 * product does not load it.
 */

export const [ILSE, DORIAN, MINA, TEO] = ['pj.ilse-varn', 'pj.dorian-hale', 'pj.mina-ostrow', 'pj.teo-brandt'] as const;
/** The key of the prepared duel, and of the squad born with it: a key that would tell a secret. */
export const EMBUSCADE = 'embuscade-des-vigiles';
export const VIGILES = `${EMBUSCADE}.vigiles`;

/** Who opens the session: the four characters of the example, under a kind the players play. */
export const VENUS: ParticipantAjouter[] = [ILSE, DORIAN, MINA, TEO].map((cle) => ({
  cle, genre: 'essai/heros', nom: PARTICIPANTS_EXEMPLE[cle]!.nom, portee: 'seance', source: null, amorce: { vie: 10 },
}));

/** The duel, with something to show: its fighters as the table sees them, and two published data. */
const duel: ModuleSeance<Duel> = {
  ...MODULES_ESSAI.duel as unknown as ModuleSeance<Duel>,
  vue: (etat, l) => {
    const fil = l.etat<EtatFil>('fil')!;
    const alias = Object.assign({}, ...Object.values(fil.episodes).map((e) => e.alias)) as Record<string, string>;
    return { liste: Object.entries(etat.lignes).filter(([, v]) => v !== 'cache').map(([cle, v]) => ({ qui: v === 'portrait' ? fil.participants[cle]!.pid : alias[cle]! })) };
  },
  schemaVue: z.strictObject({ liste: z.array(z.strictObject({ qui: z.string() })) }),
  publie: {
    classement: { schema: z.array(z.strictObject({ nom: z.string(), points: z.int() })), lire: (etat) => [{ nom: 'Premiers', points: etat.tour }] },
    texte: { schema: z.string(), lire: () => 'une donnée d’une autre forme' },
  },
};

/** The drawing it brings to the players' screen: a plan of one place. One place is not for them, one makes it fail, one says too much. */
export const PLAN = 'essai/plan';
const plan: VueOutil = {
  module: PLAN,
  reglages: z.strictObject({ lieu: z.string(), note: z.string().optional() }),
  donnees: z.strictObject({ lieu: z.string() }),
  rendre: (_part, reglages) => {
    const { lieu, note } = reglages as { lieu: string; note?: string };
    if (lieu === 'crypte') return null;
    if (lieu === 'panne') throw new Error('broken on purpose');
    return { nom: `Plan : ${lieu}`, donnees: { lieu, ...(lieu === 'bavard' ? { note } : {}) } };
  },
};

/** What the invented tool brings. */
export const outilEssai = (plus: { duel?: Partial<ModuleSeance<Duel>> } = {}): OutilFil => ({
  modules: [MODULES_ESSAI.heros, MODULES_ESSAI.figurant, { ...duel, ...plus.duel } as unknown as ModuleSeance],
  mesures: [{ nom: 'essai.perdus' }], systeme: { nom: 'essai' },
  genresParticipant: [{ genre: 'essai/heros', module: 'essai/heros', joueurs: true }, { genre: 'essai/figurant', module: 'essai/figurant' }],
  jets: {
    verifier: (cle) => ['reparation', 'persuasion', 'chance'].includes(cle),
    candidats: (l, cle) => l.espaces('entite:pj.').map((e) => ({ participant: e.slice('entite:'.length), bonus: cle === 'reparation' ? 1 : 0 })),
    preparer: (_l, cle) => (cle === 'chance' ? { des: '3d6', garder: { n: 2, sens: 'haut' }, bonus: 0, sys: { don: true } } : { des: '2d6', bonus: 1, sys: {} }),
  },
  genresEffet: [{
    effet: 'essai/blesser', schema: z.strictObject({ effet: z.literal('essai/blesser'), sur: z.string() }),
    appliquer: (_l, e) => ({ ecarts: [{ espace: 'fil', chemin: `/marques/${(e as { sur: string }).sur}/touche`, g: 'valeur', apres: 'rate' }] }),
  }],
  vues: [plan],
});

/** The preparation of the example session; `plus` replaces a part of it. */
export const preparationEssai = (plus: Partial<PreparationFil> = {}): PreparationFil => ({
  elements: [
    ...ELEMENTS_SOCLE_EXEMPLE,
    { cle: EMBUSCADE, genre: 'essai/duel', forme: 1, section: 'le-relais-kestrel', position: 90, donnees: { titre: 'Embuscade', vigiles: 3, deja: [DORIAN] } },
  ],
  scenes: SCENES_EXEMPLE,
  artefacts: [{ cle: ARTEFACT_EXEMPLE, manifeste: MANIFESTE_EXEMPLE }],
  fichiers: { ...FICHIERS_SOCLE_EXEMPLE, 'portrait-dorian': { nom: 'Dorian Hale' }, 'portrait-vigiles': { nom: 'Les vigiles' } },
  fiches: { 'osric-tallow': { nom: 'Osric Tallow', portrait: 'portrait-osric-tallow' }, 'sans-image': { nom: 'Sans image', portrait: null } },
  portrait: (cle) => (cle === DORIAN ? 'portrait-dorian' : cle === VIGILES ? 'portrait-vigiles' : null),
  outils: [outilEssai()],
  ...plus,
});

/** The rules of that world. */
export const reglesFil = (p: PreparationFil): Regles => assemblerRegles({
  fil: moduleFil(p) as unknown as ModuleSeance, socle: decideurSocle, outils: p.outils ?? [], element: (cle) => p.elements.find((e) => e.cle === cle),
});

/** A session of that world, opened by the four characters. */
export function partieFil(p: PreparationFil = preparationEssai(), graine = 7): Partie {
  const partie = new Partie(reglesFil(p), graine);
  partie.jouer(partie.socle('ouvrir'), {}, { apport: VENUS });
  return partie;
}

/** A command of the thread. */
export const fil = (nom: string, donnees: object = {}, plus: object = {}): object => ({ sorte: `table/fil:${nom}`, donnees, ...plus });
