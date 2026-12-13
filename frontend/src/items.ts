import {
  History,
  Images,
  KeyRound,
  Library,
  LayoutGrid,
  Map as Carte,
  Search,
  NotebookPen,
  Settings2,
  ShieldCheck,
  ContactRound,
  type LucideIcon,
} from 'lucide-react';

import type { Role } from './types';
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
  /** Only this role sees it. */
  role?: Role;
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
}

/** Authelia group carried by `GET /api/moi` that makes an instance admin (B-6). */
export const GROUPE_ADMIN = 'parents';

export const ITEMS_UNIVERS: Item[] = [
  { libelle: 'Rechercher', icone: Search, garderMode: true, chemin: (id) => `/univers/${id}/recherche` },
  { libelle: 'Vue d’ensemble', icone: LayoutGrid, chemin: (id) => `/univers/${id}` },
  { libelle: 'Comptes-rendus', icone: NotebookPen, chemin: (id) => `/univers/${id}/comptes-rendus` },
  { libelle: 'Cartes', icone: Carte, chemin: (id) => `/univers/${id}/cartes` },
  { libelle: 'Médiathèque', icone: Images, chemin: (id) => `/univers/${id}/mediatheque` },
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
