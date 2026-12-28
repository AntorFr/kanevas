import type { ChoixAcces, LigneAcces } from '../../ui';
import type { Role } from '../../types';

export type Niveau = 'lecture' | 'ecriture' | 'aucun';

export interface AccesVue {
  universId: number;
  nom: string;
  niveau: Niveau;
}

/** A token as the routes of `/api/compte/jetons` and `/api/instance/jetons` return it. */
export interface JetonVue {
  id: number;
  compteId: number;
  nom: string;
  creeLe: string;
  expireLe: string;
  revoqueLe: string | null;
  revoquePar: number | null;
  dernierUsageLe: string | null;
  tous: boolean;
  niveauTous: 'lecture' | 'ecriture' | 'administrateur' | null;
  /** For the level « Administrateur »: whether its account still is the admin (AD-144). */
  administrateurActif?: boolean;
  univers: AccesVue[];
  modifieParAdmin: { par: number; le: string } | null;
  /** Keys `module/outil` of a tool token, empty for a content token. */
  outils?: string[];
  /** Whether it reaches the content routes (B-jeton-1). */
  contenu?: boolean;
  /** The systems it reaches (AD-155), by name; `plusLecteur`: the owner no longer reads the system. */
  systemes?: AccesSystemeVue[];
  etat: 'actif' | 'revoque' | 'expire';
  proprietaire: string;
}

export interface AccesSystemeVue {
  id: number;
  nom: string;
  niveau: 'lecture' | 'ecriture';
  plusLecteur: boolean;
}

/** A game system the owner reads (`GET /api/systemes`, `systemesChoisissables`): « Écriture » only where `peutEcrire`. */
export interface SystemeChoix {
  id: number;
  nom: string;
  peutEcrire: boolean;
}

export type NiveauSysteme = 'aucun' | 'lecture' | 'ecriture';

/** A tool the owner may offer to a token (`outilsOffrables` of the service). */
export interface OutilOffrable {
  cle: string;
  libelle: string;
  module: string;
  libelleModule: string;
  univers: number[];
}

/**
 * The permissions of a line, after its accesses: « contenu + outils : Galaxie, Essai G » (a tool no longer offered keeps its key),
 * « outils : Galaxie » for a tool-only token, null for a content-only token (nothing to read twice).
 */
export function libelleOutils(j: JetonVue, offrables: OutilOffrable[]): string | null {
  if (!j.outils || j.outils.length === 0) return null;
  const liste = j.outils.map((c) => offrables.find((o) => o.cle === c)?.libelle ?? c).join(', ');
  return `${j.contenu === false ? '' : 'contenu + '}outils : ${liste}`;
}

/** A universe the owner may choose. */
export interface UniversChoix {
  id: number;
  cle: string;
  nom: string;
  role: Role;
}

export const MOT_NIVEAU: Record<Niveau, string> = { lecture: 'lecture', ecriture: 'lecture + écriture', aucun: '—' };

/** The level of « all universes » as a line reads it; an « Administrateur » token whose account is no longer the admin reads « inactif » (AD-144). */
export function motNiveauTous(j: JetonVue): string {
  if (j.niveauTous === 'administrateur') return j.administrateurActif ? 'Administrateur' : 'Administrateur — inactif (compte non administrateur)';
  return MOT_NIVEAU[j.niveauTous ?? 'lecture'];
}

/** The accesses of the form, as the body of a creation or a change (`AccesEntree` of the service). */
export interface FormeAcces {
  tous: boolean;
  niveauTous: 'lecture' | 'ecriture' | 'administrateur';
  /** One entry per universe, by id: with `tous` the exceptions (`comme` = none), else the list (`aucun` by default). */
  exceptions: Record<number, ChoixAcces>;
  liste: Record<number, ChoixAcces>;
}

export function formeVide(): FormeAcces {
  return { tous: true, niveauTous: 'ecriture', exceptions: {}, liste: {} };
}

/** The form filled with the accesses of a token (the owner's and the admin's alike). */
export function formeDe(j: JetonVue): FormeAcces {
  const par: Record<number, ChoixAcces> = {};
  for (const u of j.univers) par[u.universId] = u.niveau;
  return {
    tous: j.tous,
    niveauTous: j.niveauTous ?? 'ecriture',
    exceptions: j.tous ? par : {},
    liste: j.tous ? {} : par,
  };
}

/** One line per universe the owner may choose, plus the ones the token keeps and the account has left. */
export function lignesDe(univers: UniversChoix[], forme: FormeAcces, j?: JetonVue): LigneAcces[] {
  const valeurs = forme.tous ? forme.exceptions : forme.liste;
  const defaut: ChoixAcces = forme.tous ? 'comme' : 'aucun';
  const lignes: LigneAcces[] = univers.map((u) => ({ id: u.id, nom: u.nom, role: u.role, valeur: valeurs[u.id] ?? defaut }));
  const connus = new Set(univers.map((u) => u.id));
  for (const a of j?.univers ?? []) {
    if (!connus.has(a.universId)) lignes.push({ id: a.universId, nom: a.nom, role: null, valeur: valeurs[a.universId] ?? defaut });
  }
  return lignes;
}

/** The body `acces` sent to the service. */
export function corpsAcces(forme: FormeAcces): unknown {
  if (forme.tous) {
    const univers = Object.entries(forme.exceptions)
      .filter(([, v]) => v !== 'comme')
      .map(([id, niveau]) => ({ universId: Number(id), niveau }));
    return { tous: true, niveauTous: forme.niveauTous, univers };
  }
  const univers = Object.entries(forme.liste)
    .filter(([, v]) => v !== 'aucun' && v !== 'comme')
    .map(([id, niveau]) => ({ universId: Number(id), niveau }));
  return { tous: false, univers };
}

/** At least one universe above « — » in a list. */
export const listeVide = (forme: FormeAcces): boolean =>
  !forme.tous && !Object.entries(forme.liste).some(([id, v]) => v !== 'aucun' && v !== 'comme');

export function dateCourte(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** « dernier usage il y a 3 min », « jamais utilisé ». */
export function dernierUsage(iso: string | null, maintenant: number): string {
  if (!iso) return 'jamais utilisé';
  const min = Math.max(0, Math.floor((maintenant - Date.parse(iso)) / 60000));
  if (min < 1) return 'dernier usage à l’instant';
  if (min < 60) return `dernier usage il y a ${min} min`;
  if (min < 24 * 60) return `dernier usage il y a ${Math.floor(min / 60)} h`;
  return `dernier usage le ${dateCourte(iso)}`;
}

/** The meta line of a token: created, last use, expiry. */
export function metaJeton(j: JetonVue, maintenant: number): string[] {
  return [
    `créé le ${dateCourte(j.creeLe)}`,
    dernierUsage(j.dernierUsageLe, maintenant),
    j.etat === 'expire' ? `expiré le ${dateCourte(j.expireLe)}` : `expire le ${dateCourte(j.expireLe)}`,
  ];
}

export const MOT_NIVEAU_SYSTEME = { lecture: 'lecture', ecriture: 'écriture' } as const;

/** The levels of the block « Systèmes de jeu » of a token, by system id (what the token carries). */
export function systemesDe(j?: JetonVue): Record<number, NiveauSysteme> {
  const par: Record<number, NiveauSysteme> = {};
  for (const s of j?.systemes ?? []) par[s.id] = s.niveau;
  return par;
}

/** The body `systemes`: the lines off « — », among the ones the form shows (never a level of a system it does not list). */
export function corpsSystemes(lignes: { id: number }[], valeurs: Record<number, NiveauSysteme>): { id: number; niveau: 'lecture' | 'ecriture' }[] {
  const out: { id: number; niveau: 'lecture' | 'ecriture' }[] = [];
  for (const l of lignes) {
    const v = valeurs[l.id];
    if (v === 'lecture' || v === 'ecriture') out.push({ id: l.id, niveau: v });
  }
  return out;
}
