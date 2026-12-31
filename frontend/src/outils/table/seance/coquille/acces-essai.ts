// A session open on a package, with an access that READS that package and writes nothing: for the tests and the boards of
// the game screen, which draw a part without a server, without the app and without the engine of the page.
// Never imported by a screen. The package is given by the caller: this file names no game system.
import type { Bail, Paquet } from '../../../../../../src/outils/table/seance/paquet';
import type { EtatFil } from '../../../../../../src/outils/table/seance/types-fil';
import type { SeanceOuverte } from '../donnees/contexte';
import { ErreurAcces, type AccesSeance, type EtatAcces, type EtatLu, type PreparationJouee, type SeanceJouee } from '../donnees/port';

/** Who reads the package, and under which lease. By default: the GM of universe 1, online, no lease. */
export interface LecteurEssai {
  univers?: number;
  role?: SeanceJouee['role'];
  bail?: Bail | null;
  etat?: EtatAcces;
}

/**
 * The session of a package as the game screen holds it once open (`tenueFixe({ etat: 'ouverte', ...seanceDuPaquet(paquet) })`).
 * The access answers the reads from the package; `commander` and `lireVue` reject with `indisponible`; `suivre` never signals.
 */
export function seanceDuPaquet(paquet: Paquet, lecteur: LecteurEssai = {}): SeanceOuverte {
  const seance: SeanceJouee = {
    univers: lecteur.univers ?? 1, role: lecteur.role ?? 'mj', entete: paquet.seance, bail: lecteur.bail ?? null,
    scenarios: paquet.scenarios, modules: paquet.modules,
  };
  const preparation: PreparationJouee = {
    scenes: paquet.scenes, elements: paquet.elements, participants: paquet.participants, reserve: paquet.reserve,
    artefacts: paquet.artefacts.map(({ cle, manifeste, contenu }) => ({ cle, manifeste, contenu })), manques: paquet.manques,
  };
  const lus: Record<string, EtatLu> = {};
  for (const [espace, e] of Object.entries(paquet.etats)) lus[espace] = { module: e.module, forme: e.forme, version: e.version, etat: e.etat, alerte: e.alerte };
  const fil = lus.fil as EtatLu<EtatFil> | undefined;
  if (!fil) throw new Error('seanceDuPaquet: the package has no thread (space « fil »).');
  const etat: EtatAcces = lecteur.etat ?? { mode: 'serveur', connexion: 'direct' };
  const rien = <T>(): Promise<T> => Promise.reject(new ErreurAcces('indisponible', 'the trial access writes nothing and builds no view'));
  const acces: AccesSeance = {
    lireSeance: async () => seance,
    lirePreparation: async () => preparation,
    lireEtats: async (espaces) => (espaces ? Object.fromEntries(espaces.filter((e) => Object.hasOwn(lus, e)).map((e) => [e, lus[e]!])) : { ...lus }),
    lireFil: async () => fil,
    lireJournal: async () => ({ lignes: [], suite: null }),
    lireVue: () => rien(),
    commander: () => rien(),
    montrerEnDirect: () => rien(),
    suivre: () => () => {},
    adresseMedia: (ref) => `essai:media/${ref}`,
    adresseMediaVue: (jeton) => `essai:vue/${jeton}`,
    adresseArtefact: (cle, chemin) => `essai:artefact/${cle}/${chemin}`,
    etat: () => etat,
    abonnerEtat: () => () => {},
    fermer: () => {},
  };
  return { acces, seance, preparation, fil };
}
