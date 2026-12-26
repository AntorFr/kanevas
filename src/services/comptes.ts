import type { Db } from '../db/db.js';
import { ErreurService, introuvable, invalide } from './erreurs.js';
import { exigerMJ } from './droits.js';
import { exigerAdmin, exigerAdminDeSysteme, exigerUnivers } from './instance.js';
import type { Acteur, Compte } from './types.js';
import { SESSION_MAX_AGE_S } from './session.js';
import { ecrire } from './historique.js';
import { plierNom } from './nom-plie.js';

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

const lireTous = (db: Db) => db.prepare(`SELECT ${COLONNES} FROM comptes ORDER BY id`).all() as CompteRow[];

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
 * (exactly, else folded, the oldest account first), `mail` at `email`; an unknown value creates an account with that
 * field alone, plus a numbered pseudo when the name is already another account's (AD-connexion-9): a sign-in is never
 * refused for its name. Never writes another account nor another field of a found one. A concurrent insert (unique
 * failure) reads the account again.
 */
export function assurerCompteOidc(db: Db, p: { champ: 'login' | 'mail'; valeur: string }): Compte {
  const valeur = p.champ === 'mail' ? normaliserMail(p.valeur ?? '') : (p.valeur ?? '').trim();
  if (!valeur) throw invalide(p.champ === 'mail' ? "L'adresse email est vide." : "L'identifiant est vide.");
  const colonne = p.champ === 'mail' ? 'email' : 'username';
  const lire = () => {
    const exact = db.prepare(`SELECT ${COLONNES} FROM comptes WHERE ${colonne} = ?`).get(valeur) as CompteRow | undefined;
    if (exact || p.champ === 'mail') return exact;
    const plie = plierNom(valeur);
    return lireTous(db).find((c) => c.username != null && plierNom(c.username) === plie);
  };
  try {
    return ecrire(db, null, () => {
      const trouve = lire();
      if (trouve) return versCompte(trouve);
      const pris = nomsDesAutres(db, null);
      // `pseudo` is written only when a number is needed: a schema older than the identities has no such column.
      const pseudo = pris.has(plierNom(valeur)) ? pseudoNumerote(valeur, pris) : null;
      const r = db
        .prepare(`INSERT INTO comptes (${colonne}, cree_le${pseudo ? ', pseudo' : ''}) VALUES (?, ?${pseudo ? ', ?' : ''})`)
        .run(valeur, new Date().toISOString(), ...(pseudo ? [pseudo] : []));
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

const REFUS_PSEUDO = 'Ce pseudo doit faire de 1 à 40 caractères.';
const REFUS_LOGIN = 'Cet identifiant n’est pas valide.';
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
 * only must not be another account's mail. Refusals carry `champ`. `admin_vu_le` is never touched.
 */
export function modifierCompte(
  db: Db,
  compteId: number,
  p: { pseudo?: string | null; login?: string | null; mail?: string | null },
): Compte {
  const pseudo = lireChamp(p.pseudo, 'pseudo');
  const login = lireChamp(p.login, 'login');
  const saisi = lireChamp(p.mail, 'mail');
  const mail = typeof saisi === 'string' ? saisi.toLowerCase() : saisi;
  try {
    return ecrire(db, compteId, () => {
      const actuel = db.prepare(`SELECT ${COLONNES} FROM comptes WHERE id = ?`).get(compteId) as CompteRow | undefined;
      if (!actuel) throw introuvable();
      const apres = {
        pseudo: pseudo === undefined ? (actuel.pseudo ?? null) : pseudo,
        username: login === undefined ? actuel.username : login,
        email: mail === undefined ? (actuel.email ?? null) : mail,
      };
      const pseudoNeuf = apres.pseudo !== null && apres.pseudo !== actuel.pseudo ? apres.pseudo : null;
      const loginNeuf = apres.username !== null && apres.username !== actuel.username ? apres.username : null;
      const mailNeuf = apres.email !== null && apres.email !== actuel.email ? apres.email : null;

      if (pseudoNeuf !== null && (Array.from(pseudoNeuf).length > PSEUDO_MAX || !plierNom(pseudoNeuf)))
        throw malForme('pseudo', REFUS_PSEUDO);
      if (loginNeuf !== null && (loginNeuf.length > 80 || /\s/.test(loginNeuf) || !plierNom(loginNeuf)))
        throw malForme('login', REFUS_LOGIN);
      if (mailNeuf !== null) {
        const i = mailNeuf.indexOf('@');
        if (mailNeuf.length > 254 || /\s/.test(mailNeuf) || i < 1 || i !== mailNeuf.lastIndexOf('@') || i === mailNeuf.length - 1)
          throw malForme('mail', 'Cette adresse email n’est pas valide.');
      }
      if (apres.username === null && apres.email === null)
        throw new ErreurService('invalide', REFUS_AUCUN, undefined, login === null ? 'login' : 'mail');

      const autres = nomsDesAutres(db, compteId);
      if (loginNeuf !== null && autres.has(plierNom(loginNeuf))) throw dejaPris('login');
      if (pseudoNeuf !== null && autres.has(plierNom(pseudoNeuf))) throw dejaPris('pseudo');
      if (mailNeuf !== null && db.prepare('SELECT id FROM comptes WHERE email = ? AND id <> ?').get(mailNeuf, compteId))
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
