// The access of the players' screen, as `ecrans/seance-affichage.tsx` opens it: which realisation answers is chosen ONCE, from the
// tag the app writes in the page (`porteDeLApp`), as the game screen does (`ouvrirAcces`).
//
// - ON THE SITE the address names the universe by its id or its key: it is read once, for its id. Whoever reads the session may show
//   this screen: the server builds the view of a player, whoever asks.
// - IN THE APP, through the players' door, the second view has no bridge: the app hands it what the page of the GM pushed.
//   Through the GM's door there is none: the page of the GM shows its own preview.
import { appeler } from '../../../../api';
import type { DemandeAcces } from './contexte';
import { porteDeLApp } from './contexte';
import type { PorteApp } from './contrat';
import type { FenetreApp } from './depot-pont';
import { accesVueHttp, erreurDuServeur, type Reseau } from './http';
import { ErreurAcces, estErreurAcces, type AccesVue, type EtatAcces } from './port';

const ATTENTE_SITE: EtatAcces = { mode: 'serveur', connexion: 'connexion' };
const ATTENTE_APP: EtatAcces = { mode: 'local', aRemonter: 0, bail: 'actif' };

/** An access handed at once, which waits for the real one: what `accesDiffere` is to the access of the GM. */
function vueDifferee(ouverture: Promise<AccesVue>, attente: EtatAcces): AccesVue {
  let acces: AccesVue | null = null;
  let ferme = false;
  const suiveurs = new Set<() => void>();
  const abonnes = new Set<() => void>();
  let relaie = false;
  const relayer = (): void => {
    if (relaie || !acces) return;
    relaie = true;
    acces.suivre(() => { for (const f of [...suiveurs]) f(); });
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
  const ouvert = (): AccesVue => {
    if (!acces) throw new ErreurAcces('indisponible', 'the access is not open yet');
    return acces;
  };
  return {
    lireVue: async () => (await pret).lireVue(),
    suivre(f) {
      const suiveur = (): void => f();
      suiveurs.add(suiveur);
      relayer();
      return () => void suiveurs.delete(suiveur);
    },
    adresseMedia: (jeton) => ouvert().adresseMedia(jeton),
    adresseArtefact: (cle, chemin) => ouvert().adresseArtefact(cle, chemin),
    etat: () => acces?.etat() ?? attente,
    abonnerEtat(f) {
      const abonne = (): void => f();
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

/** What a test replaces: the network of the site, the window of the app. */
export interface EssaiVue { reseau?: Reseau; fenetre?: FenetreApp }

/** Opens the access of the players' screen for the session the address names. It never throws: a failure is told by each read. */
export function ouvrirVue(demande: DemandeAcces, porte: PorteApp | null = porteDeLApp(), { reseau = {}, fenetre }: EssaiVue = {}): AccesVue {
  if (porte === 'mj') return vueDifferee(Promise.reject(new ErreurAcces('introuvable', 'the players’ screen is not served through the GM’s door')), ATTENTE_APP);
  if (porte === 'joueurs') return vueDifferee(import('./depot-pont').then(({ accesVueApp }) => (fenetre ? accesVueApp(fenetre) : accesVueApp())), ATTENTE_APP);
  const demander = reseau.appeler ?? appeler;
  return vueDifferee((async () => {
    let univers: { id: number };
    try {
      univers = await demander<{ id: number }>('GET', `/api/univers/${encodeURIComponent(demande.univers)}`);
    } catch (e) {
      throw erreurDuServeur(e);
    }
    return accesVueHttp(univers.id, demande.seance, reseau);
  })(), ATTENTE_SITE);
}
