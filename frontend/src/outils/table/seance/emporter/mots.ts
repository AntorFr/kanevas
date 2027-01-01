// The words of the take-away. Apart from the screen, so that each state is tried by its sentence.
import { refusDit } from '../accueil/mots';
import type { CopieEmport, Empechement, GesteEmport, LectureSite, Manque, SeanceEmport } from '../donnees/emport';

const pluriel = (n: number, un: string, plusieurs: string): string => `${n} ${n > 1 ? plusieurs : un}`;
const MOMENT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
export const moment = (iso: string): string => MOMENT.format(new Date(iso));
const lignes = (n: number): string => pluriel(n, 'ligne jouée', 'lignes jouées');

/** Whether this copy plays with no network right now. */
export const prete = (c: CopieEmport): boolean => c.etat === 'emportee' && c.manques.length === 0;

/** Where a copy stands, in a word. */
export function etatDit(c: CopieEmport): string {
  if (c.manques.includes('abimee')) return 'Abîmée';
  switch (c.etat) {
    case 'emportee': return prete(c) ? 'Prête à jouer' : 'Emportée, pas encore prête';
    case 'descendue': return 'Pas emportée';
    case 'retour': return 'Retour commencé';
    case 'rendue': return 'Rapportée';
    case 'rompue': return 'Reprise par le site';
  }
}

const MANQUES: Readonly<Record<Manque, (c: CopieEmport) => string>> = {
  abimee: () => 'Ce que cet appareil en garde ne se lit plus.',
  ouverture: () => 'Elle n’était pas ouverte quand elle est descendue.',
  bail: () => 'Elle n’est pas emportée : ce qui s’y jouerait ne reviendrait pas au site.',
  regles: () => 'L’application n’a pas toutes ses règles de jeu : mettez l’application à jour.',
  fichiers: (c) => `Il manque ${pluriel(c.fichiersManquants, 'fichier (image ou son)', 'fichiers (images ou sons)')}.`,
};
/** What keeps a session taken away from being ready, one sentence each. A copy that is not played here is told by its state alone. */
export const manquesDits = (c: CopieEmport): string[] =>
  c.manques.filter((m) => c.etat === 'emportee' || m === 'abimee').map((m) => MANQUES[m](c));

/** What was played here and the site has not received. */
export function aRemonterDit(c: CopieEmport): string | null {
  if (c.aRemonter > 0) return `${lignes(c.aRemonter)} ici, pas encore sur le site`;
  return c.etat === 'emportee' ? 'Le site a tout ce qui a été joué ici' : null;
}

const EMPECHEMENTS: Readonly<Record<Exclude<Empechement, 'ailleurs'>, string>> = {
  deja_ici: 'Cet appareil la tient déjà.',
  a_rapporter: 'Rapportez d’abord ce qui a été joué ici.',
  site_attendu: 'Le site n’a pas encore répondu.',
  site_absent: 'Il faut joindre le site pour l’emporter.',
  autre_univers: 'Elle est d’un autre univers que celui de cet appareil.',
  inconnue_du_site: 'Le site n’a plus cette séance.',
  non_ouverte: 'Pas encore ouverte : ouvrez-la d’abord sur le site.',
  close: 'Elle est close sur le site.',
};
/** Why a session cannot be taken away now. */
export function empechementDit(s: SeanceEmport): string | null {
  if (s.empechement === null) return null;
  if (s.empechement !== 'ailleurs') return EMPECHEMENTS[s.empechement];
  const b = s.bailDuSite;
  return b ? `Emportée par « ${b.appareil || 'un autre appareil'} » depuis le ${moment(b.pris_le)}.` : 'Un autre appareil la tient.';
}

const SITE: Readonly<Record<string, string>> = {
  hors_reseau: 'Pas de réseau. Une séance prête se joue quand même ; pour emporter ou rapporter, il faut joindre le site.',
  jeton_absent: 'Cet appareil n’a pas d’accès au site : il en faut un pour emporter ou rapporter.',
  jeton_refuse: 'Le site refuse l’accès de cet appareil : il a peut-être expiré, il en faut un autre.',
  sans_univers: 'L’accès de cet appareil n’ouvre aucun univers.',
};
/** Why the site was not read, `null` when it was or is about to be. */
export const siteDit = (site: LectureSite): string | null => (site === 'lu' || site === 'attente' ? null : SITE[site] ?? 'Le site n’a pas pu donner ses séances.');

const ETAPES: Readonly<Record<GesteEmport['etape'], string>> = {
  paquet: 'La préparation descend', bail: 'Le site réserve la séance à cet appareil', medias: 'Les images et les sons descendent', verification: 'L’appareil vérifie', envoi: 'Ce qui a été joué part vers le site',
};
const mo = (octets: number): string => (octets / 1_048_576).toFixed(octets < 10_485_760 ? 1 : 0).replace('.', ',');
/** Where a gesture stands. */
export function etapeDite(g: GesteEmport): string {
  if (g.total > 0 && g.etape === 'medias') return `${ETAPES.medias} : ${mo(g.fait)} sur ${mo(g.total)} Mo.`;
  if (g.total > 0 && g.etape === 'envoi') return `${ETAPES.envoi} : ${g.fait} sur ${pluriel(g.total, 'ligne', 'lignes')}.`;
  return `${ETAPES[g.etape]}…`;
}
const TITRES: Readonly<Record<Exclude<GesteEmport['geste'], 'autre'>, (t: string) => string>> = {
  emporter: (t) => `« ${t} » part avec cet appareil`, rapporter: (t) => `« ${t} » revient au site`, envoyer: (t) => `« ${t} » : le site reçoit ce qui a été joué`, completer: (t) => `« ${t} » : les fichiers manquants descendent`,
};
/** What is under way, in one title. */
export const gesteDit = (g: GesteEmport): string => (g.geste === 'autre' ? 'Une séance descend ou remonte déjà' : TITRES[g.geste](g.titre));

const REFUS: Readonly<Record<string, string>> = {
  paquet_perime: 'la séance a changé sur le site pendant qu’elle descendait. Recommencez.',
  page_perimee: 'l’application et le site n’ont pas les mêmes règles de jeu. Mettez l’application à jour.',
  seance_emportee: 'un autre appareil la tient déjà.',
  seance_non_ouverte: 'elle n’est pas ouverte. Ouvrez-la d’abord sur le site.',
  occupe: 'une autre séance est en train de descendre ou de remonter.',
};
const RATES: Readonly<Record<GesteEmport['geste'], string>> = {
  emporter: 'n’est pas emportée', rapporter: 'n’est pas rapportée', envoyer: 'n’est pas envoyée', completer: 'n’est pas complétée', autre: '',
};
/** Why a gesture stopped, and what it leaves. */
export function refusDuGeste(g: GesteEmport): string {
  if (g.geste === 'autre') return `Le transfert s’est arrêté : ${refusDit(g.refus!)}`;
  if (g.refus === 'partie_non_creee') return `« ${g.titre} » est emportée, mais cet appareil n’a pas fini de la préparer : ouvrez-la, il recommencera.`;
  const raison = REFUS[g.refus!] ?? refusDit(g.refus!);
  return `« ${g.titre} » ${RATES[g.geste]} : ${raison}${g.geste === 'rapporter' || g.geste === 'envoyer' ? ' Ce qui a été joué reste sur cet appareil.' : ''}`;
}

/** What a gesture did, one sentence each. `copie` is the copy it was about, as the device tells it now. */
export function resultatDit(g: GesteEmport, copie: CopieEmport | null): string[] {
  if (g.geste === 'autre') return [];
  if (g.geste === 'emporter') return [copie && prete(copie) ? `« ${g.titre} » est emportée : elle se joue ici, même sans réseau.` : `« ${g.titre} » est emportée.`];
  if (g.geste === 'completer') return [`« ${g.titre} » : les fichiers sont descendus.`];
  const { retour } = g;
  const out: string[] = [];
  if (g.geste === 'envoyer') out.push(`Le site a reçu ce qui a été joué dans « ${g.titre} ». La séance continue ici.`);
  // The site gives a lease back only when it has every line: until then the device still owes it something.
  else if (copie?.etat === 'retour' || copie?.etat === 'emportee') out.push(`Le site n’a pas encore tout reçu de « ${g.titre} » : rapportez-la de nouveau.`);
  else out.push(`« ${g.titre} » est rapportée.`);
  if (retour?.rangees_en === 'branche') out.push('La séance avait continué sans cet appareil : ce qui a été joué ici est rangé à part, et se retrouve sur sa page, dans « Joué à part ».');
  if (retour?.rangees_en === 'orphelin') out.push('Le site n’a pas reconnu d’où cela venait : ce qui a été joué ici est rangé à part, rien n’est perdu.');
  if (retour && retour.non_pliees > 0) out.push(`${pluriel(retour.non_pliees, 'ligne est gardée', 'lignes sont gardées')} au journal sans avoir pu changer la séance.`);
  if (retour && retour.avertissements.length > 0) out.push(`Le site a relevé ${pluriel(retour.avertissements.length, 'écart', 'écarts')} avec ce que cet appareil montrait : vérifiez les personnages et les compteurs avant de reprendre.`);
  return out;
}

/** Why a copy did not leave the device. */
export const refusRetrait = (code: string): string =>
  (code === 'partie_existante' || code === 'non_pris_en_charge' ? 'Cette version de l’application ne sait pas retirer une séance qui a été jouée : sa copie reste, sans rien gêner.' : 'L’appareil n’a pas pu retirer cette copie.');
