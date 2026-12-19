// The illustration of a body (AD-carte-2): one read under the guard of `lireInterieur`, then a WebP drawn by the Wasm core in
// a worker thread (never on the request thread), two renders at a time, kept in a derived cache on the volume (AD-142).
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';

import { cacheAstresDir } from '../../config/env.js';
import type { Db } from '../../db/db.js';
import { chargerModule } from '../../wasm/charger.js';
import { ErreurService, introuvable } from '../erreurs.js';
import { ajouterFichier } from '../fichiers.js';
import { ecrireDerive } from '../stockage.js';
import type { Acteur } from '../types.js';
import { exigerEcritureGalaxie } from './galaxies.js';
import { lireInterieur } from './interieur.js';

export const COTE_MIN = 64;
export const COTE_MAX = 2048;
/** Renders in progress at once; the next ones wait their turn (no error). */
export const RENDUS_SIMULTANES = 2;
const DELAI_RENDU_MS = 60_000;

interface Coeur { version_rendu(): number }

/** The optional lighting of a picture (AD-aspects-socle-1): `angle` in degrees, `lumiere` as `#rrggbb`. Not quantised here. */
export interface Eclairage { angle?: number; lumiere?: string }

let coeur: Coeur | undefined;
try {
  coeur = await chargerModule<Coeur>('coeur');
} catch {
  coeur = undefined;
}

/** The size of a photograph (`dessiner_scene`): a planet or a moon is taken on its sky, `largeur × hauteur`. */
export interface Scene { largeur: number; hauteur: number }

/** Draws `aspectJson` at `cote` pixels — or, with `scene`, its photograph at that size — and returns the WebP bytes; rejects on any failure. */
export type Rendeur = (aspectJson: string, cote: number, versionRendu: number, eclairage?: Eclairage, scene?: Scene) => Promise<Uint8Array>;

/** The kinds a photograph is taken of (the core's planets; a moon takes the same kinds). */
const PLANETES = new Set(['tellurique', 'verrouillee', 'glace', 'rocheux', 'lave', 'gazeuse']);

/** The photograph of a body of `cote` asked: 4 wide for 3 high, as the panel's frame, its width at most the core's 2048. */
export function tailleScene(cote: number): Scene {
  const largeur = Math.min(2048, Math.round((cote * 4) / 3));
  return { largeur, hauteur: Math.round((largeur * 3) / 4) };
}

export interface DepsIllustration {
  /** Replaces the worker (tests). It still runs under the queue. */
  rendre?: Rendeur;
  /** Replaces the cache directory (tests). */
  racine?: string;
  /** Replaces the version of the renderer (tests). */
  versionRendu?: number;
}

export interface IllustrationVue {
  /** The value of the `ETag` header, quoted. */
  etag: string;
  type: 'image/webp';
  /** The image; `null` when the caller already holds it (`siEtag` matches): nothing was read nor rendered. */
  octets: Buffer | null;
}

/** The worker: a thread of its own per render, so a crash or a hang costs only that render. */
const rendreParWorker: Rendeur = (aspectJson, cote, versionRendu, eclairage = {}, scene) => new Promise((resolve, reject) => {
  const ici = fileURLToPath(import.meta.url);
  const fichier = pathToFileURL(join(dirname(ici), `illustration-worker${ici.endsWith('.ts') ? '.ts' : '.js'}`)).href;
  // `eval` so that one call serves the compiled server and the sources: from `.ts` (tests, `npm run dev`) the thread registers tsx first.
  const charge = ici.endsWith('.ts')
    ? `import('tsx/esm/api').then((m) => { m.register(); return import(${JSON.stringify(fichier)}); })`
    : `import(${JSON.stringify(fichier)})`;
  const worker = new Worker(charge, { eval: true, workerData: { aspectJson, cote, versionRendu, angle: eclairage.angle, lumiere: eclairage.lumiere, scene } });
  let fini = false;
  const finir = (fn: () => void) => {
    if (fini) return;
    fini = true;
    clearTimeout(minuteur);
    void worker.terminate();
    fn();
  };
  const minuteur = setTimeout(() => finir(() => reject(new Error('timeout'))), DELAI_RENDU_MS);
  worker.once('message', (m: { ok: boolean; octets?: Uint8Array }) => finir(() => (m.ok && m.octets ? resolve(m.octets) : reject(new Error('render')))));
  worker.once('error', () => finir(() => reject(new Error('render'))));
  worker.once('exit', () => finir(() => reject(new Error('render'))));
});

// A queue shared by the process: at most `RENDUS_SIMULTANES` renders run, whatever renderer does the work.
let enCours = 0;
const attente: Array<() => void> = [];
async function sousFile<T>(travail: () => Promise<T>): Promise<T> {
  if (enCours >= RENDUS_SIMULTANES) await new Promise<void>((suite) => attente.push(suite));
  else enCours++;
  try {
    return await travail();
  } finally {
    const suivant = attente.shift();
    if (suivant) suivant(); // the slot passes to the next one
    else enCours--;
  }
}

// The same picture asked twice at once is rendered once.
const enVol = new Map<string, Promise<Buffer>>();

/** JSON with the keys sorted at every level: the same aspect always gives the same text. */
function canonique(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonique).join(',')}]`;
  if (v !== null && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).sort().map((k) => `${JSON.stringify(k)}:${canonique(o[k])}`).join(',')}}`;
  }
  return JSON.stringify(v) ?? 'null';
}

const indisponible = () => new ErreurService('indisponible', 'Illustration indisponible.', 'indisponible');

/** Whether a `If-None-Match` header names this entity tag (`*`, a list, weak or strong). */
export function etagCorrespond(siAucune: string | undefined, etag: string): boolean {
  if (!siAucune) return false;
  return siAucune.split(',').map((t) => t.trim().replace(/^W\//, '')).some((t) => t === '*' || t === etag);
}

/**
 * The picture of the body `cle` of the system at `(q, r)`, `cote` pixels wide. A star, a comet, a planet or a moon of a planet's
 * kind is its photograph, as the reference takes it (carte-allure): its starry sky, a comet's star glowing beyond the top, and
 * a moon's planet large in the corner behind it, `tailleScene(cote)` (4 wide for 3 high, `cote` high, its width at most the
 * core's 2048); any other body (a formation's kind on a planet) is its own picture on transparency, `cote` square. The guards are those of `lireInterieur`
 * (unknown hexagon, hidden system, unknown `cle`: the same `introuvable`); a `cote` that is not an integer in [64, 2048] is
 * `invalide` (`champ: 'cote'`). A render that fails is `indisponible`, with no cause and no half file.
 */
export async function illustrationAstre(
  db: Db, acteur: Acteur, universId: number, galaxieId: number, q: number, r: number, cle: string, cote: number,
  options: { siEtag?: string; angle?: string; lumiere?: string } = {}, deps: DepsIllustration = {},
): Promise<IllustrationVue> {
  const interieur = lireInterieur(db, acteur, universId, galaxieId, q, r);
  const astre = interieur.astres.find((a) => a.cle === cle);
  if (!astre) throw introuvable();
  if (!Number.isInteger(cote) || cote < COTE_MIN || cote > COTE_MAX) {
    throw new ErreurService('invalide', `La taille de l'illustration doit être un entier entre ${COTE_MIN} et ${COTE_MAX}.`, undefined, 'cote');
  }
  const eclairage: Eclairage = {};
  if (options.angle !== undefined) {
    const a = /^\d{1,3}$/.test(options.angle) ? Number(options.angle) : NaN;
    if (!(a >= 0 && a < 360)) throw new ErreurService('invalide', "L'angle doit être un entier entre 0 et 359.", undefined, 'angle');
    eclairage.angle = a;
  }
  if (options.lumiere !== undefined) {
    if (!/^[0-9a-fA-F]{6}$/.test(options.lumiere)) throw new ErreurService('invalide', 'La lumière doit être une couleur de six chiffres hexadécimaux.', undefined, 'lumiere');
    eclairage.lumiere = `#${options.lumiere.toLowerCase()}`;
  }
  const version = deps.versionRendu ?? coeur?.version_rendu();
  if (version === undefined) throw indisponible();
  // A star's type is one of the core's stars and a comet's its comet (`types_astre`): both are photographed too.
  const photo = astre.genre === 'etoile' || astre.genre === 'comete' || PLANETES.has(astre.type);
  const parent = astre.genre === 'lune' && astre.parent_cle !== null ? interieur.astres.find((a) => a.cle === astre.parent_cle) : undefined;
  const mere = PLANETES.has(astre.type) && parent && PLANETES.has(parent.type) ? { type: parent.type, taille: parent.taille, aspect: parent.aspect } : undefined;
  const aspect = { type: astre.type, taille: astre.taille, aspect: astre.aspect, ...(mere ? { mere } : {}) };
  const scene = photo ? tailleScene(cote) : undefined;
  const hash = createHash('sha256')
    .update(`${version}\n${canonique(aspect)}\n${cote}\n${eclairage.angle ?? '-'}\n${eclairage.lumiere ?? '-'}${scene ? `\nscene ${scene.largeur}x${scene.hauteur}` : ''}`)
    .digest('hex');
  const etag = `"${hash}"`;
  if (etagCorrespond(options.siEtag, etag)) return { etag, type: 'image/webp', octets: null };

  const racine = deps.racine ?? cacheAstresDir;
  const nom = `${hash}.webp`;
  try {
    return { etag, type: 'image/webp', octets: await octetsDe(racine, nom, JSON.stringify(aspect), cote, version, eclairage, deps.rendre ?? rendreParWorker, scene) };
  } catch {
    throw indisponible();
  }
}

async function octetsDe(
  racine: string, nom: string, aspectJson: string, cote: number, version: number, eclairage: Eclairage, rendre: Rendeur, scene?: Scene,
): Promise<Buffer> {
  try {
    return await readFile(join(racine, nom));
  } catch {
    // Not cached (or unreadable): render it.
  }
  const cle = join(racine, nom);
  const deja = enVol.get(cle);
  if (deja) return deja;
  const travail = sousFile(async () => {
    const octets = Buffer.from(await (scene ? rendre(aspectJson, cote, version, eclairage, scene) : rendre(aspectJson, cote, version, eclairage)));
    await ecrireDerive(racine, nom, octets);
    return octets;
  }).finally(() => enVol.delete(cle));
  enVol.set(cle, travail);
  return travail;
}

export interface FicheIllustree { fichierId: number; ficheId: number; titre: string }

/**
 * « Illustrer la fiche » (AD-liens-4): the picture of the body `cle`, at the `cote` of the dialog, added to the illustration of
 * its linked sheet through the media library (AD-117). Same guards as the read (hidden system: `introuvable`), then the write
 * guard (a player: `refuse`); a body linked to no sheet is `non_liee`. The bytes are those of the picture route at that `cote`
 * (same render, same cache). A failed render is `rendu_indisponible` and adds no file. Writes no row of `swn_*`.
 */
export async function illustrerFiche(
  db: Db, acteur: Acteur, universId: number, galaxieId: number, q: number, r: number, cle: string, cote: number,
  deps: DepsIllustration & { racineFichiers?: string } = {},
): Promise<FicheIllustree> {
  const astre = lireInterieur(db, acteur, universId, galaxieId, q, r).astres.find((a) => a.cle === cle);
  if (!astre) throw introuvable();
  exigerEcritureGalaxie(db, acteur, universId, galaxieId);
  if (!astre.fiche) throw new ErreurService('invalide', "Ce corps n'est lié à aucune fiche.", 'non_liee');
  let vue: IllustrationVue;
  try {
    vue = await illustrationAstre(db, acteur, universId, galaxieId, q, r, cle, cote, {}, deps);
  } catch (e) {
    if (e instanceof ErreurService && e.code === 'indisponible') throw new ErreurService('indisponible', e.message, 'rendu_indisponible');
    throw e;
  }
  if (!vue.octets) throw new ErreurService('indisponible', 'Illustration indisponible.', 'rendu_indisponible');
  const nom = `${(astre.nom ?? '').trim() || astre.cle}.webp`;
  const fichier = await ajouterFichier(db, acteur, universId, Readable.from([vue.octets]), nom, { ou: 'illustration', ficheId: astre.fiche.id }, ...(deps.racineFichiers ? [deps.racineFichiers] : []));
  return { fichierId: fichier.id, ficheId: astre.fiche.id, titre: astre.fiche.titre };
}
