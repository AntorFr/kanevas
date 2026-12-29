// The words of the home. Apart from the screen, so that each state is tried by its sentence.
import type { Descente, EtatAccueil } from '../donnees/accueil';
import type { SeanceAccueil } from './seance';

const pluriel = (n: number, un: string, plusieurs: string): string => `${n} ${n > 1 ? plusieurs : un}`;

export const arretDit = (s: SeanceAccueil): string => (s.arret ? `Scène ${s.arret.rang}, ${s.arret.titre}` : 'l’ouverture');
/** The legend of a card: where it stopped, or that it never began. */
export const legendeDite = (s: SeanceAccueil): string => (s.jouee_le === null && s.arret === null ? 'Pas encore ouverte' : `Arrêtée à : ${arretDit(s)}`);

/** Whether it can be played with no network, in a word. */
export function etatDit(s: SeanceAccueil): string {
  switch (s.etat) {
    case 'prete': return 'Prête hors ligne';
    case 'incomplete': return s.fichiersManquants > 0 ? `Il manque ${pluriel(s.fichiersManquants, 'fichier', 'fichiers')}` : 'Il manque ses règles de jeu';
    case 'a_emporter': return 'À emporter pour jouer';
    case 'remontee': return 'Remontée en cours';
    case 'rendue': return 'Rendue au site';
  }
}
/** What was played here and the site does not have yet, `null` when there is nothing. */
export const aRemonterDit = (s: SeanceAccueil): string | null => (s.aRemonter === 0 ? null : `${pluriel(s.aRemonter, 'ligne', 'lignes')} à remonter`);

/** Why « Descendre une séance » is off. */
export const SANS_SITE: Readonly<Record<NonNullable<EtatAccueil['sansSite']>, string>> = {
  hors_reseau: 'Pas de réseau', jeton_absent: 'Pas d’accès au site', sans_univers: 'Aucun univers choisi',
};

const REFUS: Readonly<Record<string, string>> = {
  hors_reseau: 'le site ne répond pas.', jeton_absent: 'cet appareil n’a pas d’accès au site.', jeton_refuse: 'le site refuse l’accès de cet appareil.',
  occupe: 'une autre séance est en train de descendre ou de remonter.', format_inconnu: 'elle demande une application plus récente.',
  place_insuffisante: 'il n’y a pas assez de place sur l’appareil.',
};
/** Why a session did not come down, or why the site gave no list. */
export const refusDit = (code: string): string => REFUS[code] ?? 'l’appareil n’y est pas arrivé.';

const ETAPES = { paquet: 'La préparation', medias: 'Les images et les sons', verification: 'La vérification' } as const;
const mo = (octets: number): string => (octets / 1_048_576).toFixed(octets < 10_485_760 ? 1 : 0).replace('.', ',');
/** Where a download stands, in words. */
export const descenteDite = (d: Descente): string => (d.etape === 'medias' && d.total > 0 ? `${ETAPES.medias} : ${mo(d.fait)} sur ${mo(d.total)} Mo` : `${ETAPES[d.etape]}…`);
