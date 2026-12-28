import type { JetDemande } from './types-fil.js';

/**
 * The two links a text of the preparation may carry (session model § 7.4, § 7.6), written in Markdown with a strict address:
 * `[Déclencher l'alarme](action:alarme)` and `[Réparation 8](jet:reparation:8)`.
 *
 * This file judges an ADDRESS; finding the links of a text is the work of the one Markdown reader of Kanevas. An address
 * that is almost one of these is refused when the text is written, never guessed.
 */

/** The key in an address: lower case letters, digits, dots, hyphens, underscores. What it names is not known here. */
const CLE = '[a-z0-9][a-z0-9._-]{0,199}';
const JET = new RegExp(`^jet:(${CLE}):(0|[1-9][0-9]{0,2})$`);
const ACTION = new RegExp(`^action:(${CLE})$`);

/** A link of a text: a roll with the number to reach, or an action the GM triggers. */
export type Lien = { genre: 'jet'; cle: string; seuil: number } | { genre: 'action'; cle: string };
/** The refusals of a text that carries a wrong link (§ 7.4, § 7.6). */
export const REFUS_LIENS = ['jet_illisible', 'jet_inconnu', 'action_illisible', 'action_inconnue'] as const;
export type RefusLien = (typeof REFUS_LIENS)[number];

/** Reads an address: the link, why it does not read, or `null` when it is none of ours (a web address, a file…). */
export function lireLien(adresse: string): Lien | { faute: 'jet_illisible' | 'action_illisible' } | null {
  const jet = JET.exec(adresse);
  if (jet) return { genre: 'jet', cle: jet[1]!, seuil: Number(jet[2]) };
  const action = ACTION.exec(adresse);
  if (action) return { genre: 'action', cle: action[1]! };
  const presque = /^\s*(jet|action)\s*(?::|%3a)/i.exec(adresse);
  return presque ? { faute: presque[1]!.toLowerCase() === 'jet' ? 'jet_illisible' : 'action_illisible' } : null;
}

/** The address of a link: what `lireLien` reads back. */
export const ecrireLien = (l: Lien): string => (l.genre === 'jet' ? `jet:${l.cle}:${l.seuil}` : `action:${l.cle}`);

/**
 * What is wrong with an address when a text is written; `null` when nothing is, or when it is none of ours. `sait` says
 * whether a key exists: the tool of the game system for a roll, the elements for an action. Left out, it is not judged.
 */
export function verifierLien(adresse: string, sait: { jet?: (cle: string) => boolean; action?: (cle: string) => boolean } = {}): { code: RefusLien; raison: string } | null {
  const lu = lireLien(adresse);
  if (lu === null) return null;
  if ('faute' in lu) {
    return lu.faute === 'jet_illisible' ? { code: lu.faute, raison: `« ${adresse} » ne se lit pas : un jet s’écrit jet:clé:nombre, par exemple jet:reparation:8.` }
      : { code: lu.faute, raison: `« ${adresse} » ne se lit pas : une action s’écrit action:clé, par exemple action:alarme.` };
  }
  if (sait[lu.genre]?.(lu.cle) !== false) return null;
  return lu.genre === 'jet' ? { code: 'jet_inconnu', raison: `Le jet « ${lu.cle} » n’existe pas dans ce système de jeu.` }
    : { code: 'action_inconnue', raison: `L’action « ${lu.cle} » n’est pas dans la préparation.` };
}

/** A label without the number to reach: « Réparation 8 » is what the GM reads, « Réparation » what a player may. */
export const sansSeuil = (libelle: string, seuil: number): string =>
  libelle.replace(new RegExp(`(?<![\\p{L}\\p{N}])${String(seuil).replace('-', '\\-')}(?![\\p{L}\\p{N}])`, 'gu'), ' ').replace(/[\s:,(–-]*\s*\)?\s*$/u, '').replace(/\s+/g, ' ').trim();

/** The roll a link asks for, as the commands of the thread take it; `texte` is what the link shows. */
export function jetDuLien(l: Extract<Lien, { genre: 'jet' }>, texte = ''): JetDemande {
  const libelle = sansSeuil(texte, l.seuil).slice(0, 200);
  return { cle: l.cle, seuil: l.seuil, ...(libelle === '' ? {} : { libelle }) };
}
