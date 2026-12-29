import type { ModeOutil } from '../cadre/modes';
import type { ParamsRoute } from '../registre';
import { outilClient } from './registre';

/** What the generic screens of a tool (`ecrans/outil*.tsx`) declare (AD-menu-1): read from the tool's client, never from the address. */
export const natureDeOutil = (p: ParamsRoute, q: URLSearchParams): 'documents' | 'surface' => {
  const nature = outilClient(`${p.module}/${p.outil}`)?.nature;
  return (typeof nature === 'function' ? nature(p, q) : nature) ?? 'documents';
};

/**
 * The nature of a screen that is *beside* a tool's map (a system's inside E-23 until `-systeme`, the settings E-24): the address carries
 * a target (the galaxy) but is not the map, so it is read as an address without one (AD-cartes-rendu-1).
 */
export const natureHorsCarte = (p: ParamsRoute, q: URLSearchParams): 'documents' | 'surface' => natureDeOutil({ ...p, cible: undefined }, q);

/** The menu line of the tool: the line its client names (`ligne`), else its own `module/outil`; none for a tool the client does not know. */
export const ligneDeOutil = (p: ParamsRoute): string | undefined => {
  const cle = `${p.module}/${p.outil}`;
  const client = outilClient(cle);
  return client ? (client.ligne ?? cle) : undefined;
};

/** The modes the tool's client declares (AD-surfaces-3), for the generic screens of a tool. */
export const modesDeOutil = (p: ParamsRoute): ModeOutil[] | undefined => outilClient(`${p.module}/${p.outil}`)?.modes;
