import type { DeclarationOutil } from '../declaration.js';

/** The key of the tool that owns the core of the session (AD-seance-1): a tool that contributes to the session needs it active. */
export const CLE_SOCLE_SEANCE = 'table/seance';

/**
 * Why an activation is refused by the rule of the session (AD-seance-1, session model § 9.2). The link between the core and
 * a tool that brings rules does not go through `dependances`, which never leave a module: it has its own four refusals.
 *
 * - `seance_socle`: a tool that declares `seance` is turned on while the core is off.
 * - `seance_contribution`: the core is turned off while a tool that contributes is on.
 * - `seance_ouverte`: a tool that contributes is turned off while an OPEN session holds a space of one of its modules.
 * - `seance_genre`: two active tools declare the same kind of participant, genre of element or effect.
 *
 * The model states the rule UNIVERSE BY UNIVERSE. The service (`poserActivation`) therefore judges a write twice when it
 * is made at the level of a game system: at that level, then in EVERY universe that inherits the value written, with what
 * is active in that universe. Cutting the core for a system is refused while one of its universes keeps a contributing
 * tool on by a value of its own, and so on for the other refusals; the text then starts with the name of the universe.
 * A universe that has its own value for the tool written is not touched by the write, and is not judged.
 */
export const REFUS_ACTIVATION_SEANCE = ['seance_socle', 'seance_contribution', 'seance_ouverte', 'seance_genre'] as const;
/** One refusal of the activation rule of the session; `message` is the text shown to the GM. */
export interface RefusActivationSeance { detail: (typeof REFUS_ACTIVATION_SEANCE)[number]; message: string }

/** What the rule reads: the tool whose activation has just been laid, and the state around it AFTER that write. */
export interface DemandeActivationSeance {
  /** The tool whose activation changes. */
  outil: DeclarationOutil;
  /** Whether it is active once the write is resolved (a universe that inherits follows its system). */
  active: boolean;
  /** Every OTHER tool that applies to the game system and is active where the rule is judged (the system level, or one universe). */
  actifs: readonly DeclarationOutil[];
  /** An open session that holds a space of one of these modules, or `null`. Called only when a contributor is turned off. */
  seanceOuverte(modules: readonly string[]): { titre: string } | null;
}

const genresDe = (outil: DeclarationOutil): string[] => outil.seance ? [
  ...outil.seance.genresParticipant.map((g) => `participant ${g.genre}`),
  ...outil.seance.genresElement.map((g) => `element ${g.genre}`),
  ...(outil.seance.genresEffet ?? []).map((g) => `effet ${g.effet}`),
] : [];

/**
 * The activation rule of the session (AD-seance-1, session model § 9.2), as a pure function: `null` when the activation
 * holds. A closed session stays readable whatever happens, so nothing here looks at closed sessions.
 */
export function refusActivationSeance(d: DemandeActivationSeance): RefusActivationSeance | null {
  const { outil, active, actifs } = d;
  if (outil.cle === CLE_SOCLE_SEANCE) {
    const contributeur = active ? undefined : actifs.find((o) => o.seance);
    return contributeur
      ? { detail: 'seance_contribution', message: `${contributeur.libelle} demande ${outil.libelle} : désactivez-le d'abord.` }
      : null;
  }
  if (!outil.seance) return null;
  if (!active) {
    const seance = d.seanceOuverte(outil.seance.modules().map((m) => m.cle));
    return seance
      ? { detail: 'seance_ouverte', message: `La séance « ${seance.titre} » est ouverte et joue avec ${outil.libelle} : fermez-la d'abord.` }
      : null;
  }
  const socle = actifs.find((o) => o.cle === CLE_SOCLE_SEANCE);
  if (!socle) return { detail: 'seance_socle', message: `${outil.libelle} demande la séance de jeu : activez-la d'abord.` };
  const siens = new Set(genresDe(outil));
  for (const autre of actifs) {
    const commun = genresDe(autre).find((g) => siens.has(g));
    if (commun) {
      return { detail: 'seance_genre',
        message: `${outil.libelle} et ${autre.libelle} apportent le même genre « ${commun.split(' ')[1]} » : un seul des deux peut être actif.` };
    }
  }
  return null;
}
