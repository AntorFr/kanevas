import type { FastifyInstance, FastifyRequest } from 'fastify';

import { ErreurService } from '../services/erreurs.js';
import type { JetonRequete } from '../services/jetons.js';
import { ErreurFichierTropLourd, fichiersMaxMo } from '../services/reglages.js';
import {
  bibliothequesAtteintesDuSon,
  ErreurSonModifie,
  lireSonGlobal,
  modifierSonGlobal,
  ouvrirSonGlobal,
  remplacerFichierGlobal,
  sonsGlobaux,
  type ModificationSon,
  type SonGlobal,
  type SonVue,
} from '../services/sons.js';
import { bibliothequesDuJeton, type BibliothequeAtteinte } from '../services/sons-api.js';
import { empreinteCommune, lireCommun, lireEntreeSon, objet, partie, reponse, siEmpreinte, SONS_PAR_PAGE } from './import-sons.js';
import { filtresGlobauxDeRequete, servirFichier } from './sons.js';

/**
 * The global library on the token door (AD-sons-8, rule 3 of `docs/donnees.md`): no space in the address. The route is a
 * `contenu` route; then the token must reach at least one library whose account is a GM (else the 404 of an unregistered
 * path, as the screen's). The service decides what the account sees; the token only narrows it: a private sound is seen
 * through a reached library that holds it. A write is the common part only, by a token of level `ecriture` on a reached
 * library that holds the sound.
 */
export async function enregistrerRoutesSonsGlobale(scope: FastifyInstance, app: FastifyInstance): Promise<void> {
  const db = app.db;
  await scope.register(async (s) => {
    s.addContentTypeParser('*', (_request, payload, fait) => fait(null, payload));
    const portee = { config: { portee: 'contenu' as const } };
    const base = '/api/v1/sons';

    const jetonDe = (r: FastifyRequest) => r.jeton as JetonRequete;
    const compteDe = (r: FastifyRequest) => jetonDe(r).compteId;
    const cleDe = (r: FastifyRequest) => (r.params as { cle: string }).cle;
    const atteintes = (r: FastifyRequest): BibliothequeAtteinte[] => bibliothequesDuJeton(db, jetonDe(r));

    /** The sound as the token may read it, or the one `introuvable`: seen by the account, and a private one through a reached holder. */
    function lu(r: FastifyRequest, a: BibliothequeAtteinte[]): SonGlobal {
      const son = lireSonGlobal(db, compteDe(r), cleDe(r));
      if (son.prive && bibliothequesAtteintesDuSon(db, a, son.cle).length === 0) throw new ErreurService('introuvable', 'Introuvable.');
      return son;
    }

    /** The write guard: a `lecture` token is refused first, then the sound must be held by a library the token writes. */
    function ecrivable(r: FastifyRequest, a: BibliothequeAtteinte[]): SonGlobal {
      if (!a.some((x) => x.ecriture)) {
        throw new ErreurService('refuse', 'Ce jeton est en lecture seule.', 'lecture_seule');
      }
      const son = lireSonGlobal(db, compteDe(r), cleDe(r));
      const tenues = bibliothequesAtteintesDuSon(db, a, son.cle);
      if (tenues.length === 0) throw new ErreurService('introuvable', 'Introuvable.');
      if (!tenues.some((x) => x.ecriture)) {
        throw new ErreurService('refuse', 'Ce jeton est en lecture seule.', 'lecture_seule');
      }
      return son;
    }

    /** Any `?lot=` is refused: a write of the global library belongs to no universe's batch. */
    const sansLot = (r: FastifyRequest) => {
      if ((r.query as { lot?: unknown }).lot !== undefined) throw new ErreurService('invalide', 'Une écriture de la globale ne passe pas par un lot.', undefined, 'lot');
    };

    const sansPorte = async (r: FastifyRequest, reply: { callNotFound: () => unknown }): Promise<BibliothequeAtteinte[] | null> => {
      const a = atteintes(r);
      if (a.length === 0) { await reply.callNotFound(); return null; }
      return a;
    };

    /** `If-Match` or `version` against the sound as read now. */
    function versionDe(r: FastifyRequest, courant: SonGlobal, corps: unknown): { version: number; parEntete: boolean } {
      const f = siEmpreinte(r.headers);
      if (corps !== undefined && (typeof corps !== 'number' || !Number.isInteger(corps)) && !(typeof corps === 'string' && /^\d+$/.test(corps))) {
        throw new ErreurService('invalide', 'La version du son est un entier.', undefined, 'version');
      }
      const vc = corps === undefined ? undefined : Number(corps);
      const vue = courant as unknown as SonVue;
      if (f !== undefined) {
        if (vc !== undefined && empreinteCommune({ cle: courant.cle, version: vc }) !== f) {
          throw new ErreurService('invalide', 'If-Match et version ne désignent pas la même version.', undefined, 'version');
        }
        if (empreinteCommune(courant) !== f) throw new ErreurSonModifie(vue, true);
        return { version: courant.version, parEntete: true };
      }
      if (vc === undefined) throw new ErreurService('invalide', 'La version du son (If-Match ou « version ») est attendue.', undefined, 'version');
      return { version: vc, parEntete: false };
    }

    s.get(base, portee, async (request, reply) => {
      const a = await sansPorte(request, reply);
      if (!a) return reply;
      const q = { ...(request.query as Record<string, unknown>) };
      if (q.q === undefined && q.texte !== undefined) q.q = q.texte;
      if (q.tags === undefined && q.etiquette !== undefined) q.tags = q.etiquette;
      const apres = q.apres;
      if (apres !== undefined && typeof apres !== 'string') throw new ErreurService('invalide', '« apres » est un curseur de page.', undefined, 'apres');
      const page = sonsGlobaux(db, compteDe(request), filtresGlobauxDeRequete(q), { apres, limite: SONS_PAR_PAGE });
      // A private sound is listed only through a library the token reaches; the reached ids are the ones the rows name.
      const ids = new Set(a.map((x) => x.id));
      const sons = page.sons.filter((x) => !x.prive || x.dejaDans.some((d) => ids.has(d.id)));
      return { sons, suivante: page.suivant };
    });

    s.get(`${base}/:cle`, portee, async (request, reply) => {
      const a = await sansPorte(request, reply);
      if (!a) return reply;
      const son = lu(request, a);
      const e = empreinteCommune(son);
      reply.header('ETag', `"${e}"`);
      return { ...son, empreinte: e };
    });

    s.get(`${base}/:cle/fichier`, portee, async (request, reply) => {
      const a = await sansPorte(request, reply);
      if (!a) return reply;
      const son = lu(request, a);
      return servirFichier(request, reply, ouvrirSonGlobal(db, compteDe(request), son.cle));
    });

    s.patch(`${base}/:cle`, portee, async (request, reply) => {
      const a = await sansPorte(request, reply);
      if (!a) return reply;
      sansLot(request);
      const b = objet(request.body ?? {}, 'corps');
      for (const k of Object.keys(b)) {
        if (k !== 'commun' && k !== 'bibliotheque') throw new ErreurService('invalide', `« corps.${k} » n'est pas un champ connu.`, undefined, 'corps');
      }
      if (b.bibliotheque !== undefined) throw new ErreurService('invalide', 'La partie « bibliotheque » ne s’écrit que dans une bibliothèque.', undefined, 'bibliotheque');
      if (b.commun === undefined) throw new ErreurService('invalide', 'Rien à modifier.');
      const commun = lireCommun(partie(b.commun, 'commun'), ['cle', 'version']);
      const courant = ecrivable(request, a);
      const v = versionDe(request, courant, commun.version);
      const { version: _v, ...reste } = commun as Record<string, unknown>;
      try {
        const r = modifierSonGlobal(db, { compteId: compteDe(request) }, courant.cle, { ...(reste as Omit<ModificationSon, 'version'>), version: v.version });
        return reponse(r as unknown as SonVue, 'mise_a_jour');
      } catch (e) {
        if (e instanceof ErreurSonModifie && v.parEntete) throw new ErreurSonModifie(e.courant, true);
        throw e;
      }
    });

    s.put(`${base}/:cle/fichier`, portee, async (request, reply) => {
      const a = await sansPorte(request, reply);
      if (!a) return reply;
      sansLot(request);
      const courant = ecrivable(request, a);
      const n = Number(request.headers['content-length']);
      if (Number.isFinite(n) && n > fichiersMaxMo(db) * 1024 * 1024) throw new ErreurFichierTropLourd(fichiersMaxMo(db));
      const e = await lireEntreeSon(request);
      if (!e.flux) throw new ErreurService('invalide', 'Fichier audio attendu (corps brut ou multipart).', undefined, 'fichier');
      const v = versionDe(request, courant, e.version);
      const r = await remplacerFichierGlobal(db, { compteId: compteDe(request) }, courant.cle, v.version, e.flux).catch((x) => {
        if (x instanceof ErreurSonModifie && v.parEntete) throw new ErreurSonModifie(x.courant, true);
        throw x;
      });
      return reponse(r.son as unknown as SonVue, r.inchange ? 'inchangee' : 'mise_a_jour');
    });
  });
}
