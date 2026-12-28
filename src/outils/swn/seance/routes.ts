import type { FastifyInstance, FastifyReply, FastifyRequest, preHandlerHookHandler } from 'fastify';

import { acteur } from '../../../routes/fiches.js';
import { lireCatalogue, lireCatalogueGestion, masquerElement, retirerElement } from '../../../services/catalogues.js';
import { ErreurService, introuvable } from '../../../services/erreurs.js';
import { niveauDeRequete } from '../../../services/import-catalogue.js';
import { OUTIL_SEANCE, profilsDeFiche } from '../../../services/swn/catalogue-seance.js';
import { lireCombat } from '../../../services/swn/lecture-combat.js';
import { fichesCombat } from '../../../services/swn/ecriture-combat.js';
import { combatsDeFiche, lireProfil } from '../../../services/swn/portes-seance.js';
import { revenirOriginal, supprimerElement, usagesElement } from '../../../services/swn/suppression-catalogue.js';
import { brancherFichesCombat } from '../../../services/swn/table-vaisseaux.js';
import { systemeRattache } from '../../../services/systemes.js';
import type { Porte } from '../../table/routes.js';
import { NATURE_VAISSEAUX_COMBAT } from './types-combat.js';
import { NATURE_PROFILS } from './types-profil.js';

const RACINE = '/api/univers/:id/outils/swn/seance';

const entier = (v: unknown): number => (typeof v === 'string' && /^\d{1,15}$/.test(v) ? Number(v) : NaN);

/** The session door of the screens. */
export const porteSession = (garde: (cle: string) => preHandlerHookHandler): Porte => ({
  racine: RACINE,
  garde,
  acteur: (request) => acteur(request),
  universId: (request) => entier((request.params as { id: string }).id),
});

/**
 * The routes of the two catalogues of the tool `swn/seance` (session model § 6.1, § 6.6), thin over the services: one
 * registration, two doors, as the battle map's (AD-battlemap-api-1).
 *
 * Both doors: what a catalogue does not say by itself, a profile unfolded, a combat sheet with its figures, and what is linked
 * to a lore sheet. A tool the caller cannot use, an unknown key and a sheet he cannot read are the 404 of an unregistered path.
 *
 * Both doors too: taking an element out of the universe's catalogue, deleted or given back to the one of the game system, and
 * what uses it, to be said before. No other tool has these gestures.
 *
 * The token door alone: reading and tidying the catalogue. The session has these under the same addresses for every tool
 * (`routes/outils.ts`), and a token has the import only (`routes/import-outils.ts`). As the import, all the tidying is the
 * GM's and answers while the tool is off: a catalogue is filled before it is opened.
 */
export function enregistrerSeanceSwn(app: FastifyInstance, porte: Porte): void {
  // The report writes the combat sheets; its service cannot import them (a cycle), this file is loaded once the application is up.
  brancherFichesCombat(fichesCombat);
  const { racine, universId } = porte;
  const qui = (request: FastifyRequest) => porte.acteur(request);
  const param = (request: FastifyRequest, nom: string): string => (request.params as Record<string, string>)[nom]!;
  const config = { portee: 'outil' as const, outil: OUTIL_SEANCE };
  const lecture = { preHandler: porte.garde(OUTIL_SEANCE), config };

  const proteger = <T>(fn: (request: FastifyRequest) => T) => async (request: FastifyRequest, reply: FastifyReply) => {
    try { return fn(request); } catch (e) {
      if (e instanceof ErreurService && e.code === 'introuvable') return reply.callNotFound();
      throw e;
    }
  };

  app.get(`${racine}/${NATURE_PROFILS}/:cle`, lecture, proteger((r) => lireProfil(app.db, qui(r), universId(r), param(r, 'cle'))));
  app.get(`${racine}/${NATURE_VAISSEAUX_COMBAT}/:cle`, lecture, proteger((r) => lireCombat(app.db, qui(r), universId(r), param(r, 'cle'))));
  app.get(`${racine}/fiches/:fiche/${NATURE_PROFILS}`, lecture, proteger((r) => profilsDeFiche(app.db, qui(r), universId(r), param(r, 'fiche'))));
  app.get(`${racine}/fiches/:fiche/${NATURE_VAISSEAUX_COMBAT}`, lecture, proteger((r) => combatsDeFiche(app.db, qui(r), universId(r), param(r, 'fiche'))));

  const gestion = { config };
  /** A text of the query, or nothing; a repeated parameter is refused, not guessed. */
  const texte = (r: FastifyRequest, nom: string): string | undefined => {
    const v = (r.query as Record<string, unknown>)[nom];
    if (v !== undefined && typeof v !== 'string') throw new ErreurService('invalide', 'Paramètre de catalogue invalide.', undefined, nom);
    return v;
  };
  const corps = (r: FastifyRequest): Record<string, unknown> =>
    r.body !== null && typeof r.body === 'object' && !Array.isArray(r.body) ? r.body as Record<string, unknown> : {};

  const element = `${racine}/catalogue/:nature/:cle`;
  app.get(`${element}/usages`, gestion, proteger((r) => usagesElement(app.db, qui(r), universId(r), param(r, 'nature'), param(r, 'cle'))));
  // A DELETE carries no body: the version read and the confirmation are in its query.
  app.delete(element, gestion, proteger((r) => {
    supprimerElement(app.db, qui(r), universId(r), param(r, 'nature'), param(r, 'cle'), { version: entier(texte(r, 'version')), confirme: texte(r, 'confirme') === 'true' });
    return { supprime: true };
  }));
  app.put(`${element}/original`, gestion, proteger((r) => {
    const { version, confirme } = corps(r);
    revenirOriginal(app.db, qui(r), universId(r), param(r, 'nature'), param(r, 'cle'), { version: version as number, confirme: confirme as boolean | undefined });
    return { original: true };
  }));

  if (!porte.jeton) return;

  // The level is said as the import says it, through the universe of the address.
  app.get(`${racine}/catalogue`, gestion, proteger((r) => {
    const options = { nature: texte(r, 'nature'), curseur: texte(r, 'curseur') };
    if (niveauDeRequete((r.query as { niveau?: unknown }).niveau) === 'univers') {
      return lireCatalogueGestion(app.db, qui(r), universId(r), OUTIL_SEANCE, options);
    }
    const systeme = systemeRattache(app.db, universId(r));
    if (!systeme) throw introuvable();
    return lireCatalogue(app.db, qui(r), { niveau: 'systeme', id: systeme.id }, OUTIL_SEANCE, options);
  }));
  app.put(`${racine}/catalogue/:nature/:cle/masque`, gestion, proteger((r) => {
    const { masque, version } = corps(r);
    return masquerElement(app.db, qui(r), universId(r), OUTIL_SEANCE, param(r, 'nature'), param(r, 'cle'), { masque: masque as boolean, version: version as number });
  }));
  app.put(`${racine}/catalogue/:nature/:cle/retrait`, gestion, proteger((r) => {
    const { retire } = corps(r);
    retirerElement(app.db, qui(r), universId(r), OUTIL_SEANCE, param(r, 'nature'), param(r, 'cle'), { retire: retire as boolean });
    return { retire };
  }));
}
