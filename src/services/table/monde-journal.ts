import { migrate, openDb, type Db } from '../../db/db.js';
import { HEROS_ESSAI, hasardSeme, reglesEssai } from '../../outils/table/seance/monde-noyau.js';
import type { LotReponse } from '../../outils/table/seance/portes.js';
import { assurerCompte } from '../comptes.js';
import { ErreurService } from '../erreurs.js';
import { ajouterMembre } from '../membres.js';
import { creerUnivers } from '../univers.js';
import { seanceParCle, type LigneSeance, type Moteur } from './etats.js';
import { jouer, type OptionsLot } from './jouer.js';

/**
 * A base with one universe and one session in preparation, played with the invented world of the core (`monde-noyau.ts`): the
 * tests of this folder start from here. Nothing of it is loaded by the product.
 *
 * Antor leads; Léa plays the hero `j.lise`, through the link of her sheet; Tom is a member who holds nobody; Zoé is no member.
 */
export class MondeJournal {
  readonly db: Db;
  readonly u: number;
  readonly antor: number;
  readonly lea: number;
  readonly tom: number;
  readonly zoe: number;
  readonly cle = 'la-balise';
  private gestes = 0;
  private heure = 0;
  readonly moteur: Moteur;

  constructor(options: { regles?: Parameters<typeof reglesEssai>[0]; moteur?: Partial<Moteur> } = {}) {
    this.db = openDb(':memory:');
    migrate(this.db);
    [this.antor, this.lea, this.tom, this.zoe] = ['antor', 'lea', 'tom', 'zoe'].map((n) => assurerCompte(this.db, n).id) as [number, number, number, number];
    this.u = creerUnivers(this.db, this.antor, { nom: 'Le Relais' }).id;
    for (const n of ['lea', 'tom']) ajouterMembre(this.db, this.antor, this.u, n, 'joueur');
    this.creerSeance(this.cle);
    const regles = reglesEssai(options.regles);
    this.moteur = {
      regles: () => regles,
      apport: (_db, _acteur, _seance, _lue, commandes) => (commandes.some((c) => c.sorte.endsWith(':ouvrir'))
        ? HEROS_ESSAI.map((h) => ({ ...h, source: { outil: 'essai/heros', cle: h.cle.slice(2), id: null } })) : undefined),
      lies: (_db, _u, compte) => (compte === this.lea ? [{ genre: 'essai/heros', source: 'lise' }] : []),
      hasard: hasardSeme(7),
      // One second per batch: a gesture has one hour.
      maintenant: () => new Date(Date.UTC(2030, 0, 9, 20, 0, this.heure += 1)).toISOString(),
      ...options.moteur,
    };
  }

  creerSeance(cle: string, universId = this.u): LigneSeance {
    const le = '2030-01-09T19:00:00.000Z';
    this.db.prepare('INSERT INTO seance_seances (univers_id, cle, titre, cree_le, modifie_le) VALUES (?, ?, ?, ?, ?)').run(universId, cle, 'La balise muette', le, le);
    return seanceParCle(this.db, universId, cle)!;
  }
  get seance(): LigneSeance { return seanceParCle(this.db, this.u, this.cle)!; }
  ouvrirAux(ouverture: 'personne' | 'participants' | 'membres'): void { this.db.prepare('UPDATE seance_seances SET ouverture = ? WHERE id = ?').run(ouverture, this.seance.id); }
  geste(): string { this.gestes += 1; return `geste-${String(this.gestes).padStart(4, '0')}`; }

  /** Plays as the GM; each command may leave out its shape and its data. */
  jouer(commandes: object | object[], plus: { geste?: string; attendus?: Record<string, number> } = {}, options: OptionsLot = {}): LotReponse {
    const lot = { geste: this.geste(), ...plus, commandes: (Array.isArray(commandes) ? commandes : [commandes]).map((c: object) => ({ forme: 1, donnees: {}, ...c })) };
    return jouer(this.db, this.moteur, { compteId: this.antor }, this.u, this.cle, lot, options) as LotReponse;
  }
  socle(nom: string, donnees: object = {}): LotReponse { return this.jouer({ sorte: `table/socle:${nom}`, donnees }); }
  /** A command of a player, as the door receives it. */
  commeJoueur(compteId: number, commande: object, geste = this.geste()): unknown {
    return jouer(this.db, this.moteur, { compteId }, this.u, this.cle, { geste, commandes: [{ forme: 1, donnees: {}, ...commande }] });
  }

  /** The session open with the two heroes. */
  ouvrir(): this { this.socle('ouvrir'); return this; }
  /** The same, with the duel « quai » open, Lise in it, and begun. */
  enDuel(): this {
    this.ouvrir();
    this.socle('episode_creer', { cle: 'quai', module: 'essai/duel', element: 'quai' });
    this.jouer({ sorte: 'essai/duel:entrer', donnees: { qui: 'j.lise', vue: 'portrait' } });
    this.jouer({ sorte: 'essai/duel:debuter' });
    return this;
  }
  /** A blow thrown and settled on a hero; gives the two entries. */
  coup(sur: string): { frappe: string; reglement: string } {
    const f = this.jouer({ sorte: 'essai/duel:frapper', espace: 'episode:quai' }).entrees[0]!.entree;
    const r = this.jouer({ sorte: 'essai/duel:regler', espace: 'episode:quai', donnees: { coup: `c-${f.cles![0]!}`, sur } });
    return { frappe: f.id, reglement: r.entrees[0]!.entree.id };
  }

  lignes<T = Record<string, unknown>>(sql: string, ...valeurs: unknown[]): T[] { return this.db.prepare(sql).all(...valeurs) as T[]; }
  /** Every `seance_*` table of the base with all its rows: what a refusal must leave as it was. */
  photo(): Record<string, unknown[]> {
    return Object.fromEntries(tablesSeance(this.db).map((t) => [t, this.db.prepare(`SELECT * FROM ${t} ORDER BY rowid`).all()]));
  }
}

/** The tables of the session, as the base has them: a table added tomorrow is seen by the tests without a word. */
export const tablesSeance = (db: Db): string[] =>
  (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name GLOB 'seance_*' ORDER BY name").all() as { name: string }[]).map((t) => t.name);

/** The refusal a call throws: its code and its detail. */
export function refusDe(f: () => unknown): { code: string; detail?: string | undefined; message: string; champ?: string | undefined; index?: number | undefined } {
  try { f(); } catch (e) {
    if (e instanceof ErreurService) return { code: e.code, detail: e.detail, message: e.message, champ: e.champ, index: e.index };
    throw e;
  }
  throw new Error('Expected a refusal.');
}

