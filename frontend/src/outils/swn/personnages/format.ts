import { ErreurApi } from '../../../api';
import type { LigneJournal } from './types';

export const ONGLETS = [
  { id: 'fiche', libelle: 'Fiche' },
  { id: 'talents', libelle: 'Talents et classe' },
  { id: 'psy', libelle: 'Pouvoirs psy' },
  { id: 'equipement', libelle: 'Équipement' },
  { id: 'creation', libelle: 'Création' },
  { id: 'journal', libelle: 'Journal' },
] as const;
export type IdOnglet = (typeof ONGLETS)[number]['id'];

/** The tab an `?onglet=` names; unknown, or « Pouvoirs psy » for a non-psychic, is « Fiche ». */
export function ongletDe(brut: string | null, psychique: boolean): IdOnglet {
  const o = ONGLETS.find((x) => x.id === brut);
  if (!o || (o.id === 'psy' && !psychique)) return 'fiche';
  return o.id;
}

export const ATTRIBUTS: Record<string, string> = { FOR: 'Force', DEX: 'Dextérité', CON: 'Constitution', INT: 'Intelligence', SAG: 'Sagesse', CHA: 'Charisme' };

/** « +2 », « −1 », « 0 » (a true minus sign). */
export const signe = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

/** The words of the journal's gestures, the player's and not the code's; a gesture the table does not know reads « inconnu ». */
const MOTS_GESTES: Readonly<Record<string, string>> = {
  creer: 'Création du personnage', jeu: 'Jeu', xp: 'Expérience', identite: 'Identité modifiée', joueur: 'Joueur changé',
  fiche: 'Lien à la fiche de la base changé', libre: 'Modification libre posée ou levée', base: 'Base', supprimer: 'Personnage supprimé',
  brouillon: 'Brouillon', import: 'Importé', acheter: 'Achat', poser_des_pv: 'Points de vie', relancer: 'Relance',
};
export const motDuGeste = (geste: string | null): string => (geste !== null && Object.hasOwn(MOTS_GESTES, geste) ? MOTS_GESTES[geste]! : 'inconnu');

export function auteurDe(a: LigneJournal['auteur']): { contributeur: string; origine: 'ecran' | 'assistant' | 'import' | 'mcp' } {
  if (a === 'assistant') return { contributeur: 'Assistant', origine: 'assistant' };
  if (a === 'import') return { contributeur: 'Import', origine: 'import' };
  if ('jeton' in a) return { contributeur: `via ${a.jeton}`, origine: 'mcp' };
  return { contributeur: a.nom, origine: 'ecran' };
}

/** The words of a failed read: the connection lost is said as such (the server was not reached), else the screen's own text. */
export const texteErreur = (e: unknown, propre: string) => (e instanceof ErreurApi && e.statut === 0 ? 'Connexion perdue.' : propre);
