// Reading of the atlas of a system (AD-atlas-2, AD-atlas-3): a pure function, no database, no write. It checks the
// shape and the bounds of the JSON body, collects EVERY refusal with its path, and returns the normalised items.
// What a type, an aspect or a formation may carry is decided by the Rust core (AD-140): nothing of its bounds is
// copied here. The resolution of `fiche` (a sheet's key (`cle`, or a former key)) is the application's (`appliquerAtlas`, below), which
// writes through the functions of `ecriture-systeme.ts` only (AD-edition-1): no `INSERT` / `UPDATE` of the system's tables here.
import type { Db } from '../../db/db.js';
import { peutVoirFiche, roleDe } from '../droits.js';
import { ErreurService } from '../erreurs.js';
import type { Acteur } from '../types.js';
import { apresEcriture, sansSignal } from './ecriture-carte.js';
import {
  ajouterAstre, ajouterEtoile, ajouterZone, DESCRIPTION_MAX, leCoeur, lierAstre, lierZone, modifierAstre, modifierZone, NOM_MAX,
  ORBITE_MAX, poserTransition, poserVoile, TAILLE_MAX,
} from './ecriture-systeme.js';
import { exigerEcritureGalaxie } from './galaxies.js';
import { COULEURS_ELEMENT, GENRES_ELEMENT, ICONES_ELEMENT, materiauxValides, photoValide } from './elements-aspect.js';
import { importerElement, type ElementImporte } from './ecriture-elements.js';
import { HORS_SYNCHRO } from './import-galaxie.js';

export const MAX_ETOILES = 8, MAX_CORPS = 80, MAX_LUNES = 24, MAX_ZONES_ATLAS = 40, MAX_POINTS = 40, MAX_ELEMENTS_ATLAS = 100;
/** Refusals kept in the report; the rest is only counted (as the galaxy import's). */
export const MAX_REFUS_ATLAS = 1000;
/** Same pattern as the galaxy import's `cle`. */
const CLE = /^[a-z0-9][a-z0-9-]{0,63}$/;
const FICHE_MAX = 200;

export interface RefusAtlas { chemin: string; champ: string; raison: string }

export interface EtoileAtlas {
  cle: string; type: string; nom: string | null; rang: number; orbite: number; heure: number; taille: number;
  aspect: Record<string, unknown> | null; fiche: string | null;
  /** The file said `etat` without an `aspect`: the key is merged into the row's aspect, never replaces it. */
  fusion?: boolean;
}
export interface LuneAtlas {
  cle: string; type: string; nom: string | null; orbite: number; heure: number; taille: number;
  aspect: Record<string, unknown> | null; fiche: string | null; description: string | null;
}
export interface CorpsAtlas extends LuneAtlas {
  /** `cle` of the star the body orbits (never null: the main star when the file does not say). */
  etoile: string | null;
  lunes: LuneAtlas[];
}
/** `etoile`: the `cle` of the star the point turns round (the main one when the file does not say). */
export interface PointAtlas extends LuneAtlas { etoile: string | null }
export interface ZoneAtlas {
  cle: string; forme: 'anneau' | 'nuage'; nom: string | null; parametres: Record<string, unknown>;
  /** `cle` of the star the formation turns round; `null` when the file does not say (a row keeps its star). */
  etoile: string | null;
  fiche: string | null; description: string | null;
}
/** An element of the atlas (AD-145): a body by its `cle` (`sur`) or an orbit and an hour, a sheet by its `cle`. */
export interface ElementAtlas extends ElementImporte { fiche: string | null }
export interface Atlas {
  /** `undefined`: the file says nothing (unchanged); `null`: the core's default radius. */
  transition?: number | null;
  /** `undefined`: the file says nothing (unchanged); `null`: no veil; else `#rrggbb`. */
  voile?: string | null;
  etoiles: EtoileAtlas[];
  corps: CorpsAtlas[];
  zones: ZoneAtlas[];
  points: PointAtlas[];
  elements: ElementAtlas[];
}
/** A key of an aspect the core does not know (B-114): the body is imported without it and the report names it. */
export interface NonRendu { chemin: string; cle: string }
export type LectureAtlas =
  | { ok: true; atlas: Atlas; nonRendu?: NonRendu[]; nonRenduTotal?: number }
  | { ok: false; refus: RefusAtlas[]; refusTotal: number };

type Obj = Record<string, unknown>;
const objet = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);
const present = (o: Obj, k: string): boolean => Object.hasOwn(o, k) && o[k] !== undefined;

class Lecteur {
  readonly refus: RefusAtlas[] = [];
  total = 0;
  readonly nonRendu: NonRendu[] = [];
  nonRenduTotal = 0;
  readonly cles = new Set<string>();

  refuser(chemin: string, champ: string, raison: string): void {
    this.total++;
    if (this.refus.length < MAX_REFUS_ATLAS) this.refus.push({ chemin, champ, raison });
  }

  /** Unknown keys are refused, each at its own path. */
  inconnues(o: Obj, permis: readonly string[], base: string): void {
    for (const k of Object.keys(o)) if (!permis.includes(k)) this.refuser(base + k, k, `Champ inconnu : ${k}.`);
  }

  /** The list under `cle`, or `[]` when absent; a wrong type or too many items is refused at the list's path. */
  liste(o: Obj, k: string, max: number, base: string): unknown[] {
    if (!present(o, k)) return [];
    const v = o[k];
    if (!Array.isArray(v)) { this.refuser(base + k, k, `${k} : une liste est attendue.`); return []; }
    if (v.length > max) {
      this.refuser(base + k, k, `${k} : ${max} éléments au plus.`);
      return v.slice(0, max);
    }
    return v;
  }

  cle(o: Obj, base: string): string {
    const v = o.cle;
    if (typeof v !== 'string' || !CLE.test(v)) {
      this.refuser(`${base}cle`, 'cle', 'La clé : minuscules, chiffres et tirets, 64 caractères au plus.');
      return '';
    }
    if (this.cles.has(v)) this.refuser(`${base}cle`, 'cle', 'Clé déjà utilisée dans ce système.');
    this.cles.add(v);
    return v;
  }

  nom(o: Obj, base: string): string | null {
    if (!present(o, 'nom') || o.nom === null) return null;
    if (typeof o.nom !== 'string' || o.nom.trim().length > NOM_MAX) {
      this.refuser(`${base}nom`, 'nom', `Le nom : ${NOM_MAX} caractères au plus.`);
      return null;
    }
    return o.nom.trim() || null;
  }

  description(o: Obj, base: string): string | null {
    if (!present(o, 'description') || o.description === null) return null;
    if (typeof o.description !== 'string' || o.description.length > DESCRIPTION_MAX) {
      this.refuser(`${base}description`, 'description', 'La description : 2 000 caractères au plus.');
      return null;
    }
    return o.description || null;
  }

  fiche(o: Obj, base: string): string | null {
    if (!present(o, 'fiche') || o.fiche === null) return null;
    if (typeof o.fiche !== 'string' || o.fiche === '' || o.fiche.length > FICHE_MAX) {
      this.refuser(`${base}fiche`, 'fiche', 'La fiche : la clé d\'une fiche déjà importée.');
      return null;
    }
    return o.fiche;
  }

  nombre(o: Obj, k: string, base: string, ok: (n: number) => boolean, raison: string, requis = true, defaut = 0): number {
    if (!present(o, k)) {
      if (requis) this.refuser(`${base}${k}`, k, `${k} : requis.`);
      return defaut;
    }
    const v = o[k];
    if (typeof v !== 'number' || !Number.isFinite(v) || !ok(v)) {
      this.refuser(`${base}${k}`, k, raison);
      return defaut;
    }
    return v;
  }

  orbite(o: Obj, base: string, requis: boolean): number {
    return this.nombre(o, 'orbite', base, (n) => n >= 0 && n <= ORBITE_MAX, `L'orbite : de 0 à ${ORBITE_MAX}.`, requis);
  }
  heure(o: Obj, base: string, requis: boolean): number {
    return this.nombre(o, 'heure', base, (n) => n >= 0 && n < 12, "L'heure : de 0 incluse à 12 exclue.", requis);
  }
  taille(o: Obj, base: string): number {
    return this.nombre(o, 'taille', base, (n) => n > 0 && n <= TAILLE_MAX, `La taille : plus que 0 et ${TAILLE_MAX} au plus.`);
  }

  /** `type` against what the core emits for `genre`; `null` when refused (the aspect is then not judged). */
  type(o: Obj, base: string, genre: string): string | null {
    const v = o.type;
    if (typeof v !== 'string') { this.refuser(`${base}type`, 'type', 'Le type : requis.'); return null; }
    const connus = JSON.parse(leCoeur().types_astre(genre)) as string[];
    if (!connus.includes(v)) { this.refuser(`${base}type`, 'type', 'Type inconnu pour ce genre.'); return null; }
    return v;
  }

  /**
   * Through the core's sorter (AD-aspects-socle-2): the keys it does not know, at any depth, leave the aspect and are listed
   * under `non_rendu`; a known key out of bounds is still a refusal. It returns the aspect re-serialised, the normalised value.
   */
  aspect(o: Obj, base: string, type: string | null): Obj | null {
    if (!present(o, 'aspect') || o.aspect === null) return null;
    if (!objet(o.aspect)) { this.refuser(`${base}aspect`, 'aspect', "L'aspect : un objet."); return null; }
    if (type === null) return null;
    try {
      const tri = JSON.parse(leCoeur().trier_aspect(type, JSON.stringify(o.aspect))) as { garde: Obj; inconnues: string[] };
      for (const inconnue of tri.inconnues) {
        this.nonRenduTotal++;
        if (this.nonRendu.length < MAX_REFUS_ATLAS) this.nonRendu.push({ chemin: base + inconnue, cle: inconnue.slice(inconnue.lastIndexOf('.') + 1) });
      }
      return tri.garde;
    } catch (e) {
      this.refuser(`${base}aspect`, 'aspect', e instanceof Error && e.message ? `Valeur refusée : ${e.message}` : 'Valeur refusée.');
      return null;
    }
  }
}

function lireElement(l: Lecteur, o: unknown, i: number): ElementAtlas | null {
  const base = `elements[${i}].`;
  if (!objet(o)) { l.refuser(`elements[${i}]`, 'elements', 'Un élément est un objet.'); return null; }
  l.inconnues(o, ['cle', 'genre', 'nom', 'description', 'sur', 'orbite', 'heure', 'aspect', 'fiche', 'secret'], base);
  const cle = l.cle(o, base);
  let genre = '';
  if (typeof o.genre === 'string' && (GENRES_ELEMENT as readonly string[]).includes(o.genre)) genre = o.genre;
  else l.refuser(`${base}genre`, 'genre', "Le genre : vaisseau, ville, station, base, autre ou amas (champ d'astéroïdes).");
  let nom = '';
  if (typeof o.nom === 'string' && o.nom.trim() !== '' && o.nom.trim().length <= NOM_MAX) nom = o.nom.trim();
  else l.refuser(`${base}nom`, 'nom', `Le nom : de 1 à ${NOM_MAX} caractères.`);
  let sur: string | null = null;
  if (present(o, 'sur') && o.sur !== null) {
    if (typeof o.sur === 'string' && o.sur !== '') sur = o.sur;
    else l.refuser(`${base}sur`, 'sur', 'sur : la clé d\'un corps du système.');
  }
  const aOrbite = present(o, 'orbite') && o.orbite !== null, aHeure = present(o, 'heure') && o.heure !== null;
  let orbite: number | null = null, heure: number | null = null;
  // On a body (carte-allure), `orbite` and `heure` are its rank (above 0, as a moon's) and its bearing round the body.
  if (aOrbite !== aHeure) l.refuser(`${base}${aOrbite ? 'heure' : 'orbite'}`, aOrbite ? 'heure' : 'orbite', "L'orbite et l'heure vont ensemble.");
  else if (aOrbite) {
    orbite = l.orbite(o, base, true); heure = l.heure(o, base, true);
    if (sur !== null && orbite === 0) l.refuser(`${base}orbite`, 'orbite', "Le rang autour d'un corps : au-dessus de 0.");
  }
  let aspect: ElementAtlas['aspect'] = null;
  if (present(o, 'aspect') && o.aspect !== null) {
    if (!objet(o.aspect)) l.refuser(`${base}aspect`, 'aspect', "L'aspect : un objet.");
    else {
      aspect = {};
      l.inconnues(o.aspect, ['icone', 'couleur', 'materiaux', 'photo'], `${base}aspect.`);
      const { icone, couleur, materiaux, photo } = o.aspect;
      if (photo !== undefined) {
        if (genre !== 'amas') l.refuser(`${base}aspect.photo`, 'aspect', "Une photo : pour un champ d'astéroïdes seulement.");
        else {
          try {
            aspect.photo = photoValide(photo);
          } catch (e) {
            l.refuser(`${base}aspect.photo`, 'aspect', e instanceof Error && e.message ? `Valeur refusée : ${e.message}` : 'Valeur refusée.');
          }
        }
      }
      if (materiaux !== undefined) {
        const m = genre === 'amas' ? materiauxValides(materiaux) : null;
        if (m) aspect.materiaux = m;
        else l.refuser(`${base}aspect.materiaux`, 'aspect', genre === 'amas'
          ? 'Les matières : 1 à 16 paires [nom, poids], nom de 1 à 32 caractères, poids de 0 à 100.'
          : "Des matières : pour un champ d'astéroïdes seulement.");
      }
      if (icone !== undefined) {
        if (typeof icone === 'string' && (ICONES_ELEMENT as readonly string[]).includes(icone)) aspect.icone = icone;
        else l.refuser(`${base}aspect.icone`, 'aspect', 'Icône inconnue.');
      }
      if (couleur !== undefined) {
        if (typeof couleur === 'string' && (COULEURS_ELEMENT as readonly string[]).includes(couleur)) aspect.couleur = couleur;
        else l.refuser(`${base}aspect.couleur`, 'aspect', 'Couleur inconnue.');
      }
    }
  }
  let secret: boolean | undefined;
  if (present(o, 'secret')) {
    if (typeof o.secret === 'boolean') secret = o.secret;
    else l.refuser(`${base}secret`, 'secret', 'Un booléen est attendu.');
  }
  return { cle, genre, nom, description: l.description(o, base), sur, orbite, heure, aspect, secret, fiche: l.fiche(o, base) };
}

const COMMUNS = ['cle', 'type', 'nom', 'orbite', 'heure', 'taille', 'aspect', 'fiche'] as const;

function lireEtoile(l: Lecteur, o: unknown, i: number, rangs: Map<number, number>): EtoileAtlas | null {
  const base = `etoiles[${i}].`;
  if (!objet(o)) { l.refuser(`etoiles[${i}]`, 'etoiles', 'Une étoile est un objet.'); return null; }
  l.inconnues(o, [...COMMUNS, 'rang', 'etat'], base);
  const cle = l.cle(o, base);
  const type = l.type(o, base, 'etoile');
  let rang = i;
  if (present(o, 'rang')) {
    if (!Number.isInteger(o.rang) || (o.rang as number) < 0) l.refuser(`${base}rang`, 'rang', 'Le rang : un entier positif ou nul.');
    else rang = o.rang as number;
  }
  const deja = rangs.get(rang);
  if (deja !== undefined) l.refuser(`${base}rang`, 'rang', `Rang déjà pris par etoiles[${deja}].`);
  else rangs.set(rang, i);
  const principale = rang === 0;
  const orbite = l.orbite(o, base, !principale);
  const heure = l.heure(o, base, !principale);
  const taille = l.taille(o, base);
  // `etat: "disparue"` is the core's boolean key `disparue` of the aspect, put there before the core judges the aspect.
  let source = o;
  let fusion = false;
  if (present(o, 'etat')) {
    if (o.etat !== 'disparue') l.refuser(`${base}etat`, 'etat', 'L\'état : « disparue » est la seule valeur.');
    else if (objet(o.aspect) && o.aspect.disparue === false) l.refuser(`${base}etat`, 'etat', 'L\'état « disparue » contredit aspect.disparue.');
    else {
      source = { ...o, aspect: { ...(objet(o.aspect) ? o.aspect : {}), disparue: true } };
      fusion = !objet(o.aspect);
    }
  }
  return {
    cle, type: type ?? '', nom: l.nom(o, base), rang, orbite, heure, taille, aspect: l.aspect(source, base, type), fiche: l.fiche(o, base),
    ...(fusion ? { fusion } : {}),
  };
}

function lireLune(l: Lecteur, o: unknown, chemin: string, genre: 'lune' | 'comete', permis: readonly string[] = []): LuneAtlas | null {
  if (!objet(o)) { l.refuser(chemin, chemin, 'Un objet est attendu.'); return null; }
  const base = `${chemin}.`;
  l.inconnues(o, [...COMMUNS, 'description', ...permis], base);
  const cle = l.cle(o, base);
  const type = l.type(o, base, genre);
  const orbite = l.orbite(o, base, true);
  const heure = l.heure(o, base, true);
  const taille = l.taille(o, base);
  return {
    cle, type: type ?? '', nom: l.nom(o, base), orbite, heure, taille, aspect: l.aspect(o, base, type),
    fiche: l.fiche(o, base), description: l.description(o, base),
  };
}

function etoileDe(l: Lecteur, o: Obj, base: string, etoiles: Set<string>, principale: string | null): string | null {
  if (!present(o, 'etoile') || o.etoile === null) return principale;
  if (typeof o.etoile !== 'string' || !etoiles.has(o.etoile)) {
    l.refuser(`${base}etoile`, 'etoile', 'Étoile inconnue dans cet atlas.');
    return null;
  }
  return o.etoile;
}

function lunesDe(l: Lecteur, o: Obj, chemin: string): LuneAtlas[] {
  const sortie: LuneAtlas[] = [];
  l.liste(o, 'lunes', MAX_LUNES, `${chemin}.`).forEach((m, j) => {
    const lune = lireLune(l, m, `${chemin}.lunes[${j}]`, 'lune');
    if (lune) sortie.push(lune);
  });
  return sortie;
}

function lireZone(l: Lecteur, o: unknown, i: number, etoiles: Set<string>): ZoneAtlas | null {
  const base = `zones[${i}].`;
  if (!objet(o)) { l.refuser(`zones[${i}]`, 'zones', 'Une zone est un objet.'); return null; }
  l.inconnues(o, ['cle', 'forme', 'nom', 'parametres', 'fiche', 'description', 'etoile', 'voile', 'lentille'], base);
  const cle = l.cle(o, base);
  let forme: 'anneau' | 'nuage' | null = null;
  if (o.forme === 'anneau' || o.forme === 'nuage') forme = o.forme;
  else l.refuser(`${base}forme`, 'forme', 'La forme : anneau ou nuage.');
  let parametres: Obj = {};
  if (!objet(o.parametres)) l.refuser(`${base}parametres`, 'parametres', 'Les paramètres : un objet.');
  else if (forme) {
    // `voile` and `lentille` may sit on the zone or in `parametres` (same result); the core validates both.
    const fusion: Obj = { ...o.parametres };
    let ok = true;
    for (const cleZone of ['voile', 'lentille'] as const) {
      if (!present(o, cleZone)) continue;
      try {
        const seule = JSON.parse(leCoeur().valider_formation(forme, JSON.stringify({ [cleZone]: o[cleZone] }))) as Obj;
        if (present(o.parametres, cleZone)) {
          const autre = JSON.parse(leCoeur().valider_formation(forme, JSON.stringify({ [cleZone]: o.parametres[cleZone] }))) as Obj;
          if (!memeJson(JSON.stringify(seule[cleZone]), autre[cleZone])) {
            l.refuser(`${base}${cleZone}`, cleZone, `La clé ${cleZone} est dite deux fois, avec deux valeurs.`);
            ok = false;
            continue;
          }
        }
        fusion[cleZone] = o[cleZone];
      } catch (e) {
        l.refuser(`${base}${cleZone}`, cleZone, e instanceof Error && e.message ? `Valeur refusée : ${e.message}` : 'Valeur refusée.');
        ok = false;
      }
    }
    if (ok) {
      try {
        parametres = JSON.parse(leCoeur().valider_formation(forme, JSON.stringify(fusion))) as Obj;
      } catch (e) {
        l.refuser(`${base}parametres`, 'parametres', e instanceof Error && e.message ? `Valeur refusée : ${e.message}` : 'Valeur refusée.');
      }
    }
  }
  // No default here: a zone that does not say its star keeps the one its row holds (the main one at creation).
  const etoile = present(o, 'etoile') && o.etoile !== null ? etoileDe(l, o, base, etoiles, null) : null;
  return { cle, forme: forme ?? 'anneau', nom: l.nom(o, base), parametres, etoile, fiche: l.fiche(o, base), description: l.description(o, base) };
}

/**
 * Reads the body of an atlas. Either every item, normalised, or the list of every refusal (at most 1 000 kept,
 * `refusTotal` counts them all). Pure: it touches no base and resolves no `fiche`.
 */
export function lireAtlas(corps: unknown): LectureAtlas {
  const l = new Lecteur();
  if (!objet(corps)) {
    l.refuser('corps', 'corps', 'Le corps doit être un objet.');
    return { ok: false, refus: l.refus, refusTotal: l.total };
  }
  l.inconnues(corps, ['transition', 'voile', 'etoiles', 'corps', 'zones', 'points', 'elements'], '');

  let transition: number | null | undefined;
  if (present(corps, 'transition')) {
    if (corps.transition === null) transition = null;
    else transition = l.nombre(corps, 'transition', '', (n) => n >= 0, 'La transition : un réel positif ou nul, ou null.', false);
  }

  let voile: string | null | undefined;
  if (present(corps, 'voile')) {
    if (corps.voile === null) voile = null;
    else if (typeof corps.voile === 'string' && /^#[0-9a-fA-F]{6}$/.test(corps.voile)) voile = corps.voile.toLowerCase();
    else l.refuser('voile', 'voile', 'Le voile : #rrggbb ou null.');
  }

  const rangs = new Map<number, number>();
  const etoiles = l.liste(corps, 'etoiles', MAX_ETOILES, '')
    .map((e, i) => lireEtoile(l, e, i, rangs)).filter((e): e is EtoileAtlas => e !== null);
  const cles = new Set(etoiles.map((e) => e.cle));
  const principale = etoiles.find((e) => e.rang === 0)?.cle ?? null;

  const listeCorps = l.liste(corps, 'corps', MAX_CORPS, '');
  const listePoints = l.liste(corps, 'points', MAX_POINTS, '');
  if ((listeCorps.length > 0 || listePoints.length > 0) && principale === null) {
    l.refuser('etoiles', 'etoiles', 'Une étoile principale (rang 0) est requise quand des corps sont listés.');
  }

  const lesCorps: CorpsAtlas[] = [];
  listeCorps.forEach((c, i) => {
    const chemin = `corps[${i}]`;
    if (!objet(c)) { l.refuser(chemin, 'corps', 'Un corps est un objet.'); return; }
    const base = `${chemin}.`;
    l.inconnues(c, [...COMMUNS, 'description', 'etoile', 'lunes'], base);
    const cle = l.cle(c, base);
    const type = l.type(c, base, 'planete');
    const orbite = l.orbite(c, base, true);
    const heure = l.heure(c, base, true);
    const taille = l.taille(c, base);
    lesCorps.push({
      cle, type: type ?? '', nom: l.nom(c, base), orbite, heure, taille, aspect: l.aspect(c, base, type),
      fiche: l.fiche(c, base), description: l.description(c, base),
      etoile: etoileDe(l, c, base, cles, principale), lunes: lunesDe(l, c, chemin),
    });
  });

  const points = listePoints.flatMap((p, i): PointAtlas[] => {
    const lu = lireLune(l, p, `points[${i}]`, 'comete', ['etoile']);
    return lu ? [{ ...lu, etoile: etoileDe(l, p as Obj, `points[${i}].`, cles, principale) }] : [];
  });
  const zones = l.liste(corps, 'zones', MAX_ZONES_ATLAS, '')
    .map((z, i) => lireZone(l, z, i, cles)).filter((z): z is ZoneAtlas => z !== null);

  const elements = l.liste(corps, 'elements', MAX_ELEMENTS_ATLAS, '')
    .map((e, i) => lireElement(l, e, i)).filter((e): e is ElementAtlas => e !== null);

  if (l.total > 0) return { ok: false, refus: l.refus, refusTotal: l.total };
  const atlas: Atlas = { etoiles, corps: lesCorps, zones, points, elements };
  if (transition !== undefined) atlas.transition = transition;
  if (voile !== undefined) atlas.voile = voile;
  return { ok: true, atlas, ...(l.nonRenduTotal > 0 ? { nonRendu: l.nonRendu, nonRenduTotal: l.nonRenduTotal } : {}) };
}

// ---------------------------------------------------------------------------------------------------------------
// Application (AD-atlas-3): all or nothing, idempotent, never overwriting.

export type NatureAtlas = 'systemes' | 'etoiles' | 'corps' | 'points' | 'formations' | 'elements';
export const NATURES_ATLAS: NatureAtlas[] = ['systemes', 'etoiles', 'corps', 'points', 'formations', 'elements'];
export interface CompteursAtlas { creees: number; mises_a_jour: number; inchangees: number; refusees: number }
export interface RefusApplique extends RefusAtlas { nature: NatureAtlas; code?: string }
export interface RapportAtlas {
  appliquee: boolean;
  natures: Record<NatureAtlas, CompteursAtlas>;
  refus: RefusApplique[];
  refusTotal: number;
  /** Only when the core did not know a key of an aspect (B-114); an atlas of the former format has neither field. */
  non_rendu?: NonRendu[];
  non_rendu_total?: number;
}

const vide = (): Record<NatureAtlas, CompteursAtlas> => Object.fromEntries(
  NATURES_ATLAS.map((n) => [n, { creees: 0, mises_a_jour: 0, inchangees: 0, refusees: 0 }])) as Record<NatureAtlas, CompteursAtlas>;

/** The nature a refusal path counts under. */
function natureDe(chemin: string): NatureAtlas {
  if (chemin.startsWith('etoiles')) return 'etoiles';
  if (chemin.startsWith('corps')) return 'corps';
  if (chemin.startsWith('points')) return 'points';
  if (chemin.startsWith('zones')) return 'formations';
  if (chemin.startsWith('elements')) return 'elements';
  return 'systemes';
}

function rapportRefuse(refus: RefusAtlas[], total: number, codes: Record<string, string> = {}): RapportAtlas {
  const natures = vide();
  const liste: RefusApplique[] = refus.map((r) => ({ ...r, nature: natureDe(r.chemin), ...(codes[r.chemin] ? { code: codes[r.chemin] } : {}) }));
  for (const r of liste) natures[r.nature].refusees++;
  // Refusals past the cap are only counted, under the nature of the request as a whole.
  natures.systemes.refusees += Math.max(0, total - liste.length);
  return { appliquee: false, natures, refus: liste, refusTotal: total };
}

interface LigneAstreAtlas {
  id: number; cle: string; genre: string; parent_id: number | null; etoile_rang: number; type: string; nom: string | null;
  description: string | null; orbite: number | null; heure: number; taille: number; aspect: string; fiche_id: number | null;
  version: number; version_importee: number | null;
}
interface LigneFormationAtlas {
  id: number; cle: string; forme: string; etoile_rang: number; nom: string | null; description: string | null; parametres: string;
  fiche_id: number | null; version: number; version_importee: number | null;
}
/** The import's marks (AD-atlas-3), given beside the entry, never inside it: a screen's body cannot carry them. */
const IMPORTEE = { importee: true };
const IMPORT_CLE = (cle: string) => ({ cle, importee: true });

interface LigneSystemeAtlas { id: number; q: number; r: number; transition: number | null; voile: string | null; version: number; version_importee: number | null }

/** Thrown inside the transaction to undo the whole request once the refusals are collected. */
class Annulation extends Error {}

const json = (v: unknown): string => JSON.stringify(v);
const memeJson = (stocke: string, v: unknown): boolean => json(JSON.parse(stocke)) === json(v);
/** JSON with the keys sorted at every depth: two aspects are the same when this is. */
const canon = (v: unknown): string => JSON.stringify(v, (_k, x: unknown) => (x !== null && typeof x === 'object' && !Array.isArray(x)
  ? Object.fromEntries(Object.entries(x as Obj).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : x));

/**
 * Applies the atlas of the system `cleSysteme` of a galaxy, as the token's account, in one transaction: either every
 * item is written (or recognised unchanged) or nothing is, and the report names every refusal. Unknown galaxy:
 * `introuvable`; unknown system: refused `systeme_inconnu` in the report (200, `appliquee: false`).
 */
export function appliquerAtlas(db: Db, acteur: Acteur, universId: number, galaxieId: number, cleSysteme: string,
  corps: unknown): RapportAtlas {
  const g = exigerEcritureGalaxie(db, acteur, universId, galaxieId);
  const depart = db.prepare('SELECT id FROM swn_systemes WHERE galaxie_id = ? AND cle = ?').get(g.id, cleSysteme) as { id: number } | undefined;
  if (!depart) {
    return rapportRefuse([{ chemin: 'systeme', champ: 'systeme', raison: 'Système inconnu.' }], 1, { systeme: 'systeme_inconnu' });
  }
  const lecture = lireAtlas(corps);
  if (!lecture.ok) return rapportRefuse(lecture.refus, lecture.refusTotal);
  const atlas = lecture.atlas;
  const nonRendu = lecture.nonRendu ? { non_rendu: lecture.nonRendu, non_rendu_total: lecture.nonRenduTotal } : {};
  /** The seed the import writes into a new row that has none, and the one a row without seed is read with. */
  const graineDe = (cle: string): number => leCoeur().graine_de(cleSysteme, cle);
  const aspectDefaut = (type: string): Obj =>
    ((JSON.parse(leCoeur().catalogue_aspects()) as { types: Record<string, Obj> }).types[type] ?? {});
  /** An aspect with its seed, the posed one or `graine_de` (absent = `graine_de`: what replays compare). */
  const avecGraine = (aspect: Obj, cle: string): Obj => ({ ...aspect, graine: aspect.graine ?? graineDe(cle) });

  // The sheets: the key (`cle`, or a former key) of a sheet, readable by the token's account.
  const role = roleDe(db, universId, acteur.compteId);
  const fiches = new Map<string, number | null>();
  const fichesRefus: RefusAtlas[] = [];
  const resoudre = (cle: string | null, chemin: string): number | null => {
    if (cle === null) return null;
    if (!fiches.has(cle)) {
      const ligne = db.prepare('SELECT id FROM fiches WHERE univers_id = ? AND cle = ? UNION ALL SELECT fiche_id FROM cles_anciennes WHERE univers_id = ? AND cle = ?').get(universId, cle, universId, cle) as { id: number } | undefined;
      fiches.set(cle, ligne && role !== null && peutVoirFiche(db, role, ligne.id, acteur) ? ligne.id : null);
    }
    const id = fiches.get(cle)!;
    if (id === null) fichesRefus.push({ chemin: `${chemin}.fiche`, champ: 'fiche', raison: 'Fiche inconnue.' });
    return id;
  };

  interface Element { chemin: string; ficheId: number | null }
  const ficheDe = (chemin: string, cle: string | null): Element => ({ chemin, ficheId: resoudre(cle, chemin) });
  const etoiles = atlas.etoiles.map((e, i) => ({ e, ...ficheDe(`etoiles[${i}]`, e.fiche) }));
  const lesCorps = atlas.corps.map((c, i) => ({
    c, ...ficheDe(`corps[${i}]`, c.fiche),
    lunes: c.lunes.map((l, j) => ({ l, ...ficheDe(`corps[${i}].lunes[${j}]`, l.fiche) })),
  }));
  const points = atlas.points.map((p, i) => ({ p, ...ficheDe(`points[${i}]`, p.fiche) }));
  const zones = atlas.zones.map((z, i) => ({ z, ...ficheDe(`zones[${i}]`, z.fiche) }));
  const elements = atlas.elements.map((e, i) => ({ e, ...ficheDe(`elements[${i}]`, e.fiche) }));
  if (fichesRefus.length > 0) return rapportRefuse(fichesRefus, fichesRefus.length);

  const natures = vide();
  const refus: RefusApplique[] = [];
  let refusTotal = 0;
  const refuser = (nature: NatureAtlas, chemin: string, champ: string, raison: string, code?: string): void => {
    natures[nature].refusees++;
    refusTotal++;
    if (refus.length < MAX_REFUS_ATLAS) refus.push({ nature, chemin, champ, raison, ...(code ? { code } : {}) });
  };
  const sys = (): LigneSystemeAtlas => db.prepare('SELECT id, q, r, transition, voile, version, version_importee FROM swn_systemes WHERE id = ?').get(depart.id) as LigneSystemeAtlas;
  const { q, r } = sys();
  const astre = (cle: string) => db.prepare('SELECT * FROM swn_astres WHERE systeme_id = ? AND cle = ?').get(depart.id, cle) as LigneAstreAtlas | undefined;
  const formation = (cle: string) => db.prepare('SELECT * FROM swn_formations WHERE systeme_id = ? AND cle = ?').get(depart.id, cle) as LigneFormationAtlas | undefined;
  const horsSynchro = (l: { version: number; version_importee: number | null }) => l.version !== l.version_importee;

  /** One item in its own savepoint; a service refusal is a refusal of the request, collected and reported by path. */
  const item = (nature: NatureAtlas, chemin: string, corpsItem: () => keyof CompteursAtlas | { refus: string; champ: string; code?: string; chemin?: string }): boolean => {
    try {
      const issue = db.transaction(corpsItem)();
      if (typeof issue === 'string') { natures[nature][issue]++; return true; }
      refuser(nature, issue.chemin ? `${chemin}.${issue.chemin}` : chemin, issue.champ, issue.refus, issue.code);
      return false;
    } catch (e) {
      if (!(e instanceof ErreurService) || (e.code !== 'invalide' && e.code !== 'conflit' && e.code !== 'introuvable')) throw e;
      refuser(nature, chemin, e.champ ?? nature, e.message, e.detail);
      return false;
    }
  };
  const refusSynchro = (champ: string) => ({ refus: HORS_SYNCHRO, champ, code: 'hors_synchro' });

  /** A body (star, planet, moon, comet): creates, leaves alone, updates, or reports. */
  const poserAstre = (nature: NatureAtlas, chemin: string, genre: string, cle: string, rang: number, parentCle: string | null,
    voulu: { type: string; nom: string | null; orbite: number; heure: number; taille: number; aspect: Record<string, unknown> | null; description?: string | null; fusion?: boolean },
    ficheId: number | null): boolean => item(nature, chemin, () => {
    const ligne = astre(cle);
    if (!ligne) {
      // The seed is written here and only here, at the creation of the row, when the body has none (AD-aspects-socle-2).
      const commun = { type: voulu.type, nom: voulu.nom, taille: voulu.taille, orbite: voulu.orbite, heure: voulu.heure,
        aspect: avecGraine(voulu.fusion ? { ...aspectDefaut(voulu.type), ...voulu.aspect } : voulu.aspect ?? aspectDefaut(voulu.type), cle) };
      if (genre === 'etoile') ajouterEtoile(db, acteur, universId, g.id, q, r, { ...commun, etoile_rang: rang }, IMPORT_CLE(cle));
      else {
        ajouterAstre(db, acteur, universId, g.id, q, r, {
          ...commun, genre, description: voulu.description, etoile_rang: rang, ...(parentCle ? { parent_cle: parentCle } : {}),
        }, IMPORT_CLE(cle));
      }
      if (ficheId !== null) lierAstre(db, acteur, universId, g.id, q, r, cle, { ficheId, version: 1 }, IMPORTEE);
      return 'creees';
    }
    if (ligne.genre !== genre) return { refus: 'Cette clé désigne déjà un autre genre de corps.', champ: 'cle' };
    if (ligne.etoile_rang !== rang) return { refus: genre === 'etoile' ? 'Le rang ne change pas.' : "L'étoile ne change pas.", champ: genre === 'etoile' ? 'rang' : 'etoile' };
    if (parentCle !== null) {
      const parent = db.prepare('SELECT cle FROM swn_astres WHERE id = ?').get(ligne.parent_id) as { cle: string } | undefined;
      if (parent?.cle !== parentCle) return { refus: 'La planète ne change pas.', champ: 'cle' };
    }
    // An absent optional field (null) says nothing: what Kanevas holds stays (nothing is ever cleared by the import).
    const champs: Record<string, unknown> = {};
    if (ligne.type !== voulu.type) champs.type = voulu.type;
    if (voulu.nom !== null && ligne.nom !== voulu.nom) champs.nom = voulu.nom;
    if (ligne.orbite !== voulu.orbite && !(genre === 'etoile' && ligne.orbite === null && voulu.orbite === 0)) champs.orbite = voulu.orbite;
    if (ligne.heure !== voulu.heure) champs.heure = voulu.heure;
    if (ligne.taille !== voulu.taille) champs.taille = voulu.taille;
    if (voulu.aspect !== null) {
      // Compared with the seed normalised on both sides: a row older than the slice (no seed) is « inchangée », not rewritten.
      const stocke = JSON.parse(ligne.aspect) as Obj;
      // `etat` without an aspect only adds its key to what the row holds.
      const fichier = voulu.fusion ? { ...stocke, ...voulu.aspect } : voulu.aspect;
      if (canon(avecGraine(stocke, cle)) !== canon(avecGraine(fichier, cle))) {
        // A seed the file does not carry stays what the row holds: the import never moves a drawn body.
        champs.aspect = fichier.graine === undefined && stocke.graine !== undefined ? { ...fichier, graine: stocke.graine } : fichier;
      }
    }
    if (genre !== 'etoile' && voulu.description != null && ligne.description !== voulu.description) champs.description = voulu.description;
    const lier = ficheId !== null && ligne.fiche_id !== ficheId;
    if (Object.keys(champs).length === 0 && !lier) return 'inchangees';
    if (horsSynchro(ligne)) return refusSynchro(Object.keys(champs)[0] ?? 'fiche');
    let version = ligne.version;
    if (Object.keys(champs).length > 0) {
      modifierAstre(db, acteur, universId, g.id, q, r, cle, { ...champs, version }, IMPORTEE);
      version = astre(cle)!.version;
    }
    if (lier) lierAstre(db, acteur, universId, g.id, q, r, cle, { ficheId, version }, IMPORTEE);
    return 'mises_a_jour';
  });

  const poserZone = (chemin: string, z: ZoneAtlas, ficheId: number | null, rang: number | null): void => {
    item('formations', chemin, () => {
      const ligne = formation(z.cle);
      if (!ligne) {
        ajouterZone(db, acteur, universId, g.id, q, r, {
          forme: z.forme, nom: z.nom, description: z.description, parametres: z.parametres, ...(rang !== null ? { etoile_rang: rang } : {}),
        }, IMPORT_CLE(z.cle));
        if (ficheId !== null) lierZone(db, acteur, universId, g.id, q, r, z.cle, { ficheId, version: 1 }, IMPORTEE);
        return 'creees';
      }
      if (ligne.forme !== z.forme) return { refus: 'La forme ne change pas.', champ: 'forme' };
      if (rang !== null && ligne.etoile_rang !== rang) return { refus: "L'étoile ne change pas.", champ: 'etoile' };
      const champs: Record<string, unknown> = {};
      if (z.nom !== null && ligne.nom !== z.nom) champs.nom = z.nom;
      if (z.description !== null && ligne.description !== z.description) champs.description = z.description;
      if (!memeJson(ligne.parametres, z.parametres)) champs.parametres = z.parametres;
      const lier = ficheId !== null && ligne.fiche_id !== ficheId;
      if (Object.keys(champs).length === 0 && !lier) return 'inchangees';
      if (horsSynchro(ligne)) return refusSynchro(Object.keys(champs)[0] ?? 'fiche');
      let version = ligne.version;
      if (Object.keys(champs).length > 0) {
        modifierZone(db, acteur, universId, g.id, q, r, z.cle, { ...champs, version }, IMPORTEE);
        version = formation(z.cle)!.version;
      }
      if (lier) lierZone(db, acteur, universId, g.id, q, r, z.cle, { ficheId, version }, IMPORTEE);
      return 'mises_a_jour';
    });
  };

  let modifie = false;
  try {
    const { modifie: signal } = sansSignal(() => db.transaction(() => {
      // The transition (the `systemes` nature counts nothing else).
      if (atlas.transition !== undefined) {
        item('systemes', 'transition', () => {
          const s = sys();
          if (s.transition === atlas.transition) return 'inchangees';
          if (horsSynchro(s)) return refusSynchro('transition');
          poserTransition(db, acteur, universId, g.id, q, r, { transition: atlas.transition, versionSysteme: s.version }, IMPORTEE);
          return 'mises_a_jour';
        });
      }
      if (atlas.voile !== undefined) {
        item('systemes', 'voile', () => {
          const s = sys();
          if (s.voile === atlas.voile) return 'inchangees';
          if (horsSynchro(s)) return refusSynchro('voile');
          poserVoile(db, acteur, universId, g.id, q, r, { voile: atlas.voile, versionSysteme: s.version }, IMPORTEE);
          return 'mises_a_jour';
        });
      }
      for (const { e, chemin, ficheId } of etoiles) {
        poserAstre('etoiles', chemin, 'etoile', e.cle, e.rang, null, e, ficheId);
      }
      const rangDe = (cle: string | null): number => atlas.etoiles.find((e) => e.cle === cle)?.rang ?? 0;
      for (const { c, chemin, ficheId } of lesCorps) {
        poserAstre('corps', chemin, 'planete', c.cle, rangDe(c.etoile), null, c, ficheId);
      }
      for (const { c, lunes } of lesCorps) {
        // A moon whose planet was refused is not tried: the planet's refusal already names the request.
        if (!astre(c.cle)) continue;
        for (const { l, chemin, ficheId } of lunes) poserAstre('corps', chemin, 'lune', l.cle, rangDe(c.etoile), c.cle, l, ficheId);
      }
      for (const { p, chemin, ficheId } of points) poserAstre('points', chemin, 'comete', p.cle, rangDe(p.etoile), null, p, ficheId);
      for (const { z, chemin, ficheId } of zones) poserZone(chemin, z, ficheId, z.etoile === null ? null : rangDe(z.etoile));
      // Elements come last: a body they sit on may be created by this very request.
      for (const { e, chemin, ficheId } of elements) item('elements', chemin, () => importerElement(db, acteur, universId, g.id, q, r, e, ficheId));
      if (refusTotal > 0) throw new Annulation();
    }).immediate());
    modifie = signal;
  } catch (e) {
    if (!(e instanceof Annulation)) throw e;
    // Nothing was written: only the refusals count.
    const refusees = Object.fromEntries(NATURES_ATLAS.map((n) => [n, natures[n].refusees]));
    const rien = vide();
    for (const n of NATURES_ATLAS) rien[n].refusees = refusees[n]!;
    return { appliquee: false, natures: rien, refus, refusTotal, ...nonRendu };
  }
  // The document's recalculation proposal, once for the request (T-7, AD-atlas-3).
  if (modifie) apresEcriture(db, acteur.compteId, universId);
  return { appliquee: true, natures, refus, refusTotal, ...nonRendu };
}
