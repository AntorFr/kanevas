// What a roll says of the way it was made for: passed or failed. A way of the notes puts its own address in the roll it asks,
// the thread keeps it with the roll, and the total that becomes known (rolled by the app, typed at once or later, completed
// afterwards) marks the way. A roll cited anywhere else carries no way and marks nothing.
//
// The mark is a command of its own, filed as the DAUGHTER of what gave the total: undoing the roll, or the addition that
// turned its result, takes the mark back with it; taking the mark back alone leaves the roll in the journal.
import type { CommandeEnvoyee } from '../../../../../../src/outils/table/seance/contrat';
import { jetComplet } from '../../../../../../src/outils/table/seance/dire';
import type { Entree } from '../../../../../../src/outils/table/seance/entree';
import type { JetDemande } from '../../../../../../src/outils/table/seance/types-fil';
import type { AccesSeance, ResultatCommandes } from '../donnees/port';
import { commandeFil } from '../gestes';
import { marqueDe } from './modele';

export interface FaconDuJet { element: string; approche: string }

/** The roll a way asks, carrying which way it is. */
export const jetDeFacon = (jet: JetDemande, facon: FaconDuJet): JetDemande => ({ ...jet, sys: { ...jet.sys, facon } });

/** The way a roll was asked for, read from its `sys`; `null` when it was asked for none. */
export function faconDuJet(sys: Record<string, unknown> | undefined): FaconDuJet | null {
  const f = sys?.facon as Partial<FaconDuJet> | undefined;
  return typeof f?.element === 'string' && typeof f.approche === 'string' ? { element: f.element, approche: f.approche } : null;
}

const CITE = 'table/fil:jet_cite';
const COMPLETER = 'table/fil:jet_completer';

/** The entries of one kind that still count, in the order of the journal. */
async function entrees(acces: AccesSeance, sorte: string): Promise<Entree[]> {
  const out: Entree[] = [];
  for (let apres: number | null = 0; apres !== null;) {
    const page: Awaited<ReturnType<AccesSeance['lireJournal']>> = await acces.lireJournal({ sorte, apres });
    for (const l of page.lignes) if (!('illisible' in l) && l.compte) out.push(l.entree);
    apres = page.suite;
  }
  return out;
}

/** The roll a way got its result from: its drawn name, and who rolled. The last one that counts and has its total; `null` when there is none. */
export async function dernierJetDeFacon(acces: AccesSeance, facon: FaconDuJet): Promise<{ nom: string; sujet: string } | null> {
  const { jets_attente: attente } = (await acces.lireFil()).etat;
  for (const e of (await entrees(acces, CITE)).reverse()) {
    const [jet, nom, f] = [e.jets?.[0], e.cles?.[0], faconDuJet(e.jets?.[0]?.sys)];
    if (jet?.sujet !== undefined && nom !== undefined && !Object.hasOwn(attente, nom) && f?.element === facon.element && f.approche === facon.approche) return { nom, sujet: jet.sujet };
  }
  return null;
}

/**
 * Marks the way of the roll that `commande` cited or completed, once its total is known: passed when it reaches the threshold.
 * A new roll always says its result; an addition writes only when it turns it.
 */
export async function marquerSelonJet(acces: AccesSeance, commande: CommandeEnvoyee, resultat: ResultatCommandes): Promise<void> {
  if (commande.sorte !== CITE && commande.sorte !== COMPLETER) return;
  const ecrite = resultat.entrees[0]?.entree;
  if (!ecrite) return;
  const complete = commande.sorte === COMPLETER;
  const mere = complete ? (await entrees(acces, CITE)).find((e) => e.id === ecrite.cause) : ecrite;
  const premier = mere?.jets?.[0];
  const facon = faconDuJet(premier?.sys);
  if (!mere || !premier || !facon) return;
  const suites = complete ? (await entrees(acces, COMPLETER)).filter((e) => e.cause === mere.id).flatMap((e) => e.jets ?? []) : [];
  const { total } = jetComplet(premier, suites);
  if (typeof total !== 'number' || typeof premier.seuil !== 'number') return;
  const marque = total >= premier.seuil ? 'reussi' : 'rate';
  if (complete && marqueDe((await acces.lireFil()).etat, facon.element, facon.approche) === marque) return;
  await acces.commander([{ ...commandeFil('marque', { ...facon, marque }), cause: ecrite.id }]);
}
