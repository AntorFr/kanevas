// Every fight of the session in one list, on the ground and between ships: the same line for both, and what each key of it sends. Pure.
import type { CommandeEnvoyee } from '../../../../../../src/outils/table/seance/contrat';
import { MODULE_ESPACE, espacesARemettre as remettreEspace } from '../../../../../../src/outils/swn/seance/espace';
import { espacesARemettre as remettreSol } from '../../../../../../src/outils/swn/seance/sol';
import { estRetire, rangeSous } from '../../../../../../src/outils/table/seance/rangement';
import type { SeanceJouee } from '../../../table/seance/donnees/port';
import type { Monde } from '../entites/lecture';
import { ouvrirImprovise, ouvrirPrepare } from '../espace/gestes';
import { cleAOuvrir, combatsEspace, lectureDe as lectureEspace } from '../espace/lecture';
import { combatsDe, espaceDe, improviser, lectureDe, ouvrirRencontre, ranger, type Combat, type Profils } from './lecture';

const tous = (m: Monde, profils: Profils): Combat[] => ranger([...combatsDe(m, profils), ...combatsEspace(m)]);
/** What is under way first, then the scene in play, then the others: a fight is looked for by when it is played, not by its kind. */
export const tousLesCombats = (m: Monde, profils: Profils = {}): Combat[] => tous(m, profils).filter((c) => !estRetire(m.fil, c.cle));
/** Those the GM took out of the list, one line each however many times they were opened. */
export const combatsRetires = (m: Monde, profils: Profils = {}): Combat[] =>
  tous(m, profils).filter((c, i, l) => estRetire(m.fil, c.cle) && l.findIndex((x) => rangeSous(m.fil, x.cle) === rangeSous(m.fil, c.cle)) === i);

/** The fight the tab opens on by itself: the only one under way in the scene, else the only one under way at all. */
export function combatEnCours(l: readonly Combat[]): string | null {
  const cours = l.filter((c) => c.statut === 'cours');
  const ici = cours.filter((c) => c.ici);
  const seul = ici.length > 0 ? ici : cours;
  return seul.length === 1 ? seul[0]!.episode : null;
}
/** Which kind of fight an episode is. */
export const estEspace = (m: Pick<Monde, 'fil'>, episode: string): boolean => m.fil.episodes[episode]?.module === MODULE_ESPACE;

type Ouverture = { episode: string; commande: CommandeEnvoyee };
/** Opens a prepared fight, or plays it anew. */
export function ouvrirCombatPrepare(m: Monde, x: Pick<Combat, 'genre'> & { element: string }, scenarios: SeanceJouee['scenarios']): Ouverture {
  if (x.genre === 'sol') return ouvrirRencontre(m, x.element);
  const episode = cleAOuvrir(m, x.element, scenarios);
  return { episode, commande: ouvrirPrepare(episode, x.element) };
}
/** Opens a fight nobody prepared, in the scene in play. */
export function improviserCombat(m: Monde, genre: Combat['genre'], titre: string): Ouverture {
  if (genre === 'sol') return improviser(m, titre);
  let n = 1;
  while (Object.hasOwn(m.fil.episodes, `combat-spatial-${n}`)) n += 1;
  const episode = `combat-spatial-${n}`;
  return { episode, commande: ouvrirImprovise(episode, titre) };
}

/** What « Remettre au départ » may put back, and what is ticked at first: never what the players lost. */
export function aRemettre(m: Monde, episode: string, profils: Profils = {}): { espace: string; coche: boolean }[] {
  const espace = espaceDe(episode);
  return estEspace(m, episode) ? remettreEspace(lectureEspace(m), espace).map((x) => ({ espace: x, coche: true })) : remettreSol(lectureDe(m, profils), espace);
}
