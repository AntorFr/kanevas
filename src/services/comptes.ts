import type { Db } from '../db/db.js';
import { ErreurService, introuvable, invalide } from './erreurs.js';
import { exigerMJ } from './droits.js';
import { exigerAdmin, exigerAdminDeSysteme, exigerUnivers, type ActeurInstance } from './instance.js';
import type { Acteur, Compte } from './types.js';
import { SESSION_MAX_AGE_S } from './session.js';
import { ecrire } from './historique.js';
import { plierNom } from './nom-plie.js';

interface CompteRow {
  id: number;
  username: string | null;
  // Absent on a base read before migration 0074 (a test that serves an old schema).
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
export function assurerCompte(db: Db, username: string, maintenant: Date = new Date()): Compte {
  return assurerCompteOidc(db, { champ: 'login', valeur: username }, maintenant);
}

const normaliserMail = (v: string): string => v.trim().toLowerCase();

const estUnique = (e: unknown) => (e as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE';

const lireTous = (db: Db) => db.prepare(`SELECT ${COLONNES} FROM comptes ORDER BY id`).all() as CompteRow[];

// `cles_connexion` (AD-connexion-10), written here only. A base read before migration 0074 has no such table (a test that
// serves an old schema): nothing is reserved there.

type Champ = 'login' | 'mail';

interface CleRow {
  id: number;
  champ: Champ;
  valeur: string;
  compte_id: number;
}

const RESERVATION_MS = 30 * 24 * 60 * 60 * 1000;

const aLesCles = (db: Db) =>
  db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'cles_connexion'").get() !== undefined;

/** The day a former value was left or last used, the later of the two: its 30 days run from there. */
const DEPART_SQL = 'max(quittee_le, COALESCE(vue_le, quittee_le))';

/** A departure at or before this instant no longer reserves anything. */
const limiteReservation = (maintenant: Date) => new Date(maintenant.getTime() - RESERVATION_MS).toISOString();

/**
 * Releases the values left and last used 30 days ago or more; a current value never goes. Every write transaction that
 * reads reservations calls it first, so that a value is free at the hour; also run at startup and every 24 hours.
 */
export function purgerClesConnexion(db: Db, maintenant: Date): void {
  if (!aLesCles(db)) return;
  db.prepare(`DELETE FROM cles_connexion WHERE quittee_le IS NOT NULL AND ${DEPART_SQL} <= ?`).run(
    limiteReservation(maintenant),
  );
}

/** The former values still reserved, the oldest account first. To be read after `purgerClesConnexion`. */
function clesReservees(db: Db): CleRow[] {
  if (!aLesCles(db)) return [];
  return db
    .prepare('SELECT id, champ, valeur, compte_id FROM cles_connexion WHERE quittee_le IS NOT NULL ORDER BY compte_id, id')
    .all() as CleRow[];
}

export interface CleReservee {
  id: number;
  champ: Champ;
  valeur: string;
  compte: { id: number; nom: string };
  /** Last sign-in by the value; null when none was dated. */
  vueLe: string | null;
  libreLe: string;
}

/**
 * The former values still reserved, the next to be released first, for the instance admin (B-connexion-10). Values out of
 * time are left out whether or not their row is still there; current values are never listed.
 */
export function listerClesReservees(db: Db, acteur: ActeurInstance, maintenant: Date): CleReservee[] {
  exigerAdmin(acteur);
  if (!aLesCles(db)) return [];
  const lignes = db
    .prepare(
      `SELECT k.id, k.champ, k.valeur, k.compte_id AS compteId, k.vue_le AS vueLe, ${DEPART_SQL} AS depart,
          COALESCE(NULLIF(c.nom_affiche, ''), c.username, c.email) AS nom
        FROM cles_connexion k JOIN comptes c ON c.id = k.compte_id
        WHERE k.quittee_le IS NOT NULL AND ${DEPART_SQL} > ?
        ORDER BY depart, k.id`,
    )
    .all(limiteReservation(maintenant)) as (Omit<CleReservee, 'compte' | 'libreLe'> & {
    compteId: number;
    nom: string;
    depart: string;
  })[];
  return lignes.map(({ compteId, nom, depart, ...l }) => ({
    ...l,
    compte: { id: compteId, nom },
    libreLe: new Date(Date.parse(depart) + RESERVATION_MS).toISOString(),
  }));
}

/**
 * Releases one reserved value at once (AD-connexion-10): its row goes, the account is untouched. A current value, a value
 * already free and an unknown id are the same `introuvable`, and then nothing is deleted.
 */
export function libererCle(db: Db, acteur: ActeurInstance, id: number, maintenant: Date): void {
  exigerAdmin(acteur);
  if (!aLesCles(db)) throw introuvable();
  ecrire(db, acteur.compteId, () => {
    const r = db
      .prepare(`DELETE FROM cles_connexion WHERE id = ? AND quittee_le IS NOT NULL AND ${DEPART_SQL} > ?`)
      .run(id, limiteReservation(maintenant));
    if (r.changes === 0) throw introuvable();
  });
}

/** A sign-in by the account's own field: its row is written or renewed, with the account's spelling. */
function noterConnexion(db: Db, champ: Champ, valeur: string, compteId: number, maintenant: Date): void {
  if (!aLesCles(db)) return;
  db.prepare(
    `INSERT INTO cles_connexion (champ, valeur, compte_id, vue_le) VALUES (?, ?, ?, ?)
     ON CONFLICT (champ, valeur) DO UPDATE SET compte_id = excluded.compte_id, vue_le = excluded.vue_le, quittee_le = NULL`,
  ).run(champ, valeur, compteId, maintenant.toISOString());
}

/**
 * A field changed: the value it leaves is left from now on, the one it takes back is current again. A login that only
 * changes case is the same login (AD-connexion-9): nothing is left, and its row takes the new spelling, so that the day it
 * is left is the one dated. A mail is already lowercase. An account thus has one row at most per folded login.
 */
function suivreValeur(
  db: Db,
  champ: Champ,
  compteId: number,
  avant: string | null,
  apres: string | null,
  maintenant: Date,
): void {
  if (avant === apres || !aLesCles(db)) return;
  const forme = (v: string) => (champ === 'login' ? plierNom(v) : v);
  const miennes = db
    .prepare('SELECT id, valeur FROM cles_connexion WHERE champ = ? AND compte_id = ?')
    .all(champ, compteId) as Pick<CleRow, 'id' | 'valeur'>[];
  const ligne = (v: string | null) => (v === null ? undefined : miennes.find((c) => forme(c.valeur) === forme(v)));
  const quittee = ligne(avant);
  const reprise = ligne(apres);
  if (quittee && quittee.id !== reprise?.id)
    db.prepare('UPDATE cles_connexion SET quittee_le = ? WHERE id = ?').run(maintenant.toISOString(), quittee.id);
  if (reprise) db.prepare('UPDATE cles_connexion SET valeur = ?, quittee_le = NULL WHERE id = ?').run(apres, reprise.id);
}

/** Every folded text that designates an account other than `sauf`: its login, pseudo and mail (AD-connexion-9). */
function nomsDesAutres(db: Db, sauf: number | null): Set<string> {
  return new Set(
    lireTous(db)
      .filter((c) => c.id !== sauf)
      .flatMap((c) => [c.username, c.pseudo, c.email])
      .filter((v): v is string => v != null)
      .map(plierNom),
  );
}

const PSEUDO_MAX = 40;

/** Line breaks and control characters: a name holds on one line (AD-connexion-4). */
const HORS_LIGNE = /[\p{Cc}\p{Zl}\p{Zp}]/u;

/** `<name> (2)`, or the first free number from 2, the name cut so that the whole holds in a pseudo. */
function pseudoNumerote(nom: string, pris: Set<string>): string {
  const lettres = Array.from(nom);
  for (let n = 2; ; n++) {
    const suffixe = ` (${n})`;
    const pseudo = lettres.slice(0, PSEUDO_MAX - suffixe.length).join('').trimEnd() + suffixe;
    if (!pris.has(plierNom(pseudo))) return pseudo;
  }
}

/**
 * Finds or creates the account of a sign-in by its provider's key only (AD-connexion-3): `login` looks at `username`
 * exactly, then at the reserved logins exactly, then at `username` folded, then at the reserved logins folded (the oldest
 * account first); `mail` at `email`, then at the reserved mails. The row of the value that opened the account is written or
 * renewed (AD-connexion-10); signing in by a former value does not put it back. An unknown value creates an account with
 * that field alone, plus a numbered pseudo when the name is already another account's or reserved for one
 * (AD-connexion-9): a sign-in is never refused for its name. Never writes another account nor another field of a found
 * one. A concurrent insert (unique failure) reads the account again.
 */
export function assurerCompteOidc(db: Db, p: { champ: Champ; valeur: string }, maintenant: Date = new Date()): Compte {
  const valeur = p.champ === 'mail' ? normaliserMail(p.valeur ?? '') : (p.valeur ?? '').trim();
  if (!valeur) throw invalide(p.champ === 'mail' ? "L'adresse email est vide." : "L'identifiant est vide.");
  const colonne = p.champ === 'mail' ? 'email' : 'username';

  /** The account the value opens, its row noted; undefined when no account has it, field or reservation. */
  const trouver = (): Compte | undefined => {
    const parChamp = (c: CompteRow) => {
      noterConnexion(db, p.champ, (p.champ === 'mail' ? c.email : c.username)!, c.id, maintenant);
      return versCompte(c);
    };
    const parReservation = (cle: CleRow) => {
      db.prepare('UPDATE cles_connexion SET vue_le = ? WHERE id = ?').run(maintenant.toISOString(), cle.id);
      return lireCompte(db, cle.compte_id)!;
    };
    const exact = db.prepare(`SELECT ${COLONNES} FROM comptes WHERE ${colonne} = ?`).get(valeur) as CompteRow | undefined;
    if (exact) return parChamp(exact);
    const reservees = clesReservees(db).filter((c) => c.champ === p.champ);
    const reservee = reservees.find((c) => c.valeur === valeur);
    if (reservee) return parReservation(reservee);
    if (p.champ === 'mail') return undefined;
    const plie = plierNom(valeur);
    const approche = lireTous(db).find((c) => c.username != null && plierNom(c.username) === plie);
    if (approche) return parChamp(approche);
    const ancienne = reservees.find((c) => plierNom(c.valeur) === plie);
    return ancienne && parReservation(ancienne);
  };

  const jouer = () =>
    ecrire(db, null, () => {
      purgerClesConnexion(db, maintenant);
      const trouve = trouver();
      if (trouve) return trouve;
      const pris = nomsDesAutres(db, null);
      for (const c of clesReservees(db)) pris.add(plierNom(c.valeur));
      // `pseudo` is written only when a number is needed: a schema older than the identities has no such column.
      const pseudo = pris.has(plierNom(valeur))
        ? pseudoNumerote(valeur.replace(new RegExp(HORS_LIGNE, 'gu'), ''), pris)
        : null;
      const r = db
        .prepare(`INSERT INTO comptes (${colonne}, cree_le${pseudo ? ', pseudo' : ''}) VALUES (?, ?${pseudo ? ', ?' : ''})`)
        .run(valeur, maintenant.toISOString(), ...(pseudo ? [pseudo] : []));
      const id = Number(r.lastInsertRowid);
      noterConnexion(db, p.champ, valeur, id, maintenant);
      return lireCompte(db, id)!;
    });

  try {
    return jouer();
  } catch (e) {
    if (!estUnique(e)) throw e;
    return jouer();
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

const REFUS_PSEUDO = 'Ce pseudo doit faire de 1 à 40 caractères.';
const REFUS_PSEUDO_LIGNE = 'Ce pseudo doit tenir sur une ligne, sans caractère de contrôle.';
const REFUS_LOGIN = 'Cet identifiant n’est pas valide.';
const REFUS_MAIL = 'Cette adresse email n’est pas valide.';
const PRIS = {
  pseudo: 'Ce pseudo est déjà pris.',
  login: 'Cet identifiant est déjà pris.',
  mail: 'Cette adresse email est déjà prise.',
};
const REFUS_NOM_AFFICHE = 'Sans pseudo, votre nom affiché serait celui d’un autre compte : choisissez un pseudo.';

const dejaPris = (champ: keyof typeof PRIS, message = PRIS[champ]) =>
  new ErreurService('conflit', message, 'deja_pris', champ);
const malForme = (champ: keyof typeof PRIS, message: string) =>
  new ErreurService('invalide', message, undefined, champ);

/**
 * Writes the pseudo, login and mail of an account (AD-connexion-4), the only writer besides the sign-in's creation.
 * A field absent is untouched, and a field whose value does not change is never refused. A new login or pseudo must not
 * designate another account, nor the displayed name of an account left without a pseudo (AD-connexion-9); a new mail
 * only must not be another account's mail. A value reserved for another account is refused with the same words, and the
 * login or mail left is marked so in `cles_connexion` (AD-connexion-10). A new name holds on one line (AD-connexion-4).
 * Refusals carry `champ`. `admin_vu_le` is never touched.
 */
export function modifierCompte(
  db: Db,
  compteId: number,
  p: { pseudo?: string | null; login?: string | null; mail?: string | null },
  maintenant: Date = new Date(),
): Compte {
  const pseudo = lireChamp(p.pseudo, 'pseudo');
  const login = lireChamp(p.login, 'login');
  const saisi = lireChamp(p.mail, 'mail');
  const mail = typeof saisi === 'string' ? saisi.toLowerCase() : saisi;
  try {
    return ecrire(db, compteId, () => {
      const actuel = db.prepare(`SELECT ${COLONNES} FROM comptes WHERE id = ?`).get(compteId) as CompteRow | undefined;
      if (!actuel) throw introuvable();
      purgerClesConnexion(db, maintenant);
      const apres = {
        pseudo: pseudo === undefined ? (actuel.pseudo ?? null) : pseudo,
        username: login === undefined ? actuel.username : login,
        email: mail === undefined ? (actuel.email ?? null) : mail,
      };
      const pseudoNeuf = apres.pseudo !== null && apres.pseudo !== actuel.pseudo ? apres.pseudo : null;
      const loginNeuf = apres.username !== null && apres.username !== actuel.username ? apres.username : null;
      const mailNeuf = apres.email !== null && apres.email !== actuel.email ? apres.email : null;

      if (pseudoNeuf !== null && HORS_LIGNE.test(pseudoNeuf)) throw malForme('pseudo', REFUS_PSEUDO_LIGNE);
      if (pseudoNeuf !== null && (Array.from(pseudoNeuf).length > PSEUDO_MAX || !plierNom(pseudoNeuf)))
        throw malForme('pseudo', REFUS_PSEUDO);
      if (loginNeuf !== null && (loginNeuf.length > 80 || /\s/.test(loginNeuf) || HORS_LIGNE.test(loginNeuf) || !plierNom(loginNeuf)))
        throw malForme('login', REFUS_LOGIN);
      if (mailNeuf !== null) {
        const i = mailNeuf.indexOf('@');
        if (mailNeuf.length > 254 || /\s/.test(mailNeuf) || HORS_LIGNE.test(mailNeuf) || i < 1 || i !== mailNeuf.lastIndexOf('@') || i === mailNeuf.length - 1)
          throw malForme('mail', REFUS_MAIL);
      }
      if (apres.username === null && apres.email === null)
        throw new ErreurService('invalide', REFUS_AUCUN, undefined, login === null ? 'login' : 'mail');

      const autres = nomsDesAutres(db, compteId);
      // A former value names nobody: it blocks a writing, never the displayed name checked below.
      const reservees = clesReservees(db).filter((c) => c.compte_id !== compteId);
      const anciennes = new Set(reservees.map((c) => plierNom(c.valeur)));
      const pris = (v: string) => autres.has(plierNom(v)) || anciennes.has(plierNom(v));
      if (loginNeuf !== null && pris(loginNeuf)) throw dejaPris('login');
      if (pseudoNeuf !== null && pris(pseudoNeuf)) throw dejaPris('pseudo');
      if (
        mailNeuf !== null &&
        (db.prepare('SELECT id FROM comptes WHERE email = ? AND id <> ?').get(mailNeuf, compteId) ||
          reservees.some((c) => c.champ === 'mail' && c.valeur === mailNeuf))
      )
        throw dejaPris('mail');
      // Without a pseudo the login, else the mail, is what every screen shows: it must not pass for someone else.
      const nom = apres.pseudo === null ? (apres.username ?? apres.email)! : null;
      if (nom !== null && nom !== actuel.nom_affiche && autres.has(plierNom(nom)))
        throw dejaPris('pseudo', REFUS_NOM_AFFICHE);

      db.prepare('UPDATE comptes SET pseudo = ?, username = ?, email = ? WHERE id = ?').run(
        apres.pseudo,
        apres.username,
        apres.email,
        compteId,
      );
      suivreValeur(db, 'login', compteId, actuel.username, apres.username, maintenant);
      suivreValeur(db, 'mail', compteId, actuel.email ?? null, apres.email, maintenant);
      return lireCompte(db, compteId)!;
    });
  } catch (e) {
    if (estUnique(e)) {
      const message = String((e as Error).message);
      throw dejaPris(message.includes('pseudo') ? 'pseudo' : message.includes('email') ? 'mail' : 'login');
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
