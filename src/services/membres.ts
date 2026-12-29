import { ecrire } from './historique.js';
import { avertirMembreRetire } from './crochets-depart.js';
import type { Db } from '../db/db.js';
import { exigerMJ, exigerRole } from './droits.js';
import { ErreurService, introuvable, invalide } from './erreurs.js';
import { plierNom } from './nom-plie.js';
import type { Membre, Role } from './types.js';

export const RAISON_JAMAIS_CONNECTE = "Ce compte ne s'est jamais connecté.";
export const RAISON_DEJA_MEMBRE = 'Ce compte est déjà membre.';
export const RAISON_DERNIER_MJ = "Impossible : l'univers doit garder au moins un MJ.";

const ROLES: readonly string[] = ['mj', 'joueur'];

function verifierRole(role: string): asserts role is Role {
  if (!ROLES.includes(role)) throw invalide('Rôle inconnu.');
}

function nombreMJ(db: Db, universId: number): number {
  return (
    db
      .prepare("SELECT count(*) AS n FROM membres WHERE univers_id = ? AND role = 'mj'")
      .get(universId) as { n: number }
  ).n;
}

/**
 * The author of a section is a player member (AD-19): when a member leaves or
 * becomes GM, they stop being the author of the sections of this universe.
 */
function effacerAuteur(db: Db, universId: number, compteId: number): void {
  ecrire(db, null, () =>
    db
      .prepare(
        `UPDATE sections SET auteur_id = NULL, auteur_lit = 0, auteur_ecrit = 0
     WHERE auteur_id = ? AND fiche_id IN (SELECT id FROM fiches WHERE univers_id = ?)`,
      )
      .run(compteId, universId),
  );
}

/**
 * The rules of membership (B-3, B-5) without any role guard: the GM functions
 * below and the instance ones (`instance.ts`, AD-86) both call them after their
 * own guard. Never call these from a route.
 */
export function listerMembresNoyau(db: Db, universId: number): Membre[] {
  const rows = db
    .prepare(
      `SELECT m.compte_id, c.username, c.nom_affiche AS nom, m.role FROM membres m
       JOIN comptes c ON c.id = m.compte_id WHERE m.univers_id = ?
       ORDER BY c.nom_affiche COLLATE NOCASE, m.compte_id`,
    )
    .all(universId) as { compte_id: number; username: string | null; nom: string; role: Role }[];
  return rows.map((r) => ({ compteId: r.compte_id, username: r.username, nom: r.nom, role: r.role }));
}

/** The member list is for the GM; a player gets "not found" (E-4). */
export function listerMembres(db: Db, acteurId: number, universId: number): Membre[] {
  if (exigerRole(db, universId, acteurId) !== 'mj') throw introuvable();
  return listerMembresNoyau(db, universId);
}

export const RAISON_PLUSIEURS = 'Plusieurs comptes portent ce nom : saisissez son adresse email.';
export const RAISON_PLUSIEURS_ADRESSE =
  'Plusieurs comptes correspondent à cette adresse : demandez à la personne de choisir un pseudo dans « Mon compte », puis ajoutez-la par ce pseudo.';

/** The account to add: the typed text, or the suggestion picked, `nom` as proposed (AD-connexion-7). */
export type Designation = string | { compteId: number; nom?: unknown };

type CompteTrouve = { id: number; username: string | null; email?: string | null; nom_affiche?: string | null };

/**
 * AD-connexion-7: a picked suggestion, or a typed text compared with every login, mail and displayed name, folded by `plierNom`
 * (AD-connexion-9). A login wins unless another account has the text as login, mail or displayed name; else a mail wins;
 * else a displayed name only one account has. A text naming two accounts adds nobody.
 * A number alone designates nobody: it counts only with the account's current displayed name, exactly.
 */
function trouverCompte(db: Db, designation: Designation): CompteTrouve | undefined {
  // `*`: a schema older than the identities has no `email` nor `nom_affiche` (migration tests seed through this).
  if (typeof designation !== 'string') {
    const compte = db.prepare('SELECT * FROM comptes WHERE id = ?').get(designation.compteId) as CompteTrouve | undefined;
    return compte && designation.nom === (compte.nom_affiche || compte.username || compte.email) ? compte : undefined;
  }
  const plie = plierNom(designation);
  if (!plie) return undefined;
  // Compared here, not in SQL: SQLite's NOCASE folds ASCII only, and « élodie » must meet « Élodie ».
  const comptes = db.prepare('SELECT * FROM comptes').all() as CompteTrouve[];
  const porteurs = (champ: 'username' | 'email' | 'nom_affiche') =>
    comptes.filter((c) => {
      const valeur = c[champ];
      return valeur != null && plierNom(valeur) === plie;
    });
  const parLogin = porteurs('username');
  const parMail = porteurs('email');
  const parNom = porteurs('nom_affiche');
  const plusieurs = () =>
    new ErreurService('invalide', designation.includes('@') ? RAISON_PLUSIEURS_ADRESSE : RAISON_PLUSIEURS);
  const [login] = parLogin;
  if (login) {
    if ([...parLogin, ...parMail, ...parNom].some((c) => c.id !== login.id)) throw plusieurs();
    return login;
  }
  const candidats = parMail.length ? parMail : parNom;
  if (candidats.length > 1) throw plusieurs();
  return candidats[0];
}

/** B-3: add by picked suggestion or by a name of the account (AD-connexion-7), only an account that has logged in once. */
export function ajouterMembreNoyau(
  db: Db,
  universId: number,
  designation: Designation,
  role: Role,
  raisons: { jamaisConnecte: string; dejaMembre: string } = {
    jamaisConnecte: RAISON_JAMAIS_CONNECTE,
    dejaMembre: RAISON_DEJA_MEMBRE,
  },
): Membre {
  verifierRole(role);
  const compte = trouverCompte(db, designation);
  if (!compte) throw new ErreurService('invalide', raisons.jamaisConnecte);
  try {
    db.prepare('INSERT INTO membres (univers_id, compte_id, role) VALUES (?, ?, ?)').run(
      universId,
      compte.id,
      role,
    );
  } catch (e) {
    if ((e as { code?: string }).code === 'SQLITE_CONSTRAINT_PRIMARYKEY') {
      throw new ErreurService('invalide', raisons.dejaMembre);
    }
    throw e;
  }
  return { compteId: compte.id, username: compte.username, nom: compte.nom_affiche ?? compte.username ?? '', role };
}

export function ajouterMembre(
  db: Db,
  acteurId: number,
  universId: number,
  designation: Designation,
  role: Role,
): Membre {
  exigerMJ(db, universId, acteurId);
  return ajouterMembreNoyau(db, universId, designation, role);
}

/** Changes a member's role; demoting the only GM is refused (B-5). */
export function changerRoleNoyau(
  db: Db,
  universId: number,
  compteId: number,
  role: Role,
): Membre {
  verifierRole(role);
  return db.transaction(() => {
    const actuel = db
      .prepare(
        `SELECT m.role, c.* FROM membres m JOIN comptes c ON c.id = m.compte_id
         WHERE m.univers_id = ? AND m.compte_id = ?`,
      )
      .get(universId, compteId) as { role: Role; username: string | null; nom_affiche?: string } | undefined;
    if (!actuel) throw introuvable();
    if (actuel.role === 'mj' && role !== 'mj' && nombreMJ(db, universId) <= 1) {
      throw new ErreurService('invalide', RAISON_DERNIER_MJ);
    }
    db.prepare('UPDATE membres SET role = ? WHERE univers_id = ? AND compte_id = ?').run(
      role,
      universId,
      compteId,
    );
    if (role === 'mj') effacerAuteur(db, universId, compteId);
    return { compteId, username: actuel.username, nom: actuel.nom_affiche ?? actuel.username ?? '', role };
  })();
}

export function changerRole(
  db: Db,
  acteurId: number,
  universId: number,
  compteId: number,
  role: Role,
): Membre {
  exigerMJ(db, universId, acteurId);
  return changerRoleNoyau(db, universId, compteId, role);
}

/** Removes a member; the only GM cannot leave (B-5). Their sections lose their author. */
export function retirerMembreNoyau(db: Db, universId: number, compteId: number): void {
  db.transaction(() => {
    const actuel = db
      .prepare('SELECT role FROM membres WHERE univers_id = ? AND compte_id = ?')
      .get(universId, compteId) as { role: Role } | undefined;
    if (!actuel) throw introuvable();
    if (actuel.role === 'mj' && nombreMJ(db, universId) <= 1) {
      throw new ErreurService('invalide', RAISON_DERNIER_MJ);
    }
    effacerAuteur(db, universId, compteId);
    // Every registered tool hears of the departure, enabled or not (AD-personnages-gerer-4); the core names none.
    avertirMembreRetire(db, universId, compteId);
    db.prepare('DELETE FROM membres WHERE univers_id = ? AND compte_id = ?').run(
      universId,
      compteId,
    );
  })();
}

export function retirerMembre(db: Db, acteurId: number, universId: number, compteId: number): void {
  exigerMJ(db, universId, acteurId);
  retirerMembreNoyau(db, universId, compteId);
}
