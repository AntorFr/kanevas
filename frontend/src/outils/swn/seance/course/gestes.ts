// The gestures of the GM on a race: commands of the module on its episode, played by the store of the journal, so that ONE banner says
// what was done and takes it back, whatever the tab. The two gestures made of several calls (open a race, roll a die in the place of a
// player) say here where they stopped.
import type { CommandeEnvoyee } from '../../../../../../src/outils/table/seance/contrat';
import { nomDeCourseLibre } from './lecture';
import { commandeFil, direEchec } from '../../../table/seance/joueurs/gestes';
import type { TenueJournal } from '../../../table/seance/journal/tenue';
import type { AccesSeance } from '../../../table/seance/donnees/port';
import type { GesteCourse } from './modele';
import { CLE_COURSE } from './presence';

/** A command of the race on its episode. `remplace`: it takes the place of an entry; `cause`: it follows one. */
export const surCourse = (episode: string, { nom, donnees, pour }: GesteCourse, plus: { remplace?: string; cause?: string } = {}): CommandeEnvoyee =>
  ({ sorte: `${CLE_COURSE}:${nom}`, forme: 1, espace: `episode:${episode}`, donnees, ...(pour === undefined ? {} : { pour }), ...plus });
/** A command of the core. */
export const duSocle = (nom: 'episode_creer' | 'episode_clore' | 'annuler' | 'remettre', donnees: Record<string, unknown>): CommandeEnvoyee => ({ sorte: `table/socle:${nom}`, forme: 1, donnees });

/** Whether a gesture went through, and why not. */
export type Issue = { ok: true } | { ok: false; raison: string };
const essayer = async (f: () => Promise<unknown>): Promise<Issue> => { try { await f(); return { ok: true }; } catch (e) { return { ok: false, raison: direEchec(e) }; } };

/**
 * Opens a prepared race: its episode, then everyone in it. Two calls, on purpose: a competitor whose ship cannot be copied refuses the
 * whole engagement, and the race must open all the same, each one then engaged by hand. Gives the key of the episode, `null` when
 * nothing was opened.
 */
export async function ouvrirPreparee(acces: AccesSeance, element: string, concurrents: readonly string[], episodes: Readonly<Record<string, unknown>>): Promise<{ episode: string | null; echec: string | null }> {
  const episode = nomDeCourseLibre(element, episodes);
  const ouverte = await essayer(() => acces.commander([duSocle('episode_creer', { cle: episode, module: CLE_COURSE, element })]));
  if (!ouverte.ok) return { episode: null, echec: ouverte.raison };
  const engages = concurrents.length === 0 ? { ok: true as const } : await essayer(() => acces.commander([surCourse(episode, { nom: 'engager', donnees: { concurrents: [...concurrents] } })]));
  return { episode, echec: engages.ok ? null : `La course est ouverte, sans concurrent. ${engages.raison}` };
}

/**
 * Rolls dice the module does not roll by itself (the crate of a player, their shot): a free roll of the thread, whose dice stay in the
 * journal, then the gesture with its total. `suit`: the gesture falls with the roll; a shot already follows the entry that fired it. When
 * the gesture is refused the roll stays, and its total is said.
 */
export async function lancerPuis(acces: AccesSeance, tenue: TenueJournal, episode: string, formule: string, suite: (total: number) => GesteCourse, suit = false): Promise<string | null> {
  let id: string;
  let total: number;
  try {
    const { entree } = (await acces.commander([commandeFil('jet_libre', { formule })])).entrees[0]!;
    if (typeof entree.jets?.[0]?.total !== 'number') return 'Ce jet n’a pas de total.';
    [id, total] = [entree.id, entree.jets[0].total];
  } catch (e) { return direEchec(e); }
  return (await tenue.jouer([surCourse(episode, suite(total), suit ? { cause: id } : {})])) ? null : `Le dé a donné ${total}.`;
}
