// TAKING A SESSION AWAY AND BRINGING IT BACK (session model § 11.1): the gestures no access of `port.ts` has. IN THE APP ONLY,
// over THE bridge of the page: the app speaks to the site, the page says what to do and tells how it went.
//
// - `emporter`: the app downloads the package, takes the lease, downloads the media and checks; the page then lays the party.
// - `rapporter`: what was played goes up and the lease is given back; the app locks the party before the first slice.
// - `envoyer`: what was played goes up and the session goes on here.
// - `completer`: the missing files of a session taken away come down; its lease does not move.
// - `retirer`: a copy leaves the device: one that was only downloaded, or one wholly brought back whose lease is over.
//
// One gesture of synchronisation at a time: the app refuses a second one (`occupe`). Nothing here breaks a lease: that is the
// site's (`rupture.ts`).
import type { Bail, Paquet, RemonteeReponse, VersionModule } from '../../../../../../src/outils/table/seance/paquet';
import { schemaBail, schemaRemonteeReponse } from '../../../../../../src/outils/table/seance/paquet';
import { schemaSeancesLues, type SeanceLue } from '../../../../../../src/outils/table/seance/portes';
import { OUTILS_SEANCE, type OutilSeance } from '../modules';
import { bailFini, lecteurDePaquets, modulesAbsents, modulesDeLaPage, seancesTenues, type CopieLue } from './appareil';
import { VERSION_PONT, refusDuPont, type EvenementPont, type Pont } from './contrat';
import { depotPont, pontDeLaPage } from './depot-pont';

type Progression = Extract<EvenementPont, { type: 'progression' }>;

/** What keeps a copy from being « ready to play »: the four things it means, one code each, and a copy that does not read. */
export type Manque = 'abimee' | 'ouverture' | 'bail' | 'regles' | 'fichiers';

/**
 * Where a copy stands: only downloaded; under a lease; on its way back (its upload was asked, it is no longer played here);
 * given back; broken from the site, as the app learnt it.
 */
export type EtatCopie = 'descendue' | 'emportee' | 'retour' | 'rendue' | 'rompue';

/** One package of the device. */
export interface CopieEmport {
  empreinte: string;
  descendu_le: string;
  etat: EtatCopie;
  /** The pen of its lease and when it was taken, `null` when it was only downloaded. */
  plume: string | null;
  prise_le: string | null;
  manques: readonly Manque[];
  fichiersManquants: number;
  /** The lines played here that the site has not received. */
  aRemonter: number;
  /** Whether it may leave the device: nothing of it is lost by that. */
  retirable: boolean;
}

/** Why « Emporter » is off. */
export type Empechement =
  | 'deja_ici' | 'a_rapporter' | 'site_attendu' | 'site_absent' | 'autre_univers' | 'inconnue_du_site' | 'non_ouverte' | 'close' | 'ailleurs';

/** One session: what the device holds of it, and what the site says of it. */
export interface SeanceEmport {
  univers: number;
  seance: string;
  titre: string;
  serie: string;
  /** The copy that counts, `null` when only the site has the session; the others of the device. */
  courante: CopieEmport | null;
  autres: readonly CopieEmport[];
  /** The lease the site knows, `null` when no device holds it or when the site was not read. */
  bailDuSite: Pick<Bail, 'bail' | 'appareil' | 'pris_le'> | null;
  /** This device plays it, and the site says it no longer holds it: what is played here will be filed apart. */
  rompueAuSite: boolean;
  empechement: Empechement | null;
}

/** Whether the site was read, or why not: a code of the bridge, or `sans_univers`. */
export type LectureSite = 'attente' | 'lu' | (string & {});

/** The gestures of this screen that ask the site. */
export type GesteDuMj = 'emporter' | 'rapporter' | 'envoyer' | 'completer';

/** A gesture of synchronisation under way, or the last one that ended. */
export interface GesteEmport {
  /** `autre`: begun elsewhere on this device (a download from the home, this screen before it was left). */
  geste: GesteDuMj | 'autre';
  univers: number | null;
  seance: string | null;
  titre: string;
  etape: Progression['etape'];
  /** Bytes for `medias`, lines for `envoi`; both 0 when the step counts nothing. */
  fait: number;
  total: number;
  fini: boolean;
  /** The code that stopped it: of the bridge, of the server, or `partie_non_creee`. */
  refus: string | null;
  /** What the site answered to the last slice, when it said it. */
  retour: RemonteeReponse | null;
}

export interface EtatEmport {
  pret: boolean;
  /** The device did not answer: what is shown, if anything, may be late. */
  echec: boolean;
  appareil: string;
  site: LectureSite;
  seances: readonly SeanceEmport[];
  geste: GesteEmport | null;
}

export interface AccesEmport {
  /** For `useSyncExternalStore`: the same object while nothing changed. */
  etat(): EtatEmport;
  abonner(surChangement: () => void): () => void;
  relire(): Promise<void>;
  emporter(seance: SeanceEmport): Promise<void>;
  /** Brings back what was played on this copy, and gives its lease back. */
  rapporter(seance: SeanceEmport, copie: CopieEmport): Promise<void>;
  /** Sends what was played on this copy, which goes on being played here. */
  envoyer(seance: SeanceEmport, copie: CopieEmport): Promise<void>;
  /** Downloads again what is missing of this copy. */
  completer(seance: SeanceEmport, copie: CopieEmport): Promise<void>;
  /** Takes a copy off the device. Resolves with the code of the refusal, `null` when it is done. */
  retirer(copie: CopieEmport): Promise<string | null>;
  /** Forgets a gesture that ended. */
  oublier(): void;
  fermer(): void;
}

const DEPART: EtatEmport = { pret: false, echec: false, appareil: '', site: 'attente', seances: [], geste: null };
const type = <T extends string>(t: T) => ({ v: VERSION_PONT, type: t }) as { v: typeof VERSION_PONT; type: T };
/** The codes that say the site cannot be asked at all: a gesture that needs it is off. */
const SITE_ABSENT = new Set(['hors_reseau', 'jeton_absent', 'sans_univers']);
export const siteAbsent = (site: LectureSite): boolean => SITE_ABSENT.has(site);

const lu = <T,>(lire: () => T): T | null => { try { return lire(); } catch { return null; } };

function copieDe({ locale, lue }: CopieLue, paquet: Paquet | null, modules: readonly VersionModule[]): CopieEmport {
  const bail = locale.bail === null ? null : lu(() => schemaBail.parse(JSON.parse(locale.bail!)));
  const partie = lue?.partie ?? null;
  const etat: EtatCopie = locale.bail === null ? 'descendue'
    : partie?.statut_bail === 'fin_demandee' ? 'retour' : partie?.statut_bail === 'rendu' ? 'rendue' : partie?.statut_bail === 'rompu' ? 'rompue' : 'emportee';
  const fichiersManquants = Math.max(0, locale.medias.attendus - locale.medias.presents);
  const aRemonter = partie?.a_remonter ?? 0;
  const manques: Manque[] = [];
  if (!paquet || (locale.partie !== null && !lue)) manques.push('abimee');
  if (paquet && paquet.seance.statut !== 'ouverte') manques.push('ouverture');
  if (etat !== 'emportee') manques.push('bail');
  if (paquet && modulesAbsents(paquet, modules).length > 0) manques.push('regles');
  if (fichiersManquants > 0) manques.push('fichiers');
  return {
    empreinte: locale.empreinte, descendu_le: locale.descendu_le, etat, plume: bail?.bail ?? null, prise_le: bail?.pris_le ?? null,
    manques, fichiersManquants, aRemonter, retirable: locale.bail === null || (bailFini(partie) && aRemonter === 0),
  };
}

/** The sessions of the device then those of the site alone, with what keeps each from being taken away. */
function assembler(d: { tenues: readonly Omit<SeanceEmport, 'bailDuSite' | 'rompueAuSite' | 'empechement'>[]; site: LectureSite; duSite: readonly SeanceLue[]; univers: number | null; appareil: string }): SeanceEmport[] {
  const { tenues, site, duSite, univers, appareil } = d;
  const ici = new Set(tenues.filter((t) => t.univers === univers).map((t) => t.seance));
  const toutes = [...tenues, ...duSite.filter((s) => univers !== null && !ici.has(s.cle)).map((s) => ({ univers: univers!, seance: s.cle, titre: s.titre, serie: s.serie, courante: null, autres: [] }))];
  return toutes.map((t) => {
    const lue = t.univers === univers ? duSite.find((s) => s.cle === t.seance) : undefined;
    const bail = lue?.bail?.statut === 'actif' ? lue.bail : null;
    const { courante } = t;
    const tenue = courante?.etat === 'emportee' || courante?.etat === 'retour';
    const empechement = (): Empechement | null => {
      if (tenue) return 'deja_ici';
      if ([courante, ...t.autres].some((c) => c && c.aRemonter > 0)) return 'a_rapporter';
      if (siteAbsent(site)) return 'site_absent';
      if (site === 'attente') return 'site_attendu';
      if (site !== 'lu') return 'site_absent';
      if (t.univers !== univers) return 'autre_univers';
      if (!lue) return 'inconnue_du_site';
      if (lue.statut !== 'ouverte') return lue.statut === 'close' ? 'close' : 'non_ouverte';
      // A lease in the name of this device with no copy under it here: its answer was lost. Asking again is how it is found back.
      return bail && bail.appareil !== appareil ? 'ailleurs' : null;
    };
    return { ...t, bailDuSite: bail, rompueAuSite: site === 'lu' && lue !== undefined && courante?.etat === 'emportee' && courante.plume !== null && bail?.bail !== courante.plume, empechement: empechement() };
  });
}

/** The take-away of the device behind this bridge. `outils` is the registry of the page: its rules are those the lease is asked with. */
export function emportDuPont(pont: Pont, outils: readonly OutilSeance[] = OUTILS_SEANCE): AccesEmport {
  let etat = DEPART;
  let suivi: string | null = null;
  /** What tells that a gesture whose end was lost is done: read on the device. */
  let conclu: ((copies: readonly CopieLue[]) => boolean) | null = null;
  /** How the gesture under way ended, told with what the device then holds: never a result beside the state of before. */
  let fin: Partial<GesteEmport> | null = null;
  let copies: CopieLue[] = [];
  let tour = 0;
  let ferme = false;
  let modules: Promise<VersionModule[]> | null = null;
  const abonnes = new Set<() => void>();
  const paquetDe = lecteurDePaquets(pont);
  const poser = (de: Partial<EtatEmport>): void => {
    if (ferme) return;
    etat = { ...etat, ...de };
    for (const f of [...abonnes]) f();
  };
  /** What a reading changes of the gesture: its end, told by the app or read on the device. */
  const avecFin = (): Partial<EtatEmport> => {
    if (!etat.geste) return {};
    const change = fin ?? (enCours() && conclu?.(copies) === true ? { fini: true } : null);
    fin = null;
    return change ? { geste: { ...etat.geste, ...change } } : {};
  };
  const poserGeste = (de: Partial<GesteEmport>): void => { if (etat.geste) poser({ geste: { ...etat.geste, ...de } }); };
  const enCours = (): boolean => etat.geste !== null && !etat.geste.fini;

  async function lireSite(univers: number): Promise<SeanceLue[]> {
    const out: SeanceLue[] = [];
    for (let curseur: string | null | undefined; curseur !== null;) {
      const { reponse } = await pont.envoyer('seances_serveur', { ...type('seances_serveur'), univers, ...(curseur === undefined ? {} : { curseur }) });
      const page = schemaSeancesLues.parse(JSON.parse(reponse));
      out.push(...page.seances);
      curseur = page.curseur;
    }
    return out;
  }

  async function relire(): Promise<void> {
    const t = ++tour;
    try {
      const [{ seances }, app, page] = await Promise.all([pont.envoyer('seances', type('seances')), pont.envoyer('etat', type('etat')), (modules ??= modulesDeLaPage(outils))]);
      const lues = await seancesTenues(pont, seances);
      const tenues = await Promise.all(lues.map(async ({ courante, autres }) => {
        const [paquet, ...reste] = await Promise.all([courante, ...autres].map((c) => paquetDe(c.locale.empreinte).catch(() => null)));
        const { univers, seance, titre } = courante.locale;
        return { univers, seance, titre: paquet?.seance.titre ?? titre, serie: paquet?.seance.serie ?? '', courante: copieDe(courante, paquet ?? null, page), autres: autres.map((c, i) => copieDe(c, reste[i] ?? null, page)) };
      }));
      if (t !== tour) return;
      copies = lues.flatMap((s) => [s.courante, ...s.autres]);
      const commun = { tenues, univers: app.univers, appareil: app.appareil };
      const absent = !app.jeton ? 'jeton_absent' : !app.reseau ? 'hors_reseau' : app.univers === null ? 'sans_univers' : null;
      // The device first: the site may take its time, or never answer.
      const site: LectureSite = absent ?? 'attente';
      poser({ pret: true, echec: false, appareil: app.appareil, site, seances: assembler({ ...commun, site, duSite: [] }), ...avecFin() });
      if (absent !== null) return;
      const [lecture, duSite] = await lireSite(app.univers!).then((s) => ['lu', s] as const, (e: unknown) => [refusDuPont(e) ?? 'echec', [] as SeanceLue[]] as const);
      if (t === tour) poser({ site: lecture, seances: assembler({ ...commun, site: lecture, duSite }) });
    } catch {
      if (t === tour) poser({ pret: true, echec: true, ...avecFin() });
    }
  }

  /** The party of a copy, laid when it has none yet. */
  async function partieDe(empreinte: string): Promise<string> {
    const ligne = (await pont.envoyer('seances', type('seances'))).seances.find((s) => s.empreinte === empreinte);
    if (!ligne) throw new Error('paquet_inconnu');
    return (await depotPont(pont, ligne).lirePartie()).cle;
  }

  async function terminer(e: Progression): Promise<void> {
    let refus = e.refus;
    if (e.geste === 'emporter' && refus === null && e.empreinte !== null) {
      // Laid at once, so that the session plays even if the app never sees this page again before the table.
      await partieDe(e.empreinte).catch(() => { refus = 'partie_non_creee'; });
    }
    const retour = e.geste === 'remonter' && e.reponse !== null ? lu(() => schemaRemonteeReponse.parse(JSON.parse(e.reponse!))) : null;
    if (etat.geste && (suivi === null || suivi === e.suivi)) fin = { etape: e.etape, fait: e.fait, total: e.total, fini: true, refus, retour };
    await relire();
  }

  const arreter = pont.ecouter((e: EvenementPont) => {
    if (e.type === 'reprise') return void relire();
    if (e.type !== 'progression') return;
    if (!enCours() && !e.fini) {
      suivi = e.suivi;
      conclu = null;
      poser({ geste: { geste: 'autre', univers: null, seance: null, titre: '', etape: e.etape, fait: e.fait, total: e.total, fini: false, refus: null, retour: null } });
    }
    if (e.fini) return void terminer(e);
    if (enCours() && (suivi === null || suivi === e.suivi)) {
      suivi = e.suivi;
      poserGeste({ etape: e.etape, fait: e.fait, total: e.total });
    }
  });
  void relire();

  /** Begins a gesture: what the app refuses at once ends it, everything else comes by its events. */
  async function lancer(geste: GesteDuMj, s: SeanceEmport, etape: Progression['etape'], fini: NonNullable<typeof conclu>, poster: () => Promise<{ suivi: string }>): Promise<void> {
    if (enCours()) return;
    suivi = null;
    fin = null;
    conclu = fini;
    poser({ geste: { geste, univers: s.univers, seance: s.seance, titre: s.titre, etape, fait: 0, total: 0, fini: false, refus: null, retour: null } });
    try {
      const reponse = await poster();
      suivi ??= reponse.suivi;
    } catch (e) {
      fin = { fini: true, refus: refusDuPont(e) ?? 'echec' };
      await relire();
    }
  }
  const remonter = (geste: 'rapporter' | 'envoyer', s: SeanceEmport, copie: CopieEmport): Promise<void> => {
    const sienne = (c: CopieLue): boolean => c.locale.empreinte === copie.empreinte && c.lue !== null;
    const fini = geste === 'rapporter' ? (c: CopieLue) => bailFini(c.lue!.partie) : (c: CopieLue) => c.lue!.partie.a_remonter === 0;
    return lancer(geste, s, 'envoi', (toutes) => toutes.some((c) => sienne(c) && fini(c)), async () =>
      pont.envoyer('remonter', { ...type('remonter'), partie: await partieDe(copie.empreinte), fin: geste === 'rapporter' }));
  };

  return {
    etat: () => etat,
    abonner(f) { const abonne = (): void => f(); abonnes.add(abonne); return () => void abonnes.delete(abonne); },
    relire,
    async emporter(s) {
      if (s.empechement !== null) return;
      const deja = new Set(copies.filter((c) => c.locale.bail !== null).map((c) => c.locale.bail));
      const arrivee = ({ locale: l }: CopieLue): boolean => l.univers === s.univers && l.seance === s.seance && l.bail !== null && !deja.has(l.bail) && l.medias.presents >= l.medias.attendus;
      await lancer('emporter', s, 'paquet', (toutes) => toutes.some(arrivee), async () =>
        pont.envoyer('emporter', { ...type('emporter'), univers: s.univers, seance: s.seance, modules: await (modules ??= modulesDeLaPage(outils)) }));
    },
    rapporter: (s, copie) => remonter('rapporter', s, copie),
    envoyer: (s, copie) => remonter('envoyer', s, copie),
    completer: (s, copie) => lancer('completer', s, 'paquet', (toutes) => toutes.some(({ locale: l }) => l.empreinte === copie.empreinte && l.medias.presents >= l.medias.attendus), async () =>
      pont.envoyer('descendre', { ...type('descendre'), univers: s.univers, seance: s.seance })),
    async retirer(copie) {
      let refus: string | null = null;
      try { await pont.envoyer('supprimer_paquet', { ...type('supprimer_paquet'), empreinte: copie.empreinte }); } catch (e) { refus = refusDuPont(e) ?? 'echec'; }
      await relire();
      // Asked twice, it is already gone: that is what was wanted.
      return refus === 'paquet_inconnu' ? null : refus;
    },
    oublier() { if (etat.geste?.fini) poser({ geste: null }); },
    fermer() { ferme = true; tour += 1; arreter(); abonnes.clear(); },
  };
}

/** The take-away of this page, `null` outside the app. */
export function emportDeLaPage(): AccesEmport | null {
  const pont = pontDeLaPage();
  return pont ? emportDuPont(pont) : null;
}
