import { createHash, randomBytes } from 'node:crypto';

import type { Db } from '../db/db.js';
import { estMJDuSysteme, exigerMJ, lectureSysteme, roleDe } from './droits.js';
import { listerSystemes } from './systemes.js';
import type { Role } from './types.js';
import { ErreurService, introuvable, invalide } from './erreurs.js';
import { applicable, type DeclarationOutil } from '../outils/declaration.js';
import { modulesActifs } from '../outils/registre.js';
import { estAdministrateurJeton } from './comptes.js';

/** Allowed lifetimes in days (AD-103); 30 is the default of the screen. */
export const DUREES_JETON = [7, 30, 90, 365] as const;
const JOUR_MS = 24 * 3600 * 1000;
/** `dernier_usage_le` is written at most once a minute (AD-103). */
const USAGE_MIN_MS = 60 * 1000;

/** What a token reaches in a universe (AD-144). `aucun` is also « not reached ». */
export type NiveauAcces = 'lecture' | 'ecriture' | 'aucun';
export type NiveauPose = Exclude<NiveauAcces, 'aucun'>;
/** The level of « all my universes »: `administrateur` also opens the instance routes, and is `ecriture` everywhere else (AD-sons-admin-1). */
export type NiveauTous = NiveauPose | 'administrateur';

/** One reached universe: with `tous` an exception to the level of `tous`, else a line of the list. */
export interface AccesUnivers {
  universId: number;
  nom: string;
  niveau: NiveauAcces;
}

/** A game system a token reaches (AD-155): its level, and whether the owner still reads the system. */
export interface AccesSysteme {
  id: number;
  nom: string;
  niveau: NiveauPose;
  plusLecteur: boolean;
}

/** The accesses as written by the owner or the admin (a creation or a change). */
export interface AccesEntree {
  tous: boolean;
  /** Required with `tous`, ignored otherwise. */
  niveauTous?: NiveauPose;
  /** With `tous`: the exceptions (`aucun` leaves a universe out); otherwise the list. */
  univers?: { universId: number; niveau: NiveauAcces }[];
}

/** An account acting on a token: `admin` is built by the route from the session, never read from a body. */
export interface ActeurJeton {
  compteId: number;
  admin: boolean;
}

export interface Jeton {
  id: number;
  compteId: number;
  nom: string;
  creeLe: string;
  expireLe: string;
  revoqueLe: string | null;
  revoquePar: number | null;
  dernierUsageLe: string | null;
  tous: boolean;
  niveauTous: NiveauTous | null;
  univers: AccesUnivers[];
  modifieParAdmin: { par: number; le: string } | null;
  /** The tools it writes (K-6). */
  outils: string[];
  /** Whether it reaches the content routes (column `contenu`). */
  contenu: boolean;
  /** The systems it reaches (`jetons_systemes`, AD-155), by name. */
  systemes: AccesSysteme[];
}

/** The token of a request: the guard gives it the universe of the address. */
export interface JetonRequete extends Jeton {
  universId: number;
  /** The level of the request: the token's access and its account's current role (never `aucun` past the guard). */
  niveau: NiveauAcces;
}

/** The token of a request on a system (AD-systemes-api-1): no universe; `niveau` is the effective access (the lesser of the row and the right). */
export interface JetonSysteme extends Jeton {
  systemeId: number;
  niveau: NiveauAcces;
}

export type EtatJeton = 'actif' | 'revoque' | 'expire';

/** A listed token: its state and its owner's name. */
export interface JetonListe extends Jeton {
  etat: EtatJeton;
  proprietaire: string;
  /** For a token of level `administrateur`: whether its account is still the admin (`estAdministrateurJeton`); false otherwise. */
  administrateurActif: boolean;
}

/** A token listed on E-18 (transitional): also says whether its creator is still a GM (B-46, the "Inactif" pill). */
export interface JetonUniversListe extends Omit<Jeton, 'outils'> {
  universId: number;
  createur: string;
  actif: boolean;
  /** Labelled; a key the registry no longer knows keeps its key as label. */
  outils: { cle: string; libelle: string }[];
}

export interface OutilProposable {
  cle: string;
  libelle: string;
  module: string;
  libelleModule: string;
  type: DeclarationOutil['type'];
}

interface JetonRow {
  id: number;
  compte_id: number;
  nom: string;
  cree_le: string;
  expire_le: string;
  revoque_le: string | null;
  revoque_par: number | null;
  dernier_usage_le: string | null;
  tous: number;
  niveau_tous: NiveauTous | null;
  modifie_par_admin_par: number | null;
  modifie_par_admin_le: string | null;
  contenu: number;
}

const universDe = (db: Db, jetonId: number): AccesUnivers[] =>
  (db
    .prepare(
      `SELECT ju.univers_id AS universId, u.nom, ju.niveau FROM jetons_univers ju
         JOIN univers u ON u.id = ju.univers_id WHERE ju.jeton_id = ? ORDER BY u.nom COLLATE NOCASE, u.id`,
    )
    .all(jetonId) as AccesUnivers[]);

const outilsDe = (db: Db, jetonId: number): string[] =>
  (db.prepare('SELECT outil FROM jetons_outils WHERE jeton_id = ? ORDER BY outil').all(jetonId) as { outil: string }[])
    .map((r) => r.outil);

const systemesDe = (db: Db, r: { id: number; compte_id: number }): AccesSysteme[] =>
  (db
    .prepare(
      `SELECT js.systeme_id AS id, s.nom, js.niveau FROM jetons_systemes js
         JOIN systemes_jeu s ON s.id = js.systeme_id WHERE js.jeton_id = ? ORDER BY s.nom COLLATE NOCASE, s.id`,
    )
    .all(r.id) as { id: number; nom: string; niveau: NiveauPose }[])
    .map((x) => ({ ...x, plusLecteur: lectureSysteme(db, r.compte_id, x.id) === null }));

const versJeton = (db: Db, r: JetonRow, systemes?: AccesSysteme[]): Jeton => ({
  id: r.id,
  compteId: r.compte_id,
  nom: r.nom,
  creeLe: r.cree_le,
  expireLe: r.expire_le,
  revoqueLe: r.revoque_le,
  revoquePar: r.revoque_par,
  dernierUsageLe: r.dernier_usage_le,
  tous: r.tous === 1,
  niveauTous: r.niveau_tous,
  univers: universDe(db, r.id),
  modifieParAdmin:
    r.modifie_par_admin_par !== null && r.modifie_par_admin_le !== null
      ? { par: r.modifie_par_admin_par, le: r.modifie_par_admin_le }
      : null,
  outils: outilsDe(db, r.id),
  contenu: r.contenu === 1,
  systemes: systemes ?? systemesDe(db, r),
});

const ligne = (db: Db, id: number): JetonRow | undefined =>
  db.prepare('SELECT * FROM jetons_api WHERE id = ?').get(id) as JetonRow | undefined;

const etatDe = (r: { revoque_le: string | null; expire_le: string }, maintenant: Date): EtatJeton =>
  r.revoque_le !== null ? 'revoque' : r.expire_le <= maintenant.toISOString() ? 'expire' : 'actif';

/** The tools a token may carry: a catalogue, an importation or a script door (`parJeton`) (T-9), in registry order. */
function portables(): { outil: DeclarationOutil; vue: OutilProposable }[] {
  return modulesActifs().flatMap((m) =>
    m.outils.filter((o) => o.catalogue || o.importation || o.parJeton).map((o) => ({
      outil: o, vue: { cle: o.cle, libelle: o.libelle, module: m.nom, libelleModule: m.libelle, type: o.type },
    })));
}

/**
 * The portable tools that apply to the universe, with or without a game system (AD-sans-systeme-1); none for an unknown
 * universe or the space of a system. The caller guards the role.
 */
function proposables(db: Db, universId: number): OutilProposable[] {
  const u = db
    .prepare(`SELECT s.nom, u.espace_systeme_id AS espace FROM univers u LEFT JOIN systemes_jeu s ON s.id = u.systeme_id
      WHERE u.id = ?`)
    .get(universId) as { nom: string | null; espace: number | null } | undefined;
  if (!u || u.espace !== null) return [];
  return portables().filter((p) => applicable(p.outil, u.nom)).map((p) => p.vue);
}

/** The tools a GM can put in a token's scope on E-18 (K-6). GM only. */
export function listerOutilsProposables(db: Db, compteId: number, universId: number): OutilProposable[] {
  exigerMJ(db, universId, compteId);
  return proposables(db, universId);
}

export const empreinteDe = (valeur: string): string =>
  createHash('sha256').update(valeur).digest('hex');

// ---------------------------------------------------------------------------------------------------
// Rules of the accesses (AD-144)

const champ = (message: string, nom: string) => new ErreurService('invalide', message, undefined, nom);

/**
 * The rows to store for the accesses written, or `invalide` (`champ: acces`). With `tous`, a row at the
 * level of `tous` is no exception and is dropped; a list never stores `aucun` (a universe at « — » has
 * no row) and has at least one row. A universe must be one the owner belongs to — except one the token
 * already carries (an account that left a universe keeps its line, E-23).
 */
function normaliser(
  db: Db,
  proprietaire: number,
  acces: unknown,
  dejaPortes: Set<number>,
  administrateurPermis = false,
): { tous: boolean; niveauTous: NiveauTous | null; lignes: { universId: number; niveau: NiveauAcces }[] } {
  const faux = () => champ('Erreur : les accès sont invalides.', 'acces');
  if (typeof acces !== 'object' || acces === null || Array.isArray(acces)) throw faux();
  const a = acces as { tous?: unknown; niveauTous?: unknown; univers?: unknown };
  if (typeof a.tous !== 'boolean') throw faux();
  const niveaux: unknown[] = ['lecture', 'ecriture', 'aucun'];
  const brutes = a.univers === undefined ? [] : a.univers;
  if (!Array.isArray(brutes)) throw faux();
  const vus = new Set<number>();
  const lignes: { universId: number; niveau: NiveauAcces }[] = [];
  for (const b of brutes as { universId?: unknown; niveau?: unknown }[]) {
    if (typeof b !== 'object' || b === null) throw faux();
    if (!Number.isInteger(b.universId) || !niveaux.includes(b.niveau)) throw faux();
    const universId = b.universId as number;
    if (vus.has(universId)) throw faux();
    vus.add(universId);
    if (roleDe(db, universId, proprietaire) === null && !dejaPortes.has(universId)) throw faux();
    lignes.push({ universId, niveau: b.niveau as NiveauAcces });
  }
  if (a.tous) {
    if (a.niveauTous === 'administrateur' && administrateurPermis) {
      return { tous: true, niveauTous: 'administrateur', lignes: lignes.filter((l) => l.niveau !== 'ecriture') };
    }
    if (a.niveauTous !== 'lecture' && a.niveauTous !== 'ecriture') throw faux();
    return { tous: true, niveauTous: a.niveauTous, lignes: lignes.filter((l) => l.niveau !== a.niveauTous) };
  }
  const liste = lignes.filter((l) => l.niveau !== 'aucun');
  if (liste.length === 0) throw faux();
  return { tous: false, niveauTous: null, lignes: liste };
}

function poserLignes(db: Db, jetonId: number, lignes: { universId: number; niveau: NiveauAcces }[]): void {
  db.prepare('DELETE FROM jetons_univers WHERE jeton_id = ?').run(jetonId);
  for (const l of lignes) {
    db.prepare('INSERT INTO jetons_univers (jeton_id, univers_id, niveau) VALUES (?, ?, ?)').run(jetonId, l.universId, l.niveau);
  }
}

/** The level a token has in a universe: its row, else `tous` unless a row says `aucun` (AD-144). */
export function accesDe(db: Db, jetonId: number, universId: number): NiveauAcces {
  const row = db
    .prepare('SELECT niveau FROM jetons_univers WHERE jeton_id = ? AND univers_id = ?')
    .get(jetonId, universId) as { niveau: NiveauAcces } | undefined;
  if (row) return row.niveau;
  const j = db.prepare('SELECT tous, niveau_tous FROM jetons_api WHERE id = ?').get(jetonId) as
    | { tous: number; niveau_tous: NiveauTous | null }
    | undefined;
  if (!j || j.tous !== 1 || !j.niveau_tous) return 'aucun';
  // `administrateur` is `ecriture` on what the account reads, always (AD-sons-admin-1).
  return j.niveau_tous === 'administrateur' ? 'ecriture' : j.niveau_tous;
}

/**
 * What the token may do in the universe right now: its level ∧ the role its account has **now** (AD-144).
 * No role or no access: `aucun`. A player's `ecriture` token keeps the level `ecriture` with `role: 'joueur'`:
 * it writes what a player writes, the services and their rules say which.
 */
export function niveauEffectif(
  db: Db,
  jeton: { id: number; compteId: number },
  universId: number,
): { niveau: NiveauAcces; role: Role | null } {
  const role = roleDe(db, universId, jeton.compteId);
  // A token of level `administrateur` is `ecriture` here, always: the level only opens the instance routes.
  const acces = accesDe(db, jeton.id, universId);
  return { niveau: role === null ? 'aucun' : acces, role };
}

/**
 * What a token reaches on a game system, and the account's right on it **now** (AD-systemes-api-2). The level is the
 * token's row (`aucun` with no row — no « tous » for a system, AD-155); the right is read from `membres` at each call and
 * never stored: `mj` for a GM of the system, `lecteur` for a member of an attached universe, else `null`.
 */
export function niveauSysteme(
  db: Db,
  jeton: { id: number; compteId: number },
  systemeId: number,
): { niveau: NiveauAcces; droit: 'mj' | 'lecteur' | null } {
  const row = db
    .prepare('SELECT niveau FROM jetons_systemes WHERE jeton_id = ? AND systeme_id = ?')
    .get(jeton.id, systemeId) as { niveau: NiveauPose } | undefined;
  const droit = lectureSysteme(db, jeton.compteId, systemeId);
  return { niveau: row?.niveau ?? 'aucun', droit: droit === null ? null : droit.role === 'mj' ? 'mj' : 'lecteur' };
}

/**
 * The rows to store for `systemes` (AD-systemes-api-3), or `invalide` (`champ: systemes`) before any write. A system must
 * be one the owner reads and `ecriture` one it is a GM of — except a row the token already carries, which may be kept or
 * lowered, never raised. A non-empty list needs the content permission.
 */
function normaliserSystemes(
  db: Db,
  proprietaire: number,
  jetonId: number | null,
  brut: unknown,
  contenu: boolean,
): { id: number; niveau: NiveauPose }[] {
  const faux = () => champ('Erreur : les systèmes sont invalides.', 'systemes');
  if (!Array.isArray(brut)) throw faux();
  const portes = new Map<number, NiveauPose>();
  if (jetonId !== null) {
    for (const r of db.prepare('SELECT systeme_id AS id, niveau FROM jetons_systemes WHERE jeton_id = ?').all(jetonId) as { id: number; niveau: NiveauPose }[]) {
      portes.set(r.id, r.niveau);
    }
  }
  const vus = new Set<number>();
  const lignes: { id: number; niveau: NiveauPose }[] = [];
  for (const b of brut as { id?: unknown; niveau?: unknown }[]) {
    if (typeof b !== 'object' || b === null || Array.isArray(b)) throw faux();
    if (!Number.isInteger(b.id) || (b.niveau !== 'lecture' && b.niveau !== 'ecriture')) throw faux();
    const id = b.id as number;
    if (vus.has(id)) throw faux();
    vus.add(id);
    const porte = portes.get(id);
    const lit = lectureSysteme(db, proprietaire, id) !== null;
    if (!lit && porte === undefined) throw faux();
    if (b.niveau === 'ecriture' && !estMJDuSysteme(db, proprietaire, id) && porte !== 'ecriture') throw faux();
    if (!lit && porte === 'lecture' && b.niveau !== 'lecture') throw faux();
    lignes.push({ id, niveau: b.niveau });
  }
  if (lignes.length > 0 && !contenu) throw faux();
  return lignes;
}

function poserSystemes(db: Db, jetonId: number, lignes: { id: number; niveau: NiveauPose }[]): void {
  db.prepare('DELETE FROM jetons_systemes WHERE jeton_id = ?').run(jetonId);
  for (const l of lignes) {
    db.prepare('INSERT INTO jetons_systemes (jeton_id, systeme_id, niveau) VALUES (?, ?, ?)').run(jetonId, l.id, l.niveau);
  }
}

/** The systems an account may put in a token (E-5): the ones it reads, with its right on each. */
export function systemesChoisissables(
  db: Db,
  compteId: number,
): { id: number; nom: string; peutEcrire: boolean; droit: 'mj' | 'lecteur' }[] {
  return listerSystemes(db, compteId).map((s) => ({
    id: s.id,
    nom: s.nom,
    peutEcrire: s.peutEcrire,
    droit: s.peutEcrire ? 'mj' : 'lecteur',
  }));
}

// ---------------------------------------------------------------------------------------------------
// Creation

function verifierSaisie(entree: { nom: unknown; dureeJours: unknown }): { nom: string; duree: number } {
  const nom = typeof entree.nom === 'string' ? entree.nom.trim() : '';
  if (nom.length < 1 || nom.length > 80) throw champ('Erreur : le nom est obligatoire.', 'nom');
  if (!(DUREES_JETON as readonly unknown[]).includes(entree.dureeJours)) {
    throw champ('Erreur : la durée est invalide.', 'duree');
  }
  return { nom, duree: entree.dureeJours as number };
}

type EntreeJeton = {
  nom: unknown; dureeJours: unknown; acces: unknown; outils?: unknown; contenu?: unknown; systemes?: unknown;
};
/**
 * The door a token is created through. Only a **session** whose groups hold the admin group may create a token of level
 * `administrateur` (AD-sons-admin-1): the route builds this from the cookie, never from a body; absent, it is no session.
 */
export interface PorteCreation {
  session: boolean;
  admin: boolean;
}

const niveauInsuffisant = () =>
  new ErreurService('refuse', 'Ce niveau est réservé à l\'administrateur.', 'niveau_insuffisant');

/** Refuses the level `administrateur` unless the door is the admin's session, with « all my universes » and no system. */
function exigerAdministrateurPermis(acces: unknown, systemes: unknown, porte: PorteCreation | undefined): boolean {
  const a = typeof acces === 'object' && acces !== null ? (acces as { tous?: unknown; niveauTous?: unknown }) : {};
  if (a.niveauTous !== 'administrateur') return false;
  const aucunSysteme = systemes === undefined || (Array.isArray(systemes) && systemes.length === 0);
  if (!porte || !porte.session || !porte.admin || a.tous !== true || !aucunSysteme) throw niveauInsuffisant();
  return true;
}

type EntreeJetonUnivers = { nom: unknown; dureeJours: unknown; outils?: unknown };

/**
 * Creates a token for an account (AD-103, AD-144): any member, at the accesses chosen. The value is returned once
 * and never stored: the base keeps its SHA-256 only.
 *
 * Transitional second form `(db, compteId, universId, entree)`: the E-18 route's, which the session task removes —
 * a GM's token on one universe at `ecriture`, optionally with tools.
 */
export function creerJeton(
  db: Db, compteId: number, entree: EntreeJeton, maintenant?: Date, porte?: PorteCreation,
): { jeton: Jeton; valeur: string };
export function creerJeton(
  db: Db, compteId: number, universId: number, entree: EntreeJetonUnivers, maintenant?: Date,
): { jeton: JetonRequete; valeur: string };
export function creerJeton(
  db: Db,
  compteId: number,
  a: number | EntreeJeton,
  b?: EntreeJetonUnivers | Date,
  c?: Date | PorteCreation,
): { jeton: Jeton | JetonRequete; valeur: string } {
  const valeur = `kvs_${randomBytes(32).toString('base64url')}`;
  if (typeof a !== 'number') {
    const { nom, duree } = verifierSaisie(a);
    const administrateur = exigerAdministrateurPermis(a.acces, a.systemes, c as PorteCreation | undefined);
    const acces = normaliser(db, compteId, a.acces, new Set(), administrateur);
    // Compatibility: an absent `contenu` is « content unless tools are asked » (B-jeton-1).
    if (a.contenu !== undefined && typeof a.contenu !== 'boolean') throw champ('Erreur : les permissions sont invalides.', 'permissions');
    const { contenu, outils } = permissionsVoulues(
      db, compteId, acces, a.contenu ?? a.outils === undefined, a.outils === undefined ? [] : a.outils, new Set(),
    );
    const systemes = a.systemes === undefined ? [] : normaliserSystemes(db, compteId, null, a.systemes, contenu);
    return {
      jeton: inserer(db, compteId, nom, duree, valeur, b instanceof Date ? b : new Date(), acces, outils, contenu, systemes),
      valeur,
    };
  }
  const universId = a;
  const entree = b as EntreeJetonUnivers;
  exigerMJ(db, universId, compteId);
  const { nom, duree } = verifierSaisie(entree);
  let outils: string[] = [];
  if (entree.outils !== undefined) {
    const offerts = new Set(proposables(db, universId).map((o) => o.cle));
    const liste = entree.outils;
    if (!Array.isArray(liste) || liste.some((o) => typeof o !== 'string' || !offerts.has(o))) {
      throw new ErreurService('invalide', 'Erreur : un outil ne reçoit pas de catalogue dans cet univers.', undefined, 'outils');
    }
    outils = [...new Set(liste as string[])];
  }
  const jeton = inserer(db, compteId, nom, duree, valeur, (c as Date | undefined) ?? new Date(), listeSur(universId), outils);
  return { jeton: { ...jeton, universId }, valeur };
}

/**
 * The one rule of a token's permissions, shared by the creation and the edit (AD-jeton-permissions-1): at least one of
 * `contenu` / one tool, else `invalide`, `champ: permissions`; each tool offered to the **owner** in a universe the token
 * reaches (`outilsOffrables`), else `invalide`, `champ: outils` — except a tool already carried (`portes`), kept even if
 * no longer offerable.
 */
function permissionsVoulues(
  db: Db,
  proprietaire: number,
  acces: { tous: boolean; niveauTous: NiveauTous | null; lignes: { universId: number; niveau: NiveauAcces }[] },
  contenu: boolean,
  brut: unknown,
  portes: Set<string>,
): { contenu: boolean; outils: string[] } {
  const outils = outilsChoisis(db, proprietaire, acces, brut, portes);
  if (!contenu && outils.length === 0) throw champ('Cochez au moins une permission.', 'permissions');
  return { contenu, outils };
}

function outilsChoisis(
  db: Db,
  compteId: number,
  acces: { tous: boolean; niveauTous: NiveauTous | null; lignes: { universId: number; niveau: NiveauAcces }[] },
  brut: unknown,
  portes: Set<string>,
): string[] {
  const faux = () => champ('Erreur : un outil ne reçoit pas de catalogue dans cet univers.', 'outils');
  if (!Array.isArray(brut) || brut.some((o) => typeof o !== 'string')) throw faux();
  const offerts = new Set(
    outilsOffrables(db, compteId)
      .filter((o) => o.univers.some((u) => {
        const l = acces.lignes.find((x) => x.universId === u);
        return l ? l.niveau !== 'aucun' : acces.tous;
      }))
      .map((o) => o.cle),
  );
  const refuses = new Set((brut as string[]).filter((o) => !offerts.has(o) && !portes.has(o)));
  if (refuses.size > 0) {
    // A key no token may carry has no name to give; the others are named, in registry order (AD-sans-systeme-2).
    const nommes = portables().filter((p) => refuses.has(p.vue.cle));
    if (nommes.length < refuses.size) throw faux();
    throw champ(`Indisponible dans les univers choisis : ${nommes.map((p) => p.vue.libelle).join(', ')}.`, 'outils');
  }
  return [...new Set(brut as string[])];
}

/**
 * A tool an account may offer to a token (E-23, K-6): the ids of the universes where it is available, and what it needs —
 * `null` nothing, `[]` any game system, names one of these systems.
 */
export interface OutilOffrable extends OutilProposable {
  univers: number[];
  demande: string[] | null;
}

/**
 * Every tool a token may carry when the account is a GM of a universe, available there or not; otherwise only those its
 * own tokens carry, revoked and expired ones included, to name them (AD-sans-systeme-2). In registry order.
 */
export function outilsOffrables(db: Db, compteId: number): OutilOffrable[] {
  const mj = db.prepare("SELECT m.univers_id AS id FROM membres m JOIN univers u ON u.id = m.univers_id WHERE m.compte_id = ? AND m.role = 'mj' AND u.espace_systeme_id IS NULL ORDER BY m.univers_id").all(compteId) as { id: number }[];
  const disponibles = mj.map(({ id }) => ({ id, cles: new Set(proposables(db, id).map((o) => o.cle)) }));
  const portes = mj.length > 0 ? null : new Set((db.prepare(
    'SELECT o.outil FROM jetons_outils o JOIN jetons_api j ON j.id = o.jeton_id WHERE j.compte_id = ?',
  ).all(compteId) as { outil: string }[]).map((l) => l.outil));
  return portables().filter((p) => portes === null || portes.has(p.vue.cle)).map(({ outil, vue }) => ({
    ...vue,
    univers: disponibles.filter((u) => u.cles.has(vue.cle)).map((u) => u.id),
    demande: outil.portee === 'tous' ? null : outil.portee === 'avec-systeme' ? [] : outil.portee.noms,
  }));
}

const listeSur = (universId: number) => ({
  tous: false,
  niveauTous: null,
  lignes: [{ universId, niveau: 'ecriture' as NiveauAcces }],
});

/**
 * Stub starting world only (AD-55): a token of a fixed, well-known value, on one universe at `ecriture`.
 * Same insertion as `creerJeton`; the value is the one the tests and the recipe use.
 */
export function creerJetonDeValeur(
  db: Db,
  compteId: number,
  universId: number,
  entree: { nom: string; dureeJours: (typeof DUREES_JETON)[number]; valeur: string },
  maintenant: Date = new Date(),
): Jeton {
  exigerMJ(db, universId, compteId);
  return inserer(db, compteId, entree.nom, entree.dureeJours, entree.valeur, maintenant, listeSur(universId), []);
}

/**
 * Stub starting world only (AD-portes-3): a token of a fixed value of level `administrateur`, « all my universes », with
 * the content permission. The normal creation refuses this level outside the admin's session, so the seed writes the row
 * itself, as `creerJetonDeValeur` does. Idempotent: a token of that value already there is left as it is.
 */
export function creerJetonAdministrateurDeValeur(
  db: Db,
  compteId: number,
  entree: { nom: string; dureeJours: (typeof DUREES_JETON)[number]; valeur: string },
  maintenant: Date = new Date(),
): void {
  if (db.prepare('SELECT 1 FROM jetons_api WHERE empreinte = ?').get(empreinteDe(entree.valeur))) return;
  inserer(db, compteId, entree.nom, entree.dureeJours, entree.valeur, maintenant,
    { tous: true, niveauTous: 'administrateur', lignes: [] }, [], true);
}

function inserer(
  db: Db,
  compteId: number,
  nom: string,
  duree: number,
  valeur: string,
  maintenant: Date,
  acces: { tous: boolean; niveauTous: NiveauTous | null; lignes: { universId: number; niveau: NiveauAcces }[] },
  outils: string[],
  contenu: boolean = outils.length === 0,
  systemes: { id: number; niveau: NiveauPose }[] = [],
): Jeton {
  const creeLe = maintenant.toISOString();
  const expireLe = new Date(maintenant.getTime() + duree * JOUR_MS).toISOString();
  return db.transaction(() => {
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO jetons_api (compte_id, nom, empreinte, cree_le, expire_le, tous, niveau_tous)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(compteId, nom, empreinteDe(valeur), creeLe, expireLe, acces.tous ? 1 : 0, acces.niveauTous);
    poserLignes(db, Number(lastInsertRowid), acces.lignes);
    if (systemes.length > 0) poserSystemes(db, Number(lastInsertRowid), systemes);
    for (const outil of outils) {
      db.prepare('INSERT INTO jetons_outils (jeton_id, outil) VALUES (?, ?)').run(lastInsertRowid, outil);
    }
    // The column defaults to 1: only a token without content says so.
    if (!contenu) db.prepare('UPDATE jetons_api SET contenu = 0 WHERE id = ?').run(lastInsertRowid);
    // A token with no system reads no table of systems (the seed also runs on bases older than 0057).
    return versJeton(db, ligne(db, Number(lastInsertRowid))!, systemes.length === 0 ? [] : undefined);
  })();
}

// ---------------------------------------------------------------------------------------------------
// Change of the accesses, revocation

/** The token an actor may touch: its owner, or the instance admin; anyone else gets « not found ». */
function jetonDe(db: Db, acteur: ActeurJeton, jetonId: number): JetonRow {
  const row = ligne(db, jetonId);
  if (!row || (row.compte_id !== acteur.compteId && acteur.admin !== true)) throw introuvable();
  return row;
}

/**
 * Changes the accesses and/or the permissions of a token (B-94, B-95, B-jeton-2): its owner or the instance admin. The
 * accesses are `acces` (absent keeps them); the permissions are `contenu` and `outils` together (the full set wanted),
 * absent keep them; neither is `invalide`. One transaction. The value, name and expiry are no parameter. The admin marks it
 * « modified by the admin »; the owner saving clears the mark. A revoked or expired token cannot be changed
 * (`conflit`, `jeton_revoque`).
 */
export function modifierAcces(
  db: Db,
  acteur: ActeurJeton,
  jetonId: number,
  acces: unknown,
  maintenant: Date = new Date(),
  permissions: { contenu?: unknown; outils?: unknown } = {},
  systemes?: unknown,
): Jeton {
  return db.transaction(() => {
    const row = jetonDe(db, acteur, jetonId);
    if (etatDe(row, maintenant) !== 'actif') {
      throw new ErreurService('conflit', 'Ce jeton est révoqué.', 'jeton_revoque');
    }
    const veutPermissions = permissions.contenu !== undefined || permissions.outils !== undefined;
    if (acces === undefined && !veutPermissions && systemes === undefined) throw champ('Erreur : les accès sont invalides.', 'acces');
    if (veutPermissions && (typeof permissions.contenu !== 'boolean' || permissions.outils === undefined)) {
      throw champ('Erreur : les permissions sont invalides.', 'permissions');
    }
    const lignesActuelles = universDe(db, row.id);
    const portes = new Set(lignesActuelles.map((u) => u.universId));
    const n = acces === undefined
      ? { tous: row.tous === 1, niveauTous: row.niveau_tous, lignes: lignesActuelles.map(({ universId, niveau }) => ({ universId, niveau })) }
      : normaliser(db, row.compte_id, acces, portes, row.niveau_tous === 'administrateur');
    const perms = veutPermissions
      ? permissionsVoulues(db, row.compte_id, n, permissions.contenu as boolean, permissions.outils, new Set(outilsDe(db, row.id)))
      : null;
    // Validated before any write; a missing key leaves the rows, `[]` removes them all.
    const lignesSystemes = systemes === undefined
      ? null
      : normaliserSystemes(db, row.compte_id, row.id, systemes, perms ? perms.contenu : row.contenu === 1);
    if (acces !== undefined) {
      db.prepare('UPDATE jetons_api SET tous = ?, niveau_tous = ? WHERE id = ?').run(n.tous ? 1 : 0, n.niveauTous, row.id);
      poserLignes(db, row.id, n.lignes);
    }
    if (perms) {
      db.prepare('UPDATE jetons_api SET contenu = ? WHERE id = ?').run(perms.contenu ? 1 : 0, row.id);
      db.prepare('DELETE FROM jetons_outils WHERE jeton_id = ?').run(row.id);
      for (const outil of perms.outils) db.prepare('INSERT INTO jetons_outils (jeton_id, outil) VALUES (?, ?)').run(row.id, outil);
    }
    if (lignesSystemes !== null) poserSystemes(db, row.id, lignesSystemes);
    const parAdmin = acteur.compteId !== row.compte_id;
    db.prepare('UPDATE jetons_api SET modifie_par_admin_par = ?, modifie_par_admin_le = ? WHERE id = ?').run(
      parAdmin ? acteur.compteId : null,
      parAdmin ? maintenant.toISOString() : null,
      row.id,
    );
    return versJeton(db, ligne(db, row.id)!);
  })();
}

/**
 * Revokes a token: its owner or the instance admin (`revoque_par` says which). Revoking twice keeps the first
 * date and author.
 *
 * Transitional second form `(db, compteId, universId, jetonId)`: E-18's, any GM of the universe the token reaches.
 */
export function revoquerJeton(db: Db, acteur: ActeurJeton, jetonId: number, maintenant?: Date): Jeton;
export function revoquerJeton(db: Db, compteId: number, universId: number, jetonId: number, maintenant?: Date): void;
export function revoquerJeton(
  db: Db,
  a: ActeurJeton | number,
  b: number,
  c?: number | Date,
  d?: Date,
): Jeton | void {
  if (typeof a === 'number') {
    exigerMJ(db, b, a);
    const jetonId = c as number;
    if (!ligne(db, jetonId) || accesDe(db, jetonId, b) === 'aucun') throw introuvable();
    revoquer(db, jetonId, a, d ?? new Date());
    return;
  }
  const row = jetonDe(db, a, b);
  revoquer(db, row.id, a.compteId, c instanceof Date ? c : new Date());
  return versJeton(db, ligne(db, row.id)!);
}

function revoquer(db: Db, jetonId: number, par: number, maintenant: Date): void {
  db.prepare('UPDATE jetons_api SET revoque_le = ?, revoque_par = ? WHERE id = ? AND revoque_le IS NULL').run(
    maintenant.toISOString(),
    par,
    jetonId,
  );
}

// ---------------------------------------------------------------------------------------------------
// Lists

/** Tokens listed on a screen: the 20 latest inactive ones, the active ones always all (B-46). */
export const MAX_JETONS_LISTES = 20;

type LigneListe = JetonRow & { proprietaire: string };

const SELECT_LISTE = `SELECT j.*, c.nom_affiche AS proprietaire FROM jetons_api j JOIN comptes c ON c.id = j.compte_id`;

function enListe(db: Db, rows: LigneListe[], maintenant: Date, inactifsMax: 'tous20' | 'total20'): JetonListe[] {
  const liste = rows.map((r) => ({
    ...versJeton(db, r),
    etat: etatDe(r, maintenant),
    proprietaire: r.proprietaire,
    administrateurActif: r.niveau_tous === 'administrateur' && estAdministrateurJeton(db, r.compte_id, maintenant),
  }));
  const actifs = liste.filter((j) => j.etat === 'actif');
  const autres = liste.filter((j) => j.etat !== 'actif');
  const place = inactifsMax === 'tous20' ? MAX_JETONS_LISTES : Math.max(0, MAX_JETONS_LISTES - actifs.length);
  return [...actifs, ...autres.slice(0, place)];
}

/** The tokens of an account (E-23): the active ones all, then revoked and expired ones up to 20 in all; newest first. */
export function listerJetonsDuCompte(db: Db, compteId: number, maintenant: Date = new Date()): JetonListe[] {
  const rows = db
    .prepare(`${SELECT_LISTE} WHERE j.compte_id = ? ORDER BY j.cree_le DESC, j.id DESC`)
    .all(compteId) as LigneListe[];
  return enListe(db, rows, maintenant, 'total20');
}

/**
 * Every token of the instance (E-5): admin only (anyone else gets « not found »), optionally one owner's. The
 * active ones all, then the 20 latest revoked or expired; the value is never part of it.
 */
export function listerJetonsInstance(
  db: Db,
  acteur: ActeurJeton,
  filtre: { proprietaire?: number } = {},
  maintenant: Date = new Date(),
): JetonListe[] {
  if (acteur.admin !== true) throw introuvable();
  const rows = (filtre.proprietaire === undefined
    ? db.prepare(`${SELECT_LISTE} ORDER BY j.cree_le DESC, j.id DESC`).all()
    : db.prepare(`${SELECT_LISTE} WHERE j.compte_id = ? ORDER BY j.cree_le DESC, j.id DESC`).all(filtre.proprietaire)) as LigneListe[];
  return enListe(db, rows, maintenant, 'tous20');
}

/**
 * Transitional (E-18, until the session task): the tokens that reach the universe, any GM's. GM only; the value is
 * never part of it. Active ones first (all of them, newest first, even past 20), then revoked and expired ones up to 20 in all.
 */
export function listerJetons(
  db: Db,
  compteId: number,
  universId: number,
  maintenant: Date = new Date(),
): JetonUniversListe[] {
  exigerMJ(db, universId, compteId);
  const rows = (db
    .prepare(`${SELECT_LISTE} ORDER BY j.cree_le DESC, j.id DESC`)
    .all() as LigneListe[]).filter((r) => accesDe(db, r.id, universId) !== 'aucun');
  const libelles = new Map(modulesActifs().flatMap((m) => m.outils).map((o) => [o.cle, o.libelle]));
  const iso = maintenant.toISOString();
  const liste = rows.map((r) => {
    const { outils, ...j } = versJeton(db, r);
    return {
      ...j,
      universId,
      outils: outils.map((cle) => ({ cle, libelle: libelles.get(cle) ?? cle })),
      createur: r.proprietaire,
      actif: roleDe(db, universId, r.compte_id) === 'mj',
    };
  });
  const vivant = (j: { revoqueLe: string | null; expireLe: string }) => j.revoqueLe === null && j.expireLe > iso;
  const vivants = liste.filter(vivant);
  const autres = liste.filter((j) => !vivant(j)).slice(0, Math.max(0, MAX_JETONS_LISTES - vivants.length));
  return [...vivants, ...autres];
}

/** A universe an account may put in a token (E-23): the ones it belongs to, with its role there. */
export interface UniversChoisissable {
  id: number;
  cle: string;
  nom: string;
  role: Role;
}

/** The universes an account belongs to, by name: what its tokens can reach (B-94). */
export function universChoisissables(db: Db, compteId: number): UniversChoisissable[] {
  return db
    .prepare(
      `SELECT u.id, u.cle, u.nom, m.role FROM membres m JOIN univers u ON u.id = m.univers_id
        WHERE m.compte_id = ? AND u.espace_systeme_id IS NULL ORDER BY u.nom COLLATE NOCASE, u.id`,
    )
    .all(compteId) as UniversChoisissable[];
}

/** Universes per page of the MCP door's `lister_univers` (AD-mcp-3). */
export const UNIVERS_PAR_PAGE = 20;

/**
 * The universes a token reaches right now, for `lister_univers` (AD-mcp-1): its access not `aucun` and its account still a
 * member (the level is the lesser of the two). Ordered by key; `apres` is the last key of the previous page, `suivant` the cursor.
 */
export function universDuJeton(
  db: Db,
  jeton: { id: number; compteId: number },
  apres?: string,
): { univers: { cle: string; nom: string; niveau: NiveauPose; role: Role }[]; suivant: string | null } {
  const lignes = db
    .prepare(
      `SELECT u.id, u.cle, u.nom FROM membres m JOIN univers u ON u.id = m.univers_id
        WHERE m.compte_id = ? AND u.espace_systeme_id IS NULL AND u.cle > ? ORDER BY u.cle`,
    )
    .all(jeton.compteId, apres ?? '') as { id: number; cle: string; nom: string }[];
  const atteints = lignes.flatMap((u) => {
    const { niveau, role } = niveauEffectif(db, jeton, u.id);
    return niveau === 'aucun' || role === null ? [] : [{ cle: u.cle, nom: u.nom, niveau, role }];
  });
  const page = atteints.slice(0, UNIVERS_PAR_PAGE);
  return { univers: page, suivant: atteints.length > UNIVERS_PAR_PAGE ? page[page.length - 1]!.cle : null };
}

// ---------------------------------------------------------------------------------------------------
// Use

/**
 * The token a presented value designates, or null: known fingerprint, not revoked, not expired (AD-103). The reason
 * is never told. No universe, no role: the accesses and the role are read per request (`accesDe`, `niveauEffectif`).
 * `outils` lists its tool rows (`jetons_outils`), empty for a content token.
 */
export function verifierJeton(db: Db, valeur: string, maintenant: Date = new Date()): Jeton | null {
  if (!valeur.startsWith('kvs_')) return null;
  const row = db
    .prepare('SELECT * FROM jetons_api WHERE empreinte = ?')
    .get(empreinteDe(valeur)) as JetonRow | undefined;
  if (!row || row.revoque_le !== null) return null;
  const maintenantIso = maintenant.toISOString();
  if (row.expire_le <= maintenantIso) return null;
  const dernier = row.dernier_usage_le ? Date.parse(row.dernier_usage_le) : null;
  if (dernier === null || maintenant.getTime() - dernier >= USAGE_MIN_MS) {
    db.prepare('UPDATE jetons_api SET dernier_usage_le = ? WHERE id = ?').run(maintenantIso, row.id);
    row.dernier_usage_le = maintenantIso;
  }
  return versJeton(db, row);
}

/** A universe leaves the instance: the tokens stop reaching it (the tokens stay, AD-119). */
export function retirerUniversDesJetons(db: Db, universId: number): void {
  db.prepare('DELETE FROM jetons_univers WHERE univers_id = ?').run(universId);
}
