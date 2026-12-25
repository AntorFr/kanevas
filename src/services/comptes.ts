import type { Db } from '../db/db.js';
import { ErreurService, introuvable, invalide } from './erreurs.js';
import { exigerMJ } from './droits.js';
import { exigerAdmin, exigerAdminDeSysteme, exigerUnivers } from './instance.js';
import type { Acteur, Compte } from './types.js';
import { SESSION_MAX_AGE_S } from './session.js';
import { ecrire } from './historique.js';

interface CompteRow {
  id: number;
  username: string | null;
  // Absent on a base read before migration 0069 (a test that serves an old schema).
  email?: string | null;
  pseudo?: string | null;
  nom_affiche?: string;
  cree_le: string;
}

const COLONNES = '*';

const versCompte = (r: CompteRow): Compte => ({
  id: r.id,
  username: r.username,
  email: r.email ?? null,
  pseudo: r.pseudo ?? null,
  nom: r.nom_affiche ?? r.username ?? '',
  creeLe: r.cree_le,
});

/** The login of an account (the principal provider's key); never a role or a group (AD-9). */
export function trouverCompte(db: Db, username: string): Compte | null {
  const row = db.prepare(`SELECT ${COLONNES} FROM comptes WHERE username = ?`).get(username) as
    | CompteRow
    | undefined;
  return row ? versCompte(row) : null;
}

export function lireCompte(db: Db, id: number): Compte | null {
  const row = db.prepare(`SELECT ${COLONNES} FROM comptes WHERE id = ?`).get(id) as CompteRow | undefined;
  return row ? versCompte(row) : null;
}

/** First login creates the account with no access to any universe (B-1); later ones return it. */
export function assurerCompte(db: Db, username: string): Compte {
  return assurerCompteOidc(db, { champ: 'login', valeur: username });
}

const normaliserMail = (v: string): string => v.trim().toLowerCase();

const estUnique = (e: unknown) => (e as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE';

/**
 * Finds or creates the account of a sign-in by its provider's key only (AD-connexion-3): `login` looks at `username`,
 * `mail` at `email`; an unknown value creates an account with that field alone. Never writes another field of a found
 * account. A concurrent insert (unique failure) reads the account again.
 */
export function assurerCompteOidc(db: Db, p: { champ: 'login' | 'mail'; valeur: string }): Compte {
  const valeur = p.champ === 'mail' ? normaliserMail(p.valeur ?? '') : (p.valeur ?? '').trim();
  if (!valeur) throw invalide(p.champ === 'mail' ? "L'adresse email est vide." : "L'identifiant est vide.");
  const colonne = p.champ === 'mail' ? 'email' : 'username';
  const lire = () =>
    db.prepare(`SELECT ${COLONNES} FROM comptes WHERE ${colonne} = ?`).get(valeur) as CompteRow | undefined;
  try {
    return ecrire(db, null, () => {
      const trouve = lire();
      if (trouve) return versCompte(trouve);
      const r = db
        .prepare(`INSERT INTO comptes (${colonne}, cree_le) VALUES (?, ?)`)
        .run(valeur, new Date().toISOString());
      return lireCompte(db, Number(r.lastInsertRowid))!;
    });
  } catch (e) {
    if (!estUnique(e)) throw e;
    const trouve = lire();
    if (trouve) return versCompte(trouve);
    throw e;
  }
}

const REFUS_AUCUN = 'Gardez au moins un identifiant ou une adresse email.';

/** `undefined` = untouched; blank or null = cleared; otherwise the trimmed text. */
const lireChamp = (v: unknown, nom: string): string | null | undefined => {
  if (v === undefined) return undefined;
  if (v === null) return null;
  if (typeof v !== 'string') throw new ErreurService('invalide', 'Valeur invalide.', undefined, nom);
  const t = v.trim();
  return t === '' ? null : t;
};

/**
 * Writes the pseudo, login and mail of an account (AD-connexion-4), the only writer besides the sign-in's creation.
 * A field absent is untouched. Refusals carry `champ`. `admin_vu_le` is never touched.
 */
export function modifierCompte(
  db: Db,
  compteId: number,
  p: { pseudo?: string | null; login?: string | null; mail?: string | null },
): Compte {
  const pseudo = lireChamp(p.pseudo, 'pseudo');
  const login = lireChamp(p.login, 'login');
  let mail = lireChamp(p.mail, 'mail');
  if (pseudo != null && (pseudo.length < 1 || pseudo.length > 40))
    throw new ErreurService('invalide', 'Ce pseudo doit faire de 1 à 40 caractères.', undefined, 'pseudo');
  if (login != null && (login.length > 80 || /\s/.test(login)))
    throw new ErreurService('invalide', 'Cet identifiant n’est pas valide.', undefined, 'login');
  if (mail != null) {
    mail = mail.toLowerCase();
    const i = mail.indexOf('@');
    if (mail.length > 254 || /\s/.test(mail) || i < 1 || i !== mail.lastIndexOf('@') || i === mail.length - 1)
      throw new ErreurService('invalide', 'Cette adresse email n’est pas valide.', undefined, 'mail');
  }
  try {
    return ecrire(db, compteId, () => {
      const actuel = db.prepare(`SELECT ${COLONNES} FROM comptes WHERE id = ?`).get(compteId) as CompteRow | undefined;
      if (!actuel) throw introuvable();
      const apres = {
        pseudo: pseudo === undefined ? actuel.pseudo : pseudo,
        username: login === undefined ? actuel.username : login,
        email: mail === undefined ? actuel.email : mail,
      };
      if (apres.username === null && apres.email === null)
        throw new ErreurService('invalide', REFUS_AUCUN, undefined, login === null ? 'login' : 'mail');
      if (login != null && login !== actuel.username) {
        // Another account's mail (stored in lowercase) counts as taken too: every add by that mail would become ambiguous.
        const autre = db
          .prepare('SELECT id FROM comptes WHERE (username = ? OR email = ?) AND id <> ?')
          .get(login, login.toLowerCase(), compteId);
        if (autre) throw new ErreurService('conflit', 'Cet identifiant est déjà pris.', 'deja_pris', 'login');
      }
      if (mail != null && mail !== actuel.email) {
        const autre = db.prepare('SELECT id FROM comptes WHERE email = ? AND id <> ?').get(mail, compteId);
        if (autre) throw new ErreurService('conflit', 'Cette adresse email est déjà prise.', 'deja_pris', 'mail');
      }
      db.prepare('UPDATE comptes SET pseudo = ?, username = ?, email = ? WHERE id = ?').run(
        apres.pseudo,
        apres.username,
        apres.email,
        compteId,
      );
      return lireCompte(db, compteId)!;
    });
  } catch (e) {
    if (estUnique(e)) {
      const champ = String((e as Error).message).includes('email') ? 'mail' : 'login';
      throw new ErreurService(
        'conflit',
        champ === 'mail' ? 'Cette adresse email est déjà prise.' : 'Cet identifiant est déjà pris.',
        'deja_pris',
        champ,
      );
    }
    throw e;
  }
}

/** Where a suggestion is read: the target names the guard (AD-suggestion-comptes-1). `{univers}`, `{instance}` (the universe id, admin guard of `ajouterMembreInstance`) and `{systeme}` (admin guard of `ajouterMJSysteme`) are wired. */
export type CibleSuggestion = { univers: number } | { instance: number } | { systeme: number };

const MAX_SUGGESTIONS = 8;

/**
 * Accounts (`{compteId, nom}`) whose login or display name starts with `prefixe` (never the mail, unless it is the display name) (case-insensitive, LIKE wildcards literal), sorted by display name, at
 * most 8, minus the members of the target's universe (the GMs of a system). Blank prefix: `[]` with no read. Same guard
 * as the add of a member (AD-suggestion-comptes-1, -2).
 */
export function suggererComptes(
  db: Db,
  acteur: Acteur & { admin?: boolean },
  cible: CibleSuggestion,
  prefixe: string,
): { compteId: number; nom: string }[] {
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
      `SELECT c.id AS compteId, COALESCE(NULLIF(c.nom_affiche, ''), c.username, c.email) AS nom FROM comptes c
        WHERE (c.username LIKE ? ESCAPE '\\' OR c.nom_affiche LIKE ? ESCAPE '\\')
          AND NOT EXISTS (SELECT 1 FROM membres m WHERE m.compte_id = c.id AND m.univers_id = ?)
        ORDER BY COALESCE(NULLIF(c.nom_affiche, ''), c.username, c.email) COLLATE NOCASE, c.id
        LIMIT ?`,
    )
    .all(motif, motif, universId, MAX_SUGGESTIONS) as { compteId: number; nom: string }[];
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
