import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

import { ErreurService } from '../../services/erreurs.js';
import type { Moteur } from '../../services/table/etats.js';
import { ecrireReport, lireReport } from '../../services/table/report.js';
import type { Acteur } from '../../services/types.js';
import { CLE_SOCLE_SEANCE } from './activation.js';
import type { Porte } from './routes.js';
import { REFUS_EMPORT } from './seance/paquet.js';

/** What the routes need of whoever lays them. */
export interface OptionsReportRoutes {
  /** The engine of the session, the one its other routes play with. */
  moteur: Moteur;
  /** Told after each write that the session changed. */
  signaler?(universId: number, cle: string): void;
}

/**
 * The routes of the report (session model § 4.5), thin over `services/table/report.ts`. Laid once per door, beside those of
 * `routes.ts`; their shapes are in `./seance/report.ts`:
 *
 * | Route | Answer |
 * |---|---|
 * | `GET /seances/:cle/report` | what the session proposes to give back (`schemaReportLu`); writes nothing |
 * | `PUT /seances/:cle/report` | the choices for one participant, written (`schemaReportEcrire` → `schemaLotReponse`) |
 *
 * By token the writing is for a closed session: else 409 `seance_non_close`. The reading is always allowed.
 *
 * Both are for a GM outside player mode: for anyone else the address does not exist. A session held by a device answers 423.
 * Any other refusal keeps the status of its code, and says which choice is at fault (`champ`).
 */
export function enregistrerReport(app: FastifyInstance, porte: Porte, { moteur, signaler }: OptionsReportRoutes): void {
  const url = `${porte.racine}/seance/seances/:cle/report`;
  const { db } = app;
  const garde = { preHandler: porte.garde(CLE_SOCLE_SEANCE), config: { portee: 'outil' as const, outil: CLE_SOCLE_SEANCE } };
  const de = (request: FastifyRequest): [Acteur, number, string] =>
    [porte.acteur(request), porte.universId(request), (request.params as { cle: string }).cle];

  const proteger = (fn: (request: FastifyRequest) => unknown) => async (request: FastifyRequest, reply: FastifyReply): Promise<unknown> => {
    try {
      return await fn(request);
    } catch (e) {
      if (!(e instanceof ErreurService)) throw e;
      if (e.code === 'introuvable') return reply.callNotFound();
      const statut = (REFUS_EMPORT as Readonly<Record<string, number>>)[e.detail ?? ''] ?? { conflit: 409, invalide: 400 }[e.code as string];
      if (statut === undefined) throw e;
      return reply.code(statut).send({ message: e.message, code: e.detail ?? e.code, ...(e.champ === undefined ? {} : { champ: e.champ }) });
    }
  };

  app.get(url, garde, proteger((request) => lireReport(db, ...de(request))));
  app.put(url, garde, proteger((request) => {
    const [acteur, universId, cle] = de(request);
    const reponse = ecrireReport(db, moteur, acteur, universId, cle, request.body, { porte: porte.jeton ? 'jeton' : 'ecran' });
    signaler?.(universId, cle);
    return reponse;
  }));
}
