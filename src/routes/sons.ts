import '@fastify/multipart';
import type { FastifyInstance, FastifyReply } from 'fastify';

import { ErreurService, invalide } from '../services/erreurs.js';
import {
  deposerSon,
  estMJQuelquePart,
  importerSon,
  lireCategoriesSons,
  lireSon,
  listerSons,
  lireSonGlobal,
  modifierSonGlobal,
  ouvrirSonGlobal,
  remplacerFichierGlobal,
  sonsGlobaux,
  type FiltresSonsGlobaux,
  type SonOuvert,
  modifierBibliotheque,
  modifierSon,
  ouvrirSon,
  remplacerFichier,
  retirerDeBibliotheque,
  type DepotSon,
  type FiltresSons,
  type Espace,
  type EntreeSonSaisie,
  poserSonsDeSection,
  tableDeFiche,
  utilisationsDeSon,
  type ModificationBibliotheque,
  type FormatAudio,
  type ModificationSon,
  type TypeSon,
  type VisibiliteSon,
} from '../services/sons.js';
import type { Acteur } from '../services/types.js';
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

/** AD-sons-4: ranges, one door (session and token); the whole file is never held in memory. */
export async function servirFichier(request: { headers: Record<string, unknown> }, reply: FastifyReply, son: SonOuvert) {
  const etag = `"${son.empreinte}"`;
  reply
    .header('Accept-Ranges', 'bytes')
    .header('ETag', etag)
    .header('Cache-Control', 'private, no-cache')
    .header('X-Content-Type-Options', 'nosniff')
    .type(TYPE_MIME[son.format]);
  if (request.headers['if-none-match'] === etag) return reply.code(304).send();
  const plage = lirePlage(request.headers.range as string | undefined, son.taille);
  if (plage === 'hors') {
    return reply.code(416).header('Content-Range', `bytes */${son.taille}`).type('application/json').send({ message: 'Plage hors du fichier.' });
  }
  if (!plage) return reply.header('Content-Length', son.taille).send(await son.flux());
  return reply
    .code(206)
    .header('Content-Range', `bytes ${plage.debut}-${plage.fin}/${son.taille}`)
    .header('Content-Length', plage.fin - plage.debut + 1)
    .send(await son.flux(plage));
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


const liste = (v: unknown): string[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]).map(String);

/**
 * The filters of the list, from the query: `etiquette=Catégorie:Valeur` (repeated; values of one category add up, categories
 * accumulate), `propre=<tag>` (repeated), `sansEtiquetteDans=<catégorie>` (repeated), `texte`, `type`, `source`,
 * `boucleSansCouture`, `ecoute`, `depuis`, `dureeMin` / `dureeMax` (seconds). The service judges each value.
 */
export function filtresDeRequete(q: Record<string, unknown>): FiltresSons {
  const f: FiltresSons = {};
  const texteQ = texte(Array.isArray(q.texte) ? q.texte[0] : q.texte, 'texte');
  if (texteQ !== undefined) f.texte = texteQ;
  const type = texte(q.type, 'type');
  if (type !== undefined && type !== '') f.type = type as TypeSon;
  const source = texte(q.source, 'source');
  if (source !== undefined && source !== '') f.source = source;
  const depuis = texte(q.depuis, 'depuis');
  if (depuis !== undefined && depuis !== '') f.depuis = depuis;
  const boucle = booleen(q.boucleSansCouture, 'boucleSansCouture');
  if (boucle !== undefined) f.boucleSansCouture = boucle;
  const ecoute = booleen(q.ecoute, 'ecoute');
  if (ecoute !== undefined) f.ecoute = ecoute;
  const dMin = duree(q.dureeMin, 'dureeMin');
  if (dMin !== undefined) f.dureeMin = dMin;
  const dMax = duree(q.dureeMax, 'dureeMax');
  if (dMax !== undefined) f.dureeMax = dMax;
  if (dMin !== undefined && dMax !== undefined && dMin > dMax) {
    throw new ErreurService('invalide', 'Durée minimale supérieure à la durée maximale.', undefined, 'dureeMin');
  }
  const gen: Record<string, string[]> = {};
  for (const e of liste(q.etiquette)) {
    const i = e.indexOf(':');
    if (i <= 0) throw new ErreurService('invalide', 'Étiquette : « Catégorie:Valeur ».', undefined, 'etiquettes');
    (gen[e.slice(0, i)] ??= []).push(e.slice(i + 1));
  }
  if (Object.keys(gen).length > 0) f.etiquettes = gen;
  const propres = liste(q.propre);
  if (propres.length > 0) f.etiquettesPropres = propres;
  const sans = liste(q.sansEtiquetteDans);
  if (sans.length > 0) f.sansEtiquetteDans = sans;
  return f;
}

/** A duration bound of the query, in seconds: a number from 0 to 86 400, else 400 `invalide` naming the field. */
function duree(v: unknown, nom: 'dureeMin' | 'dureeMax'): number | undefined {
  const t = texte(Array.isArray(v) ? v[0] : v, nom);
  if (t === undefined || t.trim() === '') return undefined;
  const n = /^\s*\d+(\.\d+)?\s*$/.test(t) ? Number(t) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > 86_400) {
    throw new ErreurService('invalide', 'Durée : un nombre de secondes de 0 à 86 400.', undefined, nom);
  }
  return n;
}

/** The optional `visibilite` of an import, from the JSON body when there is one. */
function visibiliteImport(b: Record<string, unknown>): VisibiliteSon | undefined {
  const v = typeof b === 'object' && b !== null ? b.visibilite : undefined;
  if (v === undefined || v === null) return undefined;
  if (typeof v !== 'string') throw new ErreurService('invalide', 'Visibilité inconnue.', undefined, 'visibilite');
  return v as VisibiliteSon;
}

const objet = (v: unknown): Record<string, unknown> => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw invalide('Requête invalide.');
  return v as Record<string, unknown>;
};

function modificationCommune(c: Record<string, unknown>): ModificationSon {
  if (typeof c.version !== 'number') throw invalide('La version du son est attendue.');
  const bool = (v: unknown, nom: string) => {
    if (v === undefined) return undefined;
    if (typeof v !== 'boolean') throw invalide(`Le réglage « ${nom} » doit être vrai ou faux.`);
    return v;
  };
  return {
    version: c.version,
    nom: texte(c.nom, 'nom'),
    cle: texte(c.cle, 'cle'),
    type: c.type as TypeSon | undefined,
    description: texte(c.description, 'description'),
    source: texte(c.source, 'source'),
    auteur: texte(c.auteur, 'auteur'),
    licence: texte(c.licence, 'licence'),
    adresse: texte(c.adresse, 'adresse'),
    referenceOrigine: c.referenceOrigine === null ? null : texte(c.referenceOrigine, 'referenceOrigine'),
    boucleSansCouture: bool(c.boucleSansCouture, 'boucleSansCouture'),
    ecoute: bool(c.ecoute, 'ecoute'),
    prive: bool(c.prive, 'prive'),
    etiquettes: c.etiquettes as Record<string, string[]> | undefined,
  };
}

function modificationBibliotheque(b: Record<string, unknown>): ModificationBibliotheque {
  return {
    visibilite: b.visibilite as VisibiliteSon | undefined,
    etiquettesPropres: b.etiquettesPropres as string[] | undefined,
    notes: b.notes === undefined ? undefined : (b.notes as string),
  };
}

/** The filters of the global list (`q`, `type`, `tags` as `Catégorie:Valeur`, `sans`), shared by the session door and the token's. */
export function filtresGlobauxDeRequete(q: Record<string, unknown>): FiltresSonsGlobaux {
  const f: FiltresSonsGlobaux = {};
  const texteQ = texte(Array.isArray(q.q) ? q.q[0] : q.q, 'q');
  if (texteQ !== undefined) f.texte = texteQ;
  const type = texte(q.type, 'type');
  if (type !== undefined && type !== '') f.type = type as TypeSon;
  const gen: Record<string, string[]> = {};
  for (const e of liste(q.tags)) {
    const i = e.indexOf(':');
    if (i <= 0) throw new ErreurService('invalide', 'Étiquette : « Catégorie:Valeur ».', undefined, 'tags');
    (gen[e.slice(0, i)] ??= []).push(e.slice(i + 1));
  }
  if (Object.keys(gen).length > 0) f.etiquettes = gen;
  const sans = liste(q.sans).flatMap((x) => x.split(',')).filter((x) => x !== '');
  if (sans.length > 0) f.sansEtiquetteDans = sans;
  return f;
}

/**
 * The sound library of a universe (AD-sons-2, AD-sons-4; B-121 to B-135): thin routes over `services/sons.ts`,
 * which owns every rule. A sound the reader does not read is the `introuvable` of an unknown key, from one path.
 */
export function registerSonsRoutes(app: FastifyInstance) {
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

  /** The replacement's bytes and `version`: multipart (field `version` before the `fichier`) or raw body with `?version=`. */
  async function recevoirRemplacement(request: unknown) {
    const req = request as Parameters<typeof recevoir>[0];
    let version = NaN;
    const q = (req.query ?? {}) as Record<string, unknown>;
    if (q.version !== undefined) version = Number(q.version);
    let flux: AsyncIterable<Buffer>;
    if (req.isMultipart()) {
      const part = await req.file();
      if (!part || part.fieldname !== 'fichier') throw invalide('Champ « fichier » manquant.');
      const v = (part.fields.version as { value?: unknown } | undefined)?.value;
      if (v !== undefined) version = Number(v);
      flux = (async function* () {
        for await (const morceau of part.file) yield morceau as Buffer;
        if (part.file.truncated) throw invalide('Envoi interrompu.');
      })();
    } else {
      const bd = req.body;
      if (!bd || typeof (bd as { on?: unknown }).on !== 'function') throw invalide('Fichier audio attendu (corps brut ou multipart).');
      flux = bd as AsyncIterable<Buffer>;
    }
    if (!Number.isInteger(version)) throw new ErreurService('invalide', 'La version du son est attendue.', undefined, 'version');
    return { version, flux };
  }

  /**
   * The same handlers serve a universe (`/api/univers/:id/sons`, the caller's mode read from the query) and a system's
   * library (`/api/systemes/:sys/sons`, AD-sons-9): the address names the space, the service decides with the account's
   * right alone — no player mode there, a non-GM gets the 404 of an unknown identifier.
   */
  function monter(base: string, racine: string, systeme: boolean) {
    const esp = (request: { params: unknown }): Espace =>
      systeme ? { systeme: idDeChemin((request.params as { sys: string }).sys) } : idDeChemin((request.params as { id: string }).id);
    const act = (request: Parameters<typeof acteur>[0]): Acteur =>
      systeme ? { compteId: request.session!.id } : acteur(request);

    app.get(base, async (request) => {
      const a = act(request);
      return { sons: listerSons(app.db, a, esp(request), filtresDeRequete((request.query ?? {}) as Record<string, unknown>)) };
    });

    // Screen deposit: the key is drawn by the server, never typed.
    app.post(base, async (request) => {
      const a = act(request);
      const r = await recevoir(request as never);
      return deposerSon(app.db, a, esp(request), r.flux, r.nom ?? '', r.depot);
    });

    // « Used in » (AD-sons-8): the sections the reader reads, 50 per page, never a count of the others.
    app.get(`${base}/:cle`, async (request) => {
      const a = act(request);
      const u = esp(request);
      const cle = cleDe(request);
      const son = lireSon(app.db, a, u, cle);
      const p = Number(((request.query ?? {}) as Record<string, unknown>).page ?? 1);
      const page = utilisationsDeSon(app.db, a, u, cle, Number.isInteger(p) ? p : 1);
      return { ...son, utilisations: page.utilisations, page: page.page, suivante: page.suivante };
    });

    // The whole list of a section's sounds, replaced at once: no `version`, last write wins (AD-sons-7).
    app.put(`${racine}/fiches/:fid/sections/:sid/sons`, async (request) => {
      const a = act(request);
      const p = request.params as { fid: string; sid: string };
      const b = corps(request);
      if (!Array.isArray(b.sons)) throw new ErreurService('invalide', 'La liste des sons est attendue.', undefined, 'sons');
      const sons = poserSonsDeSection(app.db, a, esp(request), idDeChemin(p.fid), idDeChemin(p.sid), b.sons as EntreeSonSaisie[]);
      return { sons };
    });

    app.put(`${base}/:cle`, async (request) => {
      const a = act(request);
      const cle = cleDe(request);
      const r = await recevoir(request as never);
      return deposerSon(app.db, a, esp(request), r.flux, r.nom ?? cle, { ...r.depot, cle });
    });

    // Idempotent (B-122): already held here, 200 `inchange: true` and the row untouched.
    app.post(`${base}/:cle/importer`, async (request) => {
      const r = importerSon(app.db, act(request), esp(request), cleDe(request), {
        visibilite: visibiliteImport((request.body ?? {}) as Record<string, unknown>),
      });
      return { ...r.son, inchange: r.inchange };
    });

    // One route: the body is `{commun, bibliotheque}` (both parts at once) or, flat, the common part with its `version`.
    app.patch(`${base}/:cle`, async (request) => {
      const a = act(request);
      const b = corps(request);
      const u = esp(request);
      const cle = cleDe(request);
      const enveloppe = b.commun !== undefined || b.bibliotheque !== undefined;
      const commun = enveloppe ? b.commun : b;
      const biblio = enveloppe ? b.bibliotheque : undefined;
      if (commun === undefined && biblio === undefined) throw invalide('Rien à modifier.');
      // One transaction: a refusal of the library part (a system's sound seen from a universe) leaves the common part unwritten.
      const courante = app.db.transaction(() => {
        let c = cle;
        if (commun !== undefined) c = modifierSon(app.db, a, u, cle, modificationCommune(objet(commun))).cle;
        if (biblio !== undefined) modifierBibliotheque(app.db, a, u, c, modificationBibliotheque(objet(biblio)));
        return c;
      })();
      return lireSon(app.db, a, u, courante);
    });

    // The library part: last write wins, no `version`.
    app.patch(`${base}/:cle/bibliotheque`, async (request) => {
      const a = act(request);
      return modifierBibliotheque(app.db, a, esp(request), cleDe(request), modificationBibliotheque(corps(request)));
    });

    // Replaces the file; the `version` read from the common part rides in the query or a form field.
    app.put(`${base}/:cle/fichier`, async (request, reply) => {
      const a = act(request);
      const { version, flux } = await recevoirRemplacement(request);
      const r = await remplacerFichier(app.db, a, esp(request), cleDe(request), version, flux);
      return reply.send({ ...r.son, inchange: r.resultat === 'inchange' });
    });

    app.delete(`${base}/:cle`, async (request, reply) => {
      const vu = corps(request).vu;
      if (vu !== undefined && (!Array.isArray(vu) || !vu.every((x) => Number.isSafeInteger(x)))) {
        throw new ErreurService('invalide', 'La liste « vu » est une liste d\'identifiants de sections.', undefined, 'vu');
      }
      retirerDeBibliotheque(app.db, act(request), esp(request), cleDe(request), (vu ?? []) as number[]);
      return reply.code(204).send();
    });

    app.get(`${base}/:cle/fichier`, async (request, reply: FastifyReply) =>
      servirFichier(request, reply, ouvrirSon(app.db, act(request), esp(request), cleDe(request))),
    );
  }

  // The table of a sheet, read once (AD-table-1): the GM's, the file itself stays on the ranges route (AD-sons-4).
  app.get('/api/univers/:id/fiches/:fid/table', async (request) => {
    const a = acteur(request);
    const p = request.params as { fid: string; id: string };
    return tableDeFiche(app.db, a, idDeChemin(p.id), idDeChemin(p.fid));
  });

  monter('/api/univers/:id/sons', '/api/univers/:id', false);
  monter('/api/systemes/:sys/sons', '/api/systemes/:sys', true);


  // The global library (AD-sons-globale-1): no universe, no player mode; the role alone decides. An account that is a GM
  // nowhere gets the 404 of an unregistered path, byte for byte; a sound it does not see, the `introuvable` of an unknown key.
  const globale = async (request: { session?: { id: number } | null }, reply: FastifyReply) => {
    if (estMJQuelquePart(app.db, acteur(request as never).compteId)) return false;
    await reply.callNotFound();
    return true;
  };
  const compte = (request: unknown) => acteur(request as never).compteId;

  app.get('/api/sons', async (request, reply) => {
    if (await globale(request, reply)) return reply;
    const q = (request.query ?? {}) as Record<string, unknown>;
    const f = filtresGlobauxDeRequete(q);
    const lim = q.limite === undefined ? undefined : Number(q.limite);
    const apres = texte(q.apres, 'apres');
    return sonsGlobaux(app.db, compte(request), f, { apres, limite: lim });
  });

  app.get('/api/sons/:cle', async (request, reply) => {
    if (await globale(request, reply)) return reply;
    return lireSonGlobal(app.db, compte(request), cleDe(request));
  });

  app.get('/api/sons/:cle/fichier', async (request, reply: FastifyReply) => {
    if (await globale(request, reply)) return reply;
    return servirFichier(request, reply, ouvrirSonGlobal(app.db, compte(request), cleDe(request)));
  });

  app.patch('/api/sons/:cle', async (request, reply) => {
    if (await globale(request, reply)) return reply;
    const b = objet(corps(request));
    const m = modificationCommune(b);
    // The library's fields are not read by `modificationCommune`: the service refuses them (`invalide`, `champ`).
    Object.assign(m, modificationBibliotheque(b));
    return modifierSonGlobal(app.db, acteur(request), cleDe(request), m);
  });

  app.put('/api/sons/:cle/fichier', async (request, reply) => {
    if (await globale(request, reply)) return reply;
    const { version, flux } = await recevoirRemplacement(request);
    const r = await remplacerFichierGlobal(app.db, acteur(request), cleDe(request), version, flux);
    return reply.send({ ...r.son, inchange: r.inchange });
  });

  // Any signed-in account reads the generic categories and their values, in their order.
  app.get('/api/sons/tags', async () => ({ categories: lireCategoriesSons(app.db) }));
}
