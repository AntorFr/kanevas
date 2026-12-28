import type { FastifyInstance, FastifyRequest, preHandlerHookHandler } from 'fastify';

import { acteur } from '../../routes/fiches.js';
import type { Acteur } from '../../services/types.js';

const RACINE = '/api/univers/:id/outils/table';

const entier = (v: unknown): number => (typeof v === 'string' && /^\d{1,15}$/.test(v) ? Number(v) : NaN);

/**
 * The door a registration serves, as the battle map's (AD-battlemap-api-1): the session door passes the screen's values, the
 * token door its own. Handlers, body readers and refusals are the same code; only the door differs.
 */
export interface Porte {
  /** The address prefix, with `:id` for the universe; the routes of the tool `table/seance` go under `<racine>/seance`. */
  racine: string;
  /** The preHandler of a tool: the C-5 guard on the session door, the availability guard on the token door. */
  garde: (cle: string) => preHandlerHookHandler;
  acteur: (request: FastifyRequest) => Acteur;
  universId: (request: FastifyRequest) => number;
  /** True on the token door. */
  jeton?: boolean;
}

/** The session door of the screens. */
export const porteSession = (garde: (cle: string) => preHandlerHookHandler): Porte => ({
  racine: RACINE,
  garde,
  acteur: (request) => acteur(request),
  universId: (request) => entier((request.params as { id: string }).id),
});

/**
 * The routes of the module `table`, thin over `src/services/table/`. None yet: this registration is the place where they
 * are laid, once for the session door (the module's `routes`) and once for the token door (`src/routes/import-table.ts`).
 * Their shapes are in `./seance/portes.ts`; every route carries the guard of its tool and, for a token, `config.portee`.
 */
export function enregistrerTable(_app: FastifyInstance, _porte: Porte): void {
  // No route yet.
}
