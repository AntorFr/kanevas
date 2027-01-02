import {
  BookOpen,
  Dices,
  History,
  Images,
  KeyRound,
  LayoutGrid,
  Library,
  Map as Carte,
  Music,
  Search,
  NotebookPen,
  Settings2,
  ShieldCheck,
  ContactRound,
  type LucideIcon, UserRound,
} from 'lucide-react';

import type { EntreeOutil } from './outils/types';
import type { Role, SystemeComplet } from './types';
import { iconeDeNom, type TypeVue } from './types-contexte';

/**
 * The menu's lines (AD-menu-3), and the system spaces' items (AD-espace-systeme-1). They live here, not in the components: an item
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
  /** Drawn indented under the line before it, whose address is its prefix. */
  sous?: boolean;
  /** The link carries the player-mode view of the GM (`?mode=joueur`) when it is on. */
  garderMode?: boolean;
  /** Hidden while the GM is in player mode (E-24: the history is the GM's, not the player's view). */
  horsModeJoueur?: boolean;
  /** Only an account that is a GM somewhere sees it (`GET /api/moi` `mjQuelquePart`): the global sound library. */
  mjQuelquePart?: boolean;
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

/** The blocks of the universe menu (E-42), and the lines that live elsewhere (`barre`: the search; `arbre`, `hors-univers`). */
export type BlocLigne = 'outils-univers' | 'outils-systeme' | 'univers' | 'instance' | 'barre' | 'arbre' | 'hors-univers' | 'compte';

/** An `Item` plus its key, its block and the sentence the left column shows (AD-menu-3). */
export interface Ligne extends Item {
  cle: string;
  bloc: BlocLigne;
  phrase?: string;
}

/** The fixed lines of a universe (E-42); the tool entries of the server join them in `lignesMenu`. */
export const LIGNES_UNIVERS: Ligne[] = [
  { cle: 'recherche', bloc: 'barre', libelle: 'Rechercher', icone: Search, garderMode: true, chemin: (id) => `/univers/${id}/recherche` },
  {
    cle: 'base', bloc: 'outils-univers', libelle: 'Base de connaissance', icone: BookOpen,
    phrase: 'Vue d’ensemble, fiches par type, aventures, comptes-rendus', chemin: (id) => `/univers/${id}`,
  },
  {
    cle: 'cartes', bloc: 'outils-univers', libelle: 'Cartes', icone: Carte,
    phrase: 'Les cartes de l’univers : galaxie, battle maps, cartes illustrées', chemin: (id) => `/univers/${id}/cartes`,
  },
  { cle: 'mediatheque', bloc: 'univers', libelle: 'Médiathèque', icone: Images, chemin: (id) => `/univers/${id}/mediatheque` },
  { cle: 'sons', bloc: 'univers', libelle: 'Sons', icone: Music, garderMode: true, chemin: (id) => `/univers/${id}/sons` },
  { cle: 'membres', bloc: 'univers', libelle: 'Membres', icone: ContactRound, role: 'mj', chemin: (id) => `/univers/${id}/membres` },
  { cle: 'parametres', bloc: 'univers', libelle: 'Paramètres', icone: Settings2, role: 'mj', chemin: (id) => `/univers/${id}/parametres` },
  { cle: 'acces-api', bloc: 'univers', libelle: 'Accès par API', icone: KeyRound, role: 'mj', chemin: (id) => `/univers/${id}/acces-api` },
  { cle: 'historique', bloc: 'univers', libelle: 'Historique', icone: History, role: 'mj', horsModeJoueur: true, chemin: (id) => `/univers/${id}/historique` },
  { cle: 'systemes', bloc: 'instance', libelle: 'Systèmes de jeu', icone: Dices, chemin: () => '/systemes' },
  { cle: 'sonotheque', bloc: 'instance', libelle: 'Sonothèque', icone: Music, mjQuelquePart: true, chemin: () => '/sons' },
  { cle: 'administration', bloc: 'instance', libelle: 'Administration', icone: ShieldCheck, groupe: GROUPE_ADMIN, chemin: () => '/administration' },
  { cle: 'bibliotheque-agentique', bloc: 'instance', libelle: 'Bibliothèque agentique', icone: Library, groupe: GROUPE_ADMIN, chemin: () => '/administration/bibliotheque' },
];

/** The lines of the account block: it takes today's account menu entries (the theme and the sign-out have no address). */
export const LIGNES_COMPTE: Ligne[] = [
  { cle: 'jetons', bloc: 'compte', libelle: 'Mes jetons d’API', icone: KeyRound, chemin: () => '/compte/jetons' },
  { cle: 'compte', bloc: 'compte', libelle: 'Mon compte', icone: UserRound, chemin: () => '/compte' },
];

/**
 * The tree's lines (E-43), built from the types the server sends (AD-120): the list is never copied here.
 * The caller passes the enabled types; the breadcrumb passes them all, since a disabled type's list still opens.
 */
export const lignesArbre = (types: TypeVue[]): Ligne[] => [
  { cle: 'vue-ensemble', bloc: 'arbre', libelle: 'Vue d’ensemble', icone: LayoutGrid, chemin: (id) => `/univers/${id}` },
  { cle: 'comptes-rendus', bloc: 'arbre', libelle: 'Comptes-rendus', icone: NotebookPen, chemin: (id) => `/univers/${id}/comptes-rendus` },
  ...types.filter((t) => t.reglable).map((t): Ligne => ({
    cle: `type-${t.slug}`,
    bloc: 'arbre',
    libelle: t.pluriel,
    icone: iconeDeNom(t.icone),
    section: 'Lore',
    chemin: (id) => `/univers/${id}/fiches/${t.slug}`,
  })),
];

/** The brand's mark, served without a session (AD-135). */
export const LOGO = '/favicon.svg';

/** The lines outside a universe. */
export const LIGNES_HORS_UNIVERS: Ligne[] = [
  { cle: 'mes-univers', bloc: 'hors-univers', libelle: 'Mes univers', icone: Library, chemin: () => '/' },
  { cle: 'systemes', bloc: 'hors-univers', libelle: 'Systèmes de jeu', icone: Dices, chemin: () => '/systemes' },
  { cle: 'sonotheque', bloc: 'hors-univers', libelle: 'Sonothèque', icone: Music, mjQuelquePart: true, chemin: () => '/sons' },
  { cle: 'administration', bloc: 'hors-univers', libelle: 'Administration', icone: ShieldCheck, section: 'Instance', groupe: GROUPE_ADMIN, chemin: () => '/administration' },
  // E-39 (kanevas-agentique): a sub-item of « Administration », the instance admin's only.
  { cle: 'bibliotheque-agentique', bloc: 'hors-univers', libelle: 'Bibliothèque agentique', icone: Library, section: 'Instance', groupe: GROUPE_ADMIN, sous: true, chemin: () => '/administration/bibliotheque' },
];

/** A block of the menu as `lignesMenu` returns it. */
export interface BlocMenu {
  bloc: BlocLigne;
  titre: string;
  lignes: Ligne[];
}

export interface EntreesMenu {
  ref: number | string;
  /** The account's role in the universe; none (the admin outside it) gives no menu. */
  role: Role | undefined;
  mode: 'mj' | 'joueur';
  /** `GET /api/moi` groups. */
  groupes: string[];
  /** `GET /api/moi` `mjQuelquePart`: the account is a GM of some universe. */
  mjQuelquePart?: boolean;
  /** The server's tool entries, as asked for the mode (a GM in Player mode asks with `?mode=joueur`). */
  entrees: EntreeOutil[];
  /** True when a registered screen answers the address. */
  enregistre: (url: string) => boolean;
  /**
   * What the client knows of a tool (`outilClient`): its icon, and `ligne` when a menu line absorbs it; `undefined` for a tool it does not know.
   * Given, never imported: the sheet, settings and system pages read this file and must not reach the tools' registry (AD-touches-9).
   */
  client: (cle: string) => { icone: LucideIcon; ligne?: string } | undefined;
}

/** A tool entry as a line: only when the client knows the tool and no menu line absorbs it (`ligne`). */
function ligneDOutil(e: EntreeOutil, bloc: BlocLigne, client: ReturnType<EntreesMenu['client']>): Ligne | null {
  if (!client || client.ligne) return null;
  return {
    cle: e.cle,
    bloc,
    libelle: e.libelle,
    icone: client.icone,
    phrase: e.phrase,
    garderMode: true,
    chemin: (u) => `/univers/${u}/outils/${e.cle}`,
  };
}

/**
 * The blocks of the universe menu, left column then right (E-42, AD-menu-3): pure, every line filtered by today's conditions
 * (role, Player mode, group, registered screen). A block with no line is absent. Right-column lines carry no sentence.
 */
export function lignesMenu({ ref, role, mode, groupes, mjQuelquePart, entrees, enregistre, client }: EntreesMenu): { gauche: BlocMenu[]; droite: BlocMenu[] } {
  if (role === undefined) return { gauche: [], droite: [] };
  const visible = (l: Ligne) =>
    enregistre(l.chemin(ref)) && (!l.groupe || groupes.includes(l.groupe)) && (!l.mjQuelquePart || mjQuelquePart === true) && (!l.role || l.role === role) && !(l.horsModeJoueur && mode === 'joueur');
  const fixes = (bloc: BlocLigne) => LIGNES_UNIVERS.filter((l) => l.bloc === bloc && visible(l));
  const outils = (groupe: EntreeOutil['groupe'], bloc: BlocLigne) =>
    entrees.filter((e) => e.groupe === groupe).flatMap((e) => ligneDOutil(e, bloc, client(e.cle)) ?? []).filter(visible);
  const sansPhrase = (ls: Ligne[]) => ls.map((l) => ({ ...l, phrase: undefined }));

  const gaucheUnivers = [...fixes('outils-univers'), ...outils('univers', 'outils-univers')];
  const univers = fixes('univers');
  const droiteUnivers = sansPhrase([
    ...univers.filter((l) => l.cle === 'mediatheque'),
    ...outils('fonction', 'univers'),
    ...univers.filter((l) => l.cle !== 'mediatheque'),
  ]);
  const instance = sansPhrase(fixes('instance'));
  const blocs = (liste: BlocMenu[]) => liste.filter((b) => b.lignes.length > 0);
  return {
    gauche: blocs([
      { bloc: 'outils-univers', titre: 'Outils de l’univers', lignes: gaucheUnivers },
      { bloc: 'outils-systeme', titre: 'Autres outils du système', lignes: outils('systeme', 'outils-systeme') },
    ]),
    droite: blocs([
      { bloc: 'univers', titre: 'Pour l’univers', lignes: droiteUnivers },
      { bloc: 'instance', titre: instance.length === 1 && instance[0]!.cle === 'systemes' ? 'Systèmes' : 'Pour l’instance', lignes: instance },
    ]),
  };
}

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
