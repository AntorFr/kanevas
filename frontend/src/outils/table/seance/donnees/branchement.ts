// The two realisations of the access of the GM, as the game screen opens them (`REALISATIONS` of `contexte.tsx`).
//
// - ON THE SITE the server plays. The address names the universe as every screen of Kanevas does, by its id or by its key: the
//   universe is read once, which gives its id and the role of the reader. Whoever is not its GM gets `introuvable`: for now
//   the game screen is the GM's alone, and the session itself is never asked.
// - IN THE APP the page plays on the local base. The session is the line of the message `seances` that the address names, the
//   one with a lease when the device holds several packages of it (`appareil.ts`); there the address names the universe BY ITS ID, the only name of it the device holds. The engine, the store behind the
//   bridge and the rules are requested only then: online, the page never loads the core.
//
// Opening is asynchronous and `ouvrirAcces` is not: `accesDiffere` is the access handed at once, which waits for the real one.
import { appeler } from '../../../../api';
import { VERSION_PONT, refusDuPont, type Pont } from './contrat';
import type { DemandeAcces } from './contexte';
import { accesSeanceHttp, erreurDuServeur, type Reseau } from './http';
import { ErreurAcces, estErreurAcces, type AccesSeance, type Changement, type EtatAcces } from './port';

/**
 * An access that waits for another. Every read waits for the real access and rejects with its failure when it could not be
 * opened; who follows before it opened is told from then on; closed before it opened, the real one is closed as it arrives.
 * `attente` is the state shown meanwhile. An address is asked only once the session is read: before, it throws.
 */
export function accesDiffere(ouverture: Promise<AccesSeance>, attente: EtatAcces): AccesSeance {
  let acces: AccesSeance | null = null;
  let ferme = false;
  const suiveurs = new Set<(c: Changement) => void>();
  const abonnes = new Set<() => void>();
  let relaie = false;
  /** Follows the real access, once, and only when someone follows this one: following may open a stream. */
  const relayer = (): void => {
    if (relaie || !acces) return;
    relaie = true;
    acces.suivre((c) => { for (const f of [...suiveurs]) f(c); });
  };
  const pret = ouverture.then((a) => {
    if (ferme) {
      a.fermer();
      throw new ErreurAcces('indisponible', 'the access was closed before it opened');
    }
    acces = a;
    if (suiveurs.size > 0) relayer();
    a.abonnerEtat(() => { for (const f of [...abonnes]) f(); });
    for (const f of [...abonnes]) f();
    return a;
  }, (e: unknown) => {
    throw estErreurAcces(e) ? e : new ErreurAcces('indisponible', e instanceof Error ? e.message : String(e));
  });
  // The failure is told by each read; nothing here is left unhandled.
  pret.catch(() => {});
  const ouvert = (): AccesSeance => {
    if (!acces) throw new ErreurAcces('indisponible', 'the access is not open yet');
    return acces;
  };
  return {
    lireSeance: async () => (await pret).lireSeance(),
    lirePreparation: async () => (await pret).lirePreparation(),
    lireEtats: async (espaces) => (await pret).lireEtats(espaces),
    lireFil: async () => (await pret).lireFil(),
    lireJournal: async (demande) => (await pret).lireJournal(demande),
    lireVue: async () => (await pret).lireVue(),
    commander: async (commandes, options) => (await pret).commander(commandes, options),
    montrerEnDirect: async (module, reglages) => (await pret).montrerEnDirect(module, reglages),
    suivre(surChangement) {
      const suiveur = (c: Changement): void => surChangement(c);
      suiveurs.add(suiveur);
      relayer();
      return () => void suiveurs.delete(suiveur);
    },
    adresseMedia: (ref) => ouvert().adresseMedia(ref),
    adresseMediaVue: (jeton) => ouvert().adresseMediaVue(jeton),
    adresseArtefact: (cle, chemin) => ouvert().adresseArtefact(cle, chemin),
    etat: () => acces?.etat() ?? attente,
    abonnerEtat(surChangement) {
      const abonne = (): void => surChangement();
      abonnes.add(abonne);
      return () => void abonnes.delete(abonne);
    },
    fermer() {
      if (ferme) return;
      ferme = true;
      suiveurs.clear();
      abonnes.clear();
      acces?.fermer();
    },
  };
}

const ATTENTE_SITE: EtatAcces = { mode: 'serveur', connexion: 'connexion' };
const ATTENTE_APP: EtatAcces = { mode: 'local', aRemonter: 0, bail: 'actif' };

/** The access of the GM on the site, for the universe and the session the address names. */
export function accesDuSite(demande: DemandeAcces, reseau: Reseau = {}): AccesSeance {
  const demander = reseau.appeler ?? appeler;
  return accesDiffere((async () => {
    let univers: { id: number; role: string };
    try {
      univers = await demander<{ id: number; role: string }>('GET', `/api/univers/${encodeURIComponent(demande.univers)}`);
    } catch (e) {
      throw erreurDuServeur(e);
    }
    if (univers.role !== 'mj') throw new ErreurAcces('introuvable', 'the game screen is the GM’s alone');
    return accesSeanceHttp(univers.id, demande.seance, reseau);
  })(), ATTENTE_SITE);
}

/** The access of the GM in the app, for the session of the device the address names. `pont` is the bridge of the page; a test hands its own. */
export function accesDeLApp(demande: DemandeAcces, pont?: Pont | null): AccesSeance {
  return accesDiffere((async () => {
    const [{ accesMoteur }, { depotPont, pontDeLaPage }, { monterJeu }] = await Promise.all([import('./moteur'), import('./depot-pont'), import('./jeu')]);
    const lePont = pont === undefined ? pontDeLaPage() : pont;
    if (!lePont) throw new ErreurAcces('indisponible', 'the page is not in the app: it has no bridge');
    if (!/^[1-9][0-9]*$/.test(demande.univers)) throw new ErreurAcces('introuvable', 'in the app the address names the universe by its id');
    const { seances } = await lePont.envoyer('seances', { v: VERSION_PONT, type: 'seances' });
    const siennes = seances.filter((s) => s.univers === Number(demande.univers) && s.seance === demande.seance);
    const ligne = siennes.length > 1 ? (await (await import('./appareil')).seancesTenues(lePont, siennes))[0]!.courante.locale : siennes[0];
    if (!ligne) throw new ErreurAcces('introuvable', 'the device does not hold this session');
    try {
      return accesMoteur({ depot: depotPont(lePont, ligne), monter: (paquet) => monterJeu(paquet) });
    } catch (e) {
      // A session that was only downloaded has no lease: there is no party to play on it.
      throw new ErreurAcces(refusDuPont(e) === 'partie_inconnue' ? 'introuvable' : 'indisponible', e instanceof Error ? e.message : String(e));
    }
  })(), ATTENTE_APP);
}
