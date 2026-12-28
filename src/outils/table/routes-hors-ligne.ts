import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

import { ErreurService } from '../../services/erreurs.js';
import { lireFraicheur, prendreBail, rendreBail } from '../../services/table/baux.js';
import type { Moteur } from '../../services/table/etats.js';
import { lirePaquet } from '../../services/table/paquet.js';
import { remonter } from '../../services/table/remontee.js';
import type { Acteur } from '../../services/types.js';
import { CLE_SOCLE_SEANCE } from './activation.js';
import type { Porte } from './routes.js';
import { REFUS_EMPORT } from './seance/paquet.js';

/** What the upload may weigh: a slice under 8 MiB (session model § 11.4), the limit of the token door, given to both. */
export const MAX_CORPS_REMONTEE = 8 * 1024 * 1024;

/** What the routes need of whoever lays them. */
export interface OptionsHorsLigne {
  /** The engine of the session, the one its other routes play with. */
  moteur: Moteur;
  /** Told after each write that the session may have changed: its lease, its journal or its states. */
  signaler?(universId: number, cle: string): void;
}

/**
 * The routes of a session that is played without a network (session model § 11.1, § 11.4), thin over `paquet.ts`, `baux.ts` and
 * `remontee.ts`. Laid once per door, beside those of `routes.ts`:
 *
 * | Route | Answer |
 * |---|---|
 * | `GET /seances/:cle/paquet` | the package (`schemaPaquet`); writes nothing, a token that only reads is enough |
 * | `POST /seances/:cle/bail` | the lease taken (`schemaBailDemande` → `schemaBail`) |
 * | `DELETE /seances/:cle/bail?bail=<pen>&rompre=1` | the lease ended (`schemaBail`); breaking it is refused to a token |
 * | `PUT /seances/:cle/remontee` | where the slice was filed (`schemaRemontee` → `schemaRemonteeReponse`) |
 * | `GET /seances/:cle/fraicheur` | whether the sheets the session copied changed (`schemaFraicheur`) |
 *
 * Every one is for a GM outside player mode: for anyone else the address does not exist. The refusals of `REFUS_EMPORT` have
 * their own status.
 */
export function enregistrerHorsLigne(app: FastifyInstance, porte: Porte, { moteur, signaler }: OptionsHorsLigne): void {
  const racine = `${porte.racine}/seance/seances/:cle`;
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
      const statut = (REFUS_EMPORT as Readonly<Record<string, number>>)[e.detail ?? ''];
      if (statut === undefined) throw e;
      return reply.code(statut).send({ message: e.message, code: e.detail });
    }
  };
  /** A write: the answer, then the signal, once it is written. */
  const ecrire = (fn: (request: FastifyRequest) => unknown) => proteger(async (request) => {
    const reponse = await fn(request);
    const [, universId, cle] = de(request);
    signaler?.(universId, cle);
    return reponse;
  });

  app.get(`${racine}/paquet`, garde, proteger((request) => lirePaquet(db, moteur, ...de(request))));
  app.get(`${racine}/fraicheur`, garde, proteger((request) => lireFraicheur(db, moteur, ...de(request))));
  app.post(`${racine}/bail`, garde, ecrire((request) => prendreBail(db, moteur, ...de(request), request.body)));
  app.delete(`${racine}/bail`, garde, ecrire((request) => {
    const { bail, rompre } = request.query as Record<string, unknown>;
    return rendreBail(db, moteur, ...de(request), { bail: typeof bail === 'string' ? bail : undefined, rompre: rompre === '1', jeton: porte.jeton === true });
  }));
  app.put(`${racine}/remontee`, { ...garde, bodyLimit: MAX_CORPS_REMONTEE }, ecrire((request) => remonter(db, moteur, ...de(request), request.body)));
}
