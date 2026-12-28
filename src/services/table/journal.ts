import type { z } from 'zod';

import type { Db } from '../../db/db.js';
import { durablesDuJournal, lireJournal, type EntreeRecue } from '../../outils/table/seance/appliquer.js';
import { compter, entreeCompte, estLue, pourquoi, projections, type Ligne, type LigneLue } from '../../outils/table/seance/compter.js';
import type { Noms, STATUTS_DURABLE } from '../../outils/table/seance/contrat.js';
import { jsonCanonique } from '../../outils/table/seance/empreinte.js';
import {
  SORTE_ILLISIBLE, schemaEntree, schemaPartPublique, type Entree, type GenreJournal, type PartPublique, type PartRecue,
} from '../../outils/table/seance/entree.js';
import { documentDe, type Regles } from '../../outils/table/seance/frontiere.js';
import { partsRecues } from '../../outils/table/seance/joueur.js';
import { repliEntreeIllisible, type RepliEntreeIllisible } from '../../outils/table/seance/paquet.js';
import {
  schemaJournalDemande, schemaJournalDemandeJoueur, type GENRES_JOURNAL_ANNEXE, type JournalAnnexe, type LigneJournal, type schemaJournalAnnexeLu,
} from '../../outils/table/seance/portes.js';
import type { EtatFil } from '../../outils/table/seance/types-fil.js';
import { ErreurService, introuvable } from '../erreurs.js';
import type { Acteur } from '../types.js';
import { lecteurDe, lireDocuments, type LigneSeance, type Moteur } from './etats.js';
import { exigerPreparation } from './gardes.js';

/**
 * The journals of the session of play (session model § 2.3, § 3): the only reader and writer of `seance_journaux`,
 * `seance_entrees`, `seance_annulations`, `seance_remises` and `seance_durables`.
 *
 * An entry is written once: it is never changed, and never deleted alone. What undoes it is another entry; what erases it is
 * the end of its whole journal, whose cascade takes everything (`donnees.ts`). The base holds both rules by triggers.
 */

/** A row of `seance_journaux`. */
export interface LigneTableJournal {
  id: number; univers_id: number; genre: GenreJournal; seance_id: number | null; compte_id: number | null; origine: string;
  dernier_rang: number; etats: string | null; regle_le: string | null; cree_le: string;
}
/** A kind of annex journal: a branch, an orphan (§ 11.4). */
export type GenreAnnexe = (typeof GENRES_JOURNAL_ANNEXE)[number];

/** How many entries one page of the journal holds. */
export const PAGE_JOURNAL = 200;

// ---- The journal of a session.

/** The journal of a session, `undefined` while nothing was ever written in it. */
export const journalDeSeance = (db: Db, seanceId: number): LigneTableJournal | undefined =>
  db.prepare("SELECT * FROM seance_journaux WHERE seance_id = ? AND genre = 'seance'").get(seanceId) as LigneTableJournal | undefined;

/** The journal of a session, created if it has none: there is exactly one. */
export function ouvrirJournal(db: Db, seance: LigneSeance, le: string): LigneTableJournal {
  db.prepare(`INSERT INTO seance_journaux (univers_id, genre, seance_id, cree_le) SELECT ?, 'seance', ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM seance_journaux WHERE seance_id = ? AND genre = 'seance')`).run(seance.univers_id, seance.id, le, seance.id);
  return journalDeSeance(db, seance.id)!;
}

/** A row of `seance_entrees`, its two JSON columns read. */
export interface Rangee {
  rang: number; id: string; sorte: string; compte_id: number | null; geste: string | null; entree: unknown; public: unknown;
  pliee: boolean; refus: string | null; recu_le: string;
}

/** The rows of a journal, in the order of the ranks. */
export function lireRangees(db: Db, journalId: number): Rangee[] {
  const lignes = db.prepare('SELECT rang, id, sorte, compte_id, geste, entree, public, pliee, refus, recu_le FROM seance_entrees WHERE journal_id = ? ORDER BY rang')
    .all(journalId) as (Omit<Rangee, 'entree' | 'public' | 'pliee'> & { entree: string; public: string | null; pliee: number })[];
  return lignes.map((l) => ({ ...l, entree: JSON.parse(l.entree) as unknown, public: l.public === null ? null : JSON.parse(l.public) as unknown, pliee: l.pliee === 1 }));
}

/** The whole journal of a session as the core reads it; empty when there is none. */
export const lireJournalSeance = (db: Db, journalId: number | undefined): readonly Ligne[] =>
  journalId === undefined ? [] : lireJournal(lireRangees(db, journalId));

/** The last `n` written with a pen in a journal, 0 when it wrote nothing: the next entry is `<pen>.<n + 1>`. */
export const dernierN = (db: Db, journalId: number, plume: string): number =>
  (db.prepare('SELECT COALESCE(MAX(CAST(substr(id, length(plume) + 2) AS INTEGER)), 0) AS n FROM seance_entrees WHERE journal_id = ? AND plume = ?')
    .get(journalId, plume) as { n: number }).n;

/** The entries an account filed with one gesture (§ 11.5): a batch sent again is answered with them, not replayed. */
export const rangeesDuGeste = (db: Db, journalId: number, compteId: number, geste: string): number[] =>
  (db.prepare('SELECT rang FROM seance_entrees WHERE journal_id = ? AND compte_id = ? AND geste = ? ORDER BY rang')
    .all(journalId, compteId, geste) as { rang: number }[]).map((l) => l.rang);

/** A row to file. It has the shape of what `recevoir` returns (`Recu`): an unreadable one comes with its fallback. */
export interface LigneARanger { ligne: Ligne; refus?: string | null; repli?: RepliEntreeIllisible | null }

/** Who files rows, with which gesture, and when they came. `compteId` must be an account of THIS server, or `null`. */
export interface Rangement { compteId: number | null; geste?: string | null; recuLe: string }

/** A free id for an entry kept under a name already taken: `<id>~2`, `<id>~3`… An id of the play never holds a `~`. */
function idLibre(db: Db, journalId: number, id: string): string {
  const pris = db.prepare('SELECT 1 FROM seance_entrees WHERE journal_id = ? AND id = ?');
  let libre = id;
  for (let k = 2; pris.get(journalId, libre); k++) libre = `${id.slice(0, 23 - String(k).length)}~${k}`;
  return libre;
}

/**
 * Files rows at the end of a journal, in order, and moves its last rank. An unreadable row is filed by its fallback
 * (`repliEntreeIllisible`): the text received, the reserved kind, never folded, and why. Such a row whose name is taken
 * gets a free one: nothing of a played game is lost, and no entry already there is touched.
 */
export function rangerLignes(db: Db, journalId: number, lignes: readonly LigneARanger[], r: Rangement): void {
  if (lignes.length === 0) return;
  let dernier = (db.prepare('SELECT dernier_rang FROM seance_journaux WHERE id = ?').get(journalId) as { dernier_rang: number }).dernier_rang;
  const poser = db.prepare(`INSERT INTO seance_entrees (journal_id, rang, id, plume, sorte, compte_id, geste, entree, public, pliee, refus, le, recu_le)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  for (const { ligne, refus, repli } of lignes) {
    if (ligne.rang !== dernier + 1) throw new Error(`seance_entrees: rank ${ligne.rang} after ${dernier}`);
    dernier = ligne.rang;
    if (!estLue(ligne)) {
      if (!repli) throw new Error('seance_entrees: an unreadable row needs its fallback');
      poser.run(journalId, ligne.rang, idLibre(db, journalId, repli.id), repli.plume, repli.sorte, r.compteId, r.geste ?? null, repli.entree, null, repli.pliee, repli.refus, repli.le, r.recuLe);
      continue;
    }
    const { entree } = ligne;
    poser.run(journalId, ligne.rang, entree.id, entree.id.split('.')[0], entree.sorte, r.compteId, r.geste ?? null, JSON.stringify(entree),
      ligne.public === null ? null : JSON.stringify(ligne.public), ligne.pliee ? 1 : 0, refus?.slice(0, 500) ?? null, entree.le, r.recuLe);
  }
  db.prepare('UPDATE seance_journaux SET dernier_rang = ? WHERE id = ?').run(dernier, journalId);
}

/** Writes again, whole, the two projections of a journal: what no longer counts, and the resets (§ 2.3, tables 9 and 10). */
export function rangerProjections(db: Db, journalId: number, journal: readonly Ligne[]): void {
  const { annulations, remises } = projections(journal);
  db.prepare('DELETE FROM seance_annulations WHERE journal_id = ?').run(journalId);
  db.prepare('DELETE FROM seance_remises WHERE journal_id = ?').run(journalId);
  const annuler = db.prepare('INSERT INTO seance_annulations (journal_id, cible_id, par_id, motif) VALUES (?, ?, ?, ?)');
  for (const a of annulations) annuler.run(journalId, a.cible, a.par, a.motif);
  const remettre = db.prepare('INSERT INTO seance_remises (journal_id, par_id, espace, du_rang, au_rang) VALUES (?, ?, ?, ?, ?)');
  for (const m of remises) remettre.run(journalId, m.par, m.espace, m.du_rang, m.au_rang);
}

// ---- The durable actions (§ 4.4).

/** What became of a durable action (§ 4.4). */
export type StatutDurable = (typeof STATUTS_DURABLE)[number];
/** A durable action of the journal: the entry that asks it, its number, for whom, whether it still COUNTS, and its fate. */
export interface DurableRange { entree: string; n: number; participant: string; compte: boolean; statut: StatutDurable; resultat: unknown; traite_le: string | null }

/**
 * Brings `seance_durables` in line with the journal. A new action is `a_faire`. An action already done whose entry no longer
 * counts becomes `a_defaire`; if its entry counts again before it was taken back it is `fait` as before, and if it had been
 * taken back it is to do again. What the GM set aside stays aside.
 */
export function rapprocherDurables(db: Db, journalId: number, journal: readonly Ligne[]): void {
  const connus = new Map((db.prepare('SELECT entree_id, n, statut FROM seance_durables WHERE journal_id = ?').all(journalId) as { entree_id: string; n: number; statut: StatutDurable }[])
    .map((d) => [`${d.entree_id}/${d.n}`, d.statut]));
  const ajouter = db.prepare('INSERT INTO seance_durables (journal_id, entree_id, n, participant_cle) VALUES (?, ?, ?, ?)');
  const changer = db.prepare('UPDATE seance_durables SET statut = ? WHERE journal_id = ? AND entree_id = ? AND n = ?');
  const refaire = db.prepare("UPDATE seance_durables SET statut = 'a_faire', resultat = NULL, traite_le = NULL WHERE journal_id = ? AND entree_id = ? AND n = ?");
  for (const d of durablesDuJournal(journal)) {
    const statut = connus.get(`${d.entree}/${d.n}`);
    if (statut === undefined) ajouter.run(journalId, d.entree, d.n, d.participant);
    else if (!d.compte && statut === 'fait') changer.run('a_defaire', journalId, d.entree, d.n);
    else if (d.compte && statut === 'a_defaire') changer.run('fait', journalId, d.entree, d.n);
    else if (d.compte && statut === 'defait') refaire.run(journalId, d.entree, d.n);
  }
}

/** The durable actions of a journal, in its order. To propose: those `a_faire` that count, and those `a_defaire`. */
export function lireDurables(db: Db, journalId: number, journal: readonly Ligne[] = lireJournalSeance(db, journalId)): DurableRange[] {
  const sorts = new Map((db.prepare('SELECT entree_id, n, statut, resultat, traite_le FROM seance_durables WHERE journal_id = ?').all(journalId) as
    { entree_id: string; n: number; statut: StatutDurable; resultat: string | null; traite_le: string | null }[]).map((d) => [`${d.entree_id}/${d.n}`, d]));
  return durablesDuJournal(journal).flatMap((d) => {
    const s = sorts.get(`${d.entree}/${d.n}`);
    return s ? [{ ...d, statut: s.statut, resultat: s.resultat === null ? null : JSON.parse(s.resultat) as unknown, traite_le: s.traite_le }] : [];
  });
}

/** Says what became of a durable action. The report calls it inside the transaction that writes the sheet (§ 4.5). */
export function poserDurable(db: Db, journalId: number, d: { entree: string; n: number }, statut: StatutDurable, resultat: unknown, le: string): void {
  const { changes } = db.prepare('UPDATE seance_durables SET statut = ?, resultat = ?, traite_le = ? WHERE journal_id = ? AND entree_id = ? AND n = ?')
    .run(statut, resultat === undefined || resultat === null ? null : JSON.stringify(resultat), le, journalId, d.entree, d.n);
  if (changes !== 1) throw introuvable();
}

// ---- Reading, as a GM or an agent (§ 3.8).

/** The name of every participant a journal ever named, by key: one whose arrival was undone keeps its name there. */
export function nomsDuJournal(journal: readonly Ligne[], fil?: EtatFil): Record<string, string> {
  const noms: Record<string, string> = {};
  const noter = (cle: string, p: unknown): void => {
    if (typeof p === 'object' && p !== null && 'nom' in p && typeof p.nom === 'string') noms[cle] = p.nom;
  };
  const tous = (participants: unknown): void => {
    if (typeof participants === 'object' && participants !== null) for (const [cle, p] of Object.entries(participants)) noter(cle, p);
  };
  for (const e of journal.filter(estLue).flatMap((l) => l.entree.ecarts)) {
    if (e.espace !== 'fil' || e.g !== 'valeur') continue;
    if (e.chemin === '') tous((e.apres as Partial<EtatFil> | null | undefined)?.participants);
    else { const cle = /^\/participants\/([^/]+)$/.exec(e.chemin)?.[1]; if (cle !== undefined) noter(cle, e.apres); }
  }
  tous(fil?.participants);
  return noms;
}

/** The names of the participants an entry cites: in its data, its sentence, its rolls, its measures, or by a state it changes. */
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

/** The sentence of an entry (§ 3.8), its kind when nobody can say it: a module that is gone or that fails never hides a line. */
function phraseDe(e: Entree, noms: Noms, moteur: Moteur, regles: Regles): string {
  try {
    return (moteur.phrase ? moteur.phrase(e, noms, regles) : e.dit && regles.modules.get(e.sorte.split(':')[0]!)?.dire(e.dit, noms)) ?? e.sorte;
  } catch { return e.sorte; }
}

const curseurInconnu = () => new ErreurService('invalide', 'Ce curseur ne désigne rien dans ce journal.', 'curseur_inconnu', 'apres');
const demandeInvalide = (e: z.ZodError): ErreurService =>
  new ErreurService('invalide', 'Cette demande de journal ne se lit pas.', 'demande_invalide', `/${e.issues[0]!.path.join('/')}`);

/**
 * One page of a journal as a GM or an agent reads it (`schemaJournalLu`): each entry, whether it counts, the names it cites and
 * its sentence. An unreadable entry keeps its line, as it came, with its refusal; it answers no filter but its kind.
 * `demande` is the query as received. With `journal`, an annex journal of this session is read by the same door.
 */
export function lireJournalMj(db: Db, moteur: Moteur, acteur: Acteur, universId: number, cle: string, demande: unknown = {}): { lignes: LigneJournal[]; curseur: string | null } {
  const { seance, mj } = lecteurDe(db, moteur, acteur, universId, cle);
  if (!mj) throw introuvable();
  const lue = schemaJournalDemande.safeParse(demande);
  if (!lue.success) throw demandeInvalide(lue.error);
  const { apres, soiree, scene, episode, sorte, journal: annexeId } = lue.data;
  const vivant = journalDeSeance(db, seance.id);
  const annexe = annexeId === undefined ? undefined : annexeDe(db, seance, Number(annexeId));
  const lignesSeance = lireJournalSeance(db, vivant?.id);
  const noms = nomsDuJournal(lignesSeance, documentDe(lireDocuments(db, seance.id), 'fil')?.etat as EtatFil | undefined);
  const journalLu = annexe ?? vivant;
  const rangees = journalLu ? lireRangees(db, journalLu.id) : [];
  const journal = annexe ? lireJournal(rangees) : lignesSeance;
  // A branch goes on from a session the server knows: its own arrivals complete the names.
  if (annexe) Object.assign(noms, nomsDuJournal(journal));
  const compte = compter(journal);
  const regles = moteur.regles(db, acteur, seance);

  const depuis = Number(apres ?? 0);
  const retenues: LigneJournal[] = [];
  let suite = false;
  for (const [i, l] of journal.entries()) {
    const r = rangees[i]!;
    if (l.rang <= depuis || (sorte !== undefined && r.sorte !== sorte)) continue;
    const ou = estLue(l) ? l.entree.ou : undefined;
    if ((soiree !== undefined && ou?.soiree !== Number(soiree)) || (scene !== undefined && ou?.scene !== scene) || (episode !== undefined && ou?.episode !== episode)) continue;
    if (retenues.length === PAGE_JOURNAL) { suite = true; break; }
    if (!estLue(l)) { retenues.push({ rang: l.rang, illisible: true, entree: r.entree, refus: r.refus ?? '', recu_le: r.recu_le }); continue; }
    const motif = pourquoi(compte, l);
    const cites = nomsCites(l.entree, noms);
    retenues.push({
      rang: l.rang, entree: l.entree, compte: entreeCompte(compte, l) && motif === null, pourquoi: motif, refus: l.pliee ? null : r.refus ?? '',
      noms: cites, phrase: phraseDe(l.entree, noms, moteur, regles),
    });
  }
  return { lignes: retenues, curseur: suite ? String(retenues.at(-1)!.rang) : null };
}

// ---- Reading, as a player (§ 10.4).

/**
 * One page of what a PLAYER reads of the journal (`schemaJournalJoueur`): the parts that are for them, in order, and nothing
 * that says an entry was left out. The cursor is the `ref` of the last part read; one this reader never received is
 * refused alike whether it exists or not. An entry that was never folded has no part: nothing of it took place.
 */
export function lireJournalJoueur(db: Db, moteur: Moteur, acteur: Acteur, universId: number, cle: string, demande: unknown = {}): { parts: PartRecue[]; curseur: string | null } {
  const { seance, tenus } = lecteurDe(db, moteur, { ...acteur, modeJoueur: true }, universId, cle);
  const lue = schemaJournalDemandeJoueur.safeParse(demande);
  if (!lue.success) throw demandeInvalide(lue.error);
  const publiques = lireJournalSeance(db, journalDeSeance(db, seance.id)?.id)
    .filter((l): l is LigneLue & { public: PartPublique } => estLue(l) && l.pliee && l.public !== null).map((l) => l.public);
  const parRef = new Map(publiques.map((p) => [p.ref, p]));
  const siennes = publiques.map((p) => partsRecues(p, tenus, (ref) => parRef.get(ref))).filter((p) => p.length > 0);
  const { apres } = lue.data;
  const debut = apres === undefined ? 0 : siennes.findIndex((p) => p[0]!.ref === apres) + 1;
  if (apres !== undefined && debut === 0) throw curseurInconnu();
  const page = siennes.slice(debut, debut + PAGE_JOURNAL);
  return { parts: page.flat(), curseur: debut + PAGE_JOURNAL < siennes.length ? page.at(-1)![0]!.ref : null };
}

// ---- The annex journals (§ 11.4): what a device played and that cannot follow the journal of the session.

/**
 * The annex journal of an origin (`origineJournal`), created if there is none. A branch belongs to its session; an orphan has
 * a session when it is known (`seanceId`), or none.
 */
export function ouvrirAnnexe(db: Db, d: { universId: number; genre: GenreAnnexe; seanceId: number | null; compteId: number | null; origine: string; le: string }): LigneTableJournal {
  const lire = (): LigneTableJournal | undefined =>
    db.prepare('SELECT * FROM seance_journaux WHERE univers_id = ? AND genre = ? AND origine = ?').get(d.universId, d.genre, d.origine) as LigneTableJournal | undefined;
  if (!lire()) {
    db.prepare('INSERT INTO seance_journaux (univers_id, genre, seance_id, compte_id, origine, cree_le) VALUES (?, ?, ?, ?, ?, ?)')
      .run(d.universId, d.genre, d.seanceId, d.compteId, d.origine, d.le);
  }
  return lire()!;
}

const lireTexte = (texte: string): unknown => { try { return JSON.parse(texte); } catch { return undefined; } };
/** A text received, as it is compared: its canonical JSON, or itself when it is not JSON. */
const canonique = (texte: string): string => { const v = lireTexte(texte); return jsonCanonique(v === undefined ? texte : v); };

/**
 * Files in an annex journal the entries a device sent. Nothing is folded and nothing is refused: an entry that reads is filed
 * as it is, one that does not is filed by its fallback. An entry already there with the same content is `inchangees`; the
 * same name with ANOTHER content is kept beside the first, as unreadable under a free name, so that both can be read.
 */
export function rangerAnnexe(db: Db, journalId: number, recues: readonly EntreeRecue[], r: Omit<Rangement, 'recuLe' | 'geste'>): { rangees: number; inchangees: number } {
  const memes = db.prepare("SELECT id, entree FROM seance_entrees WHERE journal_id = ? AND (id = ? OR substr(id, 1, ?) = ? || '~')");
  let rangees = 0;
  for (const e of recues) {
    const id = `${e.bail}.${e.n}`;
    const deja = memes.all(journalId, id, id.length + 1, id) as { id: string; entree: string }[];
    if (deja.some((x) => canonique(x.entree) === canonique(e.texte))) continue;
    const rang = (db.prepare('SELECT dernier_rang FROM seance_journaux WHERE id = ?').get(journalId) as { dernier_rang: number }).dernier_rang + 1;
    const lu = schemaEntree.safeParse(lireTexte(e.texte));
    const faux = deja.length > 0 ? 'An entry of this name is already filed.'
      : !lu.success ? 'The envelope of the entry does not read.'
      : lu.data.sorte === SORTE_ILLISIBLE ? 'The kind is reserved.'
      : lu.data.id !== id ? `The entry names itself ${lu.data.id}, not ${id}.` : null;
    const part = schemaPartPublique.safeParse(e.public === null ? null : lireTexte(e.public));
    rangerLignes(db, journalId, [lu.success && faux === null
      ? { ligne: { rang, entree: lu.data, public: part.success ? part.data : null, pliee: true } }
      : { ligne: { rang, illisible: true }, repli: repliEntreeIllisible({ bail: e.bail, n: e.n, texte: e.texte, recuLe: e.recuLe, refus: faux! }) }],
    { compteId: r.compteId, recuLe: e.recuLe });
    rangees += 1;
  }
  return { rangees, inchangees: recues.length - rangees };
}

/** Keeps the state documents a device sent with its last slice, as they came (§ 11.4); a text that is not JSON stays a text. */
export function rangerEtatsAnnexe(db: Db, journalId: number, etats: Readonly<Record<string, string>>): void {
  const lus = Object.fromEntries(Object.entries(etats).map(([espace, texte]) => { const v = lireTexte(texte); return [espace, v === undefined ? texte : v]; }));
  db.prepare("UPDATE seance_journaux SET etats = ? WHERE id = ? AND genre IN ('branche', 'orphelin')").run(JSON.stringify(lus), journalId);
}

/** The annex journals of a session: those tied to it, and those of its key that a deletion left behind. */
const SQL_ANNEXES = `SELECT * FROM seance_journaux WHERE univers_id = ? AND genre IN ('branche', 'orphelin')
  AND (seance_id = ? OR (seance_id IS NULL AND substr(origine, 1, ?) = ? || ':'))`;
const parametres = (s: LigneSeance): [number, number, number, string] => [s.univers_id, s.id, s.cle.length + 1, s.cle];

/** An annex journal of THIS session, or `introuvable`: the id of any other journal answers the same as none. */
function annexeDe(db: Db, seance: LigneSeance, id: number): LigneTableJournal {
  const j = db.prepare(`${SQL_ANNEXES} AND id = ?`).get(...parametres(seance), id) as LigneTableJournal | undefined;
  if (!j) throw introuvable();
  return j;
}
const annexeVue = (j: LigneTableJournal): JournalAnnexe =>
  ({ id: j.id, genre: j.genre as GenreAnnexe, origine: j.origine, dernier_rang: j.dernier_rang, cree_le: j.cree_le, regle_le: j.regle_le });

function seanceDuMj(db: Db, moteur: Moteur, acteur: Acteur, universId: number, cle: string): LigneSeance {
  const { seance, mj } = lecteurDe(db, moteur, acteur, universId, cle);
  if (!mj) throw introuvable();
  return seance;
}

/** The branches and the orphans of a session, oldest first (`schemaJournauxAnnexesLus`). GM outside player mode. */
export function listerAnnexes(db: Db, moteur: Moteur, acteur: Acteur, universId: number, cle: string): { journaux: JournalAnnexe[] } {
  const seance = seanceDuMj(db, moteur, acteur, universId, cle);
  return { journaux: (db.prepare(`${SQL_ANNEXES} ORDER BY cree_le, id`).all(...parametres(seance)) as LigneTableJournal[]).map(annexeVue) };
}

/**
 * The orphans no session of the server lists (`schemaOrphelinsLus`, § 11.4): those of a session that was never known here, or
 * that was deleted and whose key no session took again. Oldest first. A GM outside player mode, or `introuvable`.
 */
export function listerOrphelins(db: Db, acteur: Acteur, universId: number): { journaux: JournalAnnexe[] } {
  exigerPreparation(db, acteur, universId);
  const lignes = db.prepare(`SELECT j.* FROM seance_journaux j WHERE j.univers_id = ? AND j.genre = 'orphelin' AND j.seance_id IS NULL
    AND NOT EXISTS (SELECT 1 FROM seance_seances s WHERE s.univers_id = j.univers_id AND substr(j.origine, 1, length(s.cle) + 1) = s.cle || ':')
    ORDER BY j.cree_le, j.id`).all(universId) as LigneTableJournal[];
  return { journaux: lignes.map(annexeVue) };
}

/** One annex journal with the states its device sent (`schemaJournalAnnexeLu`); its entries are read by `lireJournalMj`. */
export function lireAnnexe(db: Db, moteur: Moteur, acteur: Acteur, universId: number, cle: string, id: number): z.infer<typeof schemaJournalAnnexeLu> {
  const j = annexeDe(db, seanceDuMj(db, moteur, acteur, universId, cle), id);
  return { ...annexeVue(j), etats: j.etats === null ? null : JSON.parse(j.etats) as Record<string, unknown> };
}

/** Marks an annex journal settled, or takes the mark back (§ 11.4). It is never folded into the living session. */
export function reglerAnnexe(db: Db, moteur: Moteur, acteur: Acteur, universId: number, cle: string, id: number, regle: boolean): JournalAnnexe {
  return db.transaction(() => {
    const seance = seanceDuMj(db, moteur, acteur, universId, cle);
    const j = annexeDe(db, seance, id);
    if (regle !== (j.regle_le !== null)) {
      db.prepare('UPDATE seance_journaux SET regle_le = ? WHERE id = ?').run(regle ? moteur.maintenant?.() ?? new Date().toISOString() : null, id);
    }
    return annexeVue(annexeDe(db, seance, id));
  })();
}

/** Files what a play changed besides its documents: the rows, the projections when what counted moved, the durable actions. */
export function rangerSuiteDuJournal(db: Db, journalId: number, journal: readonly Ligne[], lignes: readonly LigneARanger[], compteChange: boolean, r: Rangement): void {
  rangerLignes(db, journalId, lignes, r);
  if (compteChange) rangerProjections(db, journalId, journal);
  if (compteChange || lignes.some(({ ligne }) => estLue(ligne) && ligne.pliee && ligne.entree.durables?.length)) rapprocherDurables(db, journalId, journal);
}

