import type { TypeSon } from '../../sons/regles';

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
