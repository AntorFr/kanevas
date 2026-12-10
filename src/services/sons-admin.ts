import type { Db } from '../db/db.js';
import { ErreurService, introuvable } from './erreurs.js';
import { ecrire } from './historique.js';

/**
 * The administrator's part of the sound library, tags (AD-sons-admin-1, AD-sons-6): categories and values of the
 * generic tags. No role guard here: the instance door checks the administrator (AD-86) and alone calls it.
 * The sounds are never touched, only their `sons_tags` rows when a value or a category goes.
 */

export interface ValeurAdmin {
  id: number;
  nom: string;
  sons: number;
}
export interface CategorieAdmin {
  id: number;
  nom: string;
  valeurs: ValeurAdmin[];
}
export interface CompteValeur {
  sons: number;
}
export interface CompteCategorie {
  sons: number;
  valeurs: number;
}

/** The refusal of a removal whose count moved since the window showed it: carries the new count. */
export class ErreurCompteChange extends ErreurService {
  constructor(readonly compte: number) {
    super('conflit', 'Le compte a changé depuis son affichage.', 'compte_change');
    this.name = 'ErreurCompteChange';
  }
}

const LONGUEUR_MAX = 40;

function nomValide(brut: unknown): string {
  const nom = typeof brut === 'string' ? brut.trim() : '';
  if (nom.length < 1 || nom.length > LONGUEUR_MAX) {
    throw new ErreurService('invalide', `Le nom compte de 1 à ${LONGUEUR_MAX} caractères.`, 'nom_invalide', 'nom');
  }
  return nom;
}

function nomPris(): ErreurService {
  return new ErreurService('invalide', 'Ce nom existe déjà.', 'nom_existant', 'nom');
}

/** Categories and values in the order they were added, with the number of sounds per value. */
export function listerTagsAdmin(db: Db): CategorieAdmin[] {
  const cats = db.prepare('SELECT id, nom FROM sons_categories ORDER BY position, id').all() as { id: number; nom: string }[];
  const vals = db.prepare(
    `SELECT v.id, v.nom, (SELECT COUNT(DISTINCT t.son_id) FROM sons_tags t WHERE t.valeur_id = v.id) AS sons
       FROM sons_valeurs v WHERE v.categorie_id = ? ORDER BY v.position, v.id`,
  );
  return cats.map((c) => ({ id: c.id, nom: c.nom, valeurs: vals.all(c.id) as ValeurAdmin[] }));
}

function categorieExiste(db: Db, id: number): void {
  if (!db.prepare('SELECT 1 FROM sons_categories WHERE id = ?').get(id)) throw introuvable();
}
function valeurExiste(db: Db, id: number): void {
  if (!db.prepare('SELECT 1 FROM sons_valeurs WHERE id = ?').get(id)) throw introuvable();
}

export function compteValeur(db: Db, valeurId: number): CompteValeur {
  valeurExiste(db, valeurId);
  const r = db.prepare('SELECT COUNT(DISTINCT son_id) AS n FROM sons_tags WHERE valeur_id = ?').get(valeurId) as { n: number };
  return { sons: r.n };
}

export function compteCategorie(db: Db, categorieId: number): CompteCategorie {
  categorieExiste(db, categorieId);
  const s = db
    .prepare(
      `SELECT COUNT(DISTINCT t.son_id) AS n FROM sons_tags t JOIN sons_valeurs v ON v.id = t.valeur_id WHERE v.categorie_id = ?`,
    )
    .get(categorieId) as { n: number };
  const v = db.prepare('SELECT COUNT(*) AS n FROM sons_valeurs WHERE categorie_id = ?').get(categorieId) as { n: number };
  return { sons: s.n, valeurs: v.n };
}

function prochainePosition(db: Db, sql: string, ...params: number[]): number {
  const r = db.prepare(sql).get(...params) as { p: number };
  return r.p + 1;
}

export function ajouterCategorie(db: Db, compteId: number, nom: unknown): { id: number; nom: string } {
  const n = nomValide(nom);
  return ecrire(db, compteId, () => {
    if (db.prepare('SELECT 1 FROM sons_categories WHERE nom = ? COLLATE NOCASE').get(n)) throw nomPris();
    const position = prochainePosition(db, 'SELECT COALESCE(MAX(position), 0) AS p FROM sons_categories');
    const id = Number(db.prepare('INSERT INTO sons_categories (nom, position) VALUES (?, ?)').run(n, position).lastInsertRowid);
    return { id, nom: n };
  });
}

export function renommerCategorie(db: Db, compteId: number, id: number, nom: unknown): { id: number; nom: string } {
  const n = nomValide(nom);
  return ecrire(db, compteId, () => {
    categorieExiste(db, id);
    if (db.prepare('SELECT 1 FROM sons_categories WHERE nom = ? COLLATE NOCASE AND id <> ?').get(n, id)) throw nomPris();
    db.prepare('UPDATE sons_categories SET nom = ? WHERE id = ?').run(n, id);
    return { id, nom: n };
  });
}

export function ajouterValeur(db: Db, compteId: number, categorieId: number, nom: unknown): { id: number; nom: string } {
  const n = nomValide(nom);
  return ecrire(db, compteId, () => {
    categorieExiste(db, categorieId);
    if (db.prepare('SELECT 1 FROM sons_valeurs WHERE categorie_id = ? AND nom = ? COLLATE NOCASE').get(categorieId, n)) throw nomPris();
    const position = prochainePosition(db, 'SELECT COALESCE(MAX(position), 0) AS p FROM sons_valeurs WHERE categorie_id = ?', categorieId);
    const id = Number(
      db.prepare('INSERT INTO sons_valeurs (categorie_id, nom, position) VALUES (?, ?, ?)').run(categorieId, n, position).lastInsertRowid,
    );
    return { id, nom: n };
  });
}

export function renommerValeur(db: Db, compteId: number, id: number, nom: unknown): { id: number; nom: string } {
  const n = nomValide(nom);
  return ecrire(db, compteId, () => {
    const v = db.prepare('SELECT categorie_id FROM sons_valeurs WHERE id = ?').get(id) as { categorie_id: number } | undefined;
    if (!v) throw introuvable();
    if (db.prepare('SELECT 1 FROM sons_valeurs WHERE categorie_id = ? AND nom = ? COLLATE NOCASE AND id <> ?').get(v.categorie_id, n, id)) {
      throw nomPris();
    }
    db.prepare('UPDATE sons_valeurs SET nom = ? WHERE id = ?').run(n, id);
    return { id, nom: n };
  });
}

/** Removes a value and its `sons_tags` rows, if its count is still the one the window showed. */
export function retirerValeur(db: Db, compteId: number, id: number, compteAttendu: number): void {
  ecrire(db, compteId, () => {
    const { sons } = compteValeur(db, id);
    if (sons !== compteAttendu) throw new ErreurCompteChange(sons);
    db.prepare('DELETE FROM sons_tags WHERE valeur_id = ?').run(id);
    db.prepare('DELETE FROM sons_valeurs WHERE id = ?').run(id);
  });
}

/** Removes a category, its values and their `sons_tags` rows, if its sound count is still the one shown. */
export function retirerCategorie(db: Db, compteId: number, id: number, compteAttendu: number): void {
  ecrire(db, compteId, () => {
    const { sons } = compteCategorie(db, id);
    if (sons !== compteAttendu) throw new ErreurCompteChange(sons);
    db.prepare('DELETE FROM sons_tags WHERE valeur_id IN (SELECT id FROM sons_valeurs WHERE categorie_id = ?)').run(id);
    db.prepare('DELETE FROM sons_valeurs WHERE categorie_id = ?').run(id);
    db.prepare('DELETE FROM sons_categories WHERE id = ?').run(id);
  });
}
