import { GESTES_EQUIPEMENT } from '../../../../../src/outils/swn/personnages/resume-equipement';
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
  // The objects' and the credits': what a line says without its words (E-24's list, a value purged).
  ...GESTES_EQUIPEMENT,
  creer: 'Personnage créé', jeu: 'Jeu', xp: 'XP donnée', identite: 'Identité modifiée', joueur: 'Joueur changé',
  fiche: 'Lien à la fiche de la base changé', libre: 'Modification libre posée ou levée', base: 'Base', supprimer: 'Personnage supprimé',
  brouillon: 'Brouillon', import: 'Importé', passer_niveau: 'Niveau passé', annuler_niveau: 'Niveau annulé', acheter: 'Achat',
  annuler_achat: 'Achat annulé', choisir_talent: 'Talent pris', poser_des_pv: 'Dés de PV posés', poser_pv: 'PV saisis',
  relancer: 'Dés de PV relancés par le MJ', prendre_technique_gratuite: 'Technique gratuite prise', retirer_technique_gratuite: 'Technique gratuite retirée',
};
export const motDuGeste = (geste: string | null): string => (geste !== null && Object.hasOwn(MOTS_GESTES, geste) ? MOTS_GESTES[geste]! : 'inconnu');

/** The words of a level line, with its level or its element when the line still says them (30 days). */
export function motDeLigne(geste: string | null, detail?: { niveau?: number; nom?: string }): string {
  const { niveau, nom } = detail ?? {};
  if (niveau !== undefined) {
    if (geste === 'passer_niveau') return `Niveau ${niveau} passé`;
    if (geste === 'annuler_niveau') return `Niveau ${niveau} annulé`;
    if (geste === 'poser_des_pv') return `Dés de PV du niveau ${niveau} posés`;
    if (geste === 'poser_pv') return `PV du niveau ${niveau} saisis`;
    if (geste === 'relancer') return `Dés de PV du niveau ${niveau} relancés par le MJ`;
  }
  return nom === undefined ? motDuGeste(geste) : `${motDuGeste(geste)} : ${nom}`;
}

export function auteurDe(a: LigneJournal['auteur']): { contributeur: string; origine: 'ecran' | 'assistant' | 'import' | 'mcp' } {
  if (a === 'assistant') return { contributeur: 'Assistant', origine: 'assistant' };
  if (a === 'import') return { contributeur: 'Import', origine: 'import' };
  if ('jeton' in a) return { contributeur: `via ${a.jeton}`, origine: 'mcp' };
  return { contributeur: a.nom, origine: 'ecran' };
}

/** The words of a failed read: the connection lost is said as such (the server was not reached), else the screen's own text. */
export const texteErreur = (e: unknown, propre: string) => (e instanceof ErreurApi && e.statut === 0 ? 'Connexion perdue.' : propre);
