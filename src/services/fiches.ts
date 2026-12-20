import { modulesActifs } from '../outils/registre.js';
import { sonsDeSection, supprimerSonsDeFiche } from './sons.js';
import { blocsDeFiche } from '../outils/blocs.js';
import { illustrationsDeFiches } from '../outils/illustrations.js';
import type { Db } from '../db/db.js';
import {
  copiesDeUnivers,
  exigerMJ,
  exigerRole,
  lectureSysteme,
  peutLireSection,
  peutVoirFiche,
  sqlFicheLisible,
  sqlSectionLisible,
  campagneDuCompteRendu,
  vueMJ,
  vueSection,
} from './droits.js';
import { ecrire } from './historique.js';
import { ErreurService, introuvable, invalide, refuse } from './erreurs.js';
import { etiquetageDe } from './etiquettes.js';
import { mentionsDe } from './mentions.js';
import { estNature, NATURES } from './natures.js';
import { illustrationEnAttente, lireLignes, lisiblePar, type FichierRow } from './fichiers.js';
import { supprimerFichier } from './stockage.js';
import { IMAGE_RESERVEE } from './markdown.js';
import { CHARGES, TYPES, STATUT_AVENTURE, estTypeFiche, porteMarqueDisparu, typeActif } from './types-fiche.js';
import { tirerCleFiche } from './cles.js';
import { ajouterSection, changerAudience } from './sections.js';
import {
  TYPES_FICHE,
  type Acteur,
  type Ancetre,
  type Enfant,
  type Fiche,
  type Role,
  type FicheArbre,
  type PageEnfants,
  type FicheVue,
  type IllustrationVue,
  type PageMentions,
  type Passage,
  type SectionRow,
  type TypeFiche,
} from './types.js';

export const LIMITE_LISTE = 100;

interface FicheRow {
  /** The element a copy customises (AD-153); absent on a base held short of 0058. */
  surcharge_de?: number | null;
  id: number;
  univers_id: number;
  type: TypeFiche;
  titre: string;
  charge: string;
  cree_le: string;
  modifie_le: string;
  illustration_fichier_id: number | null;
  illustration_disque: string | null;
  illustration_visibilite: 'joueurs' | 'mj' | null;
  illustration_ajoute_par: number | null;
  /** The live illustration's tool and reference (AD-image-astre-1), both null or both set. */
  illustration_outil?: string | null;
  illustration_ref?: string | null;
  cle: string;
  creee_via: string;
  sous_type: string | null;
  parent_id: number | null;
  /** Read projection of the linked-list condition, never a stored column. */
  lien_via?: string | null;
  visible_joueurs?: number;
}

/** B-57: a player's own author right never opens the sheet to players in general. */
const SQL_VISIBLE_JOUEURS = 'EXISTS (SELECT 1 FROM sections v WHERE v.fiche_id = f.id AND v.joueurs_lisent = 1)';

const projectionVisibilite = (mj: boolean): string => mj ? `, ${SQL_VISIBLE_JOUEURS} AS visible_joueurs` : '';

/** The field is absent altogether outside the full GM view. */
export const visibiliteVue = (r: FicheRow): { visibleJoueurs?: boolean } =>
  r.visible_joueurs === undefined ? {} : { visibleJoueurs: r.visible_joueurs === 1 };

/**
 * The sheet as a reader sees it. Without `lecteur` (the GM's own writes) the illustration is the file; with
 * one, a closed illustration is the « illustration fermée » state (AD-117, E-8, E-9), never its address.
 */
export const versFiche = (
  r: FicheRow,
  lecteur?: (f: Pick<FichierRow, 'visibilite' | 'ajoute_par'>) => boolean,
  /** The key goes to the GM outside player mode only; the GM's own writes (no `lecteur`) carry it. */
  avecCle: boolean = lecteur === undefined,
  /** The live images of the page, resolved under the reader's guards (`vivantesDe`); without it a live illustration shows nothing. */
  vives?: VivesResolues,
): Fiche => ({
  id: r.id,
  ...(avecCle ? { cle: r.cle } : {}),
  universId: r.univers_id,
  type: r.type,
  titre: r.titre,
  sousType: r.sous_type,
  charge: JSON.parse(r.charge) as Record<string, unknown>,
  creeLe: r.cree_le,
  modifieLe: r.modifie_le,
  illustration: illustrationVue(r, lecteur, vives),
});

/** The live images found for a page of sheets, and whether the reader is the GM outside player mode (AD-image-astre-3). */
export interface VivesResolues { mj: boolean; trouvees: Map<number, { adresse: string; nom: string }> }

const ORPHELINE = "L'astre de cette illustration n'est plus lié à la fiche.";

/** One call per tool for the rows of a page that carry a live illustration (AD-image-astre-2). */
export function vivantesDe(db: Db, acteur: Acteur, universId: number, rows: FicheRow[], mj: boolean): VivesResolues {
  const demandes = rows
    .filter((r) => r.illustration_outil != null && r.illustration_ref != null && r.univers_id === universId)
    .map((r) => ({ ficheId: r.id, outil: r.illustration_outil!, ref: r.illustration_ref! }));
  return { mj, trouvees: illustrationsDeFiches(db, acteur, universId, demandes) };
}

function illustrationVue(r: FicheRow, lecteur?: (f: Pick<FichierRow, 'visibilite' | 'ajoute_par'>) => boolean, vives?: VivesResolues): IllustrationVue | null {
  if (r.illustration_outil != null) {
    // Silence for a reader, one sentence for the GM outside player mode: nothing says a live image exists (AD-image-astre-3).
    const v = vives?.trouvees.get(r.id);
    if (v) return { vivante: true, adresse: v.adresse, nom: v.nom };
    return vives?.mj ? { orpheline: true, message: ORPHELINE } : null;
  }
  if (r.illustration_fichier_id === null || r.illustration_disque === null) return null;
  if (lecteur && !lecteur({ visibilite: r.illustration_visibilite!, ajoute_par: r.illustration_ajoute_par! })) {
    return { fermee: true, message: IMAGE_RESERVEE };
  }
  return { id: r.illustration_fichier_id, jeton: r.illustration_disque };
}

export const MAX_SOUS_TYPE = 60;

/** A sub-type: 1 to 60 characters once trimmed (`null` is "none", handled by the callers). */
export function validerSousType(valeur: unknown): string {
  if (typeof valeur !== 'string') throw invalide(`Le sous-type : de 1 à ${MAX_SOUS_TYPE} caractères.`);
  const t = valeur.trim();
  if (t.length < 1 || t.length > MAX_SOUS_TYPE) {
    throw invalide(`Le sous-type : de 1 à ${MAX_SOUS_TYPE} caractères.`);
  }
  return t;
}

export function validerTitre(titre: string, max: number, quoi: string): string {
  const t = titre.trim();
  if (t.length < 1 || t.length > max) throw invalide(`${quoi} : de 1 à ${max} caractères.`);
  return t;
}

/** The name on the disk of the illustration file (the cache token), read with the sheet. */
const DISQUE_ILLUSTRATION =
  `(SELECT x.disque FROM fichiers x WHERE x.id = f.illustration_fichier_id) AS illustration_disque,
   (SELECT x.visibilite FROM fichiers x WHERE x.id = f.illustration_fichier_id) AS illustration_visibilite,
   (SELECT x.ajoute_par FROM fichiers x WHERE x.id = f.illustration_fichier_id) AS illustration_ajoute_par`;

/** The sheet row of this universe, or not found (a sheet of another universe does not exist here). */
export function chargerFiche(db: Db, universId: number, ficheId: number, avecVisibilite = false): FicheRow {
  const row = db
    .prepare(`SELECT f.*, ${DISQUE_ILLUSTRATION}${projectionVisibilite(avecVisibilite)} FROM fiches f WHERE f.id = ? AND f.univers_id = ?`)
    .get(ficheId, universId) as FicheRow | undefined;
  if (!row) throw introuvable();
  return row;
}

/** The sheet as the GM's own write returns it (AD-146: with its key), read after the write. */
export function ficheEcrite(db: Db, universId: number, ficheId: number): Fiche {
  return versFiche(chargerFiche(db, universId, ficheId));
}

function sectionsDe(db: Db, ficheId: number): SectionRow[] {
  return db
    .prepare('SELECT * FROM sections WHERE fiche_id = ? ORDER BY ordre')
    .all(ficheId) as SectionRow[];
}

/**
 * The GM creates a sheet, optionally with its parent and up to ten empty sections,
 * in one transaction (AD-128). Section and hierarchy writes keep their single service.
 */
export function creerFiche(
  db: Db,
  compteId: number,
  universId: number,
  entree: {
    type: string;
    titre: string;
    charge?: Record<string, unknown>;
    /** Optional free sub-type of the sheet (B-52); `null` or absent: none. */
    sousType?: string | null;
    parent?: number | null;
    sections?: { titre: string; joueursLisent?: boolean }[];
    /** Import only (B-50, AD-107): the origin key and dates of the sheet, and what the import wrote. */
    origine?: { cle: string; creeLe?: string; modifieLe?: string };
    /** Where the sheet is created from (`creee_via`); the import is `import`, else `ecran` by default. */
    via?: 'ecran' | 'assistant' | 'mcp';
  },
): Fiche {
  exigerMJ(db, universId, compteId);
  if (!estTypeFiche(entree.type)) {
    throw invalide('Type de fiche inconnu.');
  }
  const type = entree.type as TypeFiche;
  // The import accepts a disabled type (the batch warns); every other creation refuses it (AD-102).
  if (!entree.origine && !typeActif(db, universId, type)) {
    throw new ErreurService('invalide', 'Ce type est désactivé dans cet univers.', 'type_desactive');
  }
  const titre = validerTitre(entree.titre, 120, 'Le titre');
  const sousType = entree.sousType == null ? null : validerSousType(entree.sousType);
  const charge = CHARGES[type].safeParse({ v: 1, ...entree.charge });
  if (!charge.success) throw invalide('Charge utile invalide pour ce type de fiche.');
  if (entree.parent !== undefined && entree.parent !== null && !Number.isSafeInteger(entree.parent)) {
    throw invalide('Le parent doit être une fiche ou null.');
  }
  if (entree.sections !== undefined && (!Array.isArray(entree.sections) || entree.sections.length > 10)) {
    throw invalide('La création accepte au plus 10 sections.');
  }
  for (const section of entree.sections ?? []) {
    if (!section || typeof section.titre !== 'string') throw invalide('Le titre : de 1 à 80 caractères.');
    if (section.joueursLisent !== undefined && typeof section.joueursLisent !== 'boolean') {
      throw invalide('Réglage d’audience invalide.');
    }
  }
  return ecrire(db, compteId, () => {
    const now = new Date().toISOString();
    const o = entree.origine;
    const cree = o?.creeLe ?? now;
    const info = db
      .prepare(
        `INSERT INTO fiches (univers_id, type, titre, charge, cree_le, modifie_le, cle, creee_via)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        universId,
        type,
        titre,
        JSON.stringify(charge.data),
        cree,
        o?.modifieLe ?? (cree > now ? cree : now),
        o?.cle ?? tirerCleFiche(db, universId, type, titre),
        o ? 'import' : (entree.via ?? 'ecran'),
      );
    const id = Number(info.lastInsertRowid);
    // A separate write: a base short of 0013 (the migration test seeds one through the services) has no column.
    if (sousType !== null) db.prepare('UPDATE fiches SET sous_type = ? WHERE id = ?').run(sousType, id);
    if (entree.parent !== undefined) deplacerFiche(db, { compteId }, universId, id, entree.parent);
    for (const section of entree.sections ?? []) {
      const s = ajouterSection(db, compteId, universId, id, { titre: section.titre });
      if (section.joueursLisent === true) changerAudience(db, compteId, universId, id, s.id, { joueursLisent: true });
    }
    return versFiche(chargerFiche(db, universId, id));
  });
}

/** Play state, GM outside player mode only; changing it does not modify the text date (AD-123). */
export function changerStatutFiche(
  db: Db,
  acteur: Acteur,
  universId: number,
  ficheId: number,
  statut: unknown,
): Fiche {
  const role = exigerRole(db, universId, acteur.compteId);
  const fiche = chargerFiche(db, universId, ficheId);
  // A player must first read the sheet; a GM in player mode is always refused a write.
  if (role !== 'mj' && !peutVoirFiche(db, role, ficheId, acteur)) throw introuvable();
  if (!vueMJ(role, acteur)) throw refuse();
  if (fiche.type !== 'aventure' || !STATUT_AVENTURE.safeParse(statut).success) {
    throw invalide('Statut invalide pour ce type de fiche.');
  }
  const charge = CHARGES[fiche.type].parse({ v: 1, statut });
  ecrire(db, acteur.compteId, () =>
    db.prepare('UPDATE fiches SET charge = ? WHERE id = ?').run(JSON.stringify(charge), ficheId),
  );
  return versFiche(chargerFiche(db, universId, ficheId));
}

/**
 * The GM renames a sheet, a session report included (AD-119 (1)): the one write of the title from the
 * screen; the import replays through it too, and its next replay writes the title it carries (AD-138). A bare account id (the import) is a GM outside player mode.
 */
export function renommerFiche(
  db: Db,
  acteur: Acteur | number,
  universId: number,
  ficheId: number,
  titre: string,
): Fiche {
  const a: Acteur = typeof acteur === 'number' ? { compteId: acteur } : acteur;
  exigerMJ(db, universId, a.compteId);
  if (a.modeJoueur) throw refuse();
  chargerFiche(db, universId, ficheId);
  const t = validerTitre(titre, 120, 'Le titre');
  ecrire(db, a.compteId, () =>
    db.prepare('UPDATE fiches SET titre = ?, modifie_le = ? WHERE id = ?').run(t, new Date().toISOString(), ficheId),
  );
  return versFiche(chargerFiche(db, universId, ficheId));
}

/** The GM sets, changes or removes (`null`) the sub-type of a sheet. Writes nothing else. */
export function changerSousType(
  db: Db,
  compteId: number,
  universId: number,
  ficheId: number,
  sousType: unknown,
): Fiche {
  exigerMJ(db, universId, compteId);
  chargerFiche(db, universId, ficheId);
  const valeur = sousType === null ? null : validerSousType(sousType);
  ecrire(db, compteId, () =>
    db.prepare('UPDATE fiches SET sous_type = ?, modifie_le = ? WHERE id = ?').run(valeur, new Date().toISOString(), ficheId),
  );
  return versFiche(chargerFiche(db, universId, ficheId));
}

/**
 * The GM sets the creation date of origin of a sheet (the import carries it, B-82). The history triggers do not
 * watch this column, so the sheet is dated here: a script reading `?depuis=` sees the change.
 */
export function poserCreeLe(db: Db, compteId: number, universId: number, ficheId: number, creeLe: string): void {
  exigerMJ(db, universId, compteId);
  chargerFiche(db, universId, ficheId);
  ecrire(db, compteId, () =>
    db
      .prepare('UPDATE fiches SET cree_le = ?, modifie_le = ? WHERE id = ?')
      .run(creeLe, new Date().toISOString(), ficheId),
  );
}

/**
 * The GM sets the public gone mark outside player mode (AD-132).
 */
export function marquerDisparu(
  db: Db,
  acteur: Acteur,
  universId: number,
  ficheId: number,
  disparu: boolean,
): Fiche {
  exigerMJ(db, universId, acteur.compteId);
  if (acteur.modeJoueur) throw refuse();
  const fiche = chargerFiche(db, universId, ficheId);
  if (!porteMarqueDisparu(fiche.type)) throw invalide('Cette fiche ne peut pas être marquée disparue.');
  if (typeof disparu !== 'boolean') throw invalide('Requête invalide.');
  const charge = { ...(JSON.parse(fiche.charge) as Record<string, unknown>), disparu };
  ecrire(db, acteur.compteId, () =>
    db
      .prepare('UPDATE fiches SET charge = ?, modifie_le = ? WHERE id = ?')
      .run(JSON.stringify(charge), new Date().toISOString(), ficheId),
  );
  return versFiche(chargerFiche(db, universId, ficheId));
}

/**
 * The GM changes the type of a sheet among the settable ones (AD-120 (4)): the same row,
 * so id, sections, relations and map places stay. The payload becomes that of the new type (a
 * character takes `pj`, `false` by default) and the sub-type is cleared unless the caller gives a
 * new one. A disabled target type is allowed. A session report cannot be changed into or out of.
 * The same type is refused (`meme_type`) unless the caller gives a payload (the import flips `pj`).
 */
export function changerTypeFiche(
  db: Db,
  compteId: number,
  universId: number,
  ficheId: number,
  type: string,
  charge?: Record<string, unknown>,
  sousType?: string | null,
): Fiche {
  exigerMJ(db, universId, compteId);
  const actuelle = chargerFiche(db, universId, ficheId);
  if (!estTypeFiche(type)) throw new ErreurService('invalide', 'Type de fiche inconnu.', 'type_inconnu');
  if (!TYPES.find((t) => t.type === type)?.reglable || !TYPES.find((t) => t.type === actuelle.type)?.reglable) {
    throw new ErreurService('invalide', 'Ce type ne se change pas.', 'type_non_reglable');
  }
  if (type === actuelle.type && charge === undefined) {
    throw new ErreurService('invalide', 'La fiche est déjà de ce type.', 'meme_type');
  }
  const voulu = sousType == null ? null : validerSousType(sousType);
  const base = type === 'personnage' ? { pj: false } : {};
  // Conversion preserves a compatible mark, never changes it from a caller's payload.
  const ancienneCharge = JSON.parse(actuelle.charge) as Record<string, unknown>;
  const marque = porteMarqueDisparu(type) ? { disparu: ancienneCharge.disparu } : {};
  const c = CHARGES[type].safeParse({ v: 1, ...base, ...charge, ...marque });
  if (!c.success) throw invalide('Charge utile invalide pour ce type de fiche.');
  const garde = type === actuelle.type ? actuelle.sous_type : null;
  ecrire(db, compteId, () =>
    db
      .prepare('UPDATE fiches SET type = ?, charge = ?, sous_type = ?, modifie_le = ? WHERE id = ?')
      .run(type, JSON.stringify(c.data), voulu ?? garde, new Date().toISOString(), ficheId),
  );
  return versFiche(chargerFiche(db, universId, ficheId));
}

/**
 * Detaching of the copies of a deleted element (AD-surcharge-3). `services/surcharge.ts`, the only writer of
 * `surcharge_de`, registers it when loaded (it imports this file: a direct import would be a cycle). Without it
 * the delete of an element with a copy fails on the foreign key, never silently.
 */
let detacheurDeCopies: (db: Db, ficheId: number) => number = () => 0;
let compteurDeCopies: (db: Db, ficheId: number) => number = () => 0;
export function poserDetacheurDeCopies(detacher: (db: Db, ficheId: number) => number, compter: (db: Db, ficheId: number) => number): void {
  detacheurDeCopies = detacher;
  compteurDeCopies = compter;
}
const copiesDe = (db: Db, ficheId: number): number => compteurDeCopies(db, ficheId);

export interface BilanSuppression {
  sections: number;
  relations: number;
  places: number;
  fichiers: number;
  enfants: number;
  parent: { id: number; titre: string } | null;
  /** An adventure only (AD-119, AD-124 (5)): its tasks (deleted), its scenarios (to the root), the reports left without it. */
  taches?: number;
  scenarios?: number;
  comptesRendus?: number;
  /** An element of a system with customised copies (AD-surcharge-3): the copies that become ordinary sheets, not deleted. */
  fichesDevenuesOrdinaires?: number;
}

/**
 * What deleting a sheet takes with it, counted once for the box of E-9 and for the deletion itself
 * (AD-119 (2)): the same queries, so the figures announced are the ones removed. `disques` are the
 * files that only a section of the sheet owned (historical attachments), which leave the disk afterwards.
 */
function recenser(db: Db, f: FicheRow): BilanSuppression & { disques: string[] } {
  const n = (sql: string, ...p: number[]) => (db.prepare(sql).get(...p) as { n: number }).n;
  const fichiers = n(
    `SELECT COUNT(*) AS n FROM (
       SELECT fs.fichier_id AS id FROM fichiers_sections fs JOIN sections s ON s.id = fs.section_id WHERE s.fiche_id = ?
       UNION SELECT illustration_fichier_id FROM fiches WHERE id = ? AND illustration_fichier_id IS NOT NULL)`,
    f.id,
    f.id,
  );
  const parent =
    f.parent_id === null
      ? null
      : (db.prepare('SELECT id, titre FROM fiches WHERE id = ?').get(f.parent_id) as { id: number; titre: string });
  const disques = (
    db
      .prepare(
        `SELECT p.fichier FROM pieces_jointes p JOIN sections s ON s.id = p.section_id
          WHERE s.fiche_id = ? AND NOT EXISTS (SELECT 1 FROM fichiers x WHERE x.disque = p.fichier)`,
      )
      .all(f.id) as { fichier: string }[]
  ).map((r) => r.fichier);
  return {
    sections: n('SELECT COUNT(*) AS n FROM sections WHERE fiche_id = ?', f.id),
    relations: n('SELECT COUNT(*) AS n FROM relations WHERE cible_fiche_id = ?', f.id),
    places: n('SELECT COUNT(*) AS n FROM elements_carte WHERE fiche_id = ?', f.id),
    fichiers,
    enfants: n('SELECT COUNT(*) AS n FROM fiches WHERE parent_id = ?', f.id),
    parent,
    ...(copiesDe(db, f.id) > 0 ? { fichesDevenuesOrdinaires: copiesDe(db, f.id) } : {}),
    ...(f.type === 'aventure'
      ? {
          taches: n('SELECT COUNT(*) AS n FROM taches_preparation WHERE fiche_id = ?', f.id),
          scenarios: n("SELECT COUNT(*) AS n FROM fiches WHERE parent_id = ? AND type = 'aventure'", f.id),
          comptesRendus: n(
            "SELECT COUNT(*) AS n FROM fiches WHERE type = 'compte_rendu' AND univers_id = ? AND json_extract(charge, '$.campagne_id') = ?",
            f.univers_id,
            f.id,
          ),
        }
      : {}),
    disques,
  };
}

/**
 * Only a GM outside player mode deletes or counts a deletion. Anyone else: a sheet they cannot read
 * is not found; one they read is refused.
 */
function porteSuppression(db: Db, acteur: Acteur, universId: number, ficheId: number, refusSiLisible: boolean): FicheRow {
  const role = exigerRole(db, universId, acteur.compteId);
  const f = chargerFiche(db, universId, ficheId);
  if (role === 'mj' && !acteur.modeJoueur) return f;
  if (refusSiLisible && peutVoirFiche(db, role, ficheId, acteur)) throw refuse();
  throw introuvable();
}

/** The figures the deletion box of E-9 announces, read when it opens (AD-119 (2)). */
export function bilanSuppressionFiche(db: Db, acteur: Acteur, universId: number, ficheId: number): BilanSuppression {
  const { disques: _disques, ...bilan } = recenser(db, porteSuppression(db, acteur, universId, ficheId, false));
  return bilan;
}

/**
 * The GM deletes a sheet (AD-105, AD-119 (3)), one transaction, in this order: the children go up to the
 * sheet's parent (or the root); the relations and map places that target it; its sections (the cascades
 * take their relations, links, file references, proposals); the sheet (links aimed at it become broken,
 * `ON DELETE SET NULL`). An omission here fails on a `RESTRICT`, never leaves an orphan row. Only after
 * the commit do the files that the sheet's sections alone owned leave the disk; the media library never.
 */
export function supprimerFiche(db: Db, acteur: Acteur, universId: number, ficheId: number): void {
  const f = porteSuppression(db, acteur, universId, ficheId, true);
  const { disques } = ecrire(db, acteur.compteId, () => {
    const bilan = recenser(db, f);
    detacheurDeCopies(db, f.id);
    // Every registered tool hears of the deletion, enabled or not (AD-personnages-gerer-4); the core names none.
    for (const outil of modulesActifs().flatMap((m) => m.outils)) outil.ficheSupprimee?.(db, f.univers_id, f.id);
    db.prepare('UPDATE fiches SET parent_id = ? WHERE parent_id = ?').run(f.parent_id, f.id);
    db.prepare('DELETE FROM relations WHERE cible_fiche_id = ?').run(f.id);
    db.prepare('DELETE FROM elements_carte WHERE fiche_id = ?').run(f.id);
    db.prepare('DELETE FROM taches_preparation WHERE fiche_id = ?').run(f.id);
    // The sheet goes first so that its history line keeps its sections (AD-147, trigger BEFORE DELETE);
    // the sections then go without a line of their own, their sheet being gone. The check waits for the commit.
    db.pragma('defer_foreign_keys = ON');
    supprimerSonsDeFiche(db, f.id);
    db.prepare('DELETE FROM fiches WHERE id = ?').run(f.id);
    db.prepare('DELETE FROM sections WHERE fiche_id = ?').run(f.id);
    return bilan;
  });
  for (const d of disques) supprimerFichier(d);
}

/** Deepest chain the tree accepts, and the longest climb a read makes (AD-115 (1), (2)). */
export const PROFONDEUR_MAX = 50;

/**
 * Ids of the sheet and its same-type descendants, including unreadable intermediate sheets
 * (AD-130). UNION and the depth bound tolerate corrupt cycles; no title or path leaves this read.
 */
export function descendantsDe(db: Db, ficheId: number): { ids: number[]; profondeurAtteinte: boolean } {
  const rows = db.prepare(`
    WITH RECURSIVE descente(id, univers_id, type, niveau) AS (
      SELECT id, univers_id, type, 0 FROM fiches WHERE id = ?
      UNION
      SELECT f.id, f.univers_id, f.type, d.niveau + 1
        FROM fiches f JOIN descente d ON f.parent_id = d.id
       WHERE f.univers_id = d.univers_id AND f.type = d.type AND d.niveau < ?
    )
    SELECT id, MAX(niveau) AS niveau FROM descente GROUP BY id
  `).all(ficheId, PROFONDEUR_MAX) as { id: number; niveau: number }[];
  return { ids: rows.map((r) => r.id), profondeurAtteinte: rows.some((r) => r.niveau === PROFONDEUR_MAX) };
}

/**
 * The GM puts a sheet under another (or at the root with `null`) — the only write of `parent_id`
 * (AD-115 (1), AD-2). A parent of another universe or unknown is not found; the sheet itself or one of
 * its descendants as parent is a `cycle`; a chain of more than 50 levels above the parent is
 * `trop_profond`. Player mode refuses: it only restricts reads, but the move is a GM gesture.
 * Touches neither a section nor the sheet's `modifie_le`.
 */
export function deplacerFiche(
  db: Db,
  acteur: Acteur,
  universId: number,
  ficheId: number,
  parentId: number | null,
): Fiche {
  exigerMJ(db, universId, acteur.compteId);
  if (acteur.modeJoueur) throw refuse();
  chargerFiche(db, universId, ficheId);
  if (parentId !== null) {
    chargerFiche(db, universId, parentId);
    // A loop of reads, one level each (never a recursive query): the climb stops at the root.
    let courant: number | null = parentId;
    let niveaux = 0;
    while (courant !== null) {
      if (courant === ficheId) {
        throw new ErreurService(
          'invalide',
          "Une fiche ne peut pas être rangée sous l'un de ses descendants.",
          'cycle',
        );
      }
      niveaux += 1;
      if (niveaux > PROFONDEUR_MAX) {
        throw new ErreurService('invalide', 'La hiérarchie est trop profonde.', 'trop_profond');
      }
      courant = (
        db.prepare('SELECT parent_id FROM fiches WHERE id = ?').get(courant) as { parent_id: number | null }
      ).parent_id;
    }
  }
  ecrire(db, acteur.compteId, () => db.prepare('UPDATE fiches SET parent_id = ? WHERE id = ?').run(parentId, ficheId));
  return versFiche(chargerFiche(db, universId, ficheId));
}

/**
 * The ancestors of a sheet the caller reads, from the highest to the closest. The climb goes through
 * an unreadable ancestor without naming it (AD-115 (2)).
 */
function ancetresLisibles(db: Db, role: Role, acteur: Acteur, fiche: FicheRow): Ancetre[] {
  const lisible = sqlFicheLisible(role, acteur, 'f');
  const lecture = db.prepare(
    `SELECT f.id, f.titre, f.type, f.parent_id, ${lisible ? `(${lisible.sql})` : '1'} AS lisible
       FROM fiches f WHERE f.id = ?`,
  );
  const vus: Ancetre[] = [];
  let courant = fiche.parent_id;
  for (let i = 0; courant !== null && i < PROFONDEUR_MAX + 1; i++) {
    const r = lecture.get(...(lisible?.params ?? []), courant) as
      | { id: number; titre: string; type: TypeFiche; parent_id: number | null; lisible: number }
      | undefined;
    if (!r) break;
    if (r.lisible === 1) vus.push({ id: r.id, titre: r.titre, type: r.type });
    courant = r.parent_id;
  }
  return vus.reverse();
}

const RANG_TYPE = `CASE f.type ${TYPES_FICHE.map((t, i) => `WHEN '${t}' THEN ${i}`).join(' ')} ELSE ${TYPES_FICHE.length} END`;
const LIMITE_ENFANTS = 50;

/**
 * « Contient »: the children of a sheet the caller reads, all types, by type (the product's order)
 * then title, fifty per page. A sheet the caller does not read is not found; no count of what is
 * hidden (AD-115 (3)).
 */
export function listerEnfants(
  db: Db,
  acteur: Acteur,
  universId: number,
  ficheId: number,
  curseur?: string,
): PageEnfants {
  const role = exigerRole(db, universId, acteur.compteId);
  chargerFiche(db, universId, ficheId);
  if (!peutVoirFiche(db, role, ficheId, acteur)) throw introuvable();
  return pageEnfants(db, role, acteur, universId, 'f.parent_id = ?', [ficheId], curseur);
}

/**
 * The universe root for « Déplacer sous… » (AD-129): the sheets without a parent, every type, in the
 * order and shape of `listerEnfants`. GM outside player mode only.
 */
export function listerRacines(db: Db, acteur: Acteur, universId: number, curseur?: string): PageEnfants {
  const role = exigerRole(db, universId, acteur.compteId);
  if (!vueMJ(role, acteur)) throw refuse();
  return pageEnfants(db, role, acteur, universId, 'f.parent_id IS NULL', [], curseur);
}

/** One page of sheets under a condition on `f`, with `aDesEnfants` read under the caller's filter (AD-129 (2)). */
function pageEnfants(
  db: Db,
  role: Role,
  acteur: Acteur,
  universId: number,
  condition: string,
  paramsCondition: (string | number)[],
  curseur?: string,
): PageEnfants {
  const where = [condition, 'f.univers_id = ?'];
  const params: (string | number)[] = [...paramsCondition, universId];
  const lisible = sqlFicheLisible(role, acteur, 'f');
  if (lisible) {
    where.push(lisible.sql);
    params.push(...lisible.params);
  }
  const lisibleE = sqlFicheLisible(role, acteur, 'e');
  const aDesEnfants = `EXISTS (SELECT 1 FROM fiches e WHERE e.parent_id = f.id${lisibleE ? ` AND ${lisibleE.sql}` : ''}) AS a_des_enfants`;
  const paramsProjection = lisibleE?.params ?? [];
  if (curseur !== undefined) {
    let c: { r: number; t: string; i: number };
    try {
      c = JSON.parse(Buffer.from(curseur, 'base64url').toString('utf8'));
      if (!Number.isInteger(c.r) || typeof c.t !== 'string' || !Number.isInteger(c.i)) throw new Error();
    } catch {
      throw invalide('Curseur invalide.');
    }
    where.push(
      `((${RANG_TYPE}) > ? OR ((${RANG_TYPE}) = ? AND (plier(f.titre) > plier(?) OR (plier(f.titre) = plier(?) AND f.id > ?))))`,
    );
    params.push(c.r, c.r, c.t, c.t, c.i);
  }
  const rows = db
    .prepare(
      `SELECT f.*, (${RANG_TYPE}) AS rang, ${aDesEnfants}${projectionVisibilite(vueMJ(role, acteur))} FROM fiches f WHERE ${where.join(' AND ')}
       ORDER BY rang, plier(f.titre), f.id LIMIT ?`,
    )
    .all(...paramsProjection, ...params, LIMITE_ENFANTS + 1) as (FicheRow & { rang: number; a_des_enfants: number })[];
  const page = rows.slice(0, LIMITE_ENFANTS);
  const dernier = page[page.length - 1];
  const suivant =
    rows.length > LIMITE_ENFANTS && dernier
      ? Buffer.from(JSON.stringify({ r: dernier.rang, t: dernier.titre, i: dernier.id })).toString('base64url')
      : null;
  const enfants: Enfant[] = page.map((r) => ({ id: r.id, titre: r.titre, type: r.type, sousType: r.sous_type, ...visibiliteVue(r), aDesEnfants: r.a_des_enfants === 1 }));
  return { enfants, suivant };
}

export interface SousTypeVu {
  sousType: string;
  nb: number;
}

const sansCasse = (s: string) => s.replace(/[A-Z]/g, (c) => c.toLowerCase());

/**
 * The sub-types of the sheets the caller reads (optionally of one type), grouped without case
 * (SQLite NOCASE), with their count. The spelling shown is the most used, the oldest on a tie.
 * Any member; a sheet the caller does not read is neither counted nor spelled.
 */
export function listerSousTypes(
  db: Db,
  acteur: Acteur,
  universId: number,
  options: { type?: string } = {},
): SousTypeVu[] {
  const role = exigerRole(db, universId, acteur.compteId);
  const where = ['f.univers_id = ?', 'f.sous_type IS NOT NULL'];
  const params: (string | number)[] = [universId];
  if (options.type !== undefined) {
    if (!estTypeFiche(options.type)) throw invalide('Type de fiche inconnu.');
    where.push('f.type = ?');
    params.push(options.type);
  }
  const lisible = sqlFicheLisible(role, acteur, 'f');
  if (lisible) {
    where.push(lisible.sql);
    params.push(...lisible.params);
  }
  const lignes = db
    .prepare(
      `SELECT f.sous_type AS nom, COUNT(*) AS n, MIN(f.id) AS premier FROM fiches f
       WHERE ${where.join(' AND ')} GROUP BY f.sous_type`,
    )
    .all(...params) as { nom: string; n: number; premier: number }[];
  const groupes = new Map<string, { nom: string; n: number; max: number; premier: number; total: number }>();
  for (const l of lignes) {
    const cle = sansCasse(l.nom);
    const g = groupes.get(cle);
    if (!g) groupes.set(cle, { nom: l.nom, n: l.n, max: l.n, premier: l.premier, total: l.n });
    else {
      g.total += l.n;
      if (l.n > g.max || (l.n === g.max && l.premier < g.premier)) {
        g.nom = l.nom;
        g.max = l.n;
        g.premier = l.premier;
      }
    }
  }
  return [...groupes.values()]
    .map((g) => ({ sousType: g.nom, nb: g.total }))
    .sort((a, b) => sansCasse(a.sousType).localeCompare(sansCasse(b.sousType)));
}

/**
 * A sheet with only the sections the caller may read, no trace of the others
 * (B-9). A caller who reads none gets "not found", like an unknown id (AD-22);
 * the GM (outside player mode) reads even a sheet without section.
 */
export function lireFiche(
  db: Db,
  acteur: Acteur,
  universId: number,
  ficheId: number,
  formeLiens: 'html' | 'markdown' = 'html',
): FicheVue {
  exigerRole(db, universId, acteur.compteId);
  const espace = espaceDeLecture(db, universId, ficheId);
  // An element the universe has customised opens as its copy (AD-surcharge-2): a stale link or bookmark still lands.
  if (espace) {
    const copie = copiesDeUnivers(db, universId, [ficheId]).get(ficheId);
    if (copie !== undefined) return lireFiche(db, acteur, universId, copie, formeLiens);
  }
  // An element of the attached system, opened from a universe: the account's right on the system decides what is
  // read, never the address of entry nor the player mode (AD-157).
  if (espace) {
    return { ...lireFicheDans(db, { compteId: acteur.compteId }, espace.espaceId, ficheId, formeLiens), origine: 'systeme', systeme: espace.systeme };
  }
  const vue = lireFicheDans(db, acteur, universId, ficheId, formeLiens);
  const propre = systemeDeEspace(db, universId);
  const copieDe = propre ? null : ficheSurcharge(db, ficheId);
  if (copieDe !== null) {
    const lit = lectureSysteme(db, acteur.compteId, systemeDeUnivers(db, universId));
    return { ...vue, origine: 'surcharge', ...(lit ? { surchargeDe: copieDe } : {}) };
  }
  return propre ? { ...vue, origine: 'systeme', systeme: propre } : { ...vue, origine: 'univers' };
}

function colonneSurcharge(db: Db): boolean {
  return (db.prepare("SELECT 1 FROM pragma_table_info('fiches') WHERE name = 'surcharge_de'").get() as unknown) !== undefined;
}

function systemeDeUnivers(db: Db, universId: number): number {
  const u = db.prepare('SELECT systeme_id FROM univers WHERE id = ?').get(universId) as { systeme_id: number | null } | undefined;
  return u?.systeme_id ?? -1;
}

/** `surcharge_de` of a sheet; `null` when none (and on a base held short of 0058). */
function ficheSurcharge(db: Db, ficheId: number): number | null {
  const r = db.prepare('SELECT * FROM fiches WHERE id = ?').get(ficheId) as { surcharge_de?: number | null } | undefined;
  return r?.surcharge_de ?? null;
}

/** The system whose hidden space is this universe row (AD-151), `null` for a real universe. */
function systemeDeEspace(db: Db, universId: number): { id: number; nom: string } | null {
  // `SELECT *`: a base held short of 0056 (the migration tests seed an old schema) has no space column.
  const u = db.prepare('SELECT * FROM univers WHERE id = ?').get(universId) as { espace_systeme_id?: number | null } | undefined;
  if (u?.espace_systeme_id == null) return null;
  return (db.prepare('SELECT id, nom FROM systemes_jeu WHERE id = ?').get(u.espace_systeme_id) as { id: number; nom: string } | undefined) ?? null;
}

/**
 * The space of the system attached to `universId` when `ficheId` is one of its elements (and not a sheet of the
 * universe itself): the sheet is read there, at the right of the account on the system (`lectureSysteme`, AD-152).
 */
function espaceDeLecture(db: Db, universId: number, ficheId: number): { espaceId: number; systeme: { id: number; nom: string } } | null {
  const u = db.prepare('SELECT * FROM univers WHERE id = ?').get(universId) as
    | { systeme_id: number | null; espace_systeme_id?: number | null }
    | undefined;
  if (!u || u.systeme_id == null || !('espace_systeme_id' in u)) return null;
  const r = db
    .prepare(
      `SELECT e.id AS espaceId, s.id, s.nom FROM univers e JOIN systemes_jeu s ON s.id = e.espace_systeme_id
        JOIN fiches f ON f.univers_id = e.id WHERE e.espace_systeme_id = ? AND f.id = ?`,
    )
    .get(u.systeme_id, ficheId) as { espaceId: number; id: number; nom: string } | undefined;
  return r ? { espaceId: r.espaceId, systeme: { id: r.id, nom: r.nom } } : null;
}

function lireFicheDans(
  db: Db,
  acteur: Acteur,
  universId: number,
  ficheId: number,
  formeLiens: 'html' | 'markdown',
): FicheVue {
  const role = exigerRole(db, universId, acteur.compteId);
  const fiche = chargerFiche(db, universId, ficheId, vueMJ(role, acteur));
  const lisibles = sectionsDe(db, ficheId).filter((s) => peutLireSection(role, s, acteur));
  if (lisibles.length === 0 && (role !== 'mj' || acteur.modeJoueur)) throw introuvable();
  const mentions = mentionsDe(db, role, acteur, universId, ficheId);
  const vueFiche = versFiche(fiche, (f) => lisiblePar(role, acteur, f), vueMJ(role, acteur), vivantesDe(db, acteur, universId, [fiche], vueMJ(role, acteur)));
  // An illustration the import has not delivered yet: a tile for the GM outside player mode, nothing for anyone else.
  const attendue = vueFiche.illustration === null && vueMJ(role, acteur) ? illustrationEnAttente(db, ficheId) : null;
  // A report names its adventure only to a reader who reads it (AD-124 (4)): the id leaves `charge` for
  // everyone, the title comes back beside it for the readers of that adventure (and « supprimée » for a GM).
  const campagne = fiche.type === 'compte_rendu'
    ? campagneDuCompteRendu(db, role, acteur, universId, vueFiche.charge.campagne_id)
    : null;
  if (campagne) delete vueFiche.charge.campagne_id;
  return {
    ...vueFiche,
    ...(campagne ?? {}),
    ...visibiliteVue(fiche),
    ...(attendue !== null ? { illustration: { attente: true as const, cle: attendue } } : {}),
    ancetres: ancetresLisibles(db, role, acteur, fiche),
    mentions: mentions.mentions,
    mentionsSuite: mentions.suite,
    mentionsRestantes: mentions.restantes,
    blocs: blocsDeFiche(db, acteur, universId, ficheId),
    ...etiquetageDe(db, ficheId),
    // The origin key is a GM matter (B-50): a reader's answer has no such field at all.
    ...(vueMJ(role, acteur) && fiche.creee_via === 'import' ? { cleOrigine: fiche.cle } : {}),
    sections: lisibles.map((s) => ({
      ...vueSection(db, universId, role, s, acteur, formeLiens),
      piecesJointes: lireLignes(db, acteur, universId, role, s.id),
      sons: sonsDeSection(db, acteur, s.id),
    })),
  };
}

/**
 * The next sources of « Mentionnée dans » (AD-100): `apres` sources are already shown. Same refusal as
 * the sheet itself — a sheet the caller does not read does not exist.
 */
export function lireMentions(
  db: Db,
  acteur: Acteur,
  universId: number,
  ficheId: number,
  apres: number,
): PageMentions {
  const role = exigerRole(db, universId, acteur.compteId);
  chargerFiche(db, universId, ficheId);
  const lisible = sectionsDe(db, ficheId).some((s) => peutLireSection(role, s, acteur));
  if (!lisible && (role !== 'mj' || acteur.modeJoueur)) throw introuvable();
  return mentionsDe(db, role, acteur, universId, ficheId, apres);
}

export const LONGUEUR_RECHERCHE = 100;

/**
 * Turns a free search input into a safe FTS5 query (AD-63): every word is a
 * quoted prefix phrase (quotes doubled), words without any letter or digit are
 * dropped, NUL is a separator. Refuses an empty or over-long input; returns
 * null when no word is left (nothing can match).
 */
export function motsRecherche(saisie: string): string | null {
  const brut = saisie.replaceAll('\0', ' ').trim();
  if (brut.length < 1 || brut.length > LONGUEUR_RECHERCHE) {
    throw invalide(`La recherche : de 1 à ${LONGUEUR_RECHERCHE} caractères.`);
  }
  const mots = brut
    .split(/\s+/)
    .filter((m) => /[\p{L}\p{N}]/u.test(m))
    .map((m) => `"${m.replaceAll('"', '""')}"*`);
  return mots.length > 0 ? mots.join(' ') : null;
}

/** A sheet and all its descendants, gathered by `parent_id` one level per read, 50 levels at most (AD-129 (3)). */
function sousArbre(db: Db, universId: number, ficheId: number): number[] {
  const niveau = db.prepare('SELECT id FROM fiches WHERE univers_id = ? AND parent_id = ?');
  const tous = new Set<number>([ficheId]);
  let courant = [ficheId];
  for (let i = 0; i < PROFONDEUR_MAX && courant.length > 0; i++) {
    const suite: number[] = [];
    for (const p of courant) {
      for (const r of niveau.all(universId, p) as { id: number }[]) {
        if (!tous.has(r.id)) {
          tous.add(r.id);
          suite.push(r.id);
        }
      }
    }
    courant = suite;
  }
  return [...tous];
}

export interface PageFiches {
  fiches: Fiche[];
  /** Opaque cursor for the next page, null at the end. */
  suivant: string | null;
}

/**
 * The sheets of a universe (optionally one type) the caller reads at least one
 * section of, by title without case, at most 100 per page (AD-22, B-11).
 * With `recherche`, the same list plus one condition (AD-63): every word starts a
 * word of the title, of an alias or of the sub-type, or all of them a word of one section the caller reads.
 * `etiquette` is one more optional condition (AD-118). Each sheet carries its `alias` and `etiquettes`,
 * and, with `recherche`, the `aliasTrouve` when only an alias answers the title.
 * `lie`, `nature` and `descendants` narrow the same list under both relation guards (AD-130).
 */
export function listerFiches(
  db: Db,
  acteur: Acteur,
  universId: number,
  options: {
    type?: string;
    sousType?: string;
    statut?: string;
    etiquette?: string;
    etat?: 'la' | 'disparu';
    /** Linked sheets, under both relation guards (AD-130); descendants stay the target's type. */
    lie?: number;
    nature?: string;
    descendants?: boolean;
    /** Derived player visibility (B-57), for the GM outside player mode only. */
    visibilite?: string;
    curseur?: string;
    limite?: number;
    recherche?: string;
    /** The tree of a type (AD-115): `racine` or a sheet id. Needs `type`. */
    parent?: 'racine' | number;
    /** Leaves out this sheet and all its descendants (AD-129); needs `recherche`, GM outside player mode. */
    horsDe?: number;
    /** With `recherche`: each sheet carries the passages of its readable sections that match (AD-145). */
    extraits?: boolean;
    /** `tous` (default) or `univers`: the sheets of the universe's own space only, copies included (B-117, AD-recherche-1). */
    origine?: string;
  } = {},
): PageFiches {
  const role = exigerRole(db, universId, acteur.compteId);
  if (options.origine !== undefined && options.origine !== 'tous' && options.origine !== 'univers') {
    throw invalide('Requête invalide.');
  }
  if ((options.nature !== undefined || options.descendants !== undefined) && options.lie === undefined) {
    throw invalide('Requête invalide.');
  }
  if (options.nature !== undefined && !estNature(options.nature)) throw invalide('Requête invalide.');
  if (options.lie !== undefined && (!Number.isSafeInteger(options.lie) || options.lie < 0 || options.lie > 999999999)) {
    throw invalide('Requête invalide.');
  }
  if (options.etat !== undefined && options.etat !== 'la' && options.etat !== 'disparu') {
    throw invalide('Requête invalide.');
  }
  if (options.visibilite !== undefined &&
      (!vueMJ(role, acteur) || !['mj', 'joueurs'].includes(options.visibilite))) {
    throw invalide('Requête invalide.');
  }
  if (options.horsDe !== undefined && (!vueMJ(role, acteur) || options.recherche === undefined)) {
    throw invalide('Requête invalide.');
  }
  const limite = Math.min(Math.max(Math.trunc(options.limite ?? LIMITE_LISTE), 1), LIMITE_LISTE);
  const where = ['f.univers_id = ?'];
  const params: (string | number)[] = [universId];
  if (options.visibilite !== undefined) {
    where.push(options.visibilite === 'joueurs' ? SQL_VISIBLE_JOUEURS : `NOT ${SQL_VISIBLE_JOUEURS}`);
  }
  if (options.type !== undefined) {
    if (!estTypeFiche(options.type)) {
      throw invalide('Type de fiche inconnu.');
    }
    where.push('f.type = ?');
    params.push(options.type);
  }
  if (options.etat !== undefined) {
    const types = TYPES.filter((t) => t.disparu).map((t) => t.type);
    where.push(`f.type IN (${types.map(() => '?').join(',')})`);
    params.push(...types);
    where.push("COALESCE(json_extract(f.charge, '$.disparu'), 0) = ?");
    params.push(options.etat === 'disparu' ? 1 : 0);
  }
  if (options.sousType !== undefined) {
    where.push('f.sous_type = ? COLLATE NOCASE');
    params.push(options.sousType);
  }
  if (options.statut !== undefined) {
    if (options.type !== 'aventure' || !STATUT_AVENTURE.safeParse(options.statut).success) {
      throw invalide('Le statut nécessite le type aventure et une valeur valide.');
    }
    where.push("json_extract(f.charge, '$.statut') = ?");
    params.push(options.statut);
  }
  if (options.etiquette !== undefined) {
    // A label is compared exactly, never through FTS (AD-118 (2)); it only narrows the read filter.
    where.push(
      `EXISTS (SELECT 1 FROM fiche_etiquettes fe JOIN etiquettes e ON e.id = fe.etiquette_id
        WHERE fe.fiche_id = f.id AND e.nom = ? COLLATE NOCASE)`,
    );
    params.push(options.etiquette.trim());
  }
  let viaSelection = '';
  let viaParams: (string | number)[] = [];
  if (options.lie !== undefined) {
    const cible = db.prepare('SELECT id FROM fiches WHERE id = ? AND univers_id = ?').get(options.lie, universId);
    if (!cible || !peutVoirFiche(db, role, options.lie, acteur)) return { fiches: [], suivant: null };
    const ids = options.descendants ? descendantsDe(db, options.lie).ids : [options.lie];
    const places = ids.map(() => '?').join(',');
    const sectionLue = sqlSectionLisible(role, acteur, 'porteuse');
    const cibleLue = sqlFicheLisible(role, acteur, 'cible');
    const branches = [
      `SELECT cible.id, cible.titre FROM relations r
         JOIN sections porteuse ON porteuse.id = r.section_id
         JOIN fiches cible ON cible.id = r.cible_fiche_id
        WHERE porteuse.fiche_id = f.id AND cible.univers_id = f.univers_id
          AND cible.id IN (${places})${options.nature !== undefined ? ' AND r.nature = ?' : ''}
          ${sectionLue ? `AND ${sectionLue.sql}` : ''}${cibleLue ? ` AND ${cibleLue.sql}` : ''}`,
    ];
    const relationParams: (string | number)[] = [
      ...ids, ...(options.nature !== undefined ? [options.nature] : []),
      ...(sectionLue?.params ?? []), ...(cibleLue?.params ?? []),
    ];
    const symetriques = NATURES.filter((n) => n.symetrique && (options.nature === undefined || n.cle === options.nature));
    if (symetriques.length > 0) {
      const sourceLue = sqlFicheLisible(role, acteur, 'source');
      branches.push(
        `SELECT source.id, source.titre FROM relations r
           JOIN sections porteuse ON porteuse.id = r.section_id
           JOIN fiches source ON source.id = porteuse.fiche_id
          WHERE r.cible_fiche_id = f.id AND source.univers_id = f.univers_id
            AND source.id IN (${places}) AND r.nature IN (${symetriques.map(() => '?').join(',')})
            ${sectionLue ? `AND ${sectionLue.sql}` : ''}${sourceLue ? ` AND ${sourceLue.sql}` : ''}`,
      );
      relationParams.push(...ids, ...symetriques.map((n) => n.cle), ...(sectionLue?.params ?? []), ...(sourceLue?.params ?? []));
    }
    // A condition, never a join on the list: multiple qualifying relations still yield one sheet.
    const relationsLiees = branches.join(' UNION ');
    where.push(`EXISTS (${relationsLiees})`);
    params.push(...relationParams);
    if (options.descendants) {
      // The very same guarded relations choose the annotation; a qualifying direct link wins.
      viaSelection = `, (SELECT json_object('id', v.id, 'titre', v.titre) FROM (${relationsLiees}) v
        ORDER BY (v.id = ?) DESC, plier(v.titre), v.id LIMIT 1) AS lien_via`;
      viaParams = [...relationParams, options.lie];
    }
  }
  const lisible = sqlFicheLisible(role, acteur, 'f');
  if (lisible) {
    where.push(lisible.sql);
    params.push(...lisible.params);
  }
  if (options.horsDe !== undefined) {
    chargerFiche(db, universId, options.horsDe);
    where.push('f.id NOT IN (SELECT value FROM json_each(?))');
    params.push(JSON.stringify(sousArbre(db, universId, options.horsDe)));
  }
  if (options.parent !== undefined) {
    if (options.type === undefined) throw invalide('Le type est obligatoire avec le parent.');
    if (options.parent === 'racine') {
      // A root: no parent, or one the caller does not read, or one of another type.
      const lisibleP = sqlFicheLisible(role, acteur, 'p');
      where.push(
        `NOT EXISTS (SELECT 1 FROM fiches p WHERE p.id = f.parent_id AND p.type = f.type${lisibleP ? ` AND ${lisibleP.sql}` : ''})`,
      );
      params.push(...(lisibleP?.params ?? []));
    } else {
      chargerFiche(db, universId, options.parent);
      if (!peutVoirFiche(db, role, options.parent, acteur)) throw introuvable();
      where.push('f.parent_id = ?');
      params.push(options.parent);
    }
  }
  if (options.recherche !== undefined) {
    const match = motsRecherche(options.recherche);
    if (match === null) return { fiches: [], suivant: null };
    const sectionLue = sqlSectionLisible(role, acteur, 's');
    where.push(
      `(f.id IN (SELECT rowid FROM recherche_fiches WHERE recherche_fiches MATCH ?)
        OR EXISTS (SELECT 1 FROM sections s WHERE s.fiche_id = f.id
          AND s.id IN (SELECT rowid FROM recherche_sections WHERE recherche_sections MATCH ?)
          ${sectionLue ? `AND ${sectionLue.sql}` : ''}))`,
    );
    // Column filter (AD-114): a non-GM, or the GM in player mode, searches the public text only.
    // The whole query goes between parentheses so the filter covers every word.
    const colonnes = role === 'mj' && !acteur.modeJoueur ? 'titre contenu' : 'titre contenu_public';
    params.push(match, `{${colonnes}} : (${match})`, ...(sectionLue?.params ?? []));
  }
  // The elements of the attached system join the list, read at the account's right on the system (AD-157): one
  // line each, once. Only the flat list and the search; the linked, tree and visibility reads stay the universe's.
  const element = options.origine !== 'univers' && options.lie === undefined && options.parent === undefined && options.horsDe === undefined &&
    options.visibilite === undefined && options.statut === undefined && options.etat === undefined
    ? elementsDeLUnivers(db, acteur.compteId, universId)
    : null;
  if (element) {
    const c = conditionElements(db, element, options, universId);
    if (c === null) return { fiches: [], suivant: null };
    const propres = where.join(' AND ');
    where.length = 0;
    where.push(`((${propres}) OR (${c.sql}))`);
    params.push(...c.params);
  }
  if (options.curseur !== undefined) {
    let c: { t: string; i: number };
    try {
      c = JSON.parse(Buffer.from(options.curseur, 'base64url').toString('utf8'));
      if (typeof c.t !== 'string' || !Number.isInteger(c.i)) throw new Error();
    } catch {
      throw invalide('Curseur invalide.');
    }
    where.push('(plier(f.titre) > plier(?) OR (plier(f.titre) = plier(?) AND f.id > ?))');
    params.push(c.t, c.t, c.i);
  }
  const rows = db
    .prepare(
      `SELECT f.*, ${DISQUE_ILLUSTRATION}${viaSelection}${projectionVisibilite(vueMJ(role, acteur))} FROM fiches f WHERE ${where.join(' AND ')}
       ORDER BY plier(f.titre), f.id LIMIT ?`,
    )
    .all(...viaParams, ...params, limite + 1) as FicheRow[];
  const page = rows.slice(0, limite);
  const vives = vivantesDe(db, acteur, universId, page, vueMJ(role, acteur));
  const dernier = page[page.length - 1];
  const suivant =
    rows.length > limite && dernier
      ? Buffer.from(JSON.stringify({ t: dernier.titre, i: dernier.id })).toString('base64url')
      : null;
  const mots = options.recherche === undefined ? null : motsDe(options.recherche);
  const passages = options.extraits === true && options.recherche !== undefined
    ? passagesDeLaPage(db, role, acteur, element, page, options.recherche)
    : null;
  // The system a copy belongs to: the universe's attached one, its name readable by every member (AD-154); looked up once.
  let lie: { id: number; nom: string } | null | undefined;
  const systemeLie = (): { id: number; nom: string } | null => {
    if (lie === undefined) {
      const u = db.prepare('SELECT systeme_id FROM univers WHERE id = ?').get(universId) as { systeme_id: number | null } | undefined;
      lie = u?.systeme_id == null
        ? null
        : ((db.prepare('SELECT id, nom FROM systemes_jeu WHERE id = ?').get(u.systeme_id) as { id: number; nom: string } | undefined) ?? null);
    }
    return lie;
  };
  const enrichie = (r: FicheRow): Fiche => {
    const e = etiquetageDe(db, r.id);
    if (element && r.univers_id === element.espaceId) {
      const lecteur = { compteId: acteur.compteId };
      const vue: Fiche = {
        ...versFiche(r, (f) => lisiblePar(element.role, lecteur, f), vueMJ(element.role, lecteur), vives),
        ...(element.role === 'mj' ? visibiliteVue(r) : {}),
        origine: 'systeme',
        systeme: element.systeme,
        alias: e.alias,
        etiquettes: e.etiquettes,
      };
      if (mots !== null) {
        const trouve = mots.length > 0 && !repond(r.titre, mots) ? e.alias.find((a) => repond(a, mots)) : undefined;
        if (trouve !== undefined) vue.aliasTrouve = trouve;
      }
      if (passages !== null) vue.passages = passages.get(r.id) ?? [];
      return vue;
    }
    const copie = r.surcharge_de != null;
    const f: Fiche = { ...versFiche(r, (f) => lisiblePar(role, acteur, f), vueMJ(role, acteur), vives), ...visibiliteVue(r), origine: copie ? 'surcharge' : 'univers', ...(copie && systemeLie() ? { systeme: systemeLie()! } : {}), alias: e.alias, etiquettes: e.etiquettes };
    if (r.lien_via) {
      const via = JSON.parse(r.lien_via) as { id: number; titre: string };
      if (via.id !== options.lie) f.via = via;
    }
    // A report's payload must not reveal an adventure the reader cannot read (AD-124 (4)),
    // including through search or the tree. The GM outside player mode keeps the stored id.
    if (f.type === 'compte_rendu' && !vueMJ(role, acteur)
      && campagneDuCompteRendu(db, role, acteur, universId, f.charge.campagne_id).campagneId === undefined) {
      delete f.charge.campagne_id;
    }
    if (mots !== null) {
      const trouve = mots.length > 0 && !repond(r.titre, mots) ? e.alias.find((a) => repond(a, mots)) : undefined;
      if (trouve !== undefined) f.aliasTrouve = trouve;
    }
    if (passages !== null) f.passages = passages.get(r.id) ?? [];
    return f;
  };
  if (options.parent === undefined) return { fiches: page.map(enrichie), suivant };
  return { fiches: page.map((r) => versArbre(db, role, acteur, r, enrichie(r))), suivant };
}

/** The system's elements a universe's list may carry: the account's right on it and the space to read. */
interface ElementsLus {
  espaceId: number;
  role: Role;
  compteId: number;
  systeme: { id: number; nom: string };
}

function elementsDeLUnivers(db: Db, compteId: number, universId: number): ElementsLus | null {
  const u = db.prepare('SELECT * FROM univers WHERE id = ?').get(universId) as
    | { systeme_id: number | null; espace_systeme_id?: number | null }
    | undefined;
  if (!u || u.systeme_id == null || !('espace_systeme_id' in u)) return null;
  const droit = lectureSysteme(db, compteId, u.systeme_id);
  if (!droit) return null;
  const s = db.prepare('SELECT id, nom FROM systemes_jeu WHERE id = ?').get(u.systeme_id) as { id: number; nom: string };
  return { ...droit, compteId, systeme: s };
}

/** The conditions of the list on the elements of the system (type, sub-type, label, readable, search); `null`: nothing can match. */
function conditionElements(
  db: Db,
  e: ElementsLus,
  options: { type?: string; sousType?: string; etiquette?: string; recherche?: string },
  universId: number,
): { sql: string; params: (string | number)[] } | null {
  const acteur = { compteId: e.compteId };
  const where = ['f.univers_id = ?'];
  const params: (string | number)[] = [e.espaceId];
  // An element the universe has customised is listed through its copy, once (AD-surcharge-2). A base held short of
  // 0058 has no column, hence no copy to hide.
  if (colonneSurcharge(db)) {
    where.push('NOT EXISTS (SELECT 1 FROM fiches c WHERE f.id = c.surcharge_de AND c.univers_id = ?)');
    params.push(universId);
  }
  if (options.type !== undefined) {
    where.push('f.type = ?');
    params.push(options.type);
  }
  if (options.sousType !== undefined) {
    where.push('f.sous_type = ? COLLATE NOCASE');
    params.push(options.sousType);
  }
  if (options.etiquette !== undefined) {
    where.push(
      `EXISTS (SELECT 1 FROM fiche_etiquettes fe JOIN etiquettes x ON x.id = fe.etiquette_id
        WHERE fe.fiche_id = f.id AND x.nom = ? COLLATE NOCASE)`,
    );
    params.push(options.etiquette.trim());
  }
  const lisible = sqlFicheLisible(e.role, acteur, 'f');
  if (lisible) {
    where.push(lisible.sql);
    params.push(...lisible.params);
  }
  if (options.recherche !== undefined) {
    const match = motsRecherche(options.recherche);
    if (match === null) return null;
    const sectionLue = sqlSectionLisible(e.role, acteur, 's');
    where.push(
      `(f.id IN (SELECT rowid FROM recherche_fiches WHERE recherche_fiches MATCH ?)
        OR EXISTS (SELECT 1 FROM sections s WHERE s.fiche_id = f.id
          AND s.id IN (SELECT rowid FROM recherche_sections WHERE recherche_sections MATCH ?)
          ${sectionLue ? `AND ${sectionLue.sql}` : ''}))`,
    );
    const colonnes = e.role === 'mj' ? 'titre contenu' : 'titre contenu_public';
    params.push(match, `{${colonnes}} : (${match})`, ...(sectionLue?.params ?? []));
  }
  return { sql: where.join(' AND '), params };
}

/** The excerpts of a page, each sheet read at its own right: the universe's, or the account's on the system. */
function passagesDeLaPage(
  db: Db,
  role: Role,
  acteur: Acteur,
  element: ElementsLus | null,
  page: FicheRow[],
  recherche: string,
): Map<number, Passage[]> {
  const propres = page.filter((r) => !element || r.univers_id !== element.espaceId).map((r) => r.id);
  const sortie = passagesDe(db, role, acteur, propres, recherche);
  if (element) {
    const deSysteme = page.filter((r) => r.univers_id === element.espaceId).map((r) => r.id);
    for (const [k, v] of passagesDe(db, element.role, { compteId: element.compteId }, deSysteme, recherche)) sortie.set(k, v);
  }
  return sortie;
}

/**
 * The passages of the matching sections the caller reads, per sheet (AD-145, AD-mcp-4): `snippet` of the
 * FTS5 index over the one text column the caller already reads (`contenu_public`, or `contenu` for the GM
 * outside player mode) — never the other, so a `:::mj` block never reaches a player. Same two guards as
 * the search itself; the index is only read.
 */
function passagesDe(
  db: Db,
  role: Role,
  acteur: Acteur,
  ficheIds: number[],
  recherche: string,
): Map<number, Passage[]> {
  const sortie = new Map<number, Passage[]>();
  const match = motsRecherche(recherche);
  if (match === null || ficheIds.length === 0) return sortie;
  const mj = role === 'mj' && !acteur.modeJoueur;
  const colonne = mj ? 'contenu' : 'contenu_public';
  const indice = mj ? 2 : 1;
  const lue = sqlSectionLisible(role, acteur, 's');
  const coupe = (c: number) => `snippet(recherche_sections, ${c}, '**', '**', '…', 24)`;
  const rows = db
    .prepare(
      `SELECT s.fiche_id AS fiche, s.id AS section, s.titre AS titre,
              ${coupe(indice)} AS extrait, ${coupe(0)} AS extraitTitre
         FROM recherche_sections JOIN sections s ON s.id = recherche_sections.rowid
        WHERE recherche_sections MATCH ? AND s.fiche_id IN (SELECT value FROM json_each(?))
          ${lue ? `AND ${lue.sql}` : ''}
        ORDER BY s.fiche_id, s.ordre`,
    )
    .all(`{titre ${colonne}} : (${match})`, JSON.stringify(ficheIds), ...(lue?.params ?? [])) as {
    fiche: number; section: number; titre: string; extrait: string; extraitTitre: string;
  }[];
  const plat = (t: string) => t.replace(/\s+/g, ' ').trim();
  for (const r of rows) {
    // The match may sit in the section title only: then the excerpt is the title, marked.
    const extrait = r.extrait.includes('**') || !r.extraitTitre.includes('**') ? r.extrait : r.extraitTitre;
    const liste = sortie.get(r.fiche) ?? [];
    liste.push({ section: r.section, titre: r.titre, extrait: plat(extrait) });
    sortie.set(r.fiche, liste);
  }
  return sortie;
}

/** A row of the tree: `aDesEnfants` and `dans` are computed under the caller's own reading (AD-115 (3)). */
function versArbre(db: Db, role: Role, acteur: Acteur, r: FicheRow, base: Fiche): FicheArbre {
  const lisible = sqlFicheLisible(role, acteur, 'c');
  const enfant = db
    .prepare(
      `SELECT 1 AS ok FROM fiches c WHERE c.parent_id = ? AND c.type = ?${lisible ? ` AND ${lisible.sql}` : ''} LIMIT 1`,
    )
    .get(r.id, r.type, ...(lisible?.params ?? []));
  let dans: FicheArbre['dans'] = null;
  if (r.parent_id !== null && peutVoirFiche(db, role, r.parent_id, acteur)) {
    const p = db.prepare('SELECT id, titre, type FROM fiches WHERE id = ?').get(r.parent_id) as {
      id: number;
      titre: string;
      type: string;
    };
    if (p.type !== r.type) dans = { id: p.id, titre: p.titre };
  }
  return { ...base, aDesEnfants: enfant !== undefined, dans };
}

const sansAccents = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const jetons = (s: string) => sansAccents(s).split(/[^\p{L}\p{N}]+/u).filter((t) => t !== '');

/** The search words as tokens (as the index cuts them), accents and case ignored. */
const motsDe = (saisie: string): string[] => jetons(saisie.replaceAll('\0', ' '));

/** Every search token starts a token of the text. */
const repond = (texte: string, mots: string[]): boolean => {
  const t = jetons(texte);
  return mots.every((m) => t.some((j) => j.startsWith(m)));
};
