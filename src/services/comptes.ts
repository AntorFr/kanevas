import type { Db } from '../db/db.js';
import { ErreurService, invalide } from './erreurs.js';
import { exigerMJ } from './droits.js';
import { exigerAdmin, exigerAdminDeSysteme, exigerUnivers } from './instance.js';
import type { Acteur, Compte } from './types.js';
import { SESSION_MAX_AGE_S } from './session.js';
import { ecrire } from './historique.js';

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

/** Which rule refused a sign-in (AD-connexion-4): two accounts claim the identity, or the email differs. */
export type RegleConflitCompte = 'deux_comptes' | 'email_different';

/**
 * Conflict of `assurerCompteOidc`: `detail` is `compte_en_conflit`. Carries the rule and the ids of the accounts
 * involved so the caller can log them; the message and fields never hold an email or a name.
 */
export class ErreurCompteEnConflit extends ErreurService {
  constructor(
    readonly regle: RegleConflitCompte | 'concurrence',
    readonly comptes: number[],
  ) {
    super('conflit', 'Connexion impossible : le compte est en conflit.', 'compte_en_conflit');
    this.name = 'ErreurCompteEnConflit';
  }
}

const normaliserEmail = (e: string | null | undefined): string | null => {
  const v = (e ?? '').trim().toLowerCase();
  return v === '' ? null : v;
};

/**
 * Finds or creates the account of an OIDC sign-in, by email then by name, never merging two accounts (AD-connexion-4).
 * The only write of `comptes.email`. `public`: the name is the email; `principal`: the name given, else the email.
 */
export function assurerCompteOidc(
  db: Db,
  p: { fournisseur: 'principal' | 'public'; nom: string | null; email: string | null },
): Compte {
  const email = normaliserEmail(p.email);
  let nom: string;
  if (p.fournisseur === 'public') {
    if (!email) throw invalide("L'adresse email est absente.");
    nom = email;
  } else {
    nom = (p.nom ?? '').trim() || email || '';
    if (!nom) throw invalide("L'identifiant est vide.");
  }
  try {
    return ecrire(db, null, () => {
      const a = email
        ? (db.prepare('SELECT * FROM comptes WHERE email = ?').get(email) as CompteRow | undefined)
        : undefined;
      const b = db.prepare('SELECT * FROM comptes WHERE username = ?').get(nom) as
        | (CompteRow & { email: string | null })
        | undefined;
      if (a && b && a.id !== b.id) throw new ErreurCompteEnConflit('deux_comptes', [a.id, b.id]);
      if (a) return versCompte(a);
      if (b) {
        if (email && b.email !== email) {
          if (b.email !== null && p.fournisseur === 'public') throw new ErreurCompteEnConflit('email_different', [b.id]);
          db.prepare('UPDATE comptes SET email = ? WHERE id = ?').run(email, b.id);
        }
        return versCompte(b);
      }
      const r = db
        .prepare('INSERT INTO comptes (username, email, cree_le) VALUES (?, ?, ?)')
        .run(nom, email, new Date().toISOString());
      return lireCompte(db, Number(r.lastInsertRowid))!;
    });
  } catch (e) {
    if ((e as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') throw new ErreurCompteEnConflit('concurrence', []);
    throw e;
  }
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

/**
 * Whether the account is still the instance admin, for a token of level `administrateur` (AD-sons-admin-1): the stamp
 * `comptes.admin_vu_le` of its last sign-in is not null and younger than a session's life. The only reader of that column;
 * a session route reads the cookie's groups instead, never this.
 */
export function estAdministrateurJeton(db: Db, compteId: number, maintenant: Date): boolean {
  const row = db.prepare('SELECT admin_vu_le FROM comptes WHERE id = ?').get(compteId) as
    | { admin_vu_le: string | null }
    | undefined;
  if (!row?.admin_vu_le) return false;
  const vu = Date.parse(row.admin_vu_le);
  return Number.isFinite(vu) && maintenant.getTime() - vu < SESSION_MAX_AGE_S * 1000;
}

/** Writes the stamp at a sign-in: the time when the groups held the admin group, else null (AD-sons-admin-1). */
export function poserEstampilleAdmin(db: Db, compteId: number, estAdmin: boolean, maintenant: Date): void {
  ecrire(db, compteId, () =>
    db.prepare('UPDATE comptes SET admin_vu_le = ? WHERE id = ?').run(estAdmin ? maintenant.toISOString() : null, compteId));
}

/** Whether the base carries the admin stamp (migration 0063): the stub seed of the administrator token waits for it. */
export function estampilleAdminPosable(db: Db): boolean {
  return (db.prepare('PRAGMA table_info(comptes)').all() as { name: string }[]).some((c) => c.name === 'admin_vu_le');
}
