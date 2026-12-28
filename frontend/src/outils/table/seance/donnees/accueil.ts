// What the HOME of the app reads and asks, and that no access of `port.ts` gives: the sessions this device holds, whether the
// players' screen is plugged, and the download of one more. IN THE APP ONLY: the site has the list of its sessions, prepared
// by its GM (`preparer/`). Everything goes through THE bridge of the page (`pontDeLaPage`).
//
// Taking a session away and bringing it back are not here: this file downloads, which takes no lease and changes nothing on
// the server.
import type { EtatFil } from '../../../../../../src/outils/table/seance/types-fil';
import { schemaSeancesLues } from '../../../../../../src/outils/table/seance/portes';
import type { Paquet } from '../../../../../../src/outils/table/seance/paquet';
import { seanceAccueil, type SeanceAbimee, type SeanceAccueil } from '../accueil/seance';
import { OUTILS_SEANCE, type OutilSeance } from '../modules';
import { VERSION_PONT, adresseMediaLocale, refusDuPont, type EvenementPont, type Pont, type SeanceLocale } from './contrat';
import { lireEtatsEnTexte, lirePaquet } from './depot';
import { pontDeLaPage } from './depot-pont';

/** A download under way, or the last one that ended while the home was shown. `refus` is the code that stopped it. */
export interface Descente {
  univers: number;
  seance: string;
  titre: string;
  etape: 'paquet' | 'medias' | 'verification';
  /** Bytes, for `medias`; both 0 when the step counts nothing. */
  fait: number;
  total: number;
  fini: boolean;
  refus: string | null;
}

/** A session the site offers and this device does not hold. */
export interface SeanceOfferte { univers: number; seance: string; titre: string; serie: string }

export interface EtatAccueil {
  /** A first reading answered. */
  pret: boolean;
  /** The device did not answer: what is shown, if anything, may be late. */
  echec: boolean;
  seances: readonly SeanceAccueil[];
  abimees: readonly SeanceAbimee[];
  ecranBranche: boolean;
  /** Why no session can be downloaded now: no network, no access to the site, no universe chosen. `null` when it can. */
  sansSite: 'hors_reseau' | 'jeton_absent' | 'sans_univers' | null;
  descente: Descente | null;
}

export interface AccesAccueil {
  /** For `useSyncExternalStore`: the same object while nothing changed. */
  etat(): EtatAccueil;
  abonner(surChangement: () => void): () => void;
  relire(): Promise<void>;
  /** The sessions of the site this device does not hold. Rejects with an `Error` whose message is a code of the bridge. */
  offertes(): Promise<SeanceOfferte[]>;
  /** Downloads one. Its steps, and its refusal, are told by `etat().descente`. */
  descendre(seance: SeanceOfferte): Promise<void>;
  /** Forgets a download that ended. */
  oublierDescente(): void;
  adresseMedia(sha256: string): string;
  fermer(): void;
}

const DEPART: EtatAccueil = { pret: false, echec: false, seances: [], abimees: [], ecranBranche: false, sansSite: null, descente: null };
const type = <T extends string>(t: T) => ({ v: VERSION_PONT, type: t }) as { v: typeof VERSION_PONT; type: T };

/** The home of the device behind this bridge. `outils` is the registry of the page: its rules say which kinds the players play. */
export function accueilDuPont(pont: Pont, outils: readonly OutilSeance[] = OUTILS_SEANCE): AccesAccueil {
  let etat = DEPART;
  let univers: number | null = null;
  let suivi: string | null = null;
  let tour = 0;
  let ferme = false;
  const abonnes = new Set<() => void>();
  /** A package never changes under its print: each is read and checked once. */
  const paquets = new Map<string, Paquet>();
  const genres = new Map<string, Promise<readonly string[]>>();
  const poser = (de: Partial<EtatAccueil>): void => {
    if (ferme) return;
    etat = { ...etat, ...de };
    for (const f of [...abonnes]) f();
  };

  /** The kinds the players play, of the tools this package plays with. Rules that do not load name nobody: the home opens all the same. */
  async function genresJoueurs(paquet: Paquet): Promise<ReadonlySet<string>> {
    const lus = await Promise.all(outils.filter((o) => o.regles && Object.hasOwn(paquet.contributions, o.outil)).map((o) => {
      let g = genres.get(o.outil);
      if (!g) {
        g = o.regles!().then((r) => r.genresParticipant.filter((x) => x.joueurs === true).map((x) => x.genre), () => []);
        genres.set(o.outil, g);
      }
      return g;
    }));
    return new Set(lus.flat());
  }

  async function lireUne(locale: SeanceLocale): Promise<SeanceAccueil | SeanceAbimee> {
    try {
      let paquet = paquets.get(locale.empreinte);
      if (!paquet) {
        paquet = lirePaquet((await pont.envoyer('lire_paquet', { ...type('lire_paquet'), empreinte: locale.empreinte })).paquet);
        paquets.set(locale.empreinte, paquet);
      }
      const lue = locale.partie === null ? null : await pont.envoyer('lire_partie', { ...type('lire_partie'), partie: locale.partie });
      const fil = (lue ? lireEtatsEnTexte({ ...(lue.etats.fil === undefined ? {} : { fil: lue.etats.fil }) }) : paquet.etats).fil?.etat as EtatFil | undefined;
      return seanceAccueil({ locale, paquet, partie: lue?.partie ?? null, fil: fil ?? null, genresJoueurs: await genresJoueurs(paquet) });
    } catch {
      return { univers: locale.univers, seance: locale.seance, titre: locale.titre };
    }
  }

  async function relire(): Promise<void> {
    const t = ++tour;
    try {
      const [{ seances }, app] = await Promise.all([pont.envoyer('seances', type('seances')), pont.envoyer('etat', type('etat'))]);
      const lues = await Promise.all(seances.map(lireUne));
      if (t !== tour) return;
      univers = app.univers;
      // A download whose end was told while the page slept: the device holds it, whole.
      const d = etat.descente;
      const arrivee = d !== null && !d.fini && seances.some((s) => s.univers === d.univers && s.seance === d.seance && s.medias.presents >= s.medias.attendus);
      poser({
        pret: true, echec: false, seances: lues.filter((s): s is SeanceAccueil => 'etat' in s), abimees: lues.filter((s): s is SeanceAbimee => !('etat' in s)),
        ecranBranche: app.ecran.branche, sansSite: !app.jeton ? 'jeton_absent' : !app.reseau ? 'hors_reseau' : app.univers === null ? 'sans_univers' : null,
        ...(arrivee ? { descente: { ...d, fini: true } } : {}),
      });
    } catch {
      if (t === tour) poser({ pret: true, echec: true });
    }
  }

  const arreter = pont.ecouter((e: EvenementPont) => {
    if (e.type === 'ecran') return poser({ ecranBranche: e.branche });
    if (e.type === 'reprise') return void relire();
    if (e.type !== 'progression') return;
    if (e.geste === 'descendre' && etat.descente && !etat.descente.fini && (suivi === null || suivi === e.suivi)) {
      suivi = e.suivi;
      const etape = e.etape === 'medias' || e.etape === 'verification' ? e.etape : 'paquet';
      poser({ descente: { ...etat.descente, etape, fait: e.fait, total: e.total, fini: e.fini, refus: e.refus } });
    }
    // Whatever gesture ended, what the device holds may have changed.
    if (e.fini) void relire();
  });
  void relire();

  return {
    etat: () => etat,
    abonner(f) { const abonne = (): void => f(); abonnes.add(abonne); return () => void abonnes.delete(abonne); },
    relire,
    async offertes() {
      if (univers === null) return [];
      const ici = new Set([...etat.seances, ...etat.abimees].filter((s) => s.univers === univers).map((s) => s.seance));
      const out: SeanceOfferte[] = [];
      for (let curseur: string | null | undefined; curseur !== null;) {
        const { reponse } = await pont.envoyer('seances_serveur', { ...type('seances_serveur'), univers, ...(curseur === undefined ? {} : { curseur }) });
        const page = schemaSeancesLues.parse(JSON.parse(reponse));
        out.push(...page.seances.filter((s) => !ici.has(s.cle) || etat.abimees.some((a) => a.seance === s.cle)).map((s) => ({ univers: univers!, seance: s.cle, titre: s.titre, serie: s.serie })));
        curseur = page.curseur;
      }
      return out;
    },
    async descendre({ univers: u, seance, titre }) {
      if (etat.descente && !etat.descente.fini) return;
      suivi = null;
      poser({ descente: { univers: u, seance, titre, etape: 'paquet', fait: 0, total: 0, fini: false, refus: null } });
      try {
        const reponse = await pont.envoyer('descendre', { ...type('descendre'), univers: u, seance });
        suivi ??= reponse.suivi;
      } catch (e) {
        if (etat.descente) poser({ descente: { ...etat.descente, fini: true, refus: refusDuPont(e) ?? 'echec' } });
      }
    },
    oublierDescente() { if (etat.descente?.fini) poser({ descente: null }); },
    adresseMedia: adresseMediaLocale,
    fermer() { ferme = true; tour += 1; arreter(); abonnes.clear(); },
  };
}

/** The home of this page, `null` outside the app. */
export function accueilDeLaPage(): AccesAccueil | null {
  const pont = pontDeLaPage();
  return pont ? accueilDuPont(pont) : null;
}
