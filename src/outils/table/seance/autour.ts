import { compter, entreeCompte, estLue, type Ligne } from './compter.js';
import type { CommandeEnvoyee, Refus } from './contrat.js';
import { MODULE_SOCLE, type Entree } from './entree.js';
import type { StatutSeance } from './paquet.js';
import type { EtatFil } from './types-fil.js';

/**
 * What the one who plays does AROUND the core (session model § 1.1, § 3.8): the status a journal gives its session, what
 * that status allows, the names a journal ever gave and those an entry cites. The core itself knows none of it: it only
 * knows whether the thread exists. Written once, so that the service of the server and the engine of the page, which plays
 * without a connection, follow ONE rule.
 */

/** The commands of a batch with those a gesture gathers. */
export const aPlat = (commandes: readonly CommandeEnvoyee[]): CommandeEnvoyee[] => commandes.flatMap((c) =>
  (c.sorte === `${MODULE_SOCLE}:geste` && Array.isArray(c.donnees.commandes) ? [c, ...(c.donnees.commandes as CommandeEnvoyee[])] : [c]));

/**
 * The status the journal gives a session (§ 1.1): the last opening, closing or reopening that COUNTS. Undoing a closing
 * therefore opens the session again, without a rule of its own.
 */
export function statutDuJournal(journal: readonly Ligne[]): StatutSeance {
  const c = compter(journal);
  for (let i = journal.length - 1; i >= 0; i--) {
    const l = journal[i]!;
    if (!estLue(l) || !entreeCompte(c, l)) continue;
    if (l.entree.sorte === `${MODULE_SOCLE}:clore`) return 'close';
    if (l.entree.sorte === `${MODULE_SOCLE}:ouvrir` || l.entree.sorte === `${MODULE_SOCLE}:rouvrir`) return 'ouverte';
  }
  return 'preparee';
}

/** The gestures that read or write the durable sheets (§ 4.3, § 4.5): they need the server. */
export const SORTES_EN_LIGNE: readonly string[] = [`${MODULE_SOCLE}:rafraichir`, `${MODULE_SOCLE}:reporter`];

/**
 * What the status of the session allows (§ 1.1), command after command: a closed session is read, reported and reopened,
 * never played; the report has its own door on the server, which writes the sheets too. `horsLigne`: the one who plays has
 * no server (the app): a gesture that needs the sheets is refused there (`en_ligne_seulement`), whatever the status.
 */
export function refusDuStatut(statut: StatutSeance, commandes: readonly CommandeEnvoyee[], horsLigne = false): Refus | null {
  let courant = statut;
  for (const { sorte } of aPlat(commandes)) {
    if (horsLigne && SORTES_EN_LIGNE.includes(sorte)) {
      return { code: 'en_ligne_seulement', raison: 'Ce geste lit ou écrit les fiches : il se fait sur le site, une fois la séance rapportée.' };
    }
    if (sorte === `${MODULE_SOCLE}:rouvrir`) {
      if (courant !== 'close') return { code: 'seance_non_close', raison: 'La séance n’est pas close.' };
      courant = 'ouverte';
    } else if (courant === 'close' && sorte !== `${MODULE_SOCLE}:reporter`) {
      return { code: 'seance_close', raison: 'La séance est close : rouvrez-la pour y jouer.' };
    } else if (sorte === `${MODULE_SOCLE}:clore`) courant = 'close';
  }
  return null;
}

/** The name of every participant a journal ever named, by key: one whose arrival was undone keeps its name there. */
export function nomsDuJournal(journal: readonly Ligne[], fil?: EtatFil): Record<string, string> {
  const noms: Record<string, string> = {};
  const noter = (cle: string, p: unknown): void => {
    if (typeof p === 'object' && p !== null && 'nom' in p && typeof p.nom === 'string') noms[cle] = p.nom;
  };
  const tous = (participants: unknown): void => {
    if (typeof participants === 'object' && participants !== null) for (const [cle, p] of Object.entries(participants)) noter(cle, p);
  };
  for (const e of journal.filter(estLue).flatMap((l) => l.entree.ecarts)) {
    if (e.espace !== 'fil' || e.g !== 'valeur') continue;
    if (e.chemin === '') tous((e.apres as Partial<EtatFil> | null | undefined)?.participants);
    else { const cle = /^\/participants\/([^/]+)$/.exec(e.chemin)?.[1]; if (cle !== undefined) noter(cle, e.apres); }
  }
  tous(fil?.participants);
  return noms;
}

/** The names of the participants an entry cites: in its data, its sentence, its rolls, its measures, or by a state it changes. */
export function nomsCites(e: Entree, tous: Readonly<Record<string, string>>): Record<string, string> {
  const cites: Record<string, string> = {};
  const voir = (v: unknown): void => {
    if (typeof v === 'string') { if (Object.hasOwn(tous, v)) cites[v] = tous[v]!; }
    else if (Array.isArray(v)) v.forEach(voir);
    else if (typeof v === 'object' && v !== null) for (const [k, x] of Object.entries(v)) { voir(k); voir(x); }
  };
  voir([e.acteur.pour, e.donnees, e.dit, e.jets, e.mesures, e.durables, e.vues, e.ecarts.map((x) => x.espace.replace(/^entite:/, ''))]);
  return cites;
}
