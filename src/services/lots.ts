import type { Db } from '../db/db.js';
import { exigerMJ, roleDe } from './droits.js';
import { introuvable } from './erreurs.js';
import { compterFichiersEnAttente } from './fichiers.js';
import { compterEnAttente } from './liens.js';
import type { JetonRequete as Jeton } from './jetons.js';
import { declarationOutil } from './outils.js';

/** Entries kept in a batch report (AD-104); further ones are counted but not listed. */
export const MAX_RAPPORT = 1000;

export const NATURES = ['fiches', 'fichiers', 'relations', 'cartes'] as const;
export type Nature = (typeof NATURES)[number];
export type Issue = 'creees' | 'mises_a_jour' | 'inchangees' | 'refusees';

/** Only sheets and files can be deleted by the import (`DELETE /fiches/:cle`, AD-119 (4); `DELETE /fichiers/:cle`, AD-fichiers-suppr-1): `supprimees` is theirs. */
export type Compteurs = Record<Exclude<Nature, 'fiches' | 'fichiers'>, Record<Issue, number>> & {
  fiches: Record<Issue | 'supprimees', number>;
  /** `supprimees` appears with the first deletion of the batch (an existing report keeps its shape). */
  fichiers: Record<Issue, number> & { supprimees?: number };
  /** Sounds (AD-sons-api-1): appears with the first sound write of the batch, so an existing report keeps its shape. */
  sons?: Record<Issue | 'supprimees', number>;
};

export interface EntreeRapport {
  cle: string;
  objet: string;
  raison: string;
  gravite: 'refus' | 'avertissement';
  /** Machine-readable refusal, when an import entry has a domain code. */
  code?: string;
}

export interface Lot {
  lotId: number;
  universId: number;
  jetonId: number;
  ouvertLe: string;
  closLe: string | null;
  dernierEcritLe: string | null;
  /** « Abandonné » is not stored: open and without a write for more than 24 h (E-18). */
  etat: 'en_cours' | 'clos' | 'abandonne';
  compteurs: Compteurs;
  avertissements: number;
  enAttente: number;
  rapport: EntreeRapport[];
  /** A tool batch only (K-6): the tool and the natures it declares, which key `compteurs`. */
  outil?: { cle: string; libelle: string };
  natures?: { nom: string; libelle: string }[];
}

interface LotRow {
  id: number;
  univers_id: number;
  jeton_id: number;
  ouvert_le: string;
  clos_le: string | null;
  dernier_ecrit_le: string | null;
  compteurs: string;
  avertissements: number;
  en_attente: number;
  rapport: string;
  outil: string | null;
}

/** What a tool declares for its batches; an unknown tool (module gone) leaves the stored keys alone. */
function natureDeclaree(cle: string): { outil: { cle: string; libelle: string }; natures: { nom: string; libelle: string }[] } | null {
  try {
    const d = declarationOutil(cle);
    return {
      outil: { cle, libelle: d.libelle },
      natures: [...(d.catalogue?.natures ?? []), ...(d.importation?.natures ?? [])].map(({ nom, libellePluriel }) => ({ nom, libelle: libellePluriel })),
    };
  } catch {
    return null;
  }
}

const JOUR_MS = 24 * 3600 * 1000;

function compteursVides(): Compteurs {
  const c = {} as Compteurs;
  for (const n of NATURES) c[n] = { creees: 0, mises_a_jour: 0, inchangees: 0, refusees: 0 } as never;
  c.fiches.supprimees = 0;
  return c;
}

function versLot(r: LotRow, maintenant: Date): Lot {
  const stockes = JSON.parse(r.compteurs) as Record<string, Record<string, number>>;
  const declare = r.outil === null ? null : natureDeclaree(r.outil);
  let compteurs: Compteurs;
  if (r.outil === null) {
    compteurs = compteursVides();
    for (const n of NATURES) Object.assign(compteurs[n], stockes[n] ?? {});
    if (stockes.sons) compteurs.sons = { creees: 0, mises_a_jour: 0, inchangees: 0, refusees: 0, supprimees: 0, ...stockes.sons };
  } else {
    // A tool batch: one counter set per declared nature (or per stored key if the tool is gone).
    const noms = declare ? declare.natures.map((n) => n.nom) : Object.keys(stockes);
    compteurs = {} as Compteurs;
    for (const n of noms) {
      (compteurs as Record<string, unknown>)[n] = { creees: 0, mises_a_jour: 0, inchangees: 0, refusees: 0, ...(stockes[n] ?? {}) };
    }
  }
  const derniere = Date.parse(r.dernier_ecrit_le ?? r.ouvert_le);
  return {
    lotId: r.id,
    universId: r.univers_id,
    jetonId: r.jeton_id,
    ouvertLe: r.ouvert_le,
    closLe: r.clos_le,
    dernierEcritLe: r.dernier_ecrit_le,
    etat: r.clos_le ? 'clos' : maintenant.getTime() - derniere > JOUR_MS ? 'abandonne' : 'en_cours',
    compteurs,
    avertissements: r.avertissements,
    enAttente: r.en_attente,
    rapport: JSON.parse(r.rapport) as EntreeRapport[],
    ...(r.outil === null ? {} : { outil: declare?.outil ?? { cle: r.outil, libelle: r.outil }, natures: declare?.natures ?? [] }),
  };
}

function ligne(db: Db, lotId: number): LotRow | undefined {
  return db.prepare('SELECT * FROM lots_import WHERE id = ?').get(lotId) as LotRow | undefined;
}

/**
 * Opens a batch for the token, or returns the one it already has open (resumption). A batch
 * is never opened by a refused request: the guard answers before any service is called.
 */
export function ouvrirLot(
  db: Db,
  jeton: Jeton,
  maintenant: Date = new Date(),
  outil: string | null = null,
): { lot: Lot; repris: boolean } {
  // The scope decides (K-6): a batch of a tool needs the tool, a content batch needs the content permission.
  if (outil === null ? !jeton.contenu : !jeton.outils.includes(outil)) throw introuvable();
  // The role is read now (B-46): a token of an account that is no longer a GM opens no batch.
  exigerMJ(db, jeton.universId, jeton.compteId);
  return db.transaction(() => {
    const ouvert = db
      .prepare('SELECT * FROM lots_import WHERE jeton_id = ? AND outil IS ? AND clos_le IS NULL ORDER BY id DESC LIMIT 1')
      .get(jeton.id, outil) as LotRow | undefined;
    if (ouvert) return { lot: versLot(ouvert, maintenant), repris: true };
    const { lastInsertRowid } = db
      .prepare('INSERT INTO lots_import (univers_id, jeton_id, ouvert_le, compteurs, outil) VALUES (?, ?, ?, ?, ?)')
      .run(jeton.universId, jeton.id, maintenant.toISOString(),
        JSON.stringify(outil === null ? compteursVides() : {}), outil);
    return { lot: versLot(ligne(db, Number(lastInsertRowid))!, maintenant), repris: false };
  })();
}

/** A batch of the token's universe, read by its own token or by a GM of it; any other id is unknown. */
export function lireLot(db: Db, jeton: Jeton, lotId: number, maintenant: Date = new Date()): Lot {
  const row = ligne(db, lotId);
  if (!row || row.univers_id !== jeton.universId) throw introuvable();
  // A player's token reads no one else's batch (its report names sheets): the same silence as an unknown id.
  if (row.jeton_id !== jeton.id && roleDe(db, jeton.universId, jeton.compteId) !== 'mj') throw introuvable();
  return versLot(row, maintenant);
}

/** Closes a batch (idempotent: a closed one keeps its date) and returns its report. */
export function cloreLot(db: Db, jeton: Jeton, lotId: number, maintenant: Date = new Date()): Lot {
  lireLot(db, jeton, lotId, maintenant);
  // « En attente » is counted once, at the closing (E-18): links still waiting for an origin key.
  db.prepare('UPDATE lots_import SET clos_le = ?, en_attente = ? WHERE id = ? AND clos_le IS NULL').run(
    maintenant.toISOString(),
    compterEnAttente(db, jeton.universId) + compterFichiersEnAttente(db, jeton.universId),
    lotId,
  );
  return lireLot(db, jeton, lotId, maintenant);
}

/**
 * For the write services of the import: counts one outcome for a nature, optionally with a
 * report entry (a refusal, or a warning that bumps `avertissements`), and stamps the write.
 * Runs inside the caller's transaction. Entries past `MAX_RAPPORT` are counted, not listed.
 */
export function noterDansLot(
  db: Db,
  lotId: number,
  nature: Nature | (string & {}),
  issue: Issue | 'supprimees' | null,
  entrees: EntreeRapport[] = [],
  maintenant: Date = new Date(),
  nombre = 1,
): void {
  const row = ligne(db, lotId);
  if (!row) throw introuvable();
  const lot = versLot(row, maintenant);
  // A tool batch counts the natures its tool declares and nothing else (K-6).
  if (issue !== null && row.outil !== null && !Object.hasOwn(lot.compteurs, nature)) {
    throw new Error(`Nature « ${nature} » non déclarée par ${row.outil}.`);
  }
  if (row.outil === null && nature === 'sons' && !lot.compteurs.sons) {
    lot.compteurs.sons = { creees: 0, mises_a_jour: 0, inchangees: 0, refusees: 0, supprimees: 0 };
  }
  // A skipped entry warns without counting as a created, unchanged or refused object.
  if (issue !== null) (lot.compteurs as unknown as Record<string, Record<string, number>>)[nature]![issue] = ((lot.compteurs as unknown as Record<string, Record<string, number>>)[nature]![issue] ?? 0) + nombre;
  const rapport = [...lot.rapport, ...entrees].slice(0, MAX_RAPPORT);
  const avert = entrees.filter((e) => e.gravite === 'avertissement').length;
  db.prepare(
    `UPDATE lots_import SET compteurs = ?, rapport = ?, avertissements = avertissements + ?,
       dernier_ecrit_le = ? WHERE id = ?`,
  ).run(JSON.stringify(lot.compteurs), JSON.stringify(rapport), avert, maintenant.toISOString(), lotId);
}

/** Batches listed on E-18 (B-49). */
export const MAX_LOTS_LISTES = 20;
/** Report entries sent per batch to the screen (E-18: 200, then « … et N autres »). */
export const MAX_ENTREES_ECRAN = 200;

export interface LotListe extends Omit<Lot, 'rapport'> {
  jeton: string;
  refus: EntreeRapport[];
  alertes: EntreeRapport[];
  /** Entries of the report beyond the 200 sent per group. */
  refusAutres: number;
  alertesAutres: number;
}

/** The 20 latest batches of the universe, newest first, with their counters and report. GM only. */
export function listerLots(
  db: Db,
  compteId: number,
  universId: number,
  maintenant: Date = new Date(),
): LotListe[] {
  exigerMJ(db, universId, compteId);
  const rows = db
    .prepare(
      `SELECT l.*, j.nom AS jeton FROM lots_import l JOIN jetons_api j ON j.id = l.jeton_id
       WHERE l.univers_id = ? ORDER BY l.ouvert_le DESC, l.id DESC LIMIT ?`,
    )
    .all(universId, MAX_LOTS_LISTES) as (LotRow & { jeton: string })[];
  return rows.map((r) => {
    const { rapport, ...lot } = versLot(r, maintenant);
    const refus = rapport.filter((e) => e.gravite === 'refus');
    const alertes = rapport.filter((e) => e.gravite === 'avertissement');
    return {
      ...lot,
      jeton: r.jeton,
      refus: refus.slice(0, MAX_ENTREES_ECRAN),
      alertes: alertes.slice(0, MAX_ENTREES_ECRAN),
      refusAutres: Math.max(0, refus.length - MAX_ENTREES_ECRAN),
      alertesAutres: Math.max(0, alertes.length - MAX_ENTREES_ECRAN),
    };
  });
}
