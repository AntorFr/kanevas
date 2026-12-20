import type { ModeOutil } from '../cadre/modes';
import type { ParamsRoute } from '../registre';
import { outilClient } from './registre';

/** What the generic screens of a tool (`ecrans/outil*.tsx`) declare (AD-menu-1): read from the tool's client, never from the address. */
export const natureDeOutil = (p: ParamsRoute, q: URLSearchParams): 'documents' | 'surface' => {
  const nature = outilClient(`${p.module}/${p.outil}`)?.nature;
  return (typeof nature === 'function' ? nature(p, q) : nature) ?? 'documents';
};

/** The menu line of the tool: the line its client names (`ligne`), else its own `module/outil`; none for a tool the client does not know. */
export const ligneDeOutil = (p: ParamsRoute): string | undefined => {
  const cle = `${p.module}/${p.outil}`;
  const client = outilClient(cle);
  return client ? (client.ligne ?? cle) : undefined;
};

/** The modes the tool's client declares (AD-surfaces-3), for the generic screens of a tool. */
export const modesDeOutil = (p: ParamsRoute): ModeOutil[] | undefined => outilClient(`${p.module}/${p.outil}`)?.modes;
