// The French words of the preparation of the sessions: statuses, openings, failures of the access, and, for each thing that
// can be missing, its name and what to do about it.
import type { SeanceLue } from '../../../../../../src/outils/table/seance/portes';
import { estErreurAcces, type CodeErreurAcces } from '../donnees/port';

export const STATUTS: Readonly<Record<SeanceLue['statut'], string>> = { preparee: 'En préparation', ouverte: 'Ouverte', close: 'Close' };

/** Who may follow the session on their own device, in the order of the choice. */
export const OUVERTURES: readonly { cle: SeanceLue['ouverture']; libelle: string }[] = [
  { cle: 'personne', libelle: 'Personne d’autre que le MJ' },
  { cle: 'participants', libelle: 'Les joueurs attendus' },
  { cle: 'membres', libelle: 'Tous les membres de l’univers' },
];

const JOUR = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const MOMENT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
export const jour = (iso: string): string => JOUR.format(new Date(iso));
export const moment = (iso: string): string => MOMENT.format(new Date(iso));

/** A session played on a device: writing here waits for its return. */
export function direEmportee(bail: SeanceLue['bail']): string {
  if (!bail || bail.statut !== 'actif') return 'La séance se joue sur un appareil : sa composition se modifie à son retour.';
  return `La séance se joue sur « ${bail.appareil || 'un appareil'} » depuis le ${moment(bail.pris_le)} : sa composition se modifie à son retour. Les éléments d’un scénario restent ouverts.`;
}

const ERREURS: Readonly<Record<CodeErreurAcces, string>> = {
  introuvable: 'Cet élément n’existe plus, ou n’est pas à vous.',
  seance_perimee: 'La préparation a changé entre-temps, ailleurs. Elle vient d’être relue : vérifiez, puis recommencez.',
  seance_emportee: 'La séance se joue sur un appareil : sa composition se modifie à son retour.',
  partie_verrouillee: 'La séance est verrouillée.',
  refuse: 'Ce changement est refusé.',
  invalide: 'Ce changement n’a pas pu être lu par Kanevas. Rien n’a été écrit.',
  indisponible: 'Kanevas ne répond pas. Rien n’est perdu ici : réessayez dans un moment.',
};
/** The sentence of a failure: the reason of the server when it gave one, else ours. Never the message of the error, which is for the logs. */
export function direErreur(e: unknown): string {
  if (!estErreurAcces(e)) return ERREURS.indisponible;
  return e.code === 'refuse' && e.refus ? e.refus.raison : ERREURS[e.code];
}

/** Where the remedy of a missing thing is found on the page. */
export type OuReparer = 'deroule' | 'participants' | 'elements' | 'affichages' | null;
export interface Remede { nom: string; remede: string; ou: OuReparer }

/** What each missing thing is, and what to do about it: one line per code of `QUOI_MANQUE` (`src/services/table/manques.ts`). */
export const REMEDES: Readonly<Record<string, Remede>> = {
  son: { nom: 'Son introuvable', remede: 'Ajoutez ce son à la bibliothèque sous cette clé, ou retirez-le de ce qui le cite.', ou: 'elements' },
  image: { nom: 'Image introuvable', remede: 'Joignez l’image à la section du scénario sous cette clé, ou choisissez-en une autre.', ou: 'elements' },
  fiche: { nom: 'Fiche introuvable', remede: 'Créez la fiche, ou corrigez la clé dans l’élément.', ou: 'elements' },
  carte: { nom: 'Carte introuvable', remede: 'Choisissez une carte de l’univers dans l’élément.', ou: 'elements' },
  artefact: { nom: 'Affichage animé introuvable', remede: 'Déclarez cet affichage animé, ou corrigez sa clé dans l’élément.', ou: 'affichages' },
  affichage: { nom: 'Affichage introuvable', remede: 'Citez une image, une action ou un affichage animé qui existe.', ou: 'elements' },
  jet: { nom: 'Jet inconnu', remede: 'Le système de jeu ne connaît pas ce jet : corrigez sa clé.', ou: 'elements' },
  scene: { nom: 'Scène absente', remede: 'Ajoutez cette scène à la séance, ou faites pointer l’élément vers une autre.', ou: 'deroule' },
  lieu: { nom: 'Destination absente', remede: 'Faites pointer l’élément vers une scène ou un élément de la séance.', ou: 'elements' },
  moment: { nom: 'Moment absent', remede: 'Créez ce moment, ou rattachez l’élément à un autre.', ou: 'elements' },
  compteur: { nom: 'Compteur absent', remede: 'Créez ce compteur, ou choisissez-en un autre dans l’élément.', ou: 'elements' },
  suivi: { nom: 'Suivi absent', remede: 'Créez ce suivi, ou choisissez-en un autre dans l’élément.', ou: 'elements' },
  jalon: { nom: 'Jalon absent', remede: 'Créez ce jalon, ou choisissez-en un autre dans l’élément.', ou: 'elements' },
  trouvaille: { nom: 'Trouvaille absente', remede: 'Créez cette trouvaille, ou retirez-la de l’élément.', ou: 'elements' },
  episode: { nom: 'Épisode absent', remede: 'Créez l’élément qui ouvre cet épisode, ou corrigez la clé.', ou: 'elements' },
  donnee: { nom: 'Donnée inconnue', remede: 'L’épisode ne publie pas cette donnée : branchez-en une autre.', ou: 'elements' },
  participant: { nom: 'Participant introuvable', remede: 'Ajoutez cette personne aux participants ; si elle y est déjà, sa fiche a disparu : retirez-la.', ou: 'participants' },
  action: { nom: 'Action absente', remede: 'Créez cette action, ou retirez son bouton du texte de la scène.', ou: 'elements' },
  scenario: { nom: 'Scénario disparu', remede: 'Sa fiche n’existe plus : retirez-le de la séance.', ou: 'deroule' },
  section: { nom: 'Texte de scène disparu', remede: 'La section n’existe plus dans le scénario : rattachez la scène à une autre, ou retirez-la.', ou: 'deroule' },
  genre: { nom: 'Genre d’élément inconnu', remede: 'Activez l’outil qui apporte ce genre, ou retirez l’élément.', ou: 'elements' },
  element: { nom: 'Élément à corriger', remede: 'Ouvrez l’élément et corrigez ce qui est signalé.', ou: 'elements' },
  mise_en_place: { nom: 'Deux mises en place', remede: 'Une scène n’a qu’une mise en place : faites de celle-ci une action ordinaire.', ou: 'elements' },
  lien: { nom: 'Lien mal écrit', remede: 'Corrigez ce lien dans le texte de la scène, sur la fiche du scénario.', ou: 'deroule' },
};
/** A code this page does not know yet: said plainly, never hidden. */
export const remedeDe = (quoi: string): Remede =>
  (Object.hasOwn(REMEDES, quoi) ? REMEDES[quoi]! : { nom: `Manque : ${quoi}`, remede: 'Vérifiez ce qui est cité à cet endroit.', ou: null });
