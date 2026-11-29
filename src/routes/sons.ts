import '@fastify/multipart';
import type { FastifyInstance, FastifyReply } from 'fastify';

import { invalide } from '../services/erreurs.js';
import {
  deposerSon,
  importerSon,
  lireSon,
  listerSons,
  modifierBibliotheque,
  modifierSon,
  ouvrirSon,
  retirerDeBibliotheque,
  type DepotSon,
  type FormatAudio,
  type ModificationSon,
  type TypeSon,
  type VisibiliteSon,
} from '../services/sons.js';
import { acteur, corps } from './fiches.js';
import { idDeChemin } from './univers.js';

const TYPE_MIME: Record<FormatAudio, string> = {
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  flac: 'audio/flac',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
};

/** A single `bytes=` range over a file of `taille` bytes: null when there is none to honour, `'hors'` when out of bounds. */
export function lirePlage(entete: string | undefined, taille: number): { debut: number; fin: number } | 'hors' | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec((entete ?? '').trim());
  if (!m || (m[1] === '' && m[2] === '')) return null;
  if (m[1] === '') {
    const n = Number(m[2]);
    return n === 0 || taille === 0 ? 'hors' : { debut: Math.max(0, taille - n), fin: taille - 1 };
  }
  const debut = Number(m[1]);
  const fin = m[2] === '' ? taille - 1 : Math.min(Number(m[2]), taille - 1);
  if (debut >= taille || (m[2] !== '' && Number(m[2]) < debut)) return 'hors';
  return { debut, fin };
}

const texte = (v: unknown, nom: string): string | undefined => {
  if (v === undefined || v === null) return undefined;
  if (typeof v !== 'string') throw invalide(`Le champ « ${nom} » doit être un texte.`);
  return v;
};

function booleen(v: unknown, nom: string): boolean | undefined {
  if (v === undefined || v === null || v === '') return undefined;
  if (v === true || v === 'true') return true;
  if (v === false || v === 'false') return false;
  throw invalide(`Le réglage « ${nom} » doit être vrai ou faux.`);
}

/** The deposit's fields, from a form, the query or a JSON object; the service judges each. */
function champsDepot(c: Record<string, unknown>): { nom?: string; depot: DepotSon } {
  const ref = c.referenceOrigine;
  return {
    nom: texte(c.nom, 'nom'),
    depot: {
      type: c.type as TypeSon,
      visibilite: texte(c.visibilite, 'visibilite') as VisibiliteSon | undefined,
      description: texte(c.description, 'description'),
      source: texte(c.source, 'source'),
      auteur: texte(c.auteur, 'auteur'),
      licence: texte(c.licence, 'licence'),
      adresse: texte(c.adresse, 'adresse'),
      referenceOrigine: ref === undefined || ref === '' ? undefined : (texte(ref, 'referenceOrigine') ?? null),
      boucleSansCouture: booleen(c.boucleSansCouture, 'boucleSansCouture'),
    },
  };
}

/**
 * The sound library of a universe (AD-sons-2, AD-sons-4; B-121 to B-135): thin routes over `services/sons.ts`,
 * which owns every rule. A sound the reader does not read is the `introuvable` of an unknown key, from one path.
 */
export function registerSonsRoutes(app: FastifyInstance) {
  const base = '/api/univers/:id/sons';
  const univers = (request: { params: unknown }) => idDeChemin((request.params as { id: string }).id);
  const cleDe = (request: { params: unknown }) => (request.params as { cle: string }).cle;

  // A raw audio body is handed to the service as the request's own stream: nothing is buffered.
  const brut = (_request: unknown, payload: unknown, done: (e: Error | null, b?: unknown) => void) => done(null, payload);
  app.addContentTypeParser('application/octet-stream', brut);
  app.addContentTypeParser(/^audio\//, brut);

  /** The deposit of a request: multipart (fields before the `fichier`) or the raw body with the fields in the query. */
  async function recevoir(request: Parameters<typeof acteur>[0] & {
    isMultipart(): boolean;
    file(): Promise<{ fieldname: string; file: AsyncIterable<unknown> & { truncated?: boolean }; fields: Record<string, unknown> } | undefined>;
    body?: unknown;
    query?: unknown;
  }) {
    if (request.isMultipart()) {
      const part = await request.file();
      if (!part || part.fieldname !== 'fichier') throw invalide('Champ « fichier » manquant.');
      const c: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(part.fields)) c[k] = (v as { value?: unknown } | undefined)?.value;
      const flux = (async function* () {
        for await (const morceau of part.file) yield morceau as Buffer;
        if (part.file.truncated) throw invalide('Envoi interrompu.');
      })();
      return { flux, ...champsDepot(c) };
    }
    const b = request.body;
    if (!b || typeof (b as { on?: unknown }).on !== 'function') throw invalide('Fichier audio attendu (corps brut ou multipart).');
    const flux = b as AsyncIterable<Buffer>;
    return { flux, ...champsDepot((request.query ?? {}) as Record<string, unknown>) };
  }

  app.get(base, async (request) => {
    const a = acteur(request);
    return { sons: listerSons(app.db, a, univers(request)) };
  });

  // Screen deposit: the key is drawn by the server, never typed.
  app.post(base, async (request) => {
    const a = acteur(request);
    const r = await recevoir(request as never);
    return deposerSon(app.db, a, univers(request), r.flux, r.nom ?? '', r.depot);
  });

  app.get(`${base}/:cle`, async (request) => lireSon(app.db, acteur(request), univers(request), cleDe(request)));

  app.put(`${base}/:cle`, async (request) => {
    const a = acteur(request);
    const cle = cleDe(request);
    const r = await recevoir(request as never);
    return deposerSon(app.db, a, univers(request), r.flux, r.nom ?? cle, { ...r.depot, cle });
  });

  app.post(`${base}/:cle/importer`, async (request) =>
    importerSon(app.db, acteur(request), univers(request), cleDe(request)),
  );

  app.patch(`${base}/:cle`, async (request) => {
    const a = acteur(request);
    const b = corps(request);
    const u = univers(request);
    const cle = cleDe(request);
    const commun = b.commun;
    const biblio = b.bibliotheque;
    if (commun === undefined && biblio === undefined) throw invalide('Rien à modifier.');
    if ((commun !== undefined && (typeof commun !== 'object' || commun === null || Array.isArray(commun))) ||
        (biblio !== undefined && (typeof biblio !== 'object' || biblio === null || Array.isArray(biblio)))) {
      throw invalide('Requête invalide.');
    }
    if (commun !== undefined) {
      const c = commun as Record<string, unknown>;
      if (typeof c.version !== 'number') throw invalide('La version du son est attendue.');
      modifierSon(app.db, a, u, cle, {
        version: c.version,
        nom: texte(c.nom, 'nom'),
        type: c.type as TypeSon | undefined,
        description: texte(c.description, 'description'),
        source: texte(c.source, 'source'),
        auteur: texte(c.auteur, 'auteur'),
        licence: texte(c.licence, 'licence'),
        adresse: texte(c.adresse, 'adresse'),
        referenceOrigine: c.referenceOrigine === null ? null : texte(c.referenceOrigine, 'referenceOrigine'),
        boucleSansCouture: typeof c.boucleSansCouture === 'boolean' ? c.boucleSansCouture : undefined,
      } satisfies ModificationSon);
    }
    if (biblio !== undefined) {
      modifierBibliotheque(app.db, a, u, cle, {
        visibilite: (biblio as Record<string, unknown>).visibilite as VisibiliteSon,
      });
    }
    return lireSon(app.db, a, u, cle);
  });

  app.delete(`${base}/:cle`, async (request, reply) => {
    retirerDeBibliotheque(app.db, acteur(request), univers(request), cleDe(request));
    return reply.code(204).send();
  });

  // AD-sons-4: ranges, one door; the whole file is never held in memory.
  app.get(`${base}/:cle/fichier`, async (request, reply: FastifyReply) => {
    const son = ouvrirSon(app.db, acteur(request), univers(request), cleDe(request));
    const etag = `"${son.empreinte}"`;
    reply
      .header('Accept-Ranges', 'bytes')
      .header('ETag', etag)
      .header('Cache-Control', 'private, no-cache')
      .header('X-Content-Type-Options', 'nosniff')
      .type(TYPE_MIME[son.format]);
    if (request.headers['if-none-match'] === etag) return reply.code(304).send();
    const plage = lirePlage(request.headers.range, son.taille);
    if (plage === 'hors') {
      return reply.code(416).header('Content-Range', `bytes */${son.taille}`).type('application/json').send({ message: 'Plage hors du fichier.' });
    }
    if (!plage) return reply.header('Content-Length', son.taille).send(await son.flux());
    return reply
      .code(206)
      .header('Content-Range', `bytes ${plage.debut}-${plage.fin}/${son.taille}`)
      .header('Content-Length', plage.fin - plage.debut + 1)
      .send(await son.flux(plage));
  });
}
