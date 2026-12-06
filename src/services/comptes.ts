import type { Db } from '../db/db.js';
import { invalide } from './erreurs.js';
import { exigerMJ } from './droits.js';
import { exigerAdmin, exigerAdminDeSysteme, exigerUnivers } from './instance.js';
import type { Acteur, Compte } from './types.js';

interface CompteRow {
  id: number;
  username: string;
  cree_le: string;
}

const versCompte = (r: CompteRow): Compte => ({ id: r.id, username: r.username, creeLe: r.cree_le });

/** The Authelia `preferred_username` is the only identity; never a role or a group (AD-9). */
export function trouverCompte(db: Db, username: string): Compte | null {
  const row = db.prepare('SELECT * FROM comptes WHERE username = ?').get(username) as
    | CompteRow
    | undefined;
  return row ? versCompte(row) : null;
}

export function lireCompte(db: Db, id: number): Compte | null {
  const row = db.prepare('SELECT * FROM comptes WHERE id = ?').get(id) as CompteRow | undefined;
  return row ? versCompte(row) : null;
}

/** First login creates the account with no access to any universe (B-1); later ones return it. */
export function assurerCompte(db: Db, username: string): Compte {
  const nom = username.trim();
  if (!nom) throw invalide("L'identifiant est vide.");
  db.prepare('INSERT OR IGNORE INTO comptes (username, cree_le) VALUES (?, ?)').run(
    nom,
    new Date().toISOString(),
  );
  return trouverCompte(db, nom)!;
}

/** Where a suggestion is read: the target names the guard (AD-suggestion-comptes-1). `{univers}`, `{instance}` (the universe id, admin guard of `ajouterMembreInstance`) and `{systeme}` (admin guard of `ajouterMJSysteme`) are wired. */
export type CibleSuggestion = { univers: number } | { instance: number } | { systeme: number };

const MAX_SUGGESTIONS = 8;

/**
 * Usernames starting with `prefixe` (case-insensitive, LIKE wildcards literal), alphabetical, at
 * most 8, minus the members of the target's universe (the GMs of a system). Blank prefix: `[]` with no read. Same guard
 * as the add of a member (AD-suggestion-comptes-1, -2).
 */
export function suggererComptes(
  db: Db,
  acteur: Acteur & { admin?: boolean },
  cible: CibleSuggestion,
  prefixe: string,
): { username: string }[] {
  let universId: number;
  if ('univers' in cible) {
    universId = cible.univers;
    exigerMJ(db, universId, acteur.compteId);
  } else if ('instance' in cible) {
    universId = cible.instance;
    exigerAdmin({ compteId: acteur.compteId, admin: acteur.admin === true });
    exigerUnivers(db, universId);
  } else {
    // The space of the system holds its GMs as `membres` (AD-152): same exclusion as for a universe.
    universId = exigerAdminDeSysteme(db, { compteId: acteur.compteId, admin: acteur.admin === true }, cible.systeme);
  }
  const debut = prefixe.trim();
  if (!debut) return [];
  const motif = debut.replace(/[\\%_]/g, (c) => `\\${c}`) + '%';
  return db
    .prepare(
      `SELECT c.username FROM comptes c
        WHERE c.username LIKE ? ESCAPE '\\'
          AND NOT EXISTS (SELECT 1 FROM membres m WHERE m.compte_id = c.id AND m.univers_id = ?)
        ORDER BY c.username COLLATE NOCASE, c.username
        LIMIT ?`,
    )
    .all(motif, universId, MAX_SUGGESTIONS) as { username: string }[];
}
