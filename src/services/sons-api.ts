import type { Db } from '../db/db.js';
import { estId } from './cles-forme.js';
import { resoudreFiche } from './cles.js';
import { espaceDe } from './droits.js';
import { introuvable } from './erreurs.js';
import { niveauEffectif, niveauSysteme } from './jetons.js';
import { poserSonsDeSection, sonsDeSection, type EntreeSon, type EntreeSonSaisie, type Espace } from './sons.js';
import type { Acteur } from './types.js';

/**
 * The placing of a section's sounds for the token door (AD-sons-api-1): the sheet and the section are named by id or by key,
 * the rest is `poserSonsDeSection` (the same service as the screen's, AD-sons-7), which owns both guards, the import of a
 * sound seen only in the global library and the refusal of an unknown key. Only the reference is resolved here; `change`
 * tells whether the list differs from the one it replaces, so a replay counts « inchangée ».
 */
export function placerSonsParReference(
  db: Db,
  acteur: Acteur,
  espace: Espace,
  fiche: string,
  section: string,
  entrees: readonly EntreeSonSaisie[],
): { sons: EntreeSon[]; change: boolean } {
  // The sheet is read in the space's own universe: a system's hidden space for a system's library.
  const universId = typeof espace === 'number' ? espace : 'univers' in espace ? espace.univers : espaceDe(db, espace.systeme);
  if (universId === null) throw introuvable();
  const ficheId = estId(fiche) ? Number(fiche) : resoudreFiche(db, universId, fiche, acteur.compteId)?.id;
  if (ficheId === undefined || !Number.isSafeInteger(ficheId)) throw introuvable();
  let sectionId: number;
  if (estId(section)) sectionId = Number(section);
  else {
    const ligne = db.prepare('SELECT id FROM sections WHERE fiche_id = ? AND cle = ?').get(ficheId, section) as { id: number } | undefined;
    if (!ligne) throw introuvable();
    sectionId = ligne.id;
  }
  const avant = JSON.stringify(sonsDeSection(db, acteur, sectionId));
  const sons = poserSonsDeSection(db, acteur, espace, ficheId, sectionId, entrees);
  return { sons, change: JSON.stringify(sons) !== avant };
}

/** A library a token reaches and whose account is a GM: its id (a universe, or a system's hidden space) and whether the token writes there. */
export interface BibliothequeAtteinte {
  id: number;
  ecriture: boolean;
}

/**
 * The libraries a token reaches for the global door (AD-sons-8): those the account is a GM of **now**, and where the token has
 * a level — a universe by `niveauEffectif` (its row or `tous`), a system by its `jetons_systemes` row (never `tous`, AD-155).
 * The right is the lesser of the token's level and the account's role, as everywhere (AD-144).
 */
export function bibliothequesDuJeton(db: Db, jeton: { id: number; compteId: number }): BibliothequeAtteinte[] {
  const lignes = db
    .prepare(
      `SELECT m.univers_id AS id, u.espace_systeme_id AS espace FROM membres m JOIN univers u ON u.id = m.univers_id
       WHERE m.compte_id = ? AND m.role = 'mj' ORDER BY m.univers_id`,
    )
    .all(jeton.compteId) as { id: number; espace: number | null }[];
  const atteintes: BibliothequeAtteinte[] = [];
  for (const l of lignes) {
    const niveau = l.espace === null ? niveauEffectif(db, jeton, l.id).niveau : niveauSysteme(db, jeton, l.espace).niveau;
    if (niveau !== 'aucun') atteintes.push({ id: l.id, ecriture: niveau === 'ecriture' });
  }
  return atteintes;
}

/** The reached libraries that hold a sound. */
export function bibliothequesAtteintesDuSon(db: Db, atteintes: readonly BibliothequeAtteinte[], cle: string): BibliothequeAtteinte[] {
  const tenues = new Set(
    (db.prepare('SELECT b.univers_id AS id FROM sons_bibliotheques b JOIN sons s ON s.id = b.son_id WHERE s.cle = ?').all(cle) as { id: number }[]).map((r) => r.id),
  );
  return atteintes.filter((a) => tenues.has(a.id));
}
