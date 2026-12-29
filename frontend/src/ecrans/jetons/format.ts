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
  /** The universes where it is available, among those the owner is GM of. */
  univers: number[];
  /** What it needs: `null` nothing, `[]` any game system, names one of these systems. */
  demande: string[] | null;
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

/** The universes the accesses being chosen reach: the list above « — », or all the account's but the excepted ones. */
function universAtteints(forme: FormeAcces, univers: UniversChoix[]): number[] {
  if (forme.tous) return univers.filter((u) => forme.exceptions[u.id] !== 'aucun').map((u) => u.id);
  return Object.entries(forme.liste)
    .filter(([, v]) => v !== 'aucun' && v !== 'comme')
    .map(([id]) => Number(id));
}

const enumerer = (noms: string[]): string =>
  noms.length < 2 ? noms.join('') : `${noms.slice(0, -1).join(', ')} ou ${noms[noms.length - 1]}`;

/**
 * Why a tool cannot go on the token with these accesses, or null when it can (AD-sans-systeme-2): the server's rule, one
 * universe reached where it is available. `univers` are the owner's; `admin` words E-5. A tool the server no longer
 * names (`outil` without `demande`) has no reason of its own.
 */
export function raisonIndisponible(
  outil: Pick<OutilOffrable, 'univers'> & { demande?: string[] | null },
  forme: FormeAcces,
  univers: UniversChoix[],
  admin: boolean,
): string | null {
  const atteints = universAtteints(forme, univers);
  if (atteints.some((id) => outil.univers.includes(id))) return null;
  if (atteints.length === 0) return 'Choisissez d’abord un univers.';
  if (!univers.some((u) => u.role === 'mj' && atteints.includes(u.id))) {
    return admin ? 'Ce compte n’est MJ d’aucun des univers choisis.' : 'Vous n’êtes MJ d’aucun des univers choisis.';
  }
  if (!outil.demande) return '';
  if (outil.demande.length === 0) return 'Demande un univers qui a un système de jeu.';
  return `Demande un univers dont le système de jeu est ${enumerer(outil.demande)}.`;
}

/** A tool box of the token: what it shows, and whether its key is sent. */
export interface CaseOutil {
  outil: Pick<OutilOffrable, 'cle' | 'libelle'>;
  detail: string;
  coche: boolean;
  indisponible: boolean;
}

/**
 * The tool boxes of « Ce que le jeton peut faire ». `voulus` is what the owner checked (kept while a box is greyed, so it
 * comes back), `portes` what the token already carries (stays checkable and checked while unavailable). An account GM of
 * no universe is offered the carried tools only.
 */
export function casesOutils(
  offrables: OutilOffrable[],
  voulus: string[],
  portes: string[],
  forme: FormeAcces,
  univers: UniversChoix[],
  admin: boolean,
): CaseOutil[] {
  const mj = univers.some((u) => u.role === 'mj');
  const listes: (Omit<OutilOffrable, 'demande'> & { demande?: string[] | null })[] = [
    ...offrables.filter((o) => mj || portes.includes(o.cle)),
    ...portes.filter((c) => !offrables.some((o) => o.cle === c)).map((c) => ({ cle: c, libelle: c, module: '', libelleModule: '', univers: [] })),
  ];
  return listes.map((o) => {
    const raison = raisonIndisponible(o, forme, univers, admin);
    // A carried tool that is checked stays so, with its reason; once unchecked it is like any other.
    const indisponible = raison !== null && !(portes.includes(o.cle) && voulus.includes(o.cle));
    return {
      outil: o,
      detail: [o.libelleModule, raison].filter(Boolean).join(' · '),
      coche: !indisponible && voulus.includes(o.cle),
      indisponible,
    };
  });
}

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
