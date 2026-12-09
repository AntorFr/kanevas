import { useCallback, useEffect, useState } from 'react';

import { lire } from '../../api';
import type { TypeSon } from '../../sons/regles';
import type { Fiche } from '../fiche/types';

/** A sound as `GET /api/univers/:id/sons` and `…/sons/:cle` return it (`SonVue` of the service). */
export interface Son {
  cle: string;
  nom: string;
  type: TypeSon;
  description: string;
  source: string;
  version: number;
  taille: number;
  visibilite: 'joueurs' | 'mj';
  propre: boolean;
  auteur: string;
  licence: string;
  adresse: string;
  referenceOrigine: string | null;
  boucleSansCouture: boolean;
  ecoute: boolean;
  prive: boolean;
  deposeLe: string;
  /** Generic tags: category → values. */
  etiquettes: Record<string, string[]>;
  /** Own tags of the library that decides for the reader. */
  etiquettesPropres: string[];
  /** The Notes rendered server-side (a player's without GM blocks). */
  notesHtml: string;
  /** The Notes source: a GM in his own library only. */
  notes?: string;
  /** Global library only (`/api/sons/:cle`): the libraries the account writes that hold the sound. */
  dejaDans?: BibliothequeEcrite[];
  /** A library only (AD-sons-8): the sections the reader reads that carry the sound, the first page. */
  utilisations?: UtilisationSon[];
  suivante?: boolean;
}

/** A section that carries the sound, one the reader reads (never a count of the others). */
export interface UtilisationSon {
  ficheId: number;
  ficheTitre: string;
  sectionId: number;
  sectionTitre: string;
}

/** A sheet row for `LigneFicheLiee` from a usage: only what the row reads. */
export function ficheDeUtilisation(u: UtilisationSon, universId: number): Fiche {
  return { id: u.ficheId, universId, type: 'fiche', titre: u.ficheTitre, charge: {} };
}

/** A library the account writes (a universe or a system) that holds a sound. */
export interface BibliothequeEcrite {
  id: number;
  nom: string;
  systeme: boolean;
}

export interface CategorieSon {
  nom: string;
  valeurs: string[];
}

/** The generic categories (`GET /api/sons/tags`): « chargement » while reading, « erreur » when they could not be read. */
export function useCategories(): { etat: 'chargement' | 'ok' | 'erreur'; categories: CategorieSon[]; relire: () => void } {
  const [etat, setEtat] = useState<'chargement' | 'ok' | 'erreur'>('chargement');
  const [categories, setCategories] = useState<CategorieSon[]>([]);
  const [rev, setRev] = useState(0);
  useEffect(() => {
    let actif = true;
    setEtat('chargement');
    lire<{ categories: CategorieSon[] }>('/api/sons/tags').then(
      (r) => {
        if (!actif) return;
        setCategories(r.categories);
        setEtat('ok');
      },
      () => actif && setEtat('erreur'),
    );
    return () => {
      actif = false;
    };
  }, [rev]);
  const relire = useCallback(() => setRev((n) => n + 1), []);
  return { etat, categories, relire };
}

/** The values of a generic-tags map as « Catégorie : valeur » labels, in the order of the categories. */
export function etiquettesPlates(e: Record<string, string[]>, ordre: string[] = []): string[] {
  const noms = [...ordre.filter((c) => e[c]), ...Object.keys(e).filter((c) => !ordre.includes(c))];
  return noms.flatMap((c) => (e[c] ?? []).map((v) => `${c} : ${v}`));
}

/** « +N » after at most `max` items; the shown items and the hidden count. */
export function auPlus<T>(liste: T[], max: number): { vus: T[]; reste: number } {
  return { vus: liste.slice(0, max), reste: Math.max(0, liste.length - max) };
}

/** The filters of E-31, as they live in the address. */
export interface Filtres {
  q: string;
  types: TypeSon[];
  /** « Catégorie:Valeur » */
  etiquettes: string[];
  /** Categories whose « sans étiquette » is on. */
  sans: string[];
  propres: string[];
  source: string;
  boucle: boolean;
  nonEcoute: boolean;
  depuis: string;
}

export function filtresDeAdresse(p: URLSearchParams, mj: boolean): Filtres {
  return {
    q: p.get('q') ?? '',
    types: (p.get('type') ?? '').split(',').filter((t): t is TypeSon => TYPES.includes(t as TypeSon)),
    etiquettes: p.getAll('tags'),
    sans: p.getAll('sans'),
    // GM-only filters carried by a link are ignored for a player.
    propres: mj ? p.getAll('propre') : [],
    source: p.get('source') ?? '',
    boucle: p.get('boucle') === '1',
    nonEcoute: mj && p.get('nonecoute') === '1',
    depuis: p.get('depuis') ?? '',
  };
}

export function adresseDeFiltres(f: Filtres): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q !== '') p.set('q', f.q);
  if (f.types.length > 0) p.set('type', f.types.join(','));
  for (const t of f.etiquettes) p.append('tags', t);
  for (const t of f.sans) p.append('sans', t);
  for (const t of f.propres) p.append('propre', t);
  if (f.source !== '') p.set('source', f.source);
  if (f.boucle) p.set('boucle', '1');
  if (f.nonEcoute) p.set('nonecoute', '1');
  if (f.depuis !== '') p.set('depuis', f.depuis);
  return p;
}

/** The query of `GET …/sons` for these filters (the type chips are applied here too, the API takes one type). */
export function requeteDeFiltres(f: Filtres, modeJoueur: boolean): string {
  const p = new URLSearchParams();
  if (f.q.trim() !== '') p.set('texte', f.q.trim());
  if (f.types.length === 1) p.set('type', f.types[0]!);
  for (const t of f.etiquettes) p.append('etiquette', t);
  for (const t of f.sans) p.append('sansEtiquetteDans', t);
  for (const t of f.propres) p.append('propre', t);
  if (f.source.trim() !== '') p.set('source', f.source.trim());
  if (f.boucle) p.set('boucleSansCouture', 'true');
  if (f.nonEcoute) p.set('ecoute', 'false');
  if (dateValide(f.depuis)) p.set('depuis', f.depuis);
  if (modeJoueur) p.set('mode', 'joueur');
  const s = p.toString();
  return s === '' ? '' : `?${s}`;
}

export const nbFiltres = (f: Filtres) =>
  (f.q.trim() !== '' ? 1 : 0) + f.types.length + f.etiquettes.length + f.sans.length + f.propres.length +
  (f.source.trim() !== '' ? 1 : 0) + (f.boucle ? 1 : 0) + (f.nonEcoute ? 1 : 0) + (f.depuis !== '' ? 1 : 0);

/** A calendar date (YYYY-MM-DD) that is not in the future. */
export function dateValide(d: string, maintenant: Date = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().startsWith(d) && t.getTime() <= maintenant.getTime();
}


export const LIBELLE_TYPE: Record<TypeSon, string> = { musique: 'Musique', fond: 'Fond', bruitage: 'Bruitage' };
export const TYPES: TypeSon[] = ['musique', 'fond', 'bruitage'];

/** The mark of a player-mode view in the API's query (the GM sees what a player sees). */
export const suffixeMode = (modeJoueur: boolean) => (modeJoueur ? '?mode=joueur' : '');

export const adresseSons = (univers: string | number, modeJoueur = false) => `/univers/${univers}/sons${suffixeMode(modeJoueur)}`;
export const adresseSon = (univers: string | number, cle: string, modeJoueur = false) =>
  `/univers/${univers}/sons/${encodeURIComponent(cle)}${suffixeMode(modeJoueur)}`;
export const apiSons = (univers: string | number) => `/api/univers/${univers}/sons`;
export const fichierSon = (univers: string | number, cle: string, modeJoueur = false) =>
  `${apiSons(univers)}/${encodeURIComponent(cle)}/fichier${suffixeMode(modeJoueur)}`;

/** The name a deposit takes from its file: the file's name, its last extension off. */
export function nomDuFichier(nom: string): string {
  const sans = nom.replace(/\.[^./\\]+$/, '').trim();
  return sans === '' ? nom.trim() || 'Son' : sans;
}

export function tailleLisible(octets: number): string {
  if (octets >= 1024 * 1024) return `${(octets / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
  return `${Math.max(1, Math.round(octets / 1024))} Ko`;
}

/** The id the player knows a sound by: the key is only unique in a universe. */
export const idLecture = (univers: string | number, cle: string) => `${univers}:${cle}`;

export const ECHEC_LECTURE = 'Lecture impossible';
