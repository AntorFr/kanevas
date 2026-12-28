import type { Db } from '../../db/db.js';
import { lecture, type Seance } from '../../outils/table/seance/appliquer.js';
import { compter, entreeCompte, estLue, type Ligne } from '../../outils/table/seance/compter.js';
import type { CommandeEnvoyee, Hasard, ModuleSeance, Noms } from '../../outils/table/seance/contrat.js';
import { MODULE_SOCLE, type Entree } from '../../outils/table/seance/entree.js';
import { documentDe, type Etats, type Regles } from '../../outils/table/seance/frontiere.js';
import type { Tenu } from '../../outils/table/seance/joueur.js';
import type { EtatPaquet, OuvertureSeance, StatutSeance } from '../../outils/table/seance/paquet.js';
import type { EtatLu } from '../../outils/table/seance/portes.js';
import type { EtatFil } from '../../outils/table/seance/types-fil.js';
import { roleDe, vueMJ } from '../droits.js';
import { introuvable } from '../erreurs.js';
import type { Acteur } from '../types.js';

/**
 * The state documents of a session of play (`seance_etats`), and what follows them in the same transaction: the participants as
 * the thread holds them, the status as the journal says it. The states are never written by themselves: `rangerJeu`
 * (`jouer.ts`) files them with the entries they come from.
 *
 * It is also here that a reader is told apart (session model § 10.1, § 10.2): who may read a session, and whom they hold.
 */

/** A row of `seance_seances`. */
export interface LigneSeance {
  id: number; univers_id: number; cle: string; titre: string; serie: string; statut: StatutSeance; ouverture: OuvertureSeance;
  mj_id: number | null; version: number; cree_le: string; modifie_le: string; ouverte_le: string | null; close_le: string | null;
}

/** A participant a tool says an account holds: its kind and the key of its durable sheet (`ContributionSeance.lies`). */
export interface Lie { genre: string; source: string }

/**
 * What the service receives to play and to read, because it knows neither the tools nor the other services of the session.
 * `moteurDesOutils` (`jouer.ts`) builds it from the active tools; a test hands its own.
 */
export interface Moteur {
  /** The rules the session plays by today. Called inside the transaction. */
  regles(db: Db, acteur: Acteur, seance: LigneSeance): Regles;
  /**
   * What the commands of the core read outside (`LectureSocle.apport`): the starts of an opening, sheets read again. `regles`
   * are the rules this batch plays by, already built.
   */
  apport?(db: Db, acteur: Acteur, seance: LigneSeance, lue: Seance, commandes: readonly CommandeEnvoyee[], regles: Regles): unknown;
  /** Whom an account holds through the links of the tools, read at every request (§ 10.2). */
  lies?(db: Db, universId: number, compteId: number): readonly Lie[];
  /** The sentence of an entry (§ 3.8), `null` when nobody can say it. When absent, the module of the entry says it (`dire`), and an entry of the core has none. */
  phrase?(entree: Entree, noms: Noms, regles: Regles): string | null;
  /** The chance and the clock: the server's when absent. */
  hasard?: Hasard;
  maintenant?(): string;
}

export const seanceParCle = (db: Db, universId: number, cle: string): LigneSeance | undefined =>
  db.prepare('SELECT * FROM seance_seances WHERE univers_id = ? AND cle = ?').get(universId, cle) as LigneSeance | undefined;

// ---- The documents.

interface LigneEtat { espace: string; module: string; forme: number; etat: string; pli: string; pli_rang: number; depart: string; alerte: string | null; version: number }

/** The documents of a session as they are filed, a document whose creation was undone (`etat: null`) included. */
export function lireDocuments(db: Db, seanceId: number): Etats {
  const lignes = db.prepare('SELECT espace, module, forme, etat, pli, pli_rang, depart, alerte, version FROM seance_etats WHERE seance_id = ? ORDER BY espace')
    .all(seanceId) as LigneEtat[];
  return Object.fromEntries(lignes.map(({ espace, etat, pli, depart, ...l }): [string, EtatPaquet] =>
    [espace, { ...l, etat: JSON.parse(etat) as unknown, pli: JSON.parse(pli) as unknown, depart: JSON.parse(depart) as unknown }]));
}

/**
 * Files the documents that moved. A document whose `etat` is `null` keeps its row: redoing its creation folds it again.
 * A version that does not grow means that two writers played on the same state: it throws, and the transaction falls.
 */
export function rangerDocuments(db: Db, seanceId: number, etats: Etats, touches: Iterable<string>, le: string): void {
  const poser = db.prepare(`
    INSERT INTO seance_etats (seance_id, espace, module, forme, etat, pli, pli_rang, depart, alerte, version, modifie_le)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (seance_id, espace) DO UPDATE SET module = excluded.module, forme = excluded.forme, etat = excluded.etat,
      pli = excluded.pli, pli_rang = excluded.pli_rang, depart = excluded.depart, alerte = excluded.alerte,
      version = excluded.version, modifie_le = excluded.modifie_le
    WHERE excluded.version > seance_etats.version`);
  const json = (v: unknown): string => JSON.stringify(v ?? null);
  for (const espace of new Set(touches)) {
    const d = etats[espace];
    if (!d) throw new Error(`seance_etats: no document for ${espace}`);
    const { changes } = poser.run(seanceId, espace, d.module, d.forme, json(d.etat), json(d.pli), d.pli_rang, json(d.depart), d.alerte, d.version, le);
    if (changes !== 1) throw new Error(`seance_etats: ${espace} was written meanwhile`);
  }
}

/** A document as the one who leads reads it (`schemaEtatLu` of the doors). */
export type { EtatLu };

/**
 * The states of a session, for a GM outside player mode; for anyone else they do not exist (§ 10.1). An older shape is
 * brought to today's IN MEMORY (§ 3.6): reading writes nothing. A space that does not exist is absent from the answer.
 */
export function lireEtats(db: Db, moteur: Moteur, acteur: Acteur, universId: number, cle: string, espaces?: readonly string[]): Record<string, EtatLu> {
  const { seance, mj } = lecteurDe(db, moteur, acteur, universId, cle);
  if (!mj) throw introuvable();
  const etats = lireDocuments(db, seance.id);
  const regles = moteur.regles(db, acteur, seance);
  const sortie: Record<string, EtatLu> = {};
  for (const espace of espaces ?? Object.keys(etats)) {
    const doc = documentDe(etats, espace);
    if (!doc) continue;
    const m = regles.modules.get(doc.module);
    const { module, version, alerte } = doc;
    sortie[espace] = m && doc.forme < m.forme
      ? { module, forme: m.forme, version, etat: lecture(etats, regles, module).etat(espace), alerte }
      : { module, forme: doc.forme, version, etat: doc.etat, alerte };
  }
  return sortie;
}

// ---- What follows the play.

/**
 * The status the journal gives a session (§ 1.1): the last opening, closing or reopening that COUNTS. Undoing a closing
 * therefore opens the session again, without a rule of its own.
 */
export function statutDuJournal(journal: readonly Ligne[]): StatutSeance {
  const c = compter(journal);
  for (let i = journal.length - 1; i >= 0; i--) {
    const l = journal[i]!;
    if (!estLue(l) || !entreeCompte(c, l)) continue;
    if (l.entree.sorte === `${MODULE_SOCLE}:clore`) return 'close';
    if (l.entree.sorte === `${MODULE_SOCLE}:ouvrir` || l.entree.sorte === `${MODULE_SOCLE}:rouvrir`) return 'ouverte';
  }
  return 'preparee';
}

/**
 * Lays the status of the journal on the header. The header changes, so its `version` moves: a header or a composition read
 * before the opening is stale after it (§ 11.5). `ouverte_le` keeps the FIRST opening, `mj_id` who made it.
 */
export function suivreStatut(db: Db, seance: LigneSeance, journal: readonly Ligne[], compteId: number | null, le: string): StatutSeance {
  const statut = statutDuJournal(journal);
  if (statut !== seance.statut) {
    db.prepare(`UPDATE seance_seances SET statut = ?, version = version + 1, modifie_le = ?, close_le = ?,
      mj_id = CASE WHEN ouverte_le IS NULL THEN COALESCE(?, mj_id) ELSE mj_id END, ouverte_le = COALESCE(ouverte_le, ?) WHERE id = ?`)
      .run(statut, le, statut === 'close' ? le : null, compteId, statut === 'preparee' ? null : le, seance.id);
  }
  return statut;
}

/**
 * Copies `/participants` of the thread into `seance_participants` (§ 10.2). `compte_id` is never touched: whom a participant
 * was handed to is a right, not a fact of the play. A participant whose arrival was undone leaves, its delegation with it.
 */
export function suivreParticipants(db: Db, seanceId: number, etats: Etats, le: string): void {
  const fil = documentDe(etats, 'fil')?.etat as EtatFil | undefined;
  if (!fil) return;
  const presents = db.prepare('SELECT cle FROM seance_participants WHERE seance_id = ?').all(seanceId) as { cle: string }[];
  const retirer = db.prepare('DELETE FROM seance_participants WHERE seance_id = ? AND cle = ?');
  for (const { cle } of presents) if (!Object.hasOwn(fil.participants, cle)) retirer.run(seanceId, cle);
  const poser = db.prepare(`
    INSERT INTO seance_participants (seance_id, cle, pid, genre, nom, portee, episode, source_outil, source_cle, source_id, retire, sorti, ajoute_le)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (seance_id, cle) DO UPDATE SET pid = excluded.pid, genre = excluded.genre, nom = excluded.nom, portee = excluded.portee,
      episode = excluded.episode, source_outil = excluded.source_outil, source_cle = excluded.source_cle, source_id = excluded.source_id,
      retire = excluded.retire, sorti = excluded.sorti`);
  for (const [cle, p] of Object.entries(fil.participants)) {
    poser.run(seanceId, cle, p.pid, p.genre, p.nom, p.portee, p.episode, p.source?.outil ?? null, p.source?.cle ?? null, p.source?.id ?? null,
      p.retire ? 1 : 0, p.sorti?.motif ?? null, le);
  }
}

// ---- Who reads, and whom they hold.

/** A reader of ONE session: a GM outside player mode, or someone who reads as a player, with whom they hold. */
export interface Lecteur { seance: LigneSeance; mj: boolean; tenus: Tenu[] }

/**
 * The participants an account holds in a session (§ 10.2), computed at every request: those a tool links to it, those handed to
 * it for this session, and an entity whose own participants (`ModuleSeance.participants`: the crew of a ship) include one
 * of them. A participant taken back is held by nobody. The caller has checked that the account is a member today.
 *
 * The ONE rule: the play asks it with its engine (`tenusDe`), the preparation with the tools active in the universe
 * (`participantsTenus` of `seances.ts`). The modules are asked for only when the account holds someone directly.
 */
export function tenusParmi(
  db: Db, seanceId: number, compteId: number, lies: readonly Lie[],
  modules: () => ReadonlyMap<string, Pick<ModuleSeance, 'participants'>>, etats: Etats = lireDocuments(db, seanceId),
): Tenu[] {
  const lignes = db.prepare('SELECT cle, pid, genre, source_cle, compte_id FROM seance_participants WHERE seance_id = ? AND retire = 0 ORDER BY cle')
    .all(seanceId) as { cle: string; pid: string; genre: string; source_cle: string | null; compte_id: number | null }[];
  const directs = new Set(lignes.filter((l) => l.compte_id === compteId
    || lies.some((x) => x.genre === l.genre && x.source === l.source_cle)).map((l) => l.cle));
  if (directs.size === 0) return [];
  const tous = modules();
  const equipe = (cle: string): readonly string[] => {
    const doc = documentDe(etats, `entite:${cle}`);
    return (doc && tous.get(doc.module)?.participants?.(doc.etat)) ?? [];
  };
  return lignes.filter((l) => directs.has(l.cle) || equipe(l.cle).some((c) => directs.has(c))).map(({ cle, pid }) => ({ cle, pid }));
}

/** Whom an account holds, as the play asks it: the links and the modules are those of its engine. */
export const tenusDe = (db: Db, moteur: Moteur, acteur: Acteur, seance: LigneSeance, etats?: Etats): Tenu[] =>
  tenusParmi(db, seance.id, acteur.compteId, moteur.lies?.(db, seance.univers_id, acteur.compteId) ?? [], () => moteur.regles(db, acteur, seance).modules, etats);

/**
 * Who is asking for this session (§ 10.1), or `introuvable`: an unknown key, a universe the account is not in, and a
 * session its `ouverture` closes to this reader answer the same. A GM in player mode is a player: their account's rights.
 */
export function lecteurDe(db: Db, moteur: Moteur, acteur: Acteur, universId: number, cle: string): Lecteur {
  const role = roleDe(db, universId, acteur.compteId);
  const seance = role ? seanceParCle(db, universId, cle) : undefined;
  if (!role || !seance) throw introuvable();
  if (vueMJ(role, acteur)) return { seance, mj: true, tenus: [] };
  if (seance.ouverture !== 'membres' && seance.ouverture !== 'participants') throw introuvable();
  const tenus = tenusDe(db, moteur, acteur, seance);
  if (seance.ouverture === 'participants' && tenus.length === 0) throw introuvable();
  return { seance, mj: false, tenus };
}
