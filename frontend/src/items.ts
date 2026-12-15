import {
  History,
  Images,
  KeyRound,
  Library,
  LayoutGrid,
  Map as Carte,
  Music,
  Search,
  NotebookPen,
  Settings2,
  ShieldCheck,
  ContactRound,
  type LucideIcon,
} from 'lucide-react';

import type { Role, SystemeComplet } from './types';
import { iconeDeNom, type TypeVue } from './types-contexte';

/**
 * The sidebar's items (docs/ecrans.md, « Barre latérale »). They live here, not in the bar: an item
 * shows only when a registered screen answers its address, so a screen not built yet
 * has no entry in the bar until it is registered. `chemin(ref)` is the concrete address: `ref` is the universe's key, or its id while the key is not known.
 */
export interface Item {
  libelle: string;
  icone: LucideIcon;
  chemin: (universId: number | string) => string;
  /** Section heading in the bar; items with the same one are grouped. */
  section?: string;
  /** Only this role sees it; in a system's bar, one or several of the roles the account holds on it (`RoleSysteme`). */
  role?: Role | RoleSysteme | RoleSysteme[];
  /** Only accounts whose `GET /api/moi` carries this group see it. */
  groupe?: string;
  /** Also shown, without its section heading, below « Mes univers » outside a universe. */
  horsUnivers?: boolean;
  /** Drawn indented under the item before it, whose address is its prefix. */
  sous?: boolean;
  /** The link carries the player-mode view of the GM (`?mode=joueur`) when it is on. */
  garderMode?: boolean;
  /** Hidden while the GM is in player mode (E-24: the history is the GM's, not the player's view). */
  horsModeJoueur?: boolean;
  /** A type entry of a system's bar: the key of the type, so a sheet of that type keeps it current. */
  typeCle?: string;
}

/**
 * What an account is on a system (AD-152, B-149): GM of the system, GM of an attached universe (read in `mesUnivers`,
 * never while in player mode), any other account that reads the system, instance admin. `rattache` is not a rank: it
 * marks an account with a role in an attached universe (the entry « Vos univers »).
 */
export type RoleSysteme = 'mj-systeme' | 'mj-univers' | 'membre' | 'admin' | 'rattache';

/** Authelia group carried by `GET /api/moi` that makes an instance admin (B-6). */
export const GROUPE_ADMIN = 'parents';

export const ITEMS_UNIVERS: Item[] = [
  { libelle: 'Rechercher', icone: Search, garderMode: true, chemin: (id) => `/univers/${id}/recherche` },
  { libelle: 'Vue d’ensemble', icone: LayoutGrid, chemin: (id) => `/univers/${id}` },
  { libelle: 'Comptes-rendus', icone: NotebookPen, chemin: (id) => `/univers/${id}/comptes-rendus` },
  { libelle: 'Cartes', icone: Carte, chemin: (id) => `/univers/${id}/cartes` },
  { libelle: 'Médiathèque', icone: Images, chemin: (id) => `/univers/${id}/mediatheque` },
  { libelle: 'Sons', icone: Music, garderMode: true, chemin: (id) => `/univers/${id}/sons` },
  { libelle: 'Membres', icone: ContactRound, section: 'Univers', role: 'mj', chemin: (id) => `/univers/${id}/membres` },
  { libelle: 'Paramètres', icone: Settings2, section: 'Univers', role: 'mj', chemin: (id) => `/univers/${id}/parametres` },
  { libelle: 'Accès par API', icone: KeyRound, section: 'Univers', role: 'mj', chemin: (id) => `/univers/${id}/acces-api` },
  { libelle: 'Historique', icone: History, section: 'Univers', role: 'mj', horsModeJoueur: true, chemin: (id) => `/univers/${id}/historique` },
  // « Administration » (E-5): instance admins only, wherever the bar is.
  { libelle: 'Administration', icone: ShieldCheck, section: 'Instance', groupe: GROUPE_ADMIN, horsUnivers: true, chemin: () => '/administration' },
  // E-39 (kanevas-agentique): a sub-item of « Administration », the instance admin's only.
  { libelle: 'Bibliothèque agentique', icone: Library, section: 'Instance', groupe: GROUPE_ADMIN, horsUnivers: true, sous: true, chemin: () => '/administration/bibliotheque' },
];

/**
 * The « Lore » items, built from the types the server sends (AD-120): the list is never copied here.
 * The bar passes the enabled types; the breadcrumb passes them all, since a disabled type's list still opens.
 */
export const itemsLore = (types: TypeVue[]): Item[] =>
  types.filter((t) => t.reglable).map((t) => ({
    // The compte-rendu is not a settable type: its fixed item « Comptes-rendus » already exists.
    libelle: t.pluriel,
    icone: iconeDeNom(t.icone),
    section: 'Lore',
    chemin: (id: number | string) => `/univers/${id}/fiches/${t.slug}`,
  }));

/**
 * The items of a system's bar, section « Système de jeu » (AD-espace-systeme-1), in the order of E-15: « Membres », « Paramètres »
 * then « Accès par API ». `chemin(sid)` is the concrete address. An item a role does not carry is absent, never greyed (AD-espace-systeme-4).
 */
export const ITEMS_SYSTEME: Item[] = [
  { libelle: 'Membres', icone: ContactRound, section: 'Système de jeu', role: 'admin', garderMode: true, chemin: (sid) => `/systemes/${sid}/membres` },
  { libelle: 'Paramètres', icone: Settings2, section: 'Système de jeu', role: ['mj-systeme', 'mj-univers'], garderMode: true, chemin: (sid) => `/systemes/${sid}/parametres` },
  { libelle: 'Accès par API', icone: KeyRound, section: 'Système de jeu', role: 'mj-systeme', garderMode: true, chemin: (sid) => `/systemes/${sid}/acces-api` },
];

/** The fixed entries at the head of a system's bar, outside any titled group. */
export const ITEMS_SYSTEME_FIXES: Item[] = [
  { libelle: 'Vos univers', icone: LayoutGrid, role: 'rattache', garderMode: true, chemin: (sid) => `/systemes/${sid}/univers` },
  // The system's library of sounds (AD-sons-9): the GM of the system only, whatever the player mode of an attached universe.
  { libelle: 'Sons', icone: Music, role: 'mj-systeme', garderMode: true, chemin: (sid) => `/systemes/${sid}/sons` },
];

/**
 * The roles an account holds on the system it has read; the admin flag comes from `/api/moi`. A GM of the system is
 * nothing else; a GM of an attached universe counts only outside player mode; any other reader is a `membre`.
 */
export function rolesDeSysteme(
  systeme: Pick<SystemeComplet, 'peutEcrire' | 'fiches' | 'mesUnivers'>,
  admin: boolean,
  modeJoueur = false,
): RoleSysteme[] {
  const roles: RoleSysteme[] = [];
  const mesUnivers = systeme.mesUnivers ?? [];
  if (systeme.peutEcrire) roles.push('mj-systeme');
  else if (!modeJoueur && mesUnivers.some((u) => u.role === 'mj')) roles.push('mj-univers');
  else if (systeme.fiches !== undefined) roles.push('membre');
  if (mesUnivers.length > 0) roles.push('rattache');
  if (admin) roles.push('admin');
  return roles;
}

/** The activated types of a system, in the server's order, with their words (the list of types is never copied here). */
export function typesActifsSysteme(systeme: Pick<SystemeComplet, 'types' | 'mots'>) {
  return systeme.types.flatMap((t) => {
    const m = t.active ? systeme.mots.find((x) => x.type === t.type) : undefined;
    return m ? [m] : [];
  });
}

/** The type entries of a system's bar: the activated types, only when `fiches` is present (nothing for the admin alone). `null` = no group at all. */
export const itemsTypesSysteme = (systeme: SystemeComplet): Item[] | null =>
  systeme.fiches === undefined
    ? null
    : typesActifsSysteme(systeme).map((m) => ({
        libelle: m.pluriel,
        icone: iconeDeNom(m.icone),
        section: 'Éléments',
        garderMode: true,
        typeCle: m.type,
        chemin: (sid: number | string) => `/systemes/${sid}/types/${encodeURIComponent(m.type)}`,
      }));

const duRole = (roles: RoleSysteme[]) => (i: Item) => [i.role].flat().some((r) => r !== undefined && (roles as string[]).includes(r));

/** The entries of « Système de jeu » the account holds a role for (before the registry's filter, which the bar adds). */
export const itemsSysteme = (systeme: SystemeComplet, admin: boolean, modeJoueur = false): Item[] =>
  ITEMS_SYSTEME.filter(duRole(rolesDeSysteme(systeme, admin, modeJoueur)));

/** The fixed entries at the head of the bar the account holds a role for. */
export const itemsFixesSysteme = (systeme: SystemeComplet, admin: boolean, modeJoueur = false): Item[] =>
  ITEMS_SYSTEME_FIXES.filter(duRole(rolesDeSysteme(systeme, admin, modeJoueur)));
