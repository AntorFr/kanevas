// A session open on a store in memory, with the REAL engine of the page: for the tests and the boards of the players' screen, on
// both sides. A gesture of the GM is decided by the core, and the view is built by the core. Never imported by a screen; the package
// is given by the caller: this file names no game system.
import type { Bail, Paquet } from '../../../../../../src/outils/table/seance/paquet';
import type { EtatFil } from '../../../../../../src/outils/table/seance/types-fil';
import { depotMemoire, type DepotMemoire } from '../donnees/depot-memoire';
import { monterJeu } from '../donnees/jeu';
import { accesMoteur } from '../donnees/moteur';
import type { AccesSeance } from '../donnees/port';

/** The package with another thread: what the GM set before the trial begins. */
export function avecFil(paquet: Paquet, changer: (fil: EtatFil) => void): Paquet {
  const copie = structuredClone(paquet);
  changer(copie.etats.fil!.etat as EtatFil);
  return copie;
}

/** Opens a package on a store in memory; `depot.accesVue()` is the players' screen beside it. */
export function seanceJouable(depart: { univers: number; paquet: Paquet; bail: Bail; adresseMedia?: (sha256: string) => string; adresseArtefact?: (sha256: string, chemin: string) => string }): { acces: AccesSeance; depot: DepotMemoire } {
  const depot = depotMemoire(depart);
  return { acces: accesMoteur({ depot, monter: (paquet) => monterJeu(paquet) }), depot };
}
