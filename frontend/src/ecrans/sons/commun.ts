import { useCallback, useEffect, useState } from 'react';

import { lire } from '../../api';
import { useSysteme } from '../../systeme-contexte';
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
  format: string;
  /** Duration in seconds, null until measured. */
  duree: number | null;
  mesure: MesureSon;
  /** Playback gain in dB, null when the loudness is unknown (the player then plays at 0 dB). */
  gain: number | null;
  /** Generic tags: category → values. */
  etiquettes: Record<string, string[]>;
  /** Where the library that decides lives: `systeme` for a sound of the attached system's library (AD-sons-9). */
  origine?: 'univers' | 'systeme';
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
  /** A system's library: the id of the system, by which its door is addressed (`id` is its hidden space's). */
  systemeId?: number;
}

/** `mesure` of the view: the state and the values the probe and the loudness pass found. */
export interface MesureSon {
  etat: 'en_cours' | 'faite' | 'indisponible';
  debit: number | null;
  frequence: number | null;
  canaux: number | null;
  lufs: number | null;
  creteDbtp: number | null;
  lra: number | null;
}

export const MESURE_EN_COURS = 'Mesure en cours';
export const MESURE_INDISPONIBLE = 'Mesure indisponible sur ce serveur';
export const SONIE_NON_MESUREE = 'Sonie non mesurée';

/** A duration as `30:00` (minutes can pass 59: no hours), or `1:02:03` from an hour. */
export function dureeLisible(s: number): string {
  const t = Math.round(s);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = String(t % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** What the row of E-31 shows after the name: the duration, or « Mesure en cours » while it is not known and still to come. */
export function dureeDeLigne(s: Pick<Son, 'duree' | 'mesure'>): string | null {
  if (s.duree !== null) return dureeLisible(s.duree);
  return s.mesure.etat === 'en_cours' ? MESURE_EN_COURS : null;
}

const nombre = (n: number, dec = 1) => n.toFixed(dec).replace('.', ',').replace('-', '−');
const signe = (n: number) => (n > 0 ? '+' : '') + nombre(n);

/** The lines of the « Mesures » block (E-32): the label/value pairs of the file, the loudness ones, the gain, and a state text. */
export function lignesMesures(s: Son): { fichier: string[]; sonie: string[]; gain: string | null; etat: string | null } {
  const m = s.mesure;
  if (!m) return { fichier: [], sonie: [], gain: null, etat: null };
  if (m.etat === 'en_cours') return { fichier: [], sonie: [], gain: null, etat: MESURE_EN_COURS };
  if (m.etat === 'indisponible') return { fichier: [], sonie: [], gain: null, etat: MESURE_INDISPONIBLE };
  const fichier = [
    s.format.toUpperCase(),
    ...(s.duree !== null ? [dureeLisible(s.duree)] : []),
    ...(m.debit !== null ? [`${Math.round(m.debit / 1000)} kb/s`] : []),
    ...(m.frequence !== null ? [`${nombre(m.frequence / 1000, m.frequence % 1000 === 0 ? 0 : 1)} kHz`] : []),
    ...(m.canaux !== null ? [m.canaux === 1 ? 'Mono' : m.canaux === 2 ? 'Stéréo' : `${m.canaux} canaux`] : []),
    tailleLisible(s.taille),
  ];
  if (m.lufs === null) return { fichier, sonie: [], gain: null, etat: SONIE_NON_MESUREE };
  const sonie = [
    `Sonie ${nombre(m.lufs)} LUFS`,
    ...(m.creteDbtp !== null ? [`Crête ${nombre(m.creteDbtp)} dBTP`] : []),
    ...(m.lra !== null ? [`Plage ${nombre(m.lra)} LU`] : []),
  ];
  return { fichier, sonie, gain: s.gain !== null ? `Gain de lecture ${signe(s.gain)} dB` : null, etat: null };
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
  /** Minutes, as typed. */
  dureeMin: string;
  dureeMax: string;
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
    dureeMin: p.get('dureemin') ?? '',
    dureeMax: p.get('dureemax') ?? '',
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
  if (f.dureeMin !== '') p.set('dureemin', f.dureeMin);
  if (f.dureeMax !== '') p.set('dureemax', f.dureeMax);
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
  const dMin = minutesEnSecondes(f.dureeMin);
  const dMax = minutesEnSecondes(f.dureeMax);
  if (dMin !== null) p.set('dureeMin', String(dMin));
  if (dMax !== null) p.set('dureeMax', String(dMax));
  if (modeJoueur) p.set('mode', 'joueur');
  const s = p.toString();
  return s === '' ? '' : `?${s}`;
}

export const nbFiltres = (f: Filtres) =>
  (f.q.trim() !== '' ? 1 : 0) + f.types.length + f.etiquettes.length + f.sans.length + f.propres.length +
  (f.source.trim() !== '' ? 1 : 0) + (f.boucle ? 1 : 0) + (f.nonEcoute ? 1 : 0) + (f.depuis !== '' ? 1 : 0) +
  (f.dureeMin !== '' ? 1 : 0) + (f.dureeMax !== '' ? 1 : 0);

/** Minutes typed (« 2 », « 0,5 ») as seconds; null when empty or not a number of at least 0. */
export function minutesEnSecondes(v: string): number | null {
  const t = v.trim().replace(',', '.');
  if (t === '' || !/^\d+(\.\d+)?$/.test(t)) return null;
  return Math.round(Number(t) * 60);
}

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

/** Where E-31 and E-32 are mounted: a universe (`/univers/:id/sons`) or a system's library (`/systemes/:sid/sons`). */
export interface EspaceSons {
  systeme: boolean;
  /** The id of the address: the universe's, or the system's. */
  ref: string;
  api: string;
  /** What the player of `lecteur` knows the sound by. */
  idLecture: (cle: string) => string;
  liste: (modeJoueur?: boolean) => string;
  fiche: (cle: string, modeJoueur?: boolean) => string;
  fichier: (cle: string, modeJoueur?: boolean) => string;
}

export const apiSonsSysteme = (systeme: string | number) => `/api/systemes/${systeme}/sons`;

/** The system's door never reads a player mode (the right is the account's); the address only carries it for the bar. */
export function espaceSons(p: { id?: string; sid?: string }): EspaceSons {
  if (p.sid !== undefined) {
    const sid = p.sid;
    const api = apiSonsSysteme(sid);
    return {
      systeme: true,
      ref: sid,
      api,
      idLecture: (cle) => idLecture(`systeme-${sid}`, cle),
      liste: (m) => `/systemes/${sid}/sons${suffixeMode(m === true)}`,
      fiche: (cle, m) => `/systemes/${sid}/sons/${encodeURIComponent(cle)}${suffixeMode(m === true)}`,
      fichier: (cle) => `${api}/${encodeURIComponent(cle)}/fichier`,
    };
  }
  const id = p.id ?? '';
  return {
    systeme: false,
    ref: id,
    api: apiSons(id),
    idLecture: (cle) => idLecture(id, cle),
    liste: (m) => adresseSons(id, m === true),
    fiche: (cle, m) => adresseSon(id, cle, m === true),
    fichier: (cle, m) => fichierSon(id, cle, m === true),
  };
}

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

/**
 * The right to enter a system's library (rule 10): a GM of the system alone. Anyone else — a player, a GM of an
 * attached universe, the admin who is not a GM — gets the answer of an unknown address.
 */
export function useAccesSysteme(actif: boolean): 'ok' | 'chargement' | 'erreur' | 'introuvable' {
  const { etat, systeme } = useSysteme();
  if (!actif) return 'ok';
  if (etat === 'introuvable') return 'introuvable';
  if (etat === 'erreur') return 'erreur';
  if (etat !== 'ok' || !systeme) return 'chargement';
  return systeme.peutEcrire ? 'ok' : 'introuvable';
}
