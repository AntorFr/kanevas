import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

import { ErreurService } from '../services/erreurs.js';
import { empreinte } from '../services/empreintes.js';
import type { JetonRequete } from '../services/jetons.js';
import { lireLot, noterDansLot, type Issue } from '../services/lots.js';
import { lotDeRequete } from '../services/import-fiches.js';
import { ErreurFichierTropLourd, fichiersMaxMo, limiterFlux } from '../services/reglages.js';
import {
  deposerSon,
  ErreurSonModifie,
  importerSon,
  lireSon,
  listerSons,
  modifierBibliotheque,
  modifierSon,
  ouvrirSon,
  remplacerFichier,
  retirerDeBibliotheque,
  utilisationsDeSon,
  type DepotSon,
  type EntreeSonSaisie,
  type Espace,
  type ModificationBibliotheque,
  type ModificationSon,
  type SonVue,
  type TypeSon,
  type VisibiliteSon,
} from '../services/sons.js';
import { placerSonsParReference } from '../services/sons-api.js';
import type { Acteur } from '../services/types.js';
import { createHash } from 'node:crypto';
import { filtresDeRequete, servirFichier } from './sons.js';

/** Sounds per page of `GET /sons` (AD-sons-api-1). */
export const SONS_PAR_PAGE = 50;

/**
 * Where the sound routes live. The universe's door and the system's (next slice) are the same code: the address names the
 * space and the guard of `routes/import.ts` has already read the level; the service decides the right (AD-sons-8).
 */
export interface PorteSons {
  /** The path prefixes, up to the space (`/api/v1/univers/:id`, …). */
  racines: readonly string[];
  /** The space a request addresses, read from the guarded `request.jeton`. */
  espace: (request: FastifyRequest) => Espace;
  /** Whether a request may carry `?lot=` (a universe's batch; a system's writes belong to none). */
  lots: boolean;
}

type Entetes = Record<string, string | string[] | undefined>;

const COMMUN = [
  'nom', 'type', 'description', 'source', 'auteur', 'licence', 'adresse', 'referenceOrigine', 'boucleSansCouture',
  'ecoute', 'prive', 'etiquettes',
] as const;
const BIBLIOTHEQUE = ['visibilite', 'etiquettesPropres', 'notes'] as const;

const objet = (v: unknown, champ: string): Record<string, unknown> => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new ErreurService('invalide', `« ${champ} » : un objet est attendu.`, undefined, champ);
  return v as Record<string, unknown>;
};

/** A part sent as a JSON string (form field or query) or already an object (JSON body). */
function partie(v: unknown, champ: string): Record<string, unknown> | undefined {
  if (v === undefined || v === null || v === '') return undefined;
  if (typeof v === 'string') {
    try { return objet(JSON.parse(v), champ); } catch (e) {
      if (e instanceof ErreurService) throw e;
      throw new ErreurService('invalide', `« ${champ} » : un JSON valide est attendu.`, undefined, champ);
    }
  }
  return objet(v, champ);
}

function sansInconnus(p: Record<string, unknown>, permis: readonly string[], champ: string): void {
  for (const k of Object.keys(p)) {
    if (!permis.includes(k)) throw new ErreurService('invalide', `« ${champ}.${k} » n'est pas un champ connu.`, undefined, champ);
  }
}

const texte = (v: unknown, nom: string): string | undefined => {
  if (v === undefined) return undefined;
  if (typeof v !== 'string') throw new ErreurService('invalide', `« ${nom} » doit être un texte.`, undefined, nom);
  return v;
};
const booleen = (v: unknown, nom: string): boolean | undefined => {
  if (v === undefined) return undefined;
  if (typeof v !== 'boolean') throw new ErreurService('invalide', `« ${nom} » doit être vrai ou faux.`, undefined, nom);
  return v;
};

/** The common part as the script sends it; `version` and `cle` only where the route reads them. */
function lireCommun(c: Record<string, unknown> | undefined, extras: readonly string[] = []): Omit<ModificationSon, 'version'> & { version?: unknown } {
  if (!c) return {};
  sansInconnus(c, [...COMMUN, ...extras], 'commun');
  const ref = c.referenceOrigine;
  if (ref !== undefined && ref !== null && typeof ref !== 'string') throw new ErreurService('invalide', '« referenceOrigine » doit être un texte.', undefined, 'referenceOrigine');
  const out: Omit<ModificationSon, 'version'> & { version?: unknown } = {
    nom: texte(c.nom, 'nom'),
    type: c.type as TypeSon | undefined,
    description: texte(c.description, 'description'),
    source: texte(c.source, 'source'),
    auteur: texte(c.auteur, 'auteur'),
    licence: texte(c.licence, 'licence'),
    adresse: texte(c.adresse, 'adresse'),
    referenceOrigine: ref as string | null | undefined,
    boucleSansCouture: booleen(c.boucleSansCouture, 'boucleSansCouture'),
    ecoute: booleen(c.ecoute, 'ecoute'),
    prive: booleen(c.prive, 'prive'),
    etiquettes: c.etiquettes as Record<string, string[]> | undefined,
    cle: texte(c.cle, 'cle'),
    version: c.version,
  };
  for (const k of Object.keys(out) as (keyof typeof out)[]) if (out[k] === undefined) delete out[k];
  return out;
}

function lireBibliotheque(b: Record<string, unknown> | undefined): ModificationBibliotheque | undefined {
  if (!b) return undefined;
  sansInconnus(b, BIBLIOTHEQUE, 'bibliotheque');
  const out: ModificationBibliotheque = {};
  if (b.visibilite !== undefined) out.visibilite = b.visibilite as VisibiliteSon;
  if (b.etiquettesPropres !== undefined) out.etiquettesPropres = b.etiquettesPropres as string[];
  if (b.notes !== undefined) out.notes = texte(b.notes, 'notes');
  return out;
}

/** What a deposit or a replacement carries: the bytes (or none), the name and the two parts. */
export interface EntreeSon {
  flux: AsyncIterable<Buffer> | null;
  nom?: string;
  commun?: Record<string, unknown>;
  bibliotheque?: Record<string, unknown>;
  /** A `version` field of a multipart replacement. */
  version?: unknown;
}

/**
 * Reads the request once, as a stream (AD-sons-api-1): `multipart/form-data` (the fields before the `fichier` part), the raw
 * bytes (the parts in the query), or a JSON body without a file. The body is never held whole.
 */
export async function lireEntreeSon(request: FastifyRequest): Promise<EntreeSon> {
  const q = (request.query ?? {}) as Record<string, unknown>;
  if (request.isMultipart()) {
    const part = await request.file();
    if (!part || part.fieldname !== 'fichier') throw new ErreurService('invalide', 'Champ « fichier » manquant.', undefined, 'fichier');
    const champ = (nom: string): unknown => {
      const f = part.fields[nom];
      return f && !Array.isArray(f) && f.type === 'field' ? f.value : undefined;
    };
    const flux = (async function* () {
      for await (const morceau of part.file) yield morceau as Buffer;
      if (part.file.truncated) throw new ErreurService('invalide', 'Envoi interrompu.', undefined, 'fichier');
    })();
    return {
      flux,
      nom: texte(champ('nom'), 'nom'),
      commun: partie(champ('commun'), 'commun'),
      bibliotheque: partie(champ('bibliotheque'), 'bibliotheque'),
      version: champ('version'),
    };
  }
  const b = request.body as unknown;
  if (b && typeof (b as { on?: unknown }).on === 'function' && !Array.isArray(b)) {
    return {
      flux: b as AsyncIterable<Buffer>,
      nom: texte(q.nom, 'nom'),
      commun: partie(q.commun, 'commun'),
      bibliotheque: partie(q.bibliotheque, 'bibliotheque'),
      version: q.version,
    };
  }
  const j = b === undefined || b === null ? {} : objet(b, 'corps');
  return {
    flux: null,
    nom: texte(j.nom ?? q.nom, 'nom'),
    commun: partie(j.commun ?? q.commun, 'commun'),
    bibliotheque: partie(j.bibliotheque ?? q.bibliotheque, 'bibliotheque'),
    version: j.version ?? q.version,
  };
}

/** The fingerprint of a sound's common part (AD-140's form, quoted in `If-Match`): its key and its `version`. */
export const empreinteCommune = (s: Pick<SonVue, 'cle' | 'version'>): string => empreinte({ son: s.cle, version: s.version });

/** `If-Match: "<empreinte>"` of a sound request: `undefined` when absent, 400 `if_match` when it is not a quoted fingerprint. */
function siEmpreinte(entetes: Entetes): string | undefined {
  const v = entetes['if-match'];
  if (v === undefined) return undefined;
  const m = typeof v === 'string' ? /^"([0-9a-f]{32})"$/.exec(v.trim()) : null;
  if (!m) throw new ErreurService('invalide', 'If-Match : une empreinte entre guillemets est attendue.', undefined, 'if_match');
  return m[1]!;
}

const mesure = (db: Parameters<typeof fichiersMaxMo>[0]) => fichiersMaxMo(db) * 1024 * 1024;

export type EtatSon = 'creee' | 'mise_a_jour' | 'inchangee';

/** The sound as the scripts read it: the view, its fingerprint and the state of the write. */
const reponse = (son: SonVue, etat: EtatSon) => ({ cle: son.cle, etat, empreinte: empreinteCommune(son), son });

const ISSUES: Record<string, Issue | 'supprimees'> = {
  creee: 'creees', mise_a_jour: 'mises_a_jour', inchangee: 'inchangees', supprimee: 'supprimees',
};

/**
 * Registers the sound routes of a space under each `racine`. One function for every door (the universe's now, the system's
 * next): the body reading, the `If-Match` and the batch count live here and nowhere else.
 */
export async function enregistrerRoutesSons(scope: FastifyInstance, app: FastifyInstance, porte: PorteSons): Promise<void> {
  const db = app.db;
  await scope.register(async (s) => {
    // Any `Content-Type` is a raw file body here (the type is sniffed from the bytes, AD-66); JSON and multipart keep their parsers.
    s.addContentTypeParser('*', (_request, payload, fait) => fait(null, payload));

    const jetonDe = (r: FastifyRequest) => r.jeton as JetonRequete;
    const acteurDe = (r: FastifyRequest): Acteur => ({ compteId: jetonDe(r).compteId });
    const cleDe = (r: FastifyRequest) => (r.params as { cle: string }).cle;
    const lotDe = (r: FastifyRequest): number | null => {
      const brut = (r.query as { lot?: unknown }).lot;
      if (brut !== undefined && !porte.lots) throw new ErreurService('invalide', 'Une écriture de système ne passe pas par un lot.', undefined, 'lot');
      return lotDeRequete(brut);
    };

    /** 413 before any byte is read when the declared length already is over the instance limit (B-135). */
    const gardeTaille = (r: FastifyRequest) => {
      const n = Number(r.headers['content-length']);
      if (Number.isFinite(n) && n > mesure(db)) throw new ErreurFichierTropLourd(fichiersMaxMo(db));
    };

    /** A write: batch open, outcome counted, a refusal counted with its key and code (not for a closed batch). */
    async function ecrire<T extends { etat: EtatSon | 'supprimee' }>(request: FastifyRequest, cle: string, fn: () => Promise<T>): Promise<T> {
      const lot = lotDe(request);
      const j = jetonDe(request);
      if (lot !== null && lireLot(db, j, lot, app.horloge()).closLe !== null) {
        throw new ErreurService('conflit', 'Le lot est clos.', 'lot_clos');
      }
      try {
        const r = await fn();
        if (lot !== null) noterDansLot(db, lot, 'sons', ISSUES[r.etat]!, [], app.horloge());
        return r;
      } catch (e) {
        if (e instanceof ErreurService && lot !== null) {
          noterDansLot(db, lot, 'sons', 'refusees', [
            { cle, objet: 'son', raison: e.message, gravite: 'refus', code: e.detail ?? e.code },
          ], app.horloge());
        }
        throw e;
      }
    }

    /** The version a write rests on: `If-Match` (the sound read now must still carry that fingerprint) or the body's `version`. */
    function versionDe(request: FastifyRequest, espace: Espace, cle: string, versionCorps: unknown, exiger: boolean): { version: number; parEntete: boolean } | null {
      const f = siEmpreinte(request.headers);
      const courant = f !== undefined || versionCorps !== undefined || exiger ? lireSon(db, acteurDe(request), espace, cle) : null;
      if (versionCorps !== undefined && (typeof versionCorps !== 'number' || !Number.isInteger(versionCorps))) {
        if (typeof versionCorps !== 'string' || !/^\d+$/.test(versionCorps)) {
          throw new ErreurService('invalide', 'La version du son est un entier.', undefined, 'version');
        }
      }
      const vc = versionCorps === undefined ? undefined : Number(versionCorps);
      if (f !== undefined && courant) {
        if (vc !== undefined && empreinteCommune({ cle: courant.cle, version: vc }) !== f) {
          throw new ErreurService('invalide', 'If-Match et version ne désignent pas la même version.', undefined, 'version');
        }
        if (empreinteCommune(courant) !== f) throw new ErreurSonModifie(courant, true);
        return { version: courant.version, parEntete: true };
      }
      if (vc !== undefined) return { version: vc, parEntete: false };
      if (exiger) throw new ErreurService('invalide', 'La version du son (If-Match ou « version ») est attendue.', undefined, 'version');
      return null;
    }

    const tenter = <T>(fn: () => T, parEntete: boolean): T => {
      try { return fn(); } catch (e) {
        if (e instanceof ErreurSonModifie && parEntete) throw new ErreurSonModifie(e.courant, true);
        throw e;
      }
    };

    /** Empty of any difference with the sound as read: the parts of a replay that change nothing. */
    function ecartCommun(cur: SonVue, c: ReturnType<typeof lireCommun>): ReturnType<typeof lireCommun> {
      const d: Record<string, unknown> = {};
      const memeSet = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
      for (const [k, v] of Object.entries(c)) {
        if (k === 'version' || v === undefined) continue;
        if (k === 'etiquettes') {
          const norm = (e: unknown) => Object.entries((e ?? {}) as Record<string, string[]>).filter(([, x]) => x.length > 0).sort(([a], [b]) => a.localeCompare(b)).map(([a, x]) => [a, [...x].sort()]);
          if (!memeSet(norm(v), norm(cur.etiquettes))) d[k] = v;
        } else if ((cur as unknown as Record<string, unknown>)[k] !== v) d[k] = v;
      }
      return d;
    }
    function ecartBibliotheque(cur: SonVue, b: ModificationBibliotheque): ModificationBibliotheque {
      const d: ModificationBibliotheque = {};
      if (b.visibilite !== undefined && b.visibilite !== cur.visibilite) d.visibilite = b.visibilite;
      if (b.notes !== undefined && b.notes !== (cur.notes ?? '')) d.notes = b.notes;
      if (b.etiquettesPropres !== undefined) {
        const n = (l: unknown) => (Array.isArray(l) ? l.map((x) => String(x).trim()).filter((x) => x !== '') : l);
        const a = n(b.etiquettesPropres);
        const mine = cur.etiquettesPropres.map((x) => x.toLowerCase()).sort();
        if (!Array.isArray(a) || JSON.stringify(a.map((x) => x.toLowerCase()).sort()) !== JSON.stringify([...new Set(mine)])) d.etiquettesPropres = b.etiquettesPropres;
      }
      return d;
    }

    /**
     * Writes the parts a script sent onto an existing sound, in one transaction: a refusal of one part (the library part of a
     * system's sound, `bibliotheque_systeme`) leaves the other unwritten. `version`: the one the caller rests on, or the current one
     * (a full `PUT` restates the sound). `ecart`: only what differs is written, so a replay writes nothing.
     */
    function ecrireParties(request: FastifyRequest, espace: Espace, cle: string, commun: ReturnType<typeof lireCommun>,
      biblio: ModificationBibliotheque | undefined, version: number | null, ecart: boolean): { son: SonVue; ecrit: boolean } {
      const a = acteurDe(request);
      return db.transaction(() => {
        const cur = lireSon(db, a, espace, cle);
        const c = ecart ? ecartCommun(cur, commun) : { ...commun };
        const b = biblio === undefined ? undefined : ecart ? ecartBibliotheque(cur, biblio) : biblio;
        // A library part sent for a sound the space does not own is refused whole, even when it would change nothing.
        if (biblio !== undefined && !cur.propre) modifierBibliotheque(db, a, espace, cur.cle, biblio);
        let ecrit = false;
        let k = cur.cle;
        if (Object.keys(c).length > 0) {
          const { version: _v, ...reste } = c as Record<string, unknown>;
          k = modifierSon(db, a, espace, cur.cle, { ...(reste as Omit<ModificationSon, 'version'>), version: version ?? cur.version }).cle;
          ecrit = true;
        }
        if (b !== undefined && Object.keys(b).length > 0) { modifierBibliotheque(db, a, espace, k, b); ecrit = true; }
        return { son: ecrit ? lireSon(db, a, espace, k) : cur, ecrit };
      })();
    }

    /** The hash of a stream read to its end and thrown away: the replay's comparison, within the instance limit. */
    async function empreinteDuFlux(flux: AsyncIterable<Buffer>): Promise<string> {
      const h = createHash('sha256');
      for await (const m of limiterFlux(flux, fichiersMaxMo(db))) h.update(m);
      return h.digest('hex');
    }

    for (const racine of porte.racines) {
      const base = `${racine}/sons`;
      const portee = { config: { portee: 'contenu' as const } };

      s.get(base, portee, async (request) => {
        const q = { ...(request.query as Record<string, unknown>) };
        // Aliases of the contract: `q` for `texte`, `tag` for `etiquette`, `ecoutes` for `ecoute`.
        if (q.texte === undefined && q.q !== undefined) q.texte = q.q;
        if (q.etiquette === undefined && q.tag !== undefined) q.etiquette = q.tag;
        if (q.ecoute === undefined && q.ecoutes !== undefined) q.ecoute = q.ecoutes;
        const apres = q.apres;
        if (apres !== undefined && typeof apres !== 'string') throw new ErreurService('invalide', '« apres » est une clé de son.', undefined, 'apres');
        const toutes = listerSons(db, acteurDe(request), porte.espace(request), filtresDeRequete(q));
        let debut = 0;
        if (apres !== undefined && apres !== '') {
          const i = toutes.findIndex((x) => x.cle === apres);
          if (i < 0) throw new ErreurService('invalide', '« apres » ne désigne aucun son de cette liste.', undefined, 'apres');
          debut = i + 1;
        }
        const page = toutes.slice(debut, debut + SONS_PAR_PAGE);
        const reste = toutes.length > debut + SONS_PAR_PAGE;
        return { sons: page, suivante: reste ? page[page.length - 1]!.cle : null };
      });

      s.get(`${base}/:cle`, portee, async (request, reply) => {
        const a = acteurDe(request);
        const espace = porte.espace(request);
        const cle = cleDe(request);
        const son = lireSon(db, a, espace, cle);
        const p = Number((request.query as Record<string, unknown>).page ?? 1);
        const page = utilisationsDeSon(db, a, espace, cle, Number.isInteger(p) ? p : 1);
        const e = empreinteCommune(son);
        reply.header('ETag', `"${e}"`);
        return { ...son, empreinte: e, utilisations: page.utilisations, page: page.page, suivante: page.suivante };
      });

      s.get(`${base}/:cle/fichier`, portee, async (request, reply) =>
        servirFichier(request, reply, ouvrirSon(db, acteurDe(request), porte.espace(request), cleDe(request))));

      s.put(`${base}/:cle`, portee, async (request) => {
        const cle = cleDe(request);
        return ecrire(request, cle, async () => {
          const a = acteurDe(request);
          const espace = porte.espace(request);
          if (request.isMultipart() || request.body) gardeTaille(request);
          const e = await lireEntreeSon(request);
          const commun = lireCommun(e.commun);
          if ('cle' in commun || 'version' in commun) throw new ErreurService('invalide', 'La clé et la version ne se posent pas par un PUT.', undefined, 'commun');
          const biblio = lireBibliotheque(e.bibliotheque);
          let existant: SonVue | null = null;
          try { existant = lireSon(db, a, espace, cle); } catch (x) {
            if (!(x instanceof ErreurService) || x.code !== 'introuvable') throw x;
          }
          if (existant) {
            // A replay: the same bytes (or none sent), then only what differs is written.
            if (e.flux) {
              const sha = await empreinteDuFlux(e.flux);
              if (sha !== ouvrirSon(db, a, espace, cle).empreinte) {
                throw new ErreurService('conflit', 'Cette clé porte un autre fichier : PUT …/fichier le remplace.', 'son_existant');
              }
            }
            if (e.nom !== undefined) (commun as Record<string, unknown>).nom = e.nom;
            const r = ecrireParties(request, espace, cle, commun, biblio, null, true);
            return reponse(r.son, r.ecrit ? 'mise_a_jour' : 'inchangee');
          }
          if (!e.flux) throw new ErreurService('introuvable', 'Introuvable.');
          const depot: DepotSon = {
            type: (commun.type ?? undefined) as TypeSon,
            visibilite: biblio?.visibilite,
            description: commun.description,
            source: commun.source,
            auteur: commun.auteur,
            licence: commun.licence,
            adresse: commun.adresse,
            referenceOrigine: commun.referenceOrigine,
            boucleSansCouture: commun.boucleSansCouture,
            cle,
          };
          const cree = await deposerSon(db, a, espace, e.flux, e.nom ?? commun.nom ?? cle, depot);
          const { type: _t, description: _d, source: _s, auteur: _au, licence: _l, adresse: _ad, referenceOrigine: _r, boucleSansCouture: _b, nom: _n, ...reste } = commun as Record<string, unknown>;
          const { visibilite: _v, ...resteBiblio } = biblio ?? {};
          const suite = ecrireParties(request, espace, cree.cle, reste as ReturnType<typeof lireCommun>,
            Object.keys(resteBiblio).length > 0 ? resteBiblio : undefined, null, false);
          return reponse(suite.son, 'creee');
        });
      });

      s.put(`${base}/:cle/fichier`, portee, async (request) => {
        const cle = cleDe(request);
        return ecrire(request, cle, async () => {
          const a = acteurDe(request);
          const espace = porte.espace(request);
          gardeTaille(request);
          const e = await lireEntreeSon(request);
          if (!e.flux) throw new ErreurService('invalide', 'Fichier audio attendu (corps brut ou multipart).', undefined, 'fichier');
          const v = versionDe(request, espace, cle, e.version, true)!;
          const r = await remplacerFichier(db, a, espace, cle, v.version, e.flux).catch((x) => {
            if (x instanceof ErreurSonModifie && v.parEntete) throw new ErreurSonModifie(x.courant, true);
            throw x;
          });
          return reponse(r.son, r.resultat === 'inchange' ? 'inchangee' : 'mise_a_jour');
        });
      });

      s.post(`${base}/:cle/importer`, portee, async (request) => {
        const cle = cleDe(request);
        return ecrire(request, cle, async () => {
          const b = request.body === undefined || request.body === null ? {} : objet(request.body, 'corps');
          const vis = b.visibilite;
          if (vis !== undefined && typeof vis !== 'string') throw new ErreurService('invalide', 'Visibilité inconnue.', undefined, 'visibilite');
          const r = importerSon(db, acteurDe(request), porte.espace(request), cle, { visibilite: vis as VisibiliteSon | undefined });
          return reponse(r.son, r.inchange ? 'inchangee' : 'creee');
        });
      });

      s.patch(`${base}/:cle`, portee, async (request) => {
        const cle = cleDe(request);
        return ecrire(request, cle, async () => {
          const a = acteurDe(request);
          const espace = porte.espace(request);
          const b = objet(request.body ?? {}, 'corps');
          sansInconnus(b, ['commun', 'bibliotheque'], 'corps');
          const commun = lireCommun(partie(b.commun, 'commun'), ['cle', 'version']);
          const biblio = lireBibliotheque(partie(b.bibliotheque, 'bibliotheque'));
          if (b.commun === undefined && b.bibliotheque === undefined) throw new ErreurService('invalide', 'Rien à modifier.');
          const aCommun = b.commun !== undefined;
          const v = aCommun ? versionDe(request, espace, cle, commun.version, true)! : versionDe(request, espace, cle, undefined, false);
          const r = tenter(() => db.transaction(() => {
            const a2 = a;
            let k = cle;
            if (aCommun) {
              const { version: _v, ...reste } = commun as Record<string, unknown>;
              k = modifierSon(db, a2, espace, cle, { ...(reste as Omit<ModificationSon, 'version'>), version: v!.version }).cle;
            }
            if (biblio !== undefined) modifierBibliotheque(db, a2, espace, k, biblio);
            return lireSon(db, a2, espace, k);
          })(), v?.parEntete ?? false);
          return reponse(r, 'mise_a_jour');
        });
      });

      s.delete(`${base}/:cle`, portee, async (request, reply) => {
        const cle = cleDe(request);
        await ecrire(request, cle, async () => {
          const q = (request.query ?? {}) as Record<string, unknown>;
          const b = request.body === undefined || request.body === null || typeof request.body !== 'object' ? {} : (request.body as Record<string, unknown>);
          let vu: unknown = b.vu ?? (q.vu === undefined ? undefined : String(q.vu).split(',').filter((x) => x !== '').map(Number));
          if (vu === undefined) vu = [];
          if (!Array.isArray(vu) || !vu.every((x) => Number.isSafeInteger(x))) {
            throw new ErreurService('invalide', "La liste « vu » est une liste d'identifiants de sections.", undefined, 'vu');
          }
          retirerDeBibliotheque(db, acteurDe(request), porte.espace(request), cle, vu as number[]);
          return { etat: 'supprimee' as const };
        });
        return reply.code(204).send();
      });

      // The whole ordered list of a section, replaced at once (AD-sons-7): a sound seen only in the global library is imported on the way.
      s.put(`${racine}/fiches/:fid/sections/:scid/sons`, portee, async (request) => {
        // `:scid`, never `:sid`: the guard of the scope reads `sid` as a system's id.
        const { fid, scid } = request.params as { fid: string; scid: string };
        return ecrire(request, `${fid}/${scid}`, async () => {
          const b = request.body;
          const liste = Array.isArray(b) ? b : b && typeof b === 'object' ? (b as { sons?: unknown }).sons : undefined;
          if (!Array.isArray(liste)) throw new ErreurService('invalide', 'La liste des sons est attendue.', undefined, 'sons');
          const entrees = liste.map((x) => {
            const o = objet(x, 'sons') as Record<string, unknown>;
            if (o.cle !== undefined && o.son === undefined) { const { cle, ...r } = o; return { ...r, son: cle } as EntreeSonSaisie; }
            return o as EntreeSonSaisie;
          });
          const espace = porte.espace(request);
          const universId = typeof espace === 'number' ? espace : 'univers' in espace ? espace.univers : jetonDe(request).universId;
          const r = placerSonsParReference(db, acteurDe(request), universId, fid, scid, entrees);
          const etat: EtatSon = r.change ? 'mise_a_jour' : 'inchangee';
          return { sons: r.sons, etat };
        });
      });
    }
  });
}
