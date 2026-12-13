import type { Db } from '../db/db.js';
import { attachmentsDir } from '../config/env.js';
import { ErreurService, introuvable } from './erreurs.js';
import { ecrire } from './historique.js';
import { supprimerFichier } from './stockage.js';

/**
 * The administrator's part of the sound library (AD-sons-admin-1, AD-sons-6): the generic tags (categories and
 * values) and the purge of orphan sounds and unused files. No role guard here: the instance door checks the
 * administrator (AD-86) and alone calls it.
 * Tag edits never touch the sounds, only their `sons_tags` rows when a value or a category goes; only the purge
 * deletes sounds, files and their rows, by named identifiers.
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

// ---------------------------------------------------------------------------------------------------------------
// The purge (AD-sons-admin-1, AD-sons-6): orphan sounds and unused files, listed by pages and erased by named ids.
// ---------------------------------------------------------------------------------------------------------------

export const PAGE_PURGE = 100;
export const MAX_IDS_PURGE = 100;

export interface LignePurgeSon {
  id: string; // `son:<id>`
  genre: 'son';
  nom: string;
  type: string;
  prive: boolean;
  /** Bytes freed by erasing it: 0 when a sound that stays refers to the same file. */
  libere: number;
  partage: boolean;
  /** How many `sections_sons` entries carry it. */
  sections: number;
}
export interface LignePurgeOctets {
  id: string; // `octets:<id>`
  genre: 'octets';
  libere: number;
}
export type LignePurge = LignePurgeSon | LignePurgeOctets;

export interface PagePurge {
  lignes: LignePurge[];
  /** The cursor of the next page, null on the last one: the rest is never counted. */
  suivant: string | null;
}

export interface ResultatPurge {
  effaces: string[];
  absents: string[];
  echecs: string[];
}

const FORME_ID = /^(son|octets):([1-9][0-9]{0,14})$/;

function idPurge(brut: unknown): { genre: 'son' | 'octets'; n: number } | null {
  const m = typeof brut === 'string' ? FORME_ID.exec(brut) : null;
  return m ? { genre: m[1] as 'son' | 'octets', n: Number(m[2]) } : null;
}

function curseurInvalide(): ErreurService {
  return new ErreurService('invalide', 'Curseur inconnu.', 'curseur_invalide', 'apres');
}

/** One page of the purge list: orphan sounds by id, then unused files by id. `apres` is the last id of the page before. */
export function listerPurge(db: Db, apres?: string | null): PagePurge {
  let genreDepart: 'son' | 'octets' = 'son';
  let depart = 0;
  if (apres !== undefined && apres !== null && apres !== '') {
    const c = idPurge(apres);
    if (!c) throw curseurInvalide();
    genreDepart = c.genre;
    depart = c.n;
  }
  const lignes: LignePurge[] = [];
  if (genreDepart === 'son') {
    const sons = db
      .prepare(
        `SELECT s.id, s.nom, s.type, s.prive, o.taille,
                EXISTS (SELECT 1 FROM sons a WHERE a.octets_id = s.octets_id AND a.id <> s.id
                          AND EXISTS (SELECT 1 FROM sons_bibliotheques b WHERE b.son_id = a.id)) AS partage,
                (SELECT COUNT(*) FROM sections_sons x WHERE x.son_id = s.id) AS sections
           FROM sons s JOIN sons_octets o ON o.id = s.octets_id
          WHERE s.id > ? AND NOT EXISTS (SELECT 1 FROM sons_bibliotheques b WHERE b.son_id = s.id)
          ORDER BY s.id LIMIT ?`,
      )
      .all(depart, PAGE_PURGE + 1) as {
      id: number;
      nom: string;
      type: string;
      prive: number;
      taille: number;
      partage: number;
      sections: number;
    }[];
    for (const s of sons) {
      lignes.push({
        id: `son:${s.id}`,
        genre: 'son',
        nom: s.nom,
        type: s.type,
        prive: s.prive === 1,
        libere: s.partage ? 0 : s.taille,
        partage: s.partage === 1,
        sections: s.sections,
      });
    }
  }
  if (lignes.length <= PAGE_PURGE) {
    const apresOctets = genreDepart === 'octets' ? depart : 0;
    const octets = db
      .prepare(
        `SELECT o.id, o.taille FROM sons_octets o
          WHERE o.id > ? AND NOT EXISTS (SELECT 1 FROM sons s WHERE s.octets_id = o.id)
          ORDER BY o.id LIMIT ?`,
      )
      .all(apresOctets, PAGE_PURGE + 1 - lignes.length) as { id: number; taille: number }[];
    for (const o of octets) lignes.push({ id: `octets:${o.id}`, genre: 'octets', libere: o.taille });
  }
  if (lignes.length > PAGE_PURGE) {
    lignes.length = PAGE_PURGE;
    return { lignes, suivant: lignes[PAGE_PURGE - 1]!.id };
  }
  return { lignes, suivant: null };
}

/** The whole request is checked before the first erasure: `{ ids }` and nothing else, 1 to 100 ids of the two forms. */
function idsValides(db: Db, entree: unknown): string[] {
  const refus = (detail: string, message: string) => new ErreurService('invalide', message, detail, 'ids');
  if (typeof entree !== 'object' || entree === null || Array.isArray(entree)) throw refus('purge_invalide', 'Requête de purge inconnue.');
  const cles = Object.keys(entree);
  if (cles.length !== 1 || cles[0] !== 'ids') throw refus('purge_invalide', 'Seule la liste des identifiants est admise.');
  const ids = (entree as { ids: unknown }).ids;
  if (!Array.isArray(ids) || ids.length < 1) throw refus('ids_vide', 'Aucun identifiant à effacer.');
  if (ids.length > MAX_IDS_PURGE) throw refus('ids_trop_nombreux', `Au plus ${MAX_IDS_PURGE} identifiants à la fois.`);
  for (const id of ids) {
    const c = idPurge(id);
    // An id naming no son and no file is unknown: the whole request is refused, nothing is erased.
    const table = c?.genre === 'son' ? 'sons' : 'sons_octets';
    if (!c || !db.prepare(`SELECT 1 FROM ${table} WHERE id = ?`).get(c.n)) throw refus('id_inconnu', 'Identifiant de purge inconnu.');
  }
  return [...new Set(ids as string[])];
}

/** Erases one id in its own transaction; the file leaves after the commit. `null`: no longer an orphan. */
function effacerUn(db: Db, compteId: number, id: string, racine: string): { disque: string | null } | null {
  const { genre, n } = idPurge(id)!;
  const sortie = ecrire(db, compteId, () => {
    if (genre === 'octets') {
      const o = db.prepare('SELECT disque FROM sons_octets WHERE id = ?').get(n) as { disque: string } | undefined;
      if (!o || db.prepare('SELECT 1 FROM sons WHERE octets_id = ?').get(n)) return null;
      db.prepare('DELETE FROM sons_octets WHERE id = ?').run(n);
      return { disque: o.disque };
    }
    const s = db.prepare('SELECT nom, octets_id FROM sons WHERE id = ?').get(n) as { nom: string; octets_id: number } | undefined;
    if (!s || db.prepare('SELECT 1 FROM sons_bibliotheques WHERE son_id = ?').get(n)) return null;
    db.prepare('UPDATE sections_sons SET son_id = NULL, manquant_nom = ? WHERE son_id = ?').run(s.nom.slice(0, 120), n);
    db.prepare('DELETE FROM sons_tags WHERE son_id = ?').run(n);
    db.prepare('DELETE FROM sons_cles_anciennes WHERE son_id = ?').run(n);
    db.prepare('DELETE FROM sons WHERE id = ?').run(n);
    if (db.prepare('SELECT 1 FROM sons WHERE octets_id = ?').get(s.octets_id)) return { disque: null };
    const o = db.prepare('SELECT disque FROM sons_octets WHERE id = ?').get(s.octets_id) as { disque: string };
    db.prepare('DELETE FROM sons_octets WHERE id = ?').run(s.octets_id);
    return { disque: o.disque };
  });
  if (sortie?.disque) supprimerFichier(sortie.disque, racine);
  return sortie;
}

/** Erases the named orphans, one transaction each, and reports per id: a failure on one never stops the others. */
export function purger(db: Db, compteId: number, entree: unknown, racine: string = attachmentsDir): ResultatPurge {
  const ids = idsValides(db, entree);
  const r: ResultatPurge = { effaces: [], absents: [], echecs: [] };
  for (const id of ids) {
    try {
      (effacerUn(db, compteId, id, racine) ? r.effaces : r.absents).push(id);
    } catch {
      r.echecs.push(id);
    }
  }
  return r;
}
