// The gestures of the space fight: each is ONE command of the rules, sent through the store of the journal. The banner of the
// screen says what was done and takes it back, and says a refusal: no message of its own here.
import type { CommandeEnvoyee } from '../../../../../../src/outils/table/seance/contrat';
import { MODULE_ESPACE } from '../../../../../../src/outils/swn/seance/espace';
import type { LigneEngagement } from '../../../../../../src/outils/swn/seance/elements-espace';
import type { FicheCombat } from '../../../../../../src/outils/swn/seance/types-combat';
import { useJournal } from '../../../table/seance/journal/crochets';
import type { Journal, LigneDite } from '../../../table/seance/journal/lecture';
import { estDite } from '../../../table/seance/journal/lecture';

type Donnees = Record<string, unknown>;
/** A command of the fight. `pour`: the member who acts. `remplace`: the entry it takes the place of (« Changer »). */
export const surCombat = (episode: string, nom: string, donnees: Donnees = {}, plus: Pick<CommandeEnvoyee, 'pour' | 'remplace'> = {}): CommandeEnvoyee =>
  ({ sorte: `${MODULE_ESPACE}:${nom}`, forme: 1, espace: `episode:${episode}`, donnees, ...plus });
export const surNavire = (participant: string, nom: string, donnees: Donnees = {}): CommandeEnvoyee => ({ sorte: `swn/vaisseau:${nom}`, forme: 1, espace: `entite:${participant}`, donnees });
export const surSocle = (nom: string, donnees: Donnees): CommandeEnvoyee => ({ sorte: `table/socle:${nom}`, forme: 1, donnees });
export const surFil = (nom: string, donnees: Donnees): CommandeEnvoyee => ({ sorte: `table/fil:${nom}`, forme: 1, donnees });

/** Opens a prepared fight, or one improvised in the scene in play. */
export const ouvrirPrepare = (cle: string, element: string): CommandeEnvoyee => surSocle('episode_creer', { cle, module: MODULE_ESPACE, element });
export const ouvrirImprovise = (cle: string, titre: string): CommandeEnvoyee => surSocle('episode_creer', { cle, module: MODULE_ESPACE, titre });
export const finir = (cle: string): CommandeEnvoyee => surSocle('episode_clore', { cle });

/** Which fighter, in the words of the commands: a ship, or an installation. */
export const nommer = (cle: string, fixe: boolean): Donnees => (fixe ? { installation: cle } : { vaisseau: cle });

/** A ship made up at the table: its hull typed in, its crew set as a whole. */
export interface Improvise { nom: string; classe: 'chasseur' | 'fregate' | 'croiseur' | 'capital'; pv: number; ca: number; armure: number; vitesse: number; pc: number; competence: number; arme: string; degats: string; camp: LigneEngagement['camp'] }
export function ligneImprovisee(d: Improvise): Omit<LigneEngagement, 'cle' | 'vue'> {
  const libre: FicheCombat = {
    v: 1,
    coque: { source: 'saisie', classe: d.classe, pv: d.pv, ca: d.ca, armure: d.armure, vitesse: d.vitesse, armes: d.arme.trim() === '' ? [] : [{ cle: 'arme', nom: d.arme.trim(), degats: d.degats.trim() }] },
    equipage: { genre: 'pnj', pc: d.pc, competence: d.competence },
  };
  return { source: { libre }, nom: d.nom.trim(), camp: d.camp };
}

/** The gestures of whoever shows the fight, and whether one can be made now. */
export function useGestesCombat() {
  const j = useJournal();
  return { jouer: (...commandes: CommandeEnvoyee[]) => j.tenue.jouer(commandes), annuler: (id: string) => j.tenue.annuler(id), ouvert: j.fermee === null && !j.occupe, journal: j.journal };
}

// ───────────────────────────────────────────────────────────── what the journal says of a fight

const donneesDe = (l: LigneDite): Donnees => (l.entree.donnees ?? {}) as Donnees;
const reglements = ['regler', 'crise_a_la_place', 'echanger', 'sans_crise'].map((n) => `${MODULE_ESPACE}:${n}`);
/** The entry that settled each shot and concluded each roll, the last one that counts: what « Changer » replaces. */
export function conclusionsDe(j: Journal): { tirs: ReadonlyMap<string, string>; jets: ReadonlyMap<string, string> } {
  const tirs = new Map<string, string>();
  const jets = new Map<string, string>();
  for (const l of j.lignes) {
    if (!estDite(l) || !l.compte) continue;
    const d = donneesDe(l);
    if (reglements.includes(l.entree.sorte) && typeof d.tir === 'string') tirs.set(d.tir, l.entree.id);
    else if (l.entree.sorte === `${MODULE_ESPACE}:trancher` && typeof d.jet === 'string') jets.set(d.jet, l.entree.id);
  }
  return { tirs, jets };
}
/** The entry that asked to keep an improvised ship: its state says nothing of it, the report at the end of the session does. */
export const gardeDe = (j: Journal, v: string): string | null =>
  j.lignes.find((l): l is LigneDite => estDite(l) && l.compte && l.entree.sorte === 'swn/vaisseau:garder' && (l.entree.dit?.donnees as { v?: string } | undefined)?.v === v)?.entree.id ?? null;
/** The entry that closed an episode: undoing it opens the fight again. */
export const clotureDe = (j: Journal, episode: string): string | null =>
  [...j.lignes].reverse().find((l): l is LigneDite => estDite(l) && l.compte && l.entree.sorte === 'table/socle:episode_clore' && donneesDe(l).cle === episode)?.entree.id ?? null;
/**
 * The round each line was written in while the fight was open, by its rank: the title it falls under. A sound or a picture between
 * two shots is of the round too. Before the fight began: « Préparation ».
 */
export function roundsDe(j: Journal, episode: string): ReadonlyMap<number, string> {
  const out = new Map<number, string>();
  let round: string | null = null;
  for (const l of j.lignes) {
    if (!estDite(l)) continue;
    const d = l.entree.dit?.donnees as { round?: number; cle?: string } | undefined;
    if (l.entree.sorte === 'table/socle:episode_creer' && donneesDe(l).cle === episode) round = 'Préparation';
    else if (l.entree.ou?.episode === episode && l.entree.sorte === `${MODULE_ESPACE}:debuter`) round = 'Round 1';
    else if (l.entree.ou?.episode === episode && l.entree.sorte === `${MODULE_ESPACE}:suivant` && l.compte && d?.round !== undefined) round = `Round ${d.round}`;
    if (round !== null) out.set(l.rang, round);
    if (l.compte && l.entree.sorte === 'table/socle:episode_clore' && donneesDe(l).cle === episode) round = 'Après le combat';
  }
  return out;
}
