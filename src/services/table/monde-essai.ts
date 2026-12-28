import { z } from 'zod';

import type { ContributionSeance, DeclarationAide, DeclarationModule } from '../../outils/declaration.js';
import type { ModuleSeance } from '../../outils/table/seance/contrat.js';
import { poserModules } from '../../outils/registre.js';
import { table } from '../../outils/table/index.js';
import { migrate, openDb } from '../../db/db.js';
import { assurerCompte } from '../comptes.js';
import { introuvable } from '../erreurs.js';
import { creerFiche } from '../fiches.js';
import { ajouterMembre } from '../membres.js';
import { poserActivation } from '../outils.js';
import { creerEtRattacherSysteme } from '../systemes.js';
import { creerUnivers } from '../univers.js';

/**
 * The world of the tests of the preparation: invented from end to end, with an invented tool that contributes to the
 * session. Loaded by tests only, after they set `process.env`.
 */

const regle: ModuleSeance = {
  cle: 'jeu/duel', role: 'episode', regles: 1, forme: 1, commandes: {}, chemins: [],
  vide: () => ({}), valider: (brut) => ({ etat: brut }), migrer: (etat) => etat, decider: () => ({ entrees: [] }),
  vue: () => ({}), dire: () => '', publie: { classement: { schema: z.array(z.string()), lire: () => [] } },
};
/** A boat, held by those aboard: its state names them (`ModuleSeance.participants`, as the crew of a ship). */
const barque: ModuleSeance = {
  cle: 'jeu/barque', role: 'entite', regles: 1, forme: 1, commandes: {}, chemins: [],
  vide: () => ({ a_bord: [] }), valider: (brut) => ({ etat: brut }), migrer: (etat) => etat, decider: () => ({ entrees: [] }),
  vue: () => ({}), dire: () => '', participants: (etat) => (etat as { a_bord: string[] }).a_bord,
};
const lignes = z.array(z.strictObject({ cle: z.string().min(1), profil: z.string().min(1) }));

/** The invented contribution: a kind of participant, a genre of element (shape 2: the title was `nom` in shape 1), an effect, rolls. */
const seance: ContributionSeance = {
  modules: () => [regle, barque], mesures: [],
  genresParticipant: [{ genre: 'jeu/heros', module: 'jeu/heros', libelle: 'Héros' }, { genre: 'jeu/barque', module: 'jeu/barque', libelle: 'Barque' }],
  genresElement: [{
    genre: 'jeu/duel', libelle: 'Duel', forme: 2, schema: z.strictObject({ titre: z.string().min(1), lignes }),
    migrer: (d) => { const { nom, ...reste } = d as { nom: string }; return { titre: nom, ...reste }; },
    verifier: (d, ctx) => {
      const absent = (d as { lignes: { profil: string }[] }).lignes.find((l) => l.profil !== 'vigile' && !ctx.existe('profils', l.profil));
      return absent ? `profil « ${absent.profil} » absent` : null;
    },
  }],
  genresEffet: [{ effet: 'jeu/lumiere', schema: z.strictObject({ effet: z.literal('jeu/lumiere'), force: z.int() }), appliquer: () => ({ ecarts: [] }) }],
  jets: { verifier: (cle, ctx) => (ctx as { jets: string[] }).jets.includes(cle), candidats: () => [], preparer: () => ({ des: '2d6', bonus: 0, sys: {} }) },
  lies: (db, _universId, compteId) =>
    ((db.prepare('SELECT username FROM comptes WHERE id = ?').get(compteId) as { username: string } | undefined)?.username === 'lea' ? [{ genre: 'jeu/heros', source: 'ilse-varn' }] : []),
  amorcer: (_db, _acteur, _universId, { source }) => { if (source === 'personne-ici') throw introuvable(); return { source }; },
  reserve: () => ['ilse-varn', 'noor-castellan'].map((source) => ({ genre: 'jeu/heros', source, nom: source === 'ilse-varn' ? 'Ilse Varn' : 'Noor Castellan', amorce: { source } })),
  descendre: () => ({ jets: ['adresse'] }), contexte: (part) => part,
  proposerReport: () => [], reporter: () => ({ ecarts: [], durables: [] }),
};
const regles: DeclarationAide = {
  cle: 'jeu/regles', libelle: 'Règles du jeu', description: 'd', type: 'aide', portee: 'tous', dependances: [], usages: [], reglages: {},
  visibiliteParDefaut: { mj: true, joueur: false }, ecran: { libelle: 'Règles du jeu', icone: 'Map', phrase: 'Une phrase', groupe: 'systeme' }, seance,
};
const jeu: DeclarationModule = { nom: 'jeu', libelle: 'Jeu', reglagesCommuns: {}, outils: [regles] };
poserModules([table, jeu]);

/** The declaration of the core of the session, as registered. */
export const outilSeance = table.outils[0]!;

/**
 * Antor leads the universe `u`, where the session and the invented tool are on; Léa plays there; Bob leads another universe.
 * Two scenarios (`balise`: sections « Le quai » and « Le relais »; `dette`: « Le comptoir » and « Le quai »), and a place.
 */
export function monde() {
  const db = openDb(':memory:');
  migrate(db);
  const [antor, bob, lea] = ['antor', 'bob', 'lea'].map((nom) => assurerCompte(db, nom).id) as [number, number, number];
  const u = creerUnivers(db, antor, { nom: 'Les confins' }).id;
  const ailleurs = creerUnivers(db, bob, { nom: 'Ailleurs' }).id;
  creerEtRattacherSysteme(db, antor, u, { nom: 'Système d’essai' });
  poserActivation(db, antor, { niveau: 'univers', id: u }, outilSeance.cle, true);
  poserActivation(db, antor, { niveau: 'univers', id: u }, regles.cle, true);
  ajouterMembre(db, antor, u, 'lea', 'joueur');
  const fiche = (type: string, titre: string, sections: string[]) => {
    const f = creerFiche(db, antor, u, { type, titre, sections: sections.map((s) => ({ titre: s, joueursLisent: false })) });
    const lues = db.prepare('SELECT id, cle FROM sections WHERE fiche_id = ? ORDER BY ordre').all(f.id) as { id: number; cle: string }[];
    return { id: f.id, cle: (db.prepare('SELECT cle FROM fiches WHERE id = ?').get(f.id) as { cle: string }).cle, sections: lues };
  };
  return {
    db, u, ailleurs, lea,
    mj: { compteId: antor }, joueuse: { compteId: lea }, etranger: { compteId: bob }, enJoueur: { compteId: antor, modeJoueur: true },
    balise: fiche('aventure', 'La balise muette', ['Le quai', 'Le relais']),
    dette: fiche('aventure', 'Une dette à solder', ['Le comptoir', 'Le quai']),
    lieu: fiche('lieu', 'Le quai 9', ['Description']),
  };
}
export type Monde = ReturnType<typeof monde>;

/** The state of the thread of a session, laid by hand: only what the services of the preparation read of it. */
export function poserFil(m: Monde, cleSeance: string, etat: Record<string, unknown>, statut = 'ouverte'): void {
  const { id } = m.db.prepare('SELECT id FROM seance_seances WHERE univers_id = ? AND cle = ?').get(m.u, cleSeance) as { id: number };
  m.db.prepare('UPDATE seance_seances SET statut = ? WHERE id = ?').run(statut, id);
  m.db.prepare(`INSERT OR REPLACE INTO seance_etats (seance_id, espace, module, forme, etat, pli, depart, modifie_le) VALUES (?, 'fil', 'table/fil', 1, ?, '{}', '{}', '2031-01-01T00:00:00.000Z')`)
    .run(id, JSON.stringify(etat));
}

/** Takes a session away on a device: an active lease, laid by hand. */
export function emporter(m: Monde, cleSeance: string): void {
  m.db.prepare(`INSERT INTO seance_baux (seance_id, plume, appareil, empreinte_paquet, modules, versions, depuis_rang, pris_le)
    SELECT id, 'b1', 'Tablette', ?, '[]', '{}', 0, '2031-01-01T00:00:00.000Z' FROM seance_seances WHERE cle = ?`).run('0'.repeat(32), cleSeance);
}

/** What a call throws, as the doors read it. */
export function erreur(fn: () => unknown): { code: string; detail?: string; champ?: string; index?: number; message: string } {
  try {
    fn();
  } catch (e) {
    const { code, detail, champ, index, message } = e as { code: string; detail?: string; champ?: string; index?: number; message: string };
    return { code, detail, champ, index, message };
  }
  throw new Error('no error thrown');
}
