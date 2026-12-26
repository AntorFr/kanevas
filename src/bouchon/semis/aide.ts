import type { Db } from '../../db/db.js';
import { creerFiche, deplacerFiche } from '../../services/fiches.js';
import { ajouterSection, changerAudience } from '../../services/sections.js';

/** A seeded sheet: its id and the id of each of its sections by title. */
export interface FicheSemee {
  id: number;
  sections: Record<string, number>;
}

/** Whether `table` has the column `colonne`: a base migrated short of a migration (the migration tests) lacks some. */
export function aColonne(db: Db, table: string, colonne: string): boolean {
  return (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some((c) => c.name === colonne);
}

/**
 * The sheet writer of a seed, for one actor in one universe: a sheet with one section per title; `lue` = players read it
 * (otherwise GM only). A base migrated short of 0013 (the migration test) has no sub-type column yet.
 */
export function fabriquerFiche(db: Db, acteur: number, universId: number) {
  const sousTypes = aColonne(db, 'fiches', 'sous_type');
  return (
    type: string,
    titre: string,
    sections: { titre: string; lue: boolean }[],
    charge?: Record<string, unknown>,
    sousType?: string,
  ): FicheSemee => {
    const f = creerFiche(db, acteur, universId, { type, titre, charge, sousType: sousTypes ? sousType : undefined });
    const ids: Record<string, number> = {};
    for (const s of sections) {
      const v = ajouterSection(db, acteur, universId, f.id, { titre: s.titre, contenu: `${s.titre} de ${titre}.` });
      ids[s.titre] = v.id;
      if (s.lue) changerAudience(db, acteur, universId, f.id, v.id, { joueursLisent: true });
    }
    return { id: f.id, sections: ids };
  };
}

/**
 * Places a sheet under another through `deplacerFiche`, the one write of the parent (AD-115); a base short of 0013 has no
 * tree to seed, so it does nothing there.
 */
export function fabriquerRanger(db: Db, acteur: number, universId: number) {
  const arbre = aColonne(db, 'fiches', 'parent_id');
  return (enfant: number, parent: number) => arbre && deplacerFiche(db, { compteId: acteur }, universId, enfant, parent);
}
