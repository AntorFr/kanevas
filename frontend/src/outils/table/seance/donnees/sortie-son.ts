// Which output plays the sound of this page (`SortieSon` of `port.ts`), and the output of the app: the messages `son` of the
// bridge (`contrat.ts`), played natively so that the sound goes on with the tablet locked.
//
// - IN THE APP there is ONE output for the whole page, the bridge's: the home and the game screen read the same one, and the
//   sound outlives both (what plays is asked again when the page opens, and at each `reprise`).
// - IN A BROWSER each open session has its own Web Audio player (`son-web.ts`), on the addresses of its access.
//
// Like every output it EXECUTES and decides nothing: what must play is the page's decision (`regie/sons-regles.ts`).
import { VERSION_PONT, refusDuPont, type EtatSon, type Pont } from './contrat';
import { pontDeLaPage } from './depot-pont';
import type { AccesSeance, EtatSortieSon, RefusSon, SortieSon } from './port';
import { sortieSonWeb } from './son-web';

const v = VERSION_PONT;
const REFUS_SON: readonly string[] = ['media_absent', 'son_illisible'] satisfies RefusSon[];

/**
 * The output of the app, over its bridge. `media` of a sound is the print of its bytes, as the package gives it. A refusal of
 * the app that is a `RefusSon` rejects with an `Error` whose message is that code, as the output of a browser does; any other
 * failure rejects as it came. The app tells what it plays after each order: the state is its answer, never a guess.
 */
export function sortieSonPont(pont: Pont): SortieSon & { pret: Promise<void> } {
  let etat: EtatSortieSon = { sons: [], volumes: { general: 1, fond: 1, musique: 1, bruitage: 1 }, bloque: false, interrompu: false };
  const abonnes = new Set<() => void>();
  // Grows at each state received: the answer of an older question never replaces a newer state.
  let tour = 0;
  const poser = (e: Pick<EtatSon, 'sons' | 'volumes' | 'interrompu'>): void => {
    tour += 1;
    etat = {
      sons: e.sons.map((s) => ({ id: s.id, nom: s.nom, lecture: s.lecture, boucle: s.boucle, gainDb: s.gain_db, statut: 'joue' as const })),
      volumes: e.volumes, bloque: false, interrompu: e.interrompu,
    };
    for (const f of [...abonnes]) f();
  };
  async function relire(): Promise<void> {
    const t = tour;
    try {
      const e = await pont.envoyer('son/etat', { v, type: 'son', ordre: 'etat' });
      if (t === tour) poser(e);
    } catch {
      /* The state stays what it was: the next order or the next event tells it again. */
    }
  }
  async function ordonner(envoi: () => Promise<unknown>): Promise<void> {
    try {
      await envoi();
    } catch (e) {
      const refus = refusDuPont(e);
      throw refus !== null && REFUS_SON.includes(refus) ? new Error(refus) : e;
    } finally {
      await relire();
    }
  }
  pont.ecouter((e) => {
    if (e.type === 'son_etat') poser(e);
    else if (e.type === 'son_fini' || e.type === 'reprise') void relire();
  });
  // What already plays is known before the first order is worked out: the sound outlives the page's process.
  const pret = relire();
  return {
    pret,
    demarrer: (son) => ordonner(() => pont.envoyer('son/demarrer', {
      v, type: 'son', ordre: 'demarrer', id: son.id, media: son.media, nom: son.nom, lecture: son.lecture, boucle: son.boucle, gain_db: son.gainDb, fondu: son.fonduS,
    })),
    arreter: (id, fonduS) => ordonner(() => pont.envoyer('son/arreter', { v, type: 'son', ordre: 'arreter', id, fondu: fonduS })),
    reglerGain: (id, gainDb, fonduS) => ordonner(() => pont.envoyer('son/gain', { v, type: 'son', ordre: 'gain', id, gain_db: gainDb, fondu: fonduS })),
    toutCouper: (fonduS, lectures) => ordonner(() => pont.envoyer('son/tout_couper', {
      v, type: 'son', ordre: 'tout_couper', fondu: fonduS, ...(lectures && lectures.length > 0 ? { lectures: [...lectures] } : {}),
    })),
    reglerVolume: (cible, volume) => ordonner(() => pont.envoyer('son/volume', { v, type: 'son', ordre: 'volume', cible, volume })),
    // Never blocked in the app.
    activer: async () => {},
    etat: () => etat,
    abonner(surChangement) {
      const abonne = (): void => surChangement();
      abonnes.add(abonne);
      return () => void abonnes.delete(abonne);
    },
  };
}

let deLaPage: (SortieSon & { pret: Promise<void> }) | null | undefined;
/** THE output of the app for this page, `null` outside the app. The home shows it; the game screen orders it. */
export function sortieDeLaPage(): (SortieSon & { pret: Promise<void> }) | null {
  if (deLaPage === undefined) {
    // No window (a test without a browser): no app either.
    const pont = typeof window === 'undefined' ? null : pontDeLaPage();
    deLaPage = pont ? sortieSonPont(pont) : null;
  }
  return deLaPage;
}

const duNavigateur = new WeakMap<AccesSeance, SortieSon>();
const PRET = Promise.resolve();
/**
 * The output the sound of this session comes out of.
 *
 * - `survit`: it outlives the game screen. In the app the bridge's output goes on playing when the screen leaves; in a
 *   browser the session has a player of its own, which the screen cuts when it leaves.
 * - `pret`: resolved once the output knows what it already plays (the app is asked when the page opens). Nothing is ordered before.
 */
export function sortieDeLAcces(acces: AccesSeance): { sortie: SortieSon; survit: boolean; pret: Promise<void> } {
  const app = sortieDeLaPage();
  if (app) return { sortie: app, survit: true, pret: app.pret };
  let sortie = duNavigateur.get(acces);
  if (!sortie) duNavigateur.set(acces, (sortie = sortieSonWeb((media) => acces.adresseMedia(media))));
  return { sortie, survit: false, pret: PRET };
}
