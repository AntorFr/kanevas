import type { Db } from '../../db/db.js';
import { appliquerLot, recevoir, type Recu, type Seance } from '../../outils/table/seance/appliquer.js';
import { aPlat } from '../../outils/table/seance/autour.js';
import { estLue, suite, type LigneLue } from '../../outils/table/seance/compter.js';
import type { CommandeEnvoyee } from '../../outils/table/seance/contrat.js';
import { MODULE_SOCLE, schemaEntree, type Entree } from '../../outils/table/seance/entree.js';
import { documentDe, type Regles } from '../../outils/table/seance/frontiere.js';
import { hasardRejoue } from '../../outils/table/seance/hasard.js';
import {
  VERSION_FORMAT, origineJournal, repliEntreeIllisible, schemaEmpreinte, schemaPlume, schemaRemontee, type Rangement, type Remontee,
  type RemonteeReponse, type VersionModule,
} from '../../outils/table/seance/paquet.js';
import { empreinte, jsonCanonique } from '../empreintes.js';
import type { Acteur } from '../types.js';
import { bailDePlume, finirBail, versionsDe, type LigneBail } from './baux.js';
import { seanceParCle, type LigneSeance, type Moteur } from './etats.js';
import { bailActif, exigerPreparation } from './gardes.js';
import { lireSeance, rangerJeu, type Annonce } from './jouer.js';
import { dernierN, journalDeSeance, ouvrirAnnexe, rangerAnnexe, rangerEtatsAnnexe, type GenreAnnexe, type LigneARanger } from './journal.js';
import { modulesDesRegles } from './paquet.js';

/**
 * What a device played, brought back (session model § 11.4). A PLAYED GAME IS NEVER REFUSED: what cannot follow the journal of the
 * session goes to a journal beside it, a branch when the lease is known, an orphan otherwise; what cannot be read is kept as
 * it came. The only refusals are those of the door: a body that is not JSON, and who may not lead the universe.
 *
 * Nothing is decided again: the deltas of the entries are folded, whatever the rules became. The replay by the modules is a
 * CONTROL: it warns, and corrects nothing.
 */

/** The warnings the upload adds to `AVERTISSEMENTS_REMONTEE`. They are part of the contract of the door. */
export const AVERTISSEMENTS_SERVEUR = {
  /** The body is not an upload this server reads: everything it holds is filed in an orphan, nothing is folded. */
  illisible: 'remontee_illisible',
  /** The same, because it names a format of another version of the site. */
  format: 'format_inconnu',
  /** The control did not run: the rules, the shapes, the elements or the catalogue are no longer those that were taken away. */
  sauteControle: 'controle_saute',
  /** The modules, with the dice and the names of the entry, do not decide what the device wrote. */
  rejeu: 'rejeu_different',
  /** More warnings than the answer holds. */
  suite: 'avertissements_tus',
} as const;
type Avertissement = RemonteeReponse['avertissements'][number];
const MAX_AVERTISSEMENTS = 100;
/** The highest `n` the id of an entry can hold (`MOTIF_ID_ENTREE`). */
const MAX_N = 999_999_999;

type EntreeEnvoyee = Remontee['entrees'][number];
const lireTexte = (texte: string): unknown => { try { return JSON.parse(texte); } catch { return undefined; } };
/** A text as it is compared: its canonical JSON, or itself when it is not JSON. */
const canonique = (texte: string): string => { const v = lireTexte(texte); return jsonCanonique(v === undefined ? texte : v); };
const messageDe = (e: unknown): string => (e instanceof Error ? e.message : String(e));

// ---- A body that is not an upload.

/** What can be saved of a body that does not fit the contract: its entries one by one, or the whole of it as a single entry. */
function sauver(corps: unknown): { plume: string; empreinte: string; entrees: EntreeEnvoyee[]; etats: Record<string, string> | null } {
  const o = (typeof corps === 'object' && corps !== null ? corps : {}) as Record<string, unknown>;
  const texte = (v: unknown): string => (typeof v === 'string' ? v : JSON.stringify(v ?? null));
  const plume = schemaPlume.safeParse(o.bail);
  const paquet = schemaEmpreinte.safeParse(o.empreinte_paquet);
  const recues = Array.isArray(o.entrees) && o.entrees.length > 0 ? o.entrees as unknown[] : null;
  const entrees = recues === null ? [{ n: 1, entree: JSON.stringify(corps ?? null), public: null }] : recues.map((x, i): EntreeEnvoyee => {
    const e = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
    const n = typeof e.n === 'number' && Number.isInteger(e.n) && e.n >= 1 && e.n <= MAX_N ? e.n : i + 1;
    return { n, entree: 'entree' in e ? texte(e.entree) : texte(x), public: e.public === undefined || e.public === null ? null : texte(e.public) };
  });
  const etats = typeof o.etats === 'object' && o.etats !== null && !Array.isArray(o.etats)
    ? Object.fromEntries(Object.entries(o.etats).map(([espace, v]) => [espace, texte(v)])) : null;
  // Without a print, the body names itself: sent again, it finds the orphan it is already in.
  return { plume: plume.success ? plume.data : 'inconnu', empreinte: paquet.success ? paquet.data : empreinte(corps ?? null), entrees, etats };
}

// ---- The control replay (§ 11.4, step 6).

/** The commands whose decision was made on what only their caller could read: they cannot be decided again here. */
const NON_REJOUEES = ['ouvrir', 'rafraichir', 'reporter'].map((c) => `${MODULE_SOCLE}:${c}`);

/** The command an entry comes from, `null` when it cannot be said. */
function commandeDe(e: Entree, avant: Seance, regles: Regles): CommandeEnvoyee | null {
  const [cle = ''] = e.sorte.split(':');
  const c: CommandeEnvoyee = {
    sorte: e.sorte, forme: e.forme, donnees: e.donnees,
    ...(e.acteur.pour === undefined ? {} : { pour: e.acteur.pour }), ...(e.remplace === undefined ? {} : { remplace: e.remplace }),
  };
  if (cle === MODULE_SOCLE) return c;
  if (e.cause !== undefined) c.cause = e.cause;
  const role = regles.modules.get(cle)?.role;
  if (role === 'fil') return c;
  if (role === 'episode') return e.ou?.episode === undefined ? null : { ...c, espace: `episode:${e.ou.episode}` };
  if (role !== 'entite') return null;
  const espace = e.ecarts.map((x) => x.espace).find((x) => documentDe(avant.etats, x)?.module === cle);
  if (espace !== undefined) return { ...c, espace };
  return c.pour === undefined ? null : c;
}

/**
 * Decides again the entries of one batch (they carry the same hour), on the state before them, with their own dice and names. Gives
 * why it differs, or `null`. `coupee`: the batch may go on in the next slice, so entries that are missing prove nothing.
 */
function rejouer(avant: Seance, regles: Regles, lignes: readonly LigneLue[], n: number, coupee: boolean): string | null {
  const ids = new Set(lignes.map((l) => l.entree.id));
  const tetes = lignes.map((l) => l.entree).filter((e) => e.sorte !== `${MODULE_SOCLE}:migrer` && (e.cause === undefined || !ids.has(e.cause)));
  const [premiere] = tetes;
  if (!premiere || premiere.acteur.role !== 'mj') return null;
  const commandes = tetes.map((e) => commandeDe(e, avant, regles));
  if (commandes.some((c) => c === null) || aPlat(commandes as CommandeEnvoyee[]).some((c) => NON_REJOUEES.includes(c.sorte))) return null;
  const { compte = null, role, porte } = premiere.acteur;
  try {
    const r = appliquerLot(avant, regles, { compte, role, porte }, commandes, {
      plume: premiere.id.split('.')[0]!, dernierN: n - 1, le: premiere.le, hasard: hasardRejoue(lignes.map((l) => ({ ...l.entree, ref: l.public?.ref }))),
    });
    if ('refus' in r) return `Refused: ${r.refus.code}.`;
    if (coupee && r.lignes.length > lignes.length) return null;
    const ecarts = (l: readonly LigneLue[]): string => jsonCanonique(l.map((x) => x.entree.ecarts));
    return ecarts(r.lignes) === ecarts(lignes) ? null : 'The modules decide other deltas.';
  } catch (e) {
    // The dice and the names of the entries that come in the next slice are not here either.
    return coupee && e instanceof RangeError ? null : messageDe(e);
  }
}

// ---- The upload.

/** Whom the upload tells once it is written, as a batch played here does (`OptionsLot.annoncer`). */
export interface OptionsRemontee { annoncer?(a: Annonce): void }

/** One upload being filed: the lease it names, and what the answer will say. */
class Remontage {
  readonly avertissements: Avertissement[] = [];
  readonly le: string;
  inchangees = 0;
  nonPliees = 0;
  annonce: Annonce | null = null;

  constructor(readonly db: Db, readonly moteur: Moteur, readonly acteur: Acteur, readonly universId: number, readonly cle: string, readonly seance: LigneSeance | undefined) {
    this.le = moteur.maintenant?.() ?? new Date().toISOString();
  }

  avertir(code: string, detail: string, plus: Pick<Avertissement, 'entree' | 'espace'> = {}): void {
    if (this.avertissements.length < MAX_AVERTISSEMENTS) this.avertissements.push({ code, ...plus, detail: detail.slice(0, 500) });
    else if (this.avertissements.length === MAX_AVERTISSEMENTS) this.avertissements.push({ code: AVERTISSEMENTS_SERVEUR.suite, detail: 'There are more warnings.' });
  }

  /** Files entries in the branch or in the orphan of an origin, created by the first of them. */
  annexe(genre: GenreAnnexe, plume: string, paquet: string, entrees: readonly EntreeEnvoyee[], etats: Readonly<Record<string, string>> | null = null): number {
    const origine = origineJournal(this.cle.slice(0, 64), plume, paquet);
    const { id } = ouvrirAnnexe(this.db, { universId: this.universId, genre, seanceId: this.seance?.id ?? null, compteId: this.acteur.compteId, origine, le: this.le });
    const r = rangerAnnexe(this.db, id, entrees.map((e) => ({ bail: plume, n: e.n, texte: e.entree, public: e.public, recuLe: this.le })), { compteId: this.acteur.compteId });
    this.inchangees += r.inchangees;
    this.nonPliees += r.rangees;
    if (etats) rangerEtatsAnnexe(this.db, id, etats);
    return dernierN(this.db, id, plume);
  }

  /** The branch of an origin, if there is one: what comes later under its lease joins it. */
  brancheDe(plume: string, paquet: string): { id: number } | undefined {
    return this.db.prepare("SELECT id FROM seance_journaux WHERE univers_id = ? AND genre = 'branche' AND origine = ?")
      .get(this.universId, origineJournal(this.cle.slice(0, 64), plume, paquet)) as { id: number } | undefined;
  }

  /** Whether the server already holds this entry with this content, in one of the journals of its lease. */
  connue(journaux: readonly number[], plume: string, e: EntreeEnvoyee): boolean {
    const id = `${plume}.${e.n}`;
    const lire = this.db.prepare("SELECT entree FROM seance_entrees WHERE journal_id = ? AND (id = ? OR substr(id, 1, ?) = ? || '~')");
    const texte = canonique(e.entree);
    return journaux.some((j) => (lire.all(j, id, id.length + 1, id) as { entree: string }[]).some((l) => canonique(l.entree) === texte));
  }

  /**
   * Files an entry of a device and folds it, in its own savepoint. If the filing itself fails, the entry is kept unfolded with
   * why, and in the last resort as an unreadable one: the next ones go on.
   */
  ranger(ligne: LigneSeance, avant: Seance, regles: Regles, formes: Readonly<Record<string, number>>, plume: string, e: EntreeEnvoyee): { seance: Seance; ligne: LigneARanger; touches: string[] } {
    const { db, le, acteur } = this;
    const poser = (r: Pick<Recu, 'seance' | 'ligne' | 'touches' | 'refus' | 'repli' | 'compteChange'>) => db.transaction(() => {
      const rangee: LigneARanger = { ligne: r.ligne, refus: r.refus, repli: r.repli };
      rangerJeu(db, ligne, { avant, apres: r.seance, lignes: [rangee], touches: r.touches, compteChange: r.compteChange }, { compteId: acteur.compteId, recuLe: le });
      return { seance: r.seance, ligne: rangee, touches: r.touches };
    })();
    const sansPli = (l: LigneARanger['ligne'], refus: string, repli: Recu['repli']): Recu =>
      ({ seance: { ...avant, journal: suite(avant.journal, l) }, ligne: l, touches: [], refus: refus.slice(0, 500), repli, compteChange: false });
    const rang = (avant.journal.at(-1)?.rang ?? 0) + 1;
    let faute = '';
    try {
      return poser(recevoir(avant, regles, { bail: plume, n: e.n, texte: e.entree, public: e.public, recuLe: le, formes }));
    } catch (x) { faute = messageDe(x) || 'The entry could not be folded.'; }
    const lue = schemaEntree.safeParse(lireTexte(e.entree));
    if (lue.success && lue.data.id === `${plume}.${e.n}`) {
      try { return poser(sansPli({ rang, entree: lue.data, public: null, pliee: false }, faute, null)); } catch { /* kept below, as it came */ }
    }
    return poser(sansPli({ rang, illisible: true }, faute, repliEntreeIllisible({ bail: plume, n: e.n, texte: e.entree, recuLe: le, refus: faute })));
  }

  /** Whether the control may run (§ 11.4, step 6): the rules, the shapes and what they read are those that were taken away. */
  controlable(bail: LigneBail, seance: LigneSeance, regles: Regles): boolean {
    try {
      const emportes = JSON.parse(bail.modules) as VersionModule[];
      const siens = modulesDesRegles(regles);
      return siens.length === emportes.length && siens.every((m) => emportes.some((x) => x.cle === m.cle && x.regles === m.regles && x.forme === m.forme))
        && jsonCanonique(versionsDe(this.db, this.acteur, seance)) === jsonCanonique(JSON.parse(bail.versions));
    } catch { return false; }
  }

  /** Files the new entries after the journal of the session, compares the prints announced, and replays them for control. */
  dansLaSeance(depart: LigneSeance, bail: LigneBail, entrees: readonly EntreeEnvoyee[], corps: Remontee): void {
    const { db } = this;
    const regles = this.moteur.regles(db, this.acteur, depart);
    const formes = Object.fromEntries((JSON.parse(bail.modules) as VersionModule[]).map((m) => [m.cle, m.forme]));
    const avant = lireSeance(db, depart);
    const controle = this.controlable(bail, depart, regles);
    if (!controle) this.avertir(AVERTISSEMENTS_SERVEUR.sauteControle, 'The rules, the elements or the catalogue changed since the session was taken away: nothing was replayed.');

    let ligne = depart;
    let seance = avant;
    const pliees: LigneLue[] = [];
    const touches = new Set<string>();
    const comparer = (n: number): void => {
      if (corps.empreintes?.apres_n !== n) return;
      const annonces = corps.empreintes.etats;
      const siens = Object.keys(seance.etats).filter((espace) => documentDe(seance.etats, espace));
      for (const espace of new Set([...Object.keys(annonces), ...siens])) {
        const mien = documentDe(seance.etats, espace) ? empreinte(seance.etats[espace]!.etat) : undefined;
        if (mien !== annonces[espace]) this.avertir('etat_divergent', mien === undefined ? 'This state does not exist here.' : annonces[espace] === undefined ? 'The device does not have this state.' : 'This state is not the one of the device.', { espace });
      }
    };
    // One batch at a time: what a gesture filed carries one hour.
    let lot: { avant: Seance; lignes: LigneLue[]; n: number; le: string; entier: boolean } | null = null;
    const finirLot = (coupee: boolean): void => {
      if (controle && lot?.entier) {
        const raison = rejouer(lot.avant, regles, lot.lignes, lot.n, coupee);
        if (raison !== null) this.avertir(AVERTISSEMENTS_SERVEUR.rejeu, raison, { entree: lot.lignes[0]!.entree.id });
      }
      lot = null;
    };
    // The hours of the batches that are not whole here: the one the slice before began, and those that lost an entry.
    const entames = new Set<string>();
    const derniere = avant.journal.at(-1);
    if (derniere && estLue(derniere) && derniere.entree.id.startsWith(`${bail.plume}.`)) entames.add(derniere.entree.le);

    comparer(entrees[0]!.n - 1);
    for (const e of entrees) {
      const r = this.ranger(ligne, seance, regles, formes, bail.plume, e);
      const l = r.ligne.ligne;
      if (estLue(l) && l.pliee) {
        const { le } = l.entree;
        if (lot === null || lot.le !== le) {
          finirLot(false);
          lot = { avant: seance, lignes: [], n: e.n, le, entier: !entames.has(le) };
        }
        lot.lignes.push(l);
        pliees.push(l);
      } else {
        this.nonPliees += 1;
        if (lot) entames.add(lot.le);
        if (estLue(l)) entames.add(l.entree.le);
        lot = null;
      }
      seance = r.seance;
      for (const espace of r.touches) touches.add(espace);
      // The header follows the journal: what was read of it before is stale as soon as the status moves.
      ligne = seanceParCle(db, this.universId, this.cle)!;
      comparer(e.n);
    }
    finirLot(!corps.fin);
    this.annonce = {
      universId: this.universId, seance: depart, statut: ligne.statut, avant, apres: seance, lignes: pliees,
      versions: Object.fromEntries([...touches].flatMap((espace) => (seance.etats[espace] ? [[espace, seance.etats[espace].version]] : []))),
    };
  }

  /** Files one slice that reads, where the lease says (§ 11.4, steps 1 and 2). */
  tranche(corps: Remontee): { rangees_en: Rangement; dernier_n: number } {
    const { db, seance } = this;
    const entrees = [...corps.entrees].sort((a, b) => a.n - b.n);
    const bail = seance && bailDePlume(db, seance.id, corps.bail);
    if (!seance || !bail || bail.empreinte_paquet !== corps.empreinte_paquet) {
      // Nobody knows this lease: a gap stops nothing, since nobody could say where it starts. An empty slice files nothing.
      if (entrees.length === 0 && !corps.etats) return { rangees_en: 'orphelin', dernier_n: corps.depuis_n };
      return { rangees_en: 'orphelin', dernier_n: this.annexe('orphelin', corps.bail, corps.empreinte_paquet, entrees, corps.etats ?? null) };
    }

    const vivant = journalDeSeance(db, seance.id);
    const branche = this.brancheDe(corps.bail, corps.empreinte_paquet);
    const journaux = [vivant?.id, branche?.id].filter((x) => x !== undefined);
    const nouvelles: EntreeEnvoyee[] = [];
    const autres: EntreeEnvoyee[] = [];
    let dernier = bail.dernier_n;
    let trou = false;
    for (const e of entrees) {
      const redite = nouvelles.find((x) => x.n === e.n);
      if (e.n <= bail.dernier_n ? this.connue(journaux, corps.bail, e) : redite && canonique(redite.entree) === canonique(e.entree)) this.inchangees += 1;
      else if (e.n <= bail.dernier_n || redite) {
        autres.push(e);
        this.avertir('entree_differente', 'An entry of this name is already filed with another content: this one is kept apart.', { entree: `${corps.bail}.${e.n}` });
      } else if (e.n === dernier + 1) {
        nouvelles.push(e);
        dernier = e.n;
      } else { trou = true; break; }
    }

    // After the journal while the lease holds; also when nothing was written since it ended, and nobody else holds the pen.
    const aLaSuite = bail.statut === 'actif' || (!branche && bail.fin_rang === (vivant?.dernier_rang ?? 0) && bailActif(db, seance.id) === null);
    const fini = corps.fin && !trou;
    if (nouvelles.length > 0) {
      if (aLaSuite) this.dansLaSeance(seance, bail, nouvelles, corps);
      else this.annexe('branche', corps.bail, corps.empreinte_paquet, nouvelles);
      db.prepare('UPDATE seance_baux SET dernier_n = ? WHERE id = ?').run(dernier, bail.id);
      if (aLaSuite && bail.statut !== 'actif') db.prepare('UPDATE seance_baux SET fin_rang = ? WHERE id = ?').run(journalDeSeance(db, seance.id)!.dernier_rang, bail.id);
    }
    if (autres.length > 0) this.annexe('orphelin', corps.bail, corps.empreinte_paquet, autres);
    const enBranche = this.brancheDe(corps.bail, corps.empreinte_paquet);
    if (enBranche && corps.etats) rangerEtatsAnnexe(db, enBranche.id, corps.etats);
    if (fini) finirBail(db, bail, 'rendu', this.le);
    return { rangees_en: enBranche ? 'branche' : 'seance', dernier_n: dernier };
  }
}

/**
 * Files one slice of what a device played (`PUT …/remontee`). `corps` is the body AS RECEIVED: one that is not an upload is filed
 * all the same, in an orphan. For a GM outside player mode, or `introuvable`; whichever GM sends it, whatever the lease says.
 *
 * In the answer, `non_pliees` counts what was filed by this slice and folded nowhere: the whole of it when it goes to a branch or to
 * an orphan. `rangees_en` says where the lease files; an entry that differs is always in the orphan, with its warning.
 */
export function remonter(db: Db, moteur: Moteur, acteur: Acteur, universId: number, cle: string, corps: unknown, options: OptionsRemontee = {}): RemonteeReponse {
  const { reponse, annonce } = db.transaction(() => {
    exigerPreparation(db, acteur, universId);
    const r = new Remontage(db, moteur, acteur, universId, cle, seanceParCle(db, universId, cle));
    const lu = schemaRemontee.safeParse(corps);
    const dire = (bail: string, recues: number, ou: { rangees_en: Rangement; dernier_n: number }): { reponse: RemonteeReponse; annonce: Annonce | null } =>
      ({ reponse: { bail, recues, ...ou, inchangees: r.inchangees, non_pliees: r.nonPliees, avertissements: r.avertissements }, annonce: r.annonce });
    if (lu.success && lu.data.entrees.every((e) => e.n <= MAX_N)) return dire(lu.data.bail, lu.data.entrees.length, r.tranche(lu.data));

    const s = sauver(corps);
    const format = (corps as { version_format?: unknown } | null)?.version_format;
    if (format !== undefined && format !== VERSION_FORMAT) r.avertir(AVERTISSEMENTS_SERVEUR.format, `The site reads the format ${VERSION_FORMAT}: the entries are kept, and nothing is folded.`);
    else r.avertir(AVERTISSEMENTS_SERVEUR.illisible, 'The body is not an upload: what it holds is kept, and nothing is folded.');
    return dire(s.plume, s.entrees.length, { rangees_en: 'orphelin', dernier_n: r.annexe('orphelin', s.plume, s.empreinte, s.entrees, s.etats) });
  }).immediate();
  if (annonce) options.annoncer?.(annonce);
  return reponse;
}
