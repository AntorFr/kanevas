import type { ComponentType } from 'react';
import { matchPath, matchRoutes } from 'react-router-dom';

/**
 * A screen of the application (AD-16). Each task adds one file `ecrans/<nom>.tsx` whose default
 * export is an `Ecran`; nothing else is edited — the router and the sidebar read this registry.
 */
export interface Ecran {
  /** react-router pattern, e.g. `/`, `/univers/:id`, `/univers/:id/membres`. */
  chemin: string;
  composant: ComponentType;
  /**
   * The frame the screen is drawn in (AD-menu-1; default `documents`). `'diffuser'` is outside the frame (the table display, E-30);
   * the function form (from the route's params) is only for screens inside the frame, the generic screens of a tool.
   */
  nature?: 'documents' | 'diffuser' | ((p: ParamsRoute) => 'documents');
  /** The knowledge base's tree is shown beside the screen. */
  arbre?: boolean;
  /** The key of the menu line the screen belongs to (the line marked current), as a value or from the route's params. */
  outil?: string | ((p: ParamsRoute) => string | undefined);
}

export type ParamsRoute = Readonly<Record<string, string | undefined>>;

/** The declaration of the screen that answers an address, its fields resolved with the route's params. */
export interface Declaration {
  ecran: Ecran;
  nature: 'documents' | 'diffuser';
  arbre: boolean;
  outil: string | undefined;
}

const modules = import.meta.glob<{ default: Ecran | Ecran[] }>('./ecrans/*.tsx', { eager: true });

// A screen file answers one address, or several when one screen has more than one form (B-101: a sheet).
export const ecrans: Ecran[] = Object.values(modules).flatMap((m) => m.default);

/** True when a registered screen answers this concrete address. */
export function ecranEnregistre(url: string, registre: Ecran[] = ecrans): boolean {
  return registre.some((e) => matchPath({ path: e.chemin, end: true }, url) !== null);
}

/** The screen answering this address (the best-ranked route, as the router does) and its resolved declaration; the only reader of the declared fields. */
export function declarationDe(pathname: string, registre: Ecran[] = ecrans): Declaration | undefined {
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
    nature: (typeof nature === 'function' ? nature(params) : nature) ?? 'documents',
    arbre: ecran.arbre === true,
    outil: typeof outil === 'function' ? outil(params) : outil,
  };
}
