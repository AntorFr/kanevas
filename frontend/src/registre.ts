import type { ComponentType } from 'react';
import { matchPath, matchRoutes } from 'react-router-dom';

import type { ModeOutil } from './cadre/modes';

/**
 * A screen of the application (AD-16). Each task adds one file `ecrans/<nom>.tsx` whose default
 * export is an `Ecran`; nothing else is edited — the router and the sidebar read this registry.
 */
export interface Ecran {
  /** react-router pattern, e.g. `/`, `/univers/:id`, `/univers/:id/membres`. */
  chemin: string;
  composant: ComponentType;
  /**
   * The frame the screen is drawn in (AD-menu-1, AD-surfaces-1; default `documents`). `'diffuser'` is outside the frame (the table display, E-30);
   * `'surface'` is the whole-screen frame. The function form (from the route's params and the query) is only for screens inside a frame,
   * the generic screens of a tool and the screens that are a surface with a target only (`?fiche=`).
   */
  nature?: NatureCadre | ((p: ParamsRoute, q: URLSearchParams) => 'documents' | 'surface');
  /** The knowledge base's tree is shown beside the screen. */
  arbre?: boolean;
  /** The key of the menu line the screen belongs to (the line marked current), as a value or from the route's params. */
  outil?: string | ((p: ParamsRoute) => string | undefined);
  /** The modes of the tool the screen is one of (AD-surfaces-3); the frame draws the control from the ones open to the reader. */
  modes?: ModeOutil[] | ((p: ParamsRoute) => ModeOutil[] | undefined);
}

/** The three frames a screen can be drawn in. */
export type NatureCadre = 'documents' | 'diffuser' | 'surface';

export type ParamsRoute = Readonly<Record<string, string | undefined>>;

/** The declaration of the screen that answers an address, its fields resolved with the route's params. */
export interface Declaration {
  ecran: Ecran;
  nature: NatureCadre;
  arbre: boolean;
  outil: string | undefined;
  modes: ModeOutil[] | undefined;
}

const modules = import.meta.glob<{ default: Ecran | Ecran[] }>('./ecrans/*.tsx', { eager: true });

// A screen file answers one address, or several when one screen has more than one form (B-101: a sheet).
export const ecrans: Ecran[] = Object.values(modules).flatMap((m) => m.default);

/** True when a registered screen answers this concrete address. */
export function ecranEnregistre(url: string, registre: Ecran[] = ecrans): boolean {
  return registre.some((e) => matchPath({ path: e.chemin, end: true }, url) !== null);
}

/** The screen answering this location (path and query; the best-ranked route, as the router does) and its resolved declaration; the only reader of the declared fields. */
export function declarationDe(emplacement: string | { pathname: string; search?: string }, registre: Ecran[] = ecrans, search = ''): Declaration | undefined {
  const pathname = typeof emplacement === 'string' ? emplacement : emplacement.pathname;
  const requete = new URLSearchParams(typeof emplacement === 'string' ? search : (emplacement.search ?? search));
  const trouve = matchRoutes(
    registre.map((ecran) => ({ path: ecran.chemin, ecran })),
    pathname,
  )?.[0];
  if (!trouve) return undefined;
  const { ecran } = trouve.route;
  const params: ParamsRoute = trouve.params;
  const { nature, outil } = ecran;
  return {
    ecran,
    nature: (typeof nature === 'function' ? nature(params, requete) : nature) ?? 'documents',
    arbre: ecran.arbre === true,
    outil: typeof outil === 'function' ? outil(params) : outil,
    modes: typeof ecran.modes === 'function' ? ecran.modes(params) : ecran.modes,
  };
}
