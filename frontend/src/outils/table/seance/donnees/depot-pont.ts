// The store behind the bridge of the app (session model § 11.3; `contrat.ts`): the messages of the local base, and the bridge
// itself as the page holds it. Nothing here decides: a message is checked, posted, and its reply checked.
import { schemaBail } from '../../../../../../src/outils/table/seance/paquet';
import {
  EVENEMENTS_PONT, MESSAGES_PONT, NOM_PONT, NOM_RECEVEUR, VERSION_PONT, adresseArtefactLocale, adresseMediaLocale, cleMessagePont, refusDuPont,
  type EvenementPont, type LigneLocale, type MessageDe, type Pont, type SeanceLocale,
} from './contrat';
import { accesVueRecue, lirePaquet, partieDuPaquet, type ContenuDepot, type Depot } from './depot';
import type { AccesVue } from './port';

// ───────────────────────────────────────────────────────────── the bridge of the page

/** The part of `window` the app gives and calls. */
export interface FenetreApp {
  webkit?: { messageHandlers?: Record<string, { postMessage(message: unknown): Promise<unknown> } | undefined> };
  [NOM_RECEVEUR]?: { recevoir(evenement: unknown): void };
}
const laFenetre = (): FenetreApp => window as unknown as FenetreApp;

/** Lays the one function the app calls, and hands each event it can read to whoever listens. */
function receveur(fenetre: FenetreApp): Pont['ecouter'] {
  const oreilles = new Set<(e: EvenementPont) => void>();
  fenetre[NOM_RECEVEUR] = {
    recevoir(brut) {
      const type = (brut as { type?: unknown } | null)?.type;
      // An event of a newer app, or one that does not read, is not an error of this page: it says nothing to it.
      if (typeof type !== 'string' || !Object.hasOwn(EVENEMENTS_PONT, type)) return;
      const lu = EVENEMENTS_PONT[type as keyof typeof EVENEMENTS_PONT].safeParse(brut);
      if (lu.success) for (const f of [...oreilles]) f(lu.data as EvenementPont);
    },
  };
  return (f) => { const oreille = (e: EvenementPont) => f(e); oreilles.add(oreille); return () => void oreilles.delete(oreille); };
}

/** The bridge of the GM's page in the app, `null` when the page is not in it. One per page: the app calls the last one laid. */
export function pontDeLApp(fenetre: FenetreApp = laFenetre()): Pont | null {
  const poste = fenetre.webkit?.messageHandlers?.[NOM_PONT];
  if (!poste) return null;
  return {
    ecouter: receveur(fenetre),
    async envoyer(cle, message) {
      const schemas = MESSAGES_PONT[cle];
      if (cleMessagePont(message) !== cle || !schemas.message.safeParse(message).success) throw new Error('message_invalide');
      // A refusal of the app goes through as it is: its message is its code.
      const reponse = schemas.reponse.safeParse(await poste.postMessage(message));
      if (!reponse.success) throw new Error(`The app answered « ${cle} » with something else than its reply.`);
      return reponse.data as never;
    },
  };
}

let deLaPage: Pont | null = null;
/**
 * THE bridge of this page, `null` outside the app. The app calls the last receiver laid: a second `pontDeLApp()` on the same
 * window would make the first one deaf. Every part of the page that needs the bridge asks this one.
 */
export function pontDeLaPage(): Pont | null {
  return (deLaPage ??= pontDeLApp());
}

/** The players' screen in the app: a view with NO bridge, which is handed what it shows by the event `vue`. */
export function accesVueApp(fenetre: FenetreApp = laFenetre()): AccesVue {
  const { acces, recevoir } = accesVueRecue({ media: adresseMediaLocale, artefact: adresseArtefactLocale });
  receveur(fenetre)((e) => { if (e.type === 'vue') recevoir(e.vue); });
  return acces;
}

// ───────────────────────────────────────────────────────────── the local base

/** The rows of the journal asked for at once: the most the bridge gives. */
export const LIGNES_PAR_LECTURE = 500;
const enTete = <T extends string>(type: T) => ({ v: VERSION_PONT, type }) as { v: typeof VERSION_PONT; type: T };

/**
 * The store of a session taken away, on the local base. `seance` is its line of the message `seances`: it needs a lease; the
 * party is created on its package when it has none yet (twice is once).
 *
 * `perimee`, `partie_verrouillee`, `partie_inconnue` and the others are the refusals of the app, as they came.
 */
export function depotPont(pont: Pont, seance: SeanceLocale): Depot {
  if (seance.bail === null) throw new Error('partie_inconnue');
  const bail = schemaBail.parse(JSON.parse(seance.bail));
  const envoyer = pont.envoyer.bind(pont);
  let paquet: ContenuDepot['paquet'] | null = null;
  let partie = seance.partie;
  const abonnes = new Set<() => void>();

  const lireLePaquet = async (): Promise<ContenuDepot['paquet']> =>
    (paquet ??= lirePaquet((await envoyer('lire_paquet', { ...enTete('lire_paquet'), empreinte: seance.empreinte })).paquet));
  async function cleDeLaPartie(): Promise<string> {
    if (partie !== null) return partie;
    const depart = partieDuPaquet(seance.univers, await lireLePaquet(), bail);
    await envoyer('creer_partie', { ...enTete('creer_partie'), ...depart });
    return (partie = depart.partie);
  }

  return {
    async lire() {
      const lu = await lireLePaquet();
      const cle = await cleDeLaPartie();
      const { partie: rangee, etats } = await envoyer('lire_partie', { ...enTete('lire_partie'), partie: cle });
      const journal: LigneLocale[] = [];
      while ((journal.at(-1)?.rang ?? 0) < rangee.dernier_rang) {
        const { entrees } = await envoyer('lire_journal', { ...enTete('lire_journal'), partie: cle, apres_rang: journal.at(-1)?.rang ?? 0, limite: LIGNES_PAR_LECTURE });
        if (entrees.length === 0) throw new Error('The local journal stops before its last rank.');
        journal.push(...entrees);
      }
      return { univers: seance.univers, paquet: lu, bail, partie: rangee, etats, journal };
    },
    lirePartie: async () => (await envoyer('lire_partie', { ...enTete('lire_partie'), partie: await cleDeLaPartie() })).partie,
    ecrire: async (geste) => {
      const message: MessageDe<'ecrire'> = { ...enTete('ecrire'), partie: await cleDeLaPartie(), ...geste };
      try { return await envoyer('ecrire', message); } catch (e) {
        // A refusal says what became of the gesture. Anything else may be a lost answer: the same message, sent again, is
        // answered again and filed once.
        if (refusDuPont(e) !== null) throw e;
        return envoyer('ecrire', message);
      }
    },
    montrer: async (vue) => { await envoyer('joueurs', { ...enTete('joueurs'), ...vue }); },
    suivre(f) {
      // An upload locks the party at its first step, then counts it down: its first and its last events are worth a reading.
      const enCours = new Set<string>();
      const arreter = pont.ecouter((e) => {
        if (e.type === 'reprise') return f();
        if (e.type !== 'progression' || e.geste !== 'remonter') return;
        const premier = !enCours.has(e.suivi);
        if (e.fini) enCours.delete(e.suivi); else enCours.add(e.suivi);
        if (premier || e.fini) f();
      });
      abonnes.add(arreter);
      return () => { abonnes.delete(arreter); arreter(); };
    },
    adresseMedia: adresseMediaLocale,
    adresseArtefact: adresseArtefactLocale,
    fermer() { for (const arreter of abonnes) arreter(); abonnes.clear(); },
  };
}
