import type { Db } from '../../db/db.js';
import { lireEtatJeu, lireHistoire, type Histoire, type Jeu } from '../../outils/swn/personnages/index.js';
import { resoudreFiche } from '../cles.js';
import { cleFicheValide } from '../cles-forme.js';
import { roleDe } from '../droits.js';
import { ErreurService, introuvable, refuse } from '../erreurs.js';
import { avecContexte } from '../historique.js';
import { fichierDeCle } from '../fichiers.js';
import { estImage } from '../fichiers-lecture.js';
import type { JetonRequete } from '../jetons.js';
import type { Acteur } from '../types.js';
import {
  erreurDeHistoire, ficheDunAutrePersonnage, peut, personnageParCle, poserLiensImport, poserPersonnage, remplacerParImport,
  type AvertissementImport, type LiensImport,
} from './personnages.js';

/**
 * Import of characters by the API (kanevas-personnages-import, AD-personnages-import-3 to 5): found by their key, created « sans
 * joueur », replayed without undoing what was gained. Nothing is counted in a batch here (the batch file does). The module
 * reads and computes; only `personnages.ts` touches the tables.
 */

export const MAX_PERSONNAGES = 100;
const MAX_REFUS = 1000;

export interface Compteurs { creees: number; mises_a_jour: number; inchangees: number; refusees: number }
export interface RefusPersonnage { cle: string; champ: string; raison: string }
export interface AvertissementPersonnage extends AvertissementImport { cle: string }
export interface RapportPersonnages {
  natures: { personnages: Compteurs };
  refus: RefusPersonnage[];
  refusTotal: number;
  /** A portrait or a sheet chosen on the screen and kept (AD-import-portrait-1); the element still goes through. */
  avertissements: AvertissementPersonnage[];
}

const invalideCorps = (champ: string, message: string) => new ErreurService('invalide', message, undefined, champ);
const objet = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
const CHAMPS = ['cle', 'histoire', 'etat_jeu', 'xp', 'credits', 'portrait', 'fiche'];

/** The request as a whole: a shape or a size that is wrong makes the whole request `invalide`, before any write. */
function lireFichier(corps: unknown): unknown[] {
  if (!objet(corps)) throw invalideCorps('corps', 'Le corps doit être un objet.');
  for (const k of Object.keys(corps)) if (k !== 'personnages') throw invalideCorps(k, `Champ inconnu : ${k}.`);
  const v = corps.personnages;
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw invalideCorps('personnages', 'personnages : une liste est attendue.');
  if (v.length > MAX_PERSONNAGES) throw invalideCorps('personnages', `personnages : ${MAX_PERSONNAGES} éléments au plus.`);
  return v;
}

/** A refusal of one item alone, with the path it names inside the item. */
class Refus extends Error {
  constructor(readonly champ: string | undefined, readonly raison: string) { super(raison); }
}

interface Voulu {
  cle: string; histoire: Histoire; jeu: Jeu | undefined; xp: number; credits: number;
  portrait: string | undefined; fiche: string | undefined;
}

function lireItem(brut: unknown): Voulu {
  if (!objet(brut)) throw new Refus(undefined, 'Un personnage est un objet.');
  const inconnu = Object.keys(brut).find((k) => !CHAMPS.includes(k));
  if (inconnu) throw new Refus(inconnu, 'Champ inconnu.');
  // A key of digits only would read as an id (AD-146): the key needs a letter.
  if (typeof brut.cle !== 'string' || !cleFicheValide(brut.cle) || brut.cle.length > 64 || !/\p{L}/u.test(brut.cle)) throw new Refus('cle', 'Clé invalide.');
  const nombre = (champ: 'xp' | 'credits') => {
    const x = brut[champ];
    if (x === undefined) return 0;
    if (typeof x !== 'number' || !Number.isInteger(x) || x < 0 || x > Number.MAX_SAFE_INTEGER) throw new Refus(champ, 'Un entier positif ou nul est attendu.');
    return x;
  };
  const xp = nombre('xp'), credits = nombre('credits');
  const h = lireHistoire(brut.histoire);
  if ('erreur' in h) throw new Refus(h.erreur.chemin, h.erreur.raison);
  let jeu: Jeu | undefined;
  if (brut.etat_jeu !== undefined) {
    const j = lireEtatJeu(brut.etat_jeu);
    if ('erreur' in j) throw new Refus(j.erreur.chemin, j.erreur.raison);
    jeu = j.jeu;
  }
  const reference = (champ: 'portrait' | 'fiche', raison: string) => {
    const x = brut[champ];
    if (x === undefined) return undefined;
    if (typeof x !== 'string' || x === '') throw new Refus(champ, raison);
    return x;
  };
  const portrait = reference('portrait', 'Une clé de fichier est attendue.');
  const fiche = reference('fiche', 'Une clé de fiche de la base est attendue.');
  return { cle: brut.cle, histoire: h.histoire, jeu, xp, credits, portrait, fiche };
}

/**
 * The file and the sheet an element names, resolved in the universe before any write: a file by its origin key, an image; a
 * sheet of the universe (never of the game system) of type `personnage` that no other character holds.
 */
function resoudreLiens(db: Db, universId: number, v: Voulu, personnageId: number | null): LiensImport {
  const liens: LiensImport = {};
  if (v.portrait !== undefined) {
    const f = fichierDeCle(db, universId, v.portrait);
    if (!f) throw new Refus('portrait', `Fichier inconnu : « ${v.portrait} ».`);
    if (!estImage(f.type)) throw new Refus('portrait', `Ce fichier n'est pas une image : « ${v.portrait} ».`);
    liens.portrait = f.id;
  }
  if (v.fiche !== undefined) {
    const id = resoudreFiche(db, universId, v.fiche)?.id;
    if (id === undefined) throw new Refus('fiche', `Fiche de la base inconnue : « ${v.fiche} ».`);
    const { type } = db.prepare('SELECT type FROM fiches WHERE id = ?').get(id) as { type: string };
    if (type !== 'personnage') throw new Refus('fiche', `Cette fiche de la base n'est pas un personnage : « ${v.fiche} ».`);
    if (ficheDunAutrePersonnage(db, id, personnageId)) {
      throw new Refus('fiche', `Cette fiche de la base est déjà reliée à un autre personnage : « ${v.fiche} ».`);
    }
    liens.fiche = id;
  }
  return liens;
}

/** Canonical JSON: keys sorted at every depth, so that the order of a file never changes equality. */
function canon(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`;
  if (objet(v)) return `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`;
  return JSON.stringify(v) ?? 'null';
}

/** The history compared: without the columns and the portrait (a file of the library, compared apart from the history). */
function sansPortrait(h: Histoire): string {
  const { xp: _xp, credits: _credits, libre: _libre, identite, ...reste } = h;
  const { portrait: _portrait, ...id } = identite ?? {};
  return canon({ ...reste, identite: id });
}

/**
 * Applies the file in one transaction, in the write context of the token (origin `import`, gesture `import`). The guard is
 * asked once for the whole request; an item is fully checked, calculation included, before it writes anything.
 */
export function importerPersonnages(db: Db, acteur: Acteur, universId: number, corps: unknown, jeton?: JetonRequete,
  lotId: number | null = null): RapportPersonnages {
  if (roleDe(db, universId, acteur.compteId) === null) throw introuvable();
  if (!peut(db, acteur, { universId, compteId: null }, 'importer')) throw refuse('Seul un MJ importe des personnages.');
  const items = lireFichier(corps);
  return avecContexte(db, { compteId: acteur.compteId, jetonId: jeton?.id ?? null, origine: 'import', lotId, geste: 'import' }, () => {
    const compteurs: Compteurs = { creees: 0, mises_a_jour: 0, inchangees: 0, refusees: 0 };
    const refus: RefusPersonnage[] = [];
    let refusTotal = 0;
    const avertissements: AvertissementPersonnage[] = [];
    const refuser = (cle: string, champ: string | undefined, raison: string) => {
      compteurs.refusees++;
      refusTotal++;
      if (refus.length < MAX_REFUS) refus.push({ cle, champ: champ ?? 'personnage', raison });
    };
    const vues = new Set<string>();
    for (const brut of items) {
      const cle = objet(brut) && typeof brut.cle === 'string' ? brut.cle : '';
      let applique: Applique;
      try {
        const v = lireItem(brut);
        if (vues.has(v.cle)) throw new Refus('cle', 'Clé en double dans le fichier.');
        vues.add(v.cle);
        // A savepoint per item: whatever it wrote before a refusal is undone.
        applique = db.transaction(() => appliquerItem(db, acteur, universId, v))();
      } catch (e) {
        if (e instanceof Refus) { refuser(cle, e.champ, e.raison); continue; }
        if (e instanceof ErreurService && (e.code === 'invalide' || e.code === 'conflit')) { refuser(cle, e.champ, e.message); continue; }
        throw e;
      }
      compteurs[applique.issue]++;
      avertissements.push(...applique.avertissements.map((a) => ({ cle, ...a })));
    }
    return { natures: { personnages: compteurs }, refus, refusTotal, avertissements };
  });
}

/** What one element did: its counter, and the warnings of a portrait or a sheet kept. */
interface Applique { issue: keyof Compteurs; avertissements: AvertissementImport[] }

function appliquerItem(db: Db, acteur: Acteur, universId: number, v: Voulu): Applique {
  const stocke = personnageParCle(db, universId, v.cle);
  const liens = resoudreLiens(db, universId, v, stocke?.id ?? null);
  // Equal to what is stored: nothing to compute (I-3), a stale character stays stale; only the portrait and the sheet may move.
  if (stocke && sansPortrait(stocke.histoire) === sansPortrait(v.histoire) && stocke.xp === v.xp && stocke.credits === v.credits) {
    if (liens.portrait === undefined && liens.fiche === undefined) return { issue: 'inchangees', avertissements: [] };
    const { pose, avertissements } = poserLiensImport(db, acteur, stocke.id, liens);
    return { issue: pose ? 'mises_a_jour' : 'inchangees', avertissements };
  }

  const erreur = erreurDeHistoire(db, universId, v.histoire, v.xp, v.credits, v.jeu);
  if (erreur !== null) throw new Refus('histoire', erreur);

  if (!stocke) {
    poserPersonnage(db, acteur, universId, {
      cle: v.cle, nom: v.histoire.identite!.nom!, histoire: v.histoire, ...(v.jeu === undefined ? {} : { etat_jeu: v.jeu }),
      xp: v.xp, credits: v.credits, compteId: null, liens, geste: 'import',
    });
    return { issue: 'creees', avertissements: [] };
  }
  // The file keeps what was gained: the stored levels are a prefix of its own, and the experience does not go down.
  const gardes = stocke.histoire.niveaux ?? [];
  const fichier = v.histoire.niveaux ?? [];
  if (gardes.length > fichier.length || gardes.some((n, i) => canon(n) !== canon(fichier[i]))) {
    throw new Refus('histoire.niveaux', "Ce personnage a gagné un niveau dans Kanevas que le fichier n'a pas : l'import ne le retire pas.");
  }
  if (v.xp < stocke.xp) throw new Refus('xp', "Ce personnage a de l'expérience que le fichier n'a pas : l'import ne la retire pas.");
  const { avertissements } = remplacerParImport(db, acteur, stocke.id, { histoire: v.histoire, xp: v.xp, credits: v.credits, liens });
  return { issue: 'mises_a_jour', avertissements };
}
