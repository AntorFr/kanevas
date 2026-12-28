// The provider of the game screen (session model § 9.4; AD-seance-3): it opens ONE access to ONE session (`port.ts`), holds
// what every part of the screen reads (the session, its preparation, the thread), reads it again when the access signals a
// change, and closes the access when the screen leaves.
//
// - `tenirSeance` is the store, with no React in it: it is tried alone (`contexte.test.ts`).
// - `FournisseurSeance` builds it when the screen mounts; `FournisseurSeanceTenue` hands one already built (a test, a board).
// - The hooks are what a part of the screen imports: `useSeance`, `useEtats`, `useEtatAcces`, `useEcritureOuverte`.
// - `ouvrirAcces` chooses the realisation ONCE, from the tag the app writes in the page (`contrat.ts`), never from
//   `navigator.onLine`. `REALISATIONS` names them; `branchement.ts` writes them.
//
// A screen never patches what it holds from a signal: the store reads again (`port.ts`, « a change is a SIGNAL »).
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';

import type { EtatFil } from '../../../../../../src/outils/table/seance/types-fil';
import { accesDeLApp, accesDuSite } from './branchement';
import { BALISE_APP, PORTES_APP, type PorteApp } from './contrat';
import {
  ErreurAcces, ecritureOuverte, estErreurAcces,
  type AccesSeance, type Changement, type CodeErreurAcces, type EtatAcces, type EtatLu, type PreparationJouee, type SeanceJouee,
} from './port';

// ───────────────────────────────────────────────────────────── what is held

/** An open session: its access, and what was last read of it. A new object at each read; the access stays the same. */
export interface SeanceOuverte {
  acces: AccesSeance;
  seance: SeanceJouee;
  preparation: PreparationJouee;
  fil: EtatLu<EtatFil>;
}

/**
 * Where the opening of the session stands.
 *
 * - `ouverture`: the first read is under way.
 * - `ouverte`: the session is read; the parts of the screen are drawn.
 * - `preparee`: the session exists for this GM and was never opened (its status is `preparee`, it has no thread yet). Nothing
 *   of it is played: the screen offers to open it (`table/socle:ouvrir`, through `acces`), and the store reads again as soon
 *   as the access signals. `preparation` is `null` when it could not be read; what is missing is in `preparation.manques`.
 * - `echec`: it could not be opened, or it went away (`introuvable` on a later read). `code` says why (`CODES_ERREUR_ACCES`).
 */
export type Ouverture =
  | { etat: 'ouverture' }
  | ({ etat: 'ouverte' } & SeanceOuverte)
  | { etat: 'preparee'; acces: AccesSeance; seance: SeanceJouee; preparation: PreparationJouee | null }
  | { etat: 'echec'; code: CodeErreurAcces };

/** The store of one session: what the provider holds. */
export interface TenueSeance {
  /** Where the opening stands, for `useSyncExternalStore`: the same object while nothing changed. */
  lire(): Ouverture;
  /** Subscribes to the changes of `lire()`. Returns the function that unsubscribes. */
  abonner(surChangement: () => void): () => void;
  /** Relays every signal of the access, after the store noted what it must read again. Returns the function that stops. */
  suivre(surChangement: (changement: Changement) => void): () => void;
  /** After a failure, or on a session that is only prepared: reads again. Does nothing otherwise. */
  reessayer(): void;
  /** Stops following and closes the access. The store is not used afterwards. */
  fermer(): void;
}

const EN_OUVERTURE: Ouverture = { etat: 'ouverture' };
const codeDe = (e: unknown): CodeErreurAcces => (estErreurAcces(e) ? e.code : 'indisponible');

/**
 * Holds one session. `ouvrir` builds the access; it may throw an `ErreurAcces` (no realisation: `indisponible`).
 *
 * The store follows the access BEFORE its first read, so that nothing written meanwhile is missed. A signal names what to
 * read again: the session (`seance`), the preparation (`preparation`), the thread (its space in `versions`, at a version
 * other than the one held). A read that fails with `introuvable` ends the session (it was deleted, or hidden from this
 * reader); any other failure keeps what is held, and the next signal reads again what this one could not.
 */
export function tenirSeance(ouvrir: () => AccesSeance): TenueSeance {
  let ouverture: Ouverture = EN_OUVERTURE;
  let acces: AccesSeance | null = null;
  let arreter: (() => void) | null = null;
  // Grows at each opening and at the close: the answer of an older turn is dropped.
  let tour = 0;
  let ferme = false;
  const aRelire = { seance: false, preparation: false, fil: false };
  // The turn whose loop of reads runs, `null` when none does.
  let relit: number | null = null;
  const abonnes = new Set<() => void>();
  const suiveurs = new Set<(changement: Changement) => void>();

  const poser = (o: Ouverture): void => {
    ouverture = o;
    for (const f of [...abonnes]) f();
  };

  async function relire(): Promise<void> {
    const t = tour;
    if (relit === t) return;
    relit = t;
    try {
      while (t === tour && ouverture.etat === 'ouverte' && (aRelire.seance || aRelire.preparation || aRelire.fil)) {
        const quoi = { ...aRelire };
        aRelire.seance = aRelire.preparation = aRelire.fil = false;
        const a = ouverture.acces;
        try {
          const [seance, preparation, fil] = await Promise.all([
            quoi.seance ? a.lireSeance() : null,
            quoi.preparation ? a.lirePreparation() : null,
            quoi.fil ? a.lireFil() : null,
          ]);
          if (t !== tour || ouverture.etat !== 'ouverte') return;
          poser({ ...ouverture, ...(seance ? { seance } : {}), ...(preparation ? { preparation } : {}), ...(fil ? { fil } : {}) });
        } catch (e) {
          if (t !== tour) return;
          if (estErreurAcces(e, 'introuvable')) {
            poser({ etat: 'echec', code: 'introuvable' });
            return;
          }
          aRelire.seance ||= quoi.seance;
          aRelire.preparation ||= quoi.preparation;
          aRelire.fil ||= quoi.fil;
          return;
        }
      }
    } finally {
      if (relit === t) relit = null;
    }
  }

  function recevoir(changement: Changement): void {
    if (ferme) return;
    // A session that was only prepared may just have been opened, here or elsewhere: everything is read again, without a blink.
    if (ouverture.etat === 'preparee') {
      void demarrer(true);
      for (const f of [...suiveurs]) f(changement);
      return;
    }
    if (changement.seance) aRelire.seance = true;
    if (changement.preparation) aRelire.preparation = true;
    if (Object.hasOwn(changement.versions, 'fil') && !(ouverture.etat === 'ouverte' && ouverture.fil.version === changement.versions.fil)) aRelire.fil = true;
    void relire();
    for (const f of [...suiveurs]) f(changement);
  }

  /** `discret`: what is shown stays until the answer comes (a prepared session read again at a signal). */
  async function demarrer(discret = false): Promise<void> {
    const t = ++tour;
    aRelire.seance = aRelire.preparation = aRelire.fil = false;
    if (!discret && ouverture.etat !== 'ouverture') poser(EN_OUVERTURE);
    try {
      if (!acces) {
        acces = ouvrir();
        arreter = acces.suivre(recevoir);
      }
      const a = acces;
      const [seance, preparation, fil] = await Promise.allSettled([a.lireSeance(), a.lirePreparation(), a.lireFil()]);
      if (t !== tour) return;
      if (seance.status === 'fulfilled' && preparation.status === 'fulfilled' && fil.status === 'fulfilled') {
        poser({ etat: 'ouverte', acces: a, seance: seance.value, preparation: preparation.value, fil: fil.value });
        void relire();
        return;
      }
      // No thread, and the session says it was never opened: it is there, for its GM, and waits to be opened.
      if (seance.status === 'fulfilled' && seance.value.role === 'mj' && seance.value.entete.statut === 'preparee' && fil.status === 'rejected' && estErreurAcces(fil.reason, 'introuvable')) {
        poser({ etat: 'preparee', acces: a, seance: seance.value, preparation: preparation.status === 'fulfilled' ? preparation.value : null });
        return;
      }
      throw [seance, preparation, fil].find((r) => r.status === 'rejected')!.reason;
    } catch (e) {
      if (t === tour) poser({ etat: 'echec', code: codeDe(e) });
    }
  }

  void demarrer();

  return {
    lire: () => ouverture,
    abonner(surChangement) {
      abonnes.add(surChangement);
      return () => void abonnes.delete(surChangement);
    },
    suivre(surChangement) {
      suiveurs.add(surChangement);
      return () => void suiveurs.delete(surChangement);
    },
    reessayer() {
      if (ferme) return;
      if (ouverture.etat === 'echec') void demarrer();
      else if (ouverture.etat === 'preparee') void demarrer(true);
    },
    fermer() {
      if (ferme) return;
      ferme = true;
      tour += 1;
      arreter?.();
      acces?.fermer();
      abonnes.clear();
      suiveurs.clear();
    },
  };
}

/** A store that holds what it is given and never reads: a test, a board. `suivre` never signals; `fermer` closes nothing. */
export function tenueFixe(ouverture: Ouverture): TenueSeance {
  return { lire: () => ouverture, abonner: () => () => {}, suivre: () => () => {}, reessayer: () => {}, fermer: () => {} };
}

// ───────────────────────────────────────────────────────────── which realisation answers

/** What the address of the game screen names: the universe as the address writes it (its id or its key), and the key of the session. */
export interface DemandeAcces {
  univers: string;
  seance: string;
}

/** Builds the access of one session for one realisation. */
export type OuvreurAcces = (demande: DemandeAcces) => AccesSeance;

/**
 * The two realisations of the access of the GM (`branchement.ts`): `site` (the server answers, `http.ts`) and `app` (the page
 * plays on the local base behind the bridge, `moteur.ts`). A line that is `null`, as a test may hand one, opens the screen
 * on « Impossible d’ouvrir la séance. ».
 */
export const REALISATIONS: { site: OuvreurAcces | null; app: OuvreurAcces | null } = { site: accesDuSite, app: accesDeLApp };

/**
 * Whose view the page runs in, read from the tag the app writes in `index.html` (`BALISE_APP`); `null` on the site, and
 * for a tag whose content is not a door of `PORTES_APP`.
 */
export function porteDeLApp(doc: Pick<Document, 'querySelector'> | undefined = typeof document === 'undefined' ? undefined : document): PorteApp | null {
  const contenu = doc?.querySelector(`meta[name="${BALISE_APP}"]`)?.getAttribute('content') ?? '';
  return (PORTES_APP as readonly string[]).includes(contenu) ? (contenu as PorteApp) : null;
}

/**
 * The access of the game screen for this page. On the site: the server's. In the app, through the GM's door: the local
 * one. Through the players' door there is none: the game screen is the GM's, and the second view has no bridge
 * (`introuvable`). A realisation that is not written yet is `indisponible`.
 */
export function ouvrirAcces(demande: DemandeAcces, porte: PorteApp | null = porteDeLApp(), realisations: typeof REALISATIONS = REALISATIONS): AccesSeance {
  if (porte === 'joueurs') throw new ErreurAcces('introuvable', 'the game screen is not served through the players’ door');
  const ouvreur = porte === 'mj' ? realisations.app : realisations.site;
  if (!ouvreur) throw new ErreurAcces('indisponible', `no realisation of the access is registered for ${porte === 'mj' ? 'the app' : 'the site'}`);
  return ouvreur(demande);
}

// ───────────────────────────────────────────────────────────── the provider and its hooks

const Contexte = createContext<TenueSeance | null>(null);
const sansAbonnement = () => () => {};
const enOuverture = (): Ouverture => EN_OUVERTURE;

/**
 * Opens the session when the screen mounts and closes it when it leaves. `ouvrir` must keep its identity while the same
 * session is shown (a `useCallback` on the address): a new one closes the access and opens another.
 */
export function FournisseurSeance({ ouvrir, children }: { ouvrir: () => AccesSeance; children: ReactNode }) {
  const [tenue, setTenue] = useState<TenueSeance | null>(null);
  useEffect(() => {
    const t = tenirSeance(ouvrir);
    setTenue(t);
    return () => t.fermer();
  }, [ouvrir]);
  return <Contexte.Provider value={tenue}>{children}</Contexte.Provider>;
}

/** Hands a store already built (`tenueFixe`, or `tenirSeance` on an access of the caller, who closes it). */
export function FournisseurSeanceTenue({ tenue, children }: { tenue: TenueSeance; children: ReactNode }) {
  return <Contexte.Provider value={tenue}>{children}</Contexte.Provider>;
}

/** Where the opening of the session stands. Outside a provider, and before it mounted: `ouverture`. */
export function useOuverture(): Ouverture {
  const tenue = useContext(Contexte);
  return useSyncExternalStore(tenue?.abonner ?? sansAbonnement, tenue?.lire ?? enOuverture, tenue?.lire ?? enOuverture);
}

/** « Réessayer » after a failure of the opening. */
export function useReessayer(): () => void {
  const tenue = useContext(Contexte);
  return useCallback(() => tenue?.reessayer(), [tenue]);
}

/**
 * The open session: its access, the session, its preparation and the thread, as last read. For a part of the screen, which
 * the shell mounts only once the session is open: anywhere else it throws.
 */
export function useSeance(): SeanceOuverte {
  const ouverture = useOuverture();
  if (ouverture.etat !== 'ouverte') throw new Error('useSeance: the session is not open; only a part mounted by the shell of the game screen may call it.');
  return ouverture;
}

/** The state of the access (online and its link, or local and its lease), kept up to date. */
export function useEtatAcces(): EtatAcces {
  const { acces } = useSeance();
  const abonner = useCallback((f: () => void) => acces.abonnerEtat(f), [acces]);
  const lire = useCallback(() => acces.etat(), [acces]);
  return useSyncExternalStore(abonner, lire, lire);
}

/** Whether a gesture of play can be written right now: what enables a key of play. */
export function useEcritureOuverte(): boolean {
  return ecritureOuverte(useEtatAcces());
}

/** State documents as read: by space; `pret` once a first read answered; `echec` is the code of the last failed read, `null` after a good one. */
export interface EtatsLus {
  etats: Readonly<Record<string, EtatLu>>;
  pret: boolean;
  echec: CodeErreurAcces | null;
}

const RIEN_DE_LU: EtatsLus = { etats: {}, pret: false, echec: null };

/**
 * The state documents of these spaces (`entite:<key>`, `episode:<key>`), read again whenever the access signals a change of
 * one of them; without argument, of EVERY space of the session. A space that does not exist is absent from `etats`. The
 * thread is not read here: `useSeance().fil` holds it. A failed read keeps what was read before.
 */
export function useEtats(espaces?: readonly string[]): EtatsLus {
  const tenue = useContext(Contexte);
  const { acces } = useSeance();
  // By content: a caller may build its list at each render.
  const signature = espaces ? JSON.stringify([...new Set(espaces)].sort()) : null;
  const [lus, setLus] = useState<EtatsLus>(RIEN_DE_LU);
  useEffect(() => {
    const demandes = signature === null ? undefined : (JSON.parse(signature) as string[]);
    let vivant = true;
    let enCours = false;
    let encore = false;
    async function lire(): Promise<void> {
      if (enCours) {
        encore = true;
        return;
      }
      enCours = true;
      do {
        encore = false;
        try {
          const etats = await acces.lireEtats(demandes);
          if (!vivant) return;
          setLus({ etats, pret: true, echec: null });
        } catch (e) {
          if (!vivant) return;
          setLus((avant) => ({ ...avant, echec: codeDe(e) }));
        }
      } while (encore);
      enCours = false;
    }
    setLus((avant) => (avant === RIEN_DE_LU ? avant : RIEN_DE_LU));
    void lire();
    const arreter = tenue?.suivre((changement) => {
      const touches = Object.keys(changement.versions);
      if (touches.length > 0 && (!demandes || touches.some((e) => demandes.includes(e)))) void lire();
    });
    return () => {
      vivant = false;
      arreter?.();
    };
  }, [acces, tenue, signature]);
  return lus;
}
