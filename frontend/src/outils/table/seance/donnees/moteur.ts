// The engine of the page (session model § 5.1, § 11.3; AD-seance-4): the access of the GM when the page plays by itself. The
// cycle of a command is the core's, the same file the server runs; what is added here is what the service does around it:
// the status of the session, the expected versions, one gesture at a time, and the filing of what came out in ONE write.
//
// THE ORDER OF A GESTURE. The core decides on what is in memory; the store files; only then does the memory move and whoever
// follows is told. A gesture the store did not take has left no trace: the screens still show what is filed.
//
// The engine knows no rule and no game system. What it needs of them is handed to it (`Jeu`): the rules of the session, the
// building of the players' view, the words of the journal.
import { appliquerLot, lecture, type Applique, type Seance } from '../../../../../../src/outils/table/seance/appliquer';
import { compter, entreeCompte, estLue, pourquoi, type Ligne } from '../../../../../../src/outils/table/seance/compter';
import { MAX_COMMANDES_LOT, type CommandeEnvoyee, type Hasard, type Noms } from '../../../../../../src/outils/table/seance/contrat';
import { empreinte } from '../../../../../../src/outils/table/seance/empreinte';
import { MODULE_SOCLE, SORTE_ILLISIBLE, type Entree } from '../../../../../../src/outils/table/seance/entree';
import { FauteModule, documentDe, type Etats, type Regles } from '../../../../../../src/outils/table/seance/frontiere';
import type { Paquet, StatutSeance } from '../../../../../../src/outils/table/seance/paquet';
import type { LigneJournal } from '../../../../../../src/outils/table/seance/portes';
import type { EtatFil, VueTable } from '../../../../../../src/outils/table/seance/types-fil';
import { refusDuPont, type PartieLocale } from './contrat';
import { lireEtatsEnTexte, relireJournal, type ContenuDepot, type Depot, type GesteARanger } from './depot';
import { hasardDuNavigateur } from './hasard';
import {
  ErreurAcces, estErreurAcces, type AccesSeance, type Changement, type DemandeJournal, type EtatAcces, type EtatLu, type PageJournal, type RefusDeJeu, type ResultatCommandes,
} from './port';
import { erreurDuRefus } from './refus';

/** What the engine needs of the rules and of the preparation, made once from the package. */
export interface Jeu {
  /** The rules of the session: the thread, the decider of the core, the modules of each tool (`assemblerRegles`). */
  regles: Regles;
  /**
   * What the players see, built from the states, with the print of the file behind each token of the view. A file that is not
   * in the package is left out: the screen draws the name without its image.
   */
  vue(etats: Etats): { vue: VueTable; medias: Record<string, string> };
  /** The sentence of an entry; `null` when nobody can say it (its kind is then shown). */
  phrase?(entree: Entree, noms: Noms): string | null;
  /** What was read outside for a batch that needs it (`LectureSocle.apport`): in the app, the opening alone, for the tests. */
  apport?(commandes: readonly CommandeEnvoyee[]): unknown;
}

/** What the engine is made of. */
export interface OptionsMoteur {
  depot: Depot;
  /** Makes the rules from the package. Called once, when the session is first read. */
  monter(paquet: Paquet): Jeu | Promise<Jeu>;
  hasard?: Hasard;
  /** The hour written in the entries, ISO 8601. */
  maintenant?(): string;
}

/** The lines of one page of the journal: the number the server gives. */
export const PAGE_JOURNAL = 200;
/** Every how many gestures the prints of the states are filed, for the upload to compare (§ 11.3). */
export const GESTES_PAR_REPERE = 20;

/** The gestures that read or write the durable sheets need the server (§ 4.3, § 4.5). */
const SORTES_EN_LIGNE: readonly string[] = [`${MODULE_SOCLE}:rafraichir`, `${MODULE_SOCLE}:reporter`];

/** What is in memory: the party as filed, and the same read. */
interface Memoire { contenu: ContenuDepot; partie: PartieLocale; seance: Seance; jeu: Jeu; statut: StatutSeance }

// ───────────────────────────────────────────────────────────── what the service does around the core

/** The commands of a batch with those a gesture gathers. */
const aPlat = (commandes: readonly CommandeEnvoyee[]): CommandeEnvoyee[] => commandes.flatMap((c) =>
  (c.sorte === `${MODULE_SOCLE}:geste` && Array.isArray(c.donnees.commandes) ? [c, ...(c.donnees.commandes as CommandeEnvoyee[])] : [c]));

/** The status the journal gives the session (§ 1.1): the last opening, closing or reopening that counts. */
function statutDuJournal(journal: readonly Ligne[]): StatutSeance {
  const c = compter(journal);
  for (const l of [...journal].reverse()) {
    if (!estLue(l) || !entreeCompte(c, l)) continue;
    if (l.entree.sorte === `${MODULE_SOCLE}:clore`) return 'close';
    if (l.entree.sorte === `${MODULE_SOCLE}:ouvrir` || l.entree.sorte === `${MODULE_SOCLE}:rouvrir`) return 'ouverte';
  }
  return 'preparee';
}

/** What the status allows, in the words of the service: the core does not know the status. */
function refusDuLot(statut: StatutSeance, commandes: readonly CommandeEnvoyee[]): RefusDeJeu | null {
  let courant = statut;
  for (const { sorte } of aPlat(commandes)) {
    if (SORTES_EN_LIGNE.includes(sorte)) return { code: 'en_ligne_seulement', raison: 'Ce geste lit ou écrit les fiches : il se fait sur le site, une fois la séance rapportée.' };
    if (sorte === `${MODULE_SOCLE}:rouvrir`) {
      if (courant !== 'close') return { code: 'seance_non_close', raison: 'La séance n’est pas close.' };
      courant = 'ouverte';
    } else if (courant === 'close') {
      return { code: 'seance_close', raison: 'La séance est close : rouvrez-la pour y jouer.' };
    } else if (sorte === `${MODULE_SOCLE}:clore`) courant = 'close';
  }
  return null;
}

// ───────────────────────────────────────────────────────────── the journal, as the GM reads it

/** The name of everyone a journal ever named, by key: one whose arrival was undone keeps its name there. */
function nomsDuJournal(journal: readonly Ligne[], fil: EtatFil | undefined): Record<string, string> {
  const noms: Record<string, string> = {};
  const noter = (cle: string, p: unknown): void => {
    const nom = (p as { nom?: unknown } | null | undefined)?.nom;
    if (typeof nom === 'string') noms[cle] = nom;
  };
  const tous = (participants: unknown): void => { for (const [cle, p] of Object.entries(participants ?? {})) noter(cle, p); };
  for (const e of journal.filter(estLue).flatMap((l) => l.entree.ecarts)) {
    if (e.espace !== 'fil' || e.g !== 'valeur') continue;
    if (e.chemin === '') tous((e.apres as Partial<EtatFil> | null | undefined)?.participants);
    else { const cle = /^\/participants\/([^/]+)$/.exec(e.chemin)?.[1]; if (cle !== undefined) noter(cle, e.apres); }
  }
  tous(fil?.participants);
  return noms;
}

/** The names an entry cites, wherever it cites them. */
function nomsCites(e: Entree, tous: Readonly<Record<string, string>>): Record<string, string> {
  const cites: Record<string, string> = {};
  const voir = (v: unknown): void => {
    if (typeof v === 'string') { if (Object.hasOwn(tous, v)) cites[v] = tous[v]!; }
    else if (Array.isArray(v)) v.forEach(voir);
    else if (typeof v === 'object' && v !== null) for (const [k, x] of Object.entries(v)) { voir(k); voir(x); }
  };
  voir([e.acteur.pour, e.donnees, e.dit, e.jets, e.mesures, e.durables, e.vues, e.ecarts.map((x) => x.espace.replace(/^entite:/, ''))]);
  return cites;
}

function phraseDe(jeu: Jeu, e: Entree, noms: Noms): string {
  try {
    return (jeu.phrase ? jeu.phrase(e, noms) : e.dit && jeu.regles.modules.get(e.sorte.split(':')[0]!)?.dire(e.dit, noms)) ?? e.sorte;
  } catch { return e.sorte; }
}

function pageDuJournal(m: Memoire, d: DemandeJournal): PageJournal {
  const { journal } = m.seance;
  const noms = nomsDuJournal(journal, documentDe(m.seance.etats, 'fil')?.etat as EtatFil | undefined);
  const compte = compter(journal);
  const lignes: LigneJournal[] = [];
  for (const [i, l] of journal.entries()) {
    if (l.rang <= (d.apres ?? 0) || (d.sorte !== undefined && (estLue(l) ? l.entree.sorte : SORTE_ILLISIBLE) !== d.sorte)) continue;
    const ou = estLue(l) ? l.entree.ou : undefined;
    if ((d.soiree !== undefined && ou?.soiree !== d.soiree) || (d.scene !== undefined && ou?.scene !== d.scene) || (d.episode !== undefined && ou?.episode !== d.episode)) continue;
    if (lignes.length === PAGE_JOURNAL) return { lignes, suite: lignes.at(-1)!.rang };
    if (!estLue(l)) {
      let entree: unknown = m.contenu.journal[i]?.entree;
      try { entree = JSON.parse(entree as string); } catch { /* not JSON: shown as it came */ }
      // The package tells neither why it was refused nor when it was received: the hour of the lease is the nearest known.
      lignes.push({ rang: l.rang, illisible: true, entree, refus: '', recu_le: m.contenu.bail.pris_le });
      continue;
    }
    const motif = pourquoi(compte, l);
    lignes.push({ rang: l.rang, entree: l.entree, compte: entreeCompte(compte, l) && motif === null, pourquoi: motif, refus: null, noms: nomsCites(l.entree, noms), phrase: phraseDe(m.jeu, l.entree, noms) });
  }
  return { lignes, suite: null };
}

// ───────────────────────────────────────────────────────────── the engine

const versionsDe = (etats: Etats, espaces: Iterable<string>): Record<string, number> =>
  Object.fromEntries([...espaces].flatMap((e) => (etats[e] ? [[e, etats[e].version]] : [])));

/** The access of the GM, played by the page on a store. One per session opened; it reads the store at its first use. */
export function accesMoteur(options: OptionsMoteur): AccesSeance {
  const { depot } = options;
  const hasard = options.hasard ?? hasardDuNavigateur();
  const maintenant = options.maintenant ?? (() => new Date().toISOString());

  let memoire: Promise<Memoire> | null = null;
  let jeu: Promise<Jeu> | null = null;
  let etat: EtatAcces = { mode: 'local', aRemonter: 0, bail: 'actif' };
  /** The print of every token of the last view built, so that the preview finds its images. */
  let mediasVue: Record<string, string> = {};
  let archives: ReadonlyMap<string, string> = new Map();
  let montree = '';
  let ferme = false;
  const suiveurs = new Set<(c: Changement) => void>();
  const abonnesEtat = new Set<() => void>();

  const annoncer = (c: Changement): void => { if (!ferme) for (const f of [...suiveurs]) f(c); };
  function suivreEtat(p: PartieLocale): void {
    if (etat.mode === 'local' && etat.aRemonter === p.a_remonter && etat.bail === p.statut_bail) return;
    etat = { mode: 'local', aRemonter: p.a_remonter, bail: p.statut_bail };
    for (const f of [...abonnesEtat]) f();
  }

  /** Any failure that is not a refusal of play, in the words of the accesses. */
  function enErreur(e: unknown): ErreurAcces {
    if (estErreurAcces(e)) return e;
    const texte = e instanceof Error ? e.message : String(e);
    // A module that broke its contract is a fault of the code: nothing was written, and the reason is for the logs.
    if (e instanceof FauteModule) return new ErreurAcces('indisponible', `module fault: ${texte}`);
    switch (refusDuPont(e)) {
      case 'perimee': return new ErreurAcces('seance_perimee', texte);
      case 'partie_verrouillee': return new ErreurAcces('partie_verrouillee', texte);
      case 'partie_inconnue': case 'paquet_inconnu': return new ErreurAcces('introuvable', texte);
      default: return new ErreurAcces('indisponible', texte);
    }
  }

  async function relire(): Promise<Memoire> {
    const contenu = await depot.lire();
    jeu ??= Promise.resolve(options.monter(contenu.paquet));
    let monte: Jeu;
    try { monte = await jeu; } catch (e) { jeu = null; throw e; }
    const seance: Seance = { etats: lireEtatsEnTexte(contenu.etats), journal: relireJournal(contenu) };
    archives = new Map(contenu.paquet.artefacts.map((a) => [a.cle, a.media]));
    const m: Memoire = { contenu, partie: contenu.partie, seance, jeu: monte, statut: statutDuJournal(seance.journal) };
    suivreEtat(m.partie);
    montrer(m);
    return m;
  }
  /** What is in memory, read at the first use; a reading that failed is tried again at the next one. */
  function charger(): Promise<Memoire> {
    if (!memoire) {
      const lue = relire();
      memoire = lue;
      lue.catch(() => { if (memoire === lue) memoire = null; });
    }
    return memoire;
  }

  /** One thing at a time on the store: a gesture is decided on what the one before left. */
  let file: Promise<unknown> = Promise.resolve();
  function enFile<T>(faire: () => Promise<T>): Promise<T> {
    const suite = file.then(faire, faire);
    file = suite.catch(() => undefined);
    return suite;
  }

  /** Gives the players what they see, when it changed. A screen that fails to take it never fails a gesture: the next one offers it again. */
  function montrer(m: Memoire): void {
    if (ferme) return;
    try {
      const { vue, medias } = m.jeu.vue(m.seance.etats);
      mediasVue = medias;
      const cle = vue.vue.genre === 'artefact' ? vue.vue.artefact : null;
      const archive = cle === null ? undefined : archives.get(cle);
      const envoi = { vue, medias, artefacts: cle === null || archive === undefined ? {} : { [cle]: archive } };
      const texte = JSON.stringify(envoi);
      if (texte === montree) return;
      montree = texte;
      depot.montrer(JSON.parse(texte) as typeof envoi).catch(() => { if (montree === texte) montree = ''; });
    } catch { /* a view that cannot be built leaves the last one on the screen; `lireVue` says why to the GM */ }
  }

  const texte = (v: unknown): string => JSON.stringify(v);

  /** The gesture as the store files it, with the prints of every state once in twenty. */
  function aRanger(m: Memoire, r: Applique): GesteARanger {
    const premier = m.partie.dernier_n + 1;
    const repere = (m.partie.version + 1) % GESTES_PAR_REPERE !== 0 ? undefined : {
      apres_n: r.dernierN,
      empreintes: texte(Object.fromEntries(Object.keys(r.seance.etats).filter((e) => documentDe(r.seance.etats, e)).map((e) => [e, empreinte(r.seance.etats[e]!.etat)]))),
    };
    return {
      version: m.partie.version,
      entrees: r.lignes.map((l, i) => ({ rang: l.rang, n: premier + i, id: l.entree.id, entree: texte(l.entree), public: l.public === null ? null : texte(l.public) })),
      etats: Object.fromEntries(r.touches.map((e) => [e, texte(r.seance.etats[e]!)])),
      ...(repere ? { repere } : {}),
    };
  }

  /** Whether the store holds this gesture: what tells a lost answer from a write that did not happen. */
  const estRange = (m: Memoire, g: GesteARanger): boolean => {
    const premiere = g.entrees[0]!;
    return m.contenu.journal.some((l) => l.id === premiere.id && l.entree === premiere.entree);
  };

  async function jouer(commandes: readonly CommandeEnvoyee[], attendus: Readonly<Record<string, number>>): Promise<ResultatCommandes> {
    if (commandes.length === 0 || commandes.length > MAX_COMMANDES_LOT) throw new ErreurAcces('invalide', 'lot_invalide: one to a hundred commands.');
    const m = await charger();
    if (m.partie.statut_bail !== 'actif') throw new ErreurAcces('partie_verrouillee');
    const refus = refusDuLot(m.statut, commandes);
    if (refus) throw erreurDuRefus(refus);
    for (const [espace, version] of Object.entries(attendus)) if (m.seance.etats[espace]?.version !== version) throw new ErreurAcces('seance_perimee', espace);

    const r = appliquerLot(m.seance, m.jeu.regles, { compte: null, role: 'mj', porte: 'app' }, commandes, {
      plume: m.partie.plume, dernierN: m.partie.dernier_n, le: maintenant(), hasard, apport: m.jeu.apport?.(commandes),
    });
    if ('refus' in r) throw erreurDuRefus(r.refus);

    const geste = aRanger(m, r);
    let suite: Memoire;
    try {
      const { version } = await depot.ecrire(geste);
      suite = {
        ...m, seance: r.seance, statut: statutDuJournal(r.seance.journal),
        partie: { ...m.partie, version, dernier_n: r.dernierN, dernier_rang: r.lignes.at(-1)!.rang, a_remonter: m.partie.a_remonter + r.lignes.length },
        contenu: { ...m.contenu, journal: [...m.contenu.journal, ...geste.entrees.map((e) => ({ rang: e.rang, id: e.id, entree: e.entree, public: e.public, origine: 'ici' as const }))] },
      };
      memoire = Promise.resolve(suite);
      suivreEtat(suite.partie);
      montrer(suite);
    } catch (e) {
      // Nothing is known of what is filed but what the store says: read it again, and see whether the gesture is in it.
      memoire = null;
      let relue: Memoire;
      try { relue = await charger(); } catch { throw enErreur(e); }
      if (!estRange(relue, geste)) {
        if (relue.partie.version !== m.partie.version) annoncer({ versions: versionsDe(relue.seance.etats, Object.keys(relue.seance.etats)), seance: true, preparation: false });
        throw enErreur(e);
      }
      suite = relue;
    }
    const versions = versionsDe(suite.seance.etats, r.touches);
    annoncer({ versions, seance: suite.statut !== m.statut, preparation: false });
    return { entrees: r.lignes.map(({ rang, entree, public: part }) => ({ rang, entree, public: part })), versions };
  }

  /** The party may have moved without the page: an upload that went on, a lease given back. */
  async function suivreLaPartie(): Promise<void> {
    if (ferme || !memoire) return;
    const m = await memoire;
    const partie = await depot.lirePartie();
    if (partie.version !== m.partie.version) {
      memoire = null;
      const relue = await charger();
      annoncer({ versions: versionsDe(relue.seance.etats, Object.keys(relue.seance.etats)), seance: true, preparation: false });
      return;
    }
    memoire = Promise.resolve({ ...m, partie });
    suivreEtat(partie);
    if (partie.statut_bail !== m.partie.statut_bail) annoncer({ versions: {}, seance: true, preparation: false });
  }
  const arreter = depot.suivre(() => { void enFile(suivreLaPartie).catch(() => undefined); });

  /** One reading on what is in memory. */
  async function lire<T>(faire: (m: Memoire) => T): Promise<T> {
    try { return faire(await charger()); } catch (e) { throw enErreur(e); }
  }
  function lireDocuments(m: Memoire, espaces: readonly string[] = Object.keys(m.seance.etats)): Record<string, EtatLu> {
    const { etats } = m.seance;
    return Object.fromEntries(espaces.flatMap((espace) => {
      const doc = documentDe(etats, espace);
      if (!doc) return [];
      const { module, forme, version, alerte } = doc;
      const forme2 = m.jeu.regles.modules.get(module)?.forme ?? forme;
      // An older shape is brought to today's in memory: reading writes nothing (§ 3.6).
      return [[espace, forme < forme2 ? { module, forme: forme2, version, etat: lecture(etats, m.jeu.regles, module).etat(espace), alerte } : { module, forme, version, etat: doc.etat, alerte }]];
    }));
  }

  return {
    lireSeance: () => lire((m) => {
      const { paquet, bail, univers } = m.contenu;
      const tenu = m.partie.statut_bail === 'actif' || m.partie.statut_bail === 'fin_demandee';
      return {
        univers, role: 'mj', entete: { ...paquet.seance, statut: m.statut }, bail: tenu ? { ...bail, dernier_n: m.partie.dernier_n } : null,
        scenarios: paquet.scenarios, modules: paquet.modules,
      };
    }),
    lirePreparation: () => lire(({ contenu: { paquet } }) => ({
      scenes: paquet.scenes, elements: paquet.elements, participants: paquet.participants, fichiers: paquet.fichiers, reserve: paquet.reserve, manques: paquet.manques,
      artefacts: paquet.artefacts.map(({ cle, manifeste, contenu }) => ({ cle, manifeste, contenu })),
    })),
    lireEtats: (espaces) => lire((m) => lireDocuments(m, espaces)),
    lireFil: () => lire((m) => {
      const fil = lireDocuments(m, ['fil']).fil;
      if (!fil) throw new ErreurAcces('introuvable', 'The session was never opened.');
      return fil as EtatLu<EtatFil>;
    }),
    lireJournal: (demande = {}) => lire((m) => pageDuJournal(m, demande)),
    lireVue: () => lire((m) => {
      const { vue, medias } = m.jeu.vue(m.seance.etats);
      mediasVue = medias;
      return { vue };
    }),
    commander: (commandes, { attendus = {} } = {}) => enFile(() => jouer(commandes, attendus)).catch((e: unknown) => { throw enErreur(e); }),
    suivre(f) { const suiveur = (c: Changement) => f(c); suiveurs.add(suiveur); return () => void suiveurs.delete(suiveur); },
    adresseMedia: (ref) => depot.adresseMedia(ref),
    adresseMediaVue: (jeton) => depot.adresseMedia(Object.hasOwn(mediasVue, jeton) ? mediasVue[jeton]! : jeton),
    adresseArtefact: (cle, chemin) => depot.adresseArtefact(archives.get(cle) ?? cle, chemin),
    etat: () => etat,
    abonnerEtat(f) { const abonne = () => f(); abonnesEtat.add(abonne); return () => void abonnesEtat.delete(abonne); },
    fermer() {
      ferme = true;
      arreter();
      suiveurs.clear();
      abonnesEtat.clear();
      depot.fermer();
    },
  };
}
