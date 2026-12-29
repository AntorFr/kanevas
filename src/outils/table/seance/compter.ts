import type { Refus } from './contrat.js';
import { seChevauchent, type Annulation, type Ecart, type MotifNeComptePlus, type Remise } from './ecarts.js';
import { MODULE_SOCLE, type Durable, type Entree, type Mesure, type PartPublique } from './entree.js';

/**
 * What counts in a journal (session model § 3.3, § 3.4). Nothing is ever erased: an entry no longer counts because it was
 * undone, because a living entry replaces it, or, space by space, because a reset covers it.
 *
 * Everything here is DERIVED from the journal alone, so that it is rebuilt the same on the server, in the page and after a
 * download; the tables `seance_annulations` and `seance_remises` are a copy of what `projections` returns.
 */

/** A row of the journal in memory. `pliee` false: filed but never folded (§ 11.4); none of its effects counts. */
export interface LigneLue { rang: number; entree: Entree; public: PartPublique | null; pliee: boolean }
/** A row whose entry could not be read (§ 11.4): it holds its rank and has no effect. */
export interface LigneIllisible { rang: number; illisible: true }
/** A row of the journal in memory, in the order of the ranks. */
export type Ligne = LigneLue | LigneIllisible;

/** Whether a row carries an entry that reads. */
export const estLue = (l: Ligne): l is LigneLue => !('illisible' in l);

/** What counts, for one state of the journal. */
export interface Compte {
  /** The entries that read, by id. */
  entrees: ReadonlyMap<string, LigneLue>;
  /** The entries that no longer count, and because of which. An entry that is absent from it counts. */
  sans: ReadonlyMap<string, Annulation>;
  /** The resets that hold today. */
  remises: readonly Remise[];
}

const ANNULER = `${MODULE_SOCLE}:annuler`;
const RETABLIR = `${MODULE_SOCLE}:retablir`;
const REMETTRE = `${MODULE_SOCLE}:remettre`;
const MIGRER = `${MODULE_SOCLE}:migrer`;

/** Whether an entry undoes another: `retablir` undoes an `annuler` by the same rule (§ 3.4). */
const defait = (e: Entree): boolean => e.sorte === ANNULER || e.sorte === RETABLIR;

/**
 * Whether a delta brings a document into the session, or lays it whole in a new shape: a delta of the core on the whole
 * document. A reset does not take it away: « back to the start of the fight » gives a reinforcement its starting state, it
 * does not leave the thread naming someone who has no document.
 */
export const estNaissance = (e: Entree, ecart: Ecart): boolean => ecart.chemin === '' && e.sorte.startsWith(`${MODULE_SOCLE}:`);

/** Files `v` under `cle` in a map of lists. */
const ranger = (m: Map<string, LigneLue[]>, cle: string, v: LigneLue): void => {
  const deja = m.get(cle);
  if (deja) deja.push(v); else m.set(cle, [v]);
};

/**
 * The entries that no longer count (§ 3.3), each with the entry that made it so. The rules, in this order:
 *
 * - UNDONE: a living `annuler` aims at it, or its mother is undone, or the entry it replaces is undone. A `retablir` undoes
 *   the `annuler` it aims at, and what that one undid counts again.
 * - REPLACED: an entry that holds replaces it, or replaces one of its mothers (the replacing entry and its own daughters
 *   apart). A replacing entry holds even when it is itself replaced: changing one's mind twice does not bring the first
 *   settlement back.
 *
 * A link (`cause`, `remplace`, `cible`) goes from an entry to an EARLIER one; any other is ignored. A knot that the cycle
 * of a command never writes, but an upload might, ends as « does not make it stop counting ».
 */
function horsCompte(lignes: readonly LigneLue[]): Map<string, Annulation> {
  const parId = new Map(lignes.map((l) => [l.entree.id, l]));
  const avant = (l: LigneLue, id: string | undefined): LigneLue | undefined => {
    const c = id === undefined ? undefined : parId.get(id);
    return c && c.rang < l.rang ? c : undefined;
  };
  const defaiseurs = new Map<string, LigneLue[]>();
  const remplacants = new Map<string, LigneLue[]>();
  for (const l of lignes) {
    if (defait(l.entree) && avant(l, l.entree.cible)) ranger(defaiseurs, l.entree.cible!, l);
    if (avant(l, l.entree.remplace)) ranger(remplacants, l.entree.remplace!, l);
  }
  const memo = <T,>(calcul: (l: LigneLue) => T | null) => {
    const vus = new Map<string, T | null>();
    const enCours = new Set<string>();
    return (l: LigneLue): T | null => {
      const id = l.entree.id;
      if (vus.has(id)) return vus.get(id)!;
      if (enCours.has(id)) return null;
      enCours.add(id);
      const r = calcul(l);
      enCours.delete(id);
      vus.set(id, r);
      return r;
    };
  };
  const annulee: (l: LigneLue) => string | null = memo<string>((l) => {
    for (const a of defaiseurs.get(l.entree.id) ?? []) if (annulee(a) === null && remplacee(a) === null) return a.entree.id;
    for (const lien of [l.entree.cause, l.entree.remplace]) {
      const m = avant(l, lien);
      const par = m ? annulee(m) : null;
      if (par !== null) return par;
    }
    return null;
  });
  const parMere: (l: LigneLue) => string | null = memo<string>((l) => {
    const lignee = new Set([l.entree.id]);
    for (let m = avant(l, l.entree.cause); m; m = avant(m, m.entree.cause)) {
      for (const n of remplacants.get(m.entree.id) ?? []) if (!lignee.has(n.entree.id) && tient(n)) return n.entree.id;
      lignee.add(m.entree.id);
    }
    return null;
  });
  const tient = (n: LigneLue): boolean => annulee(n) === null && parMere(n) === null;
  const remplacee = (l: LigneLue): string | null =>
    (remplacants.get(l.entree.id) ?? []).find(tient)?.entree.id ?? parMere(l);

  const sans = new Map<string, Annulation>();
  for (const l of lignes) {
    const cible = l.entree.id;
    const a = annulee(l);
    const r = a === null ? remplacee(l) : null;
    if (a !== null) sans.set(cible, { cible, par: a, motif: 'annulee' });
    else if (r !== null) sans.set(cible, { cible, par: r, motif: 'remplacee' });
  }
  return sans;
}

/**
 * The entry that carries a marker (§ 3.4): the LAST that counts and has it. `episode` restricts it to one episode: two
 * fights of a same evening both have their « debut ».
 */
function porteuse(lignes: readonly LigneLue[], repere: string, episode: string | undefined): LigneLue | null {
  const sans = horsCompte(lignes);
  for (let i = lignes.length - 1; i >= 0; i--) {
    const { entree } = lignes[i]!;
    if (entree.ou?.repere === repere && (episode === undefined || entree.ou.episode === episode) && !sans.has(entree.id)) return lignes[i]!;
  }
  return null;
}
/** The entry whose marker a reset asked now would go back to, `null` when none counts (§ 3.4). */
export const porteuseDuRepere = (journal: readonly Ligne[], repere: string, episode: string | undefined): LigneLue | null =>
  porteuse(journal.filter(estLue).filter((l) => l.pliee), repere, episode);

/** The ranges a reset covers, judged on the journal as it was when the reset was written: a later undo does not move them. */
function plages(lignes: readonly LigneLue[], l: LigneLue): Remise[] {
  const { espaces, repere } = l.entree.donnees as { espaces?: unknown; repere?: unknown };
  if (!Array.isArray(espaces) || typeof repere !== 'string') return [];
  const p = porteuse(lignes.filter((x) => x.rang < l.rang), repere, l.entree.ou?.episode);
  if (!p) return [];
  return [...new Set(espaces.filter((e): e is string => typeof e === 'string'))]
    .map((espace) => ({ par: l.entree.id, espace, du_rang: p.rang, au_rang: l.rang }));
}

const memoire = new WeakMap<readonly Ligne[], { longueur: number; compte: Compte }>();

/** What counts in a journal (§ 3.3). The answer is kept with the array, which is therefore never changed in place. */
export function compter(journal: readonly Ligne[]): Compte {
  const deja = memoire.get(journal);
  if (deja && deja.longueur === journal.length) return deja.compte;
  const lues = journal.filter(estLue);
  const pliees = lues.filter((l) => l.pliee);
  const sans = horsCompte(pliees);
  const remises = pliees.filter((l) => l.entree.sorte === REMETTRE && !sans.has(l.entree.id)).flatMap((l) => plages(pliees, l));
  const compte: Compte = { entrees: new Map(lues.map((l) => [l.entree.id, l])), sans, remises };
  memoire.set(journal, { longueur: journal.length, compte });
  return compte;
}

/** The journal with one more row. What counted is reused when the row changes nothing for the entries before it. */
export function suite(journal: readonly Ligne[], ligne: Ligne): readonly Ligne[] {
  const out = [...journal, ligne];
  const avant = compter(journal);
  if (!estLue(ligne)) { memoire.set(out, { longueur: out.length, compte: avant }); return out; }
  const { cause, remplace, cible, sorte } = ligne.entree;
  const simple = !ligne.pliee || (remplace === undefined && cible === undefined && sorte !== REMETTRE && (cause === undefined || !avant.sans.has(cause)));
  if (simple && !avant.entrees.has(ligne.entree.id)) {
    memoire.set(out, { longueur: out.length, compte: { ...avant, entrees: new Map(avant.entrees).set(ligne.entree.id, ligne) } });
  }
  return out;
}

/** Whether an entry counts (§ 3.3), the resets aside: they are judged delta by delta. */
export const entreeCompte = (c: Compte, l: LigneLue): boolean => l.pliee && !c.sans.has(l.entree.id);

const remis = (c: Compte, rang: number, espace: string): boolean =>
  c.remises.some((r) => r.espace === espace && r.du_rang <= rang && rang <= r.au_rang);

/** Whether one delta of an entry counts (§ 3.3): its entry does, and no reset of its space covers it. */
export const ecartCompte = (c: Compte, l: LigneLue, e: Ecart): boolean =>
  entreeCompte(c, l) && (estNaissance(l.entree, e) || !remis(c, l.rang, e.espace));

/** Why an entry no longer counts, `null` when it does (§ 3.8). It is `remise` when every one of its deltas is reset. */
export function pourquoi(c: Compte, l: LigneLue): MotifNeComptePlus | null {
  const s = c.sans.get(l.entree.id);
  if (s) return s.motif;
  const { ecarts } = l.entree;
  return l.pliee && ecarts.length > 0 && !ecarts.some((e) => ecartCompte(c, l, e)) ? 'remise' : null;
}

/** Whether a measure counts (§ 3.8): its entry does, and the delta it measures, if it names one, is not reset. */
export function mesureCompte(c: Compte, l: LigneLue, m: Mesure): boolean {
  const e = m.ecart === undefined ? undefined : l.entree.ecarts[m.ecart];
  return e ? ecartCompte(c, l, e) : entreeCompte(c, l);
}

/** Whether a durable action is still to propose (§ 4.4): its entry counts, and its participant was not reset over it. */
export const durableCompte = (c: Compte, l: LigneLue, d: Durable): boolean =>
  entreeCompte(c, l) && !remis(c, l.rang, `entite:${d.participant}`);

/** The rows of `seance_annulations` and of `seance_remises` for this journal (§ 2.3, tables 9 and 10): both, in full. */
export function projections(journal: readonly Ligne[]): { annulations: Annulation[]; remises: Remise[] } {
  const c = compter(journal);
  return { annulations: [...c.sans.values()], remises: [...c.remises] };
}

/** An entry whose deltas do not count the same in two states of the journal, and those deltas. */
export interface Bascule { ligne: LigneLue; ecarts: Ecart[] }

/** What a journal grown from another changes in what counted: the earlier entries concerned, with their deltas that flip. */
export function bascules(avant: readonly Ligne[], apres: readonly Ligne[]): Bascule[] {
  const a = compter(avant);
  const b = compter(apres);
  if (a.sans === b.sans && a.remises === b.remises) return [];
  return avant.filter(estLue).flatMap((ligne) => {
    const ecarts = ligne.entree.ecarts.filter((e) => ecartCompte(a, ligne, e) !== ecartCompte(b, ligne, e));
    return ecarts.length > 0 || entreeCompte(a, ligne) !== entreeCompte(b, ligne) ? [{ ligne, ecarts }] : [];
  });
}

/** An entry and everything that goes with it (§ 3.3): its daughters by `cause` and what replaces it, all the way down. */
export function descendance(journal: readonly Ligne[], id: string): Set<string> {
  const out = new Set([id]);
  for (const l of journal) {
    if (estLue(l) && ((l.entree.cause !== undefined && out.has(l.entree.cause)) || (l.entree.remplace !== undefined && out.has(l.entree.remplace)))) out.add(l.entree.id);
  }
  return out;
}

/** Whether an entry is a gesture someone may undo (§ 3.4): not an undo, a redo, nor the change of a shape. */
const estGeste = (e: Entree): boolean => !defait(e) && e.sorte !== MIGRER;

/**
 * Whether an entry may stop counting now, by its `annulable` (§ 3.4): `null`, or the refusal. The same rule holds for an
 * entry one undoes and for an entry one replaces.
 *
 * `dernier` and `repere` look at the later entries that count, gestures only, and leave out what goes with the target:
 * those of its episode, or all of them when it falls outside any episode.
 */
export function refusAnnulable(journal: readonly Ligne[], id: string): Refus | null {
  const c = compter(journal);
  const l = c.entrees.get(id);
  if (!l) return { code: 'entree_inconnue', raison: 'Cette entrée n\'est pas dans le journal.' };
  const { annulable, ou } = l.entree;
  const avec = descendance(journal, id);
  const jamais = [...avec].some((x) => c.entrees.get(x)!.entree.annulable === 'jamais' && !defait(c.entrees.get(x)!.entree) && entreeCompte(c, c.entrees.get(x)!));
  if (annulable === 'jamais' || jamais) return { code: 'non_annulable', raison: 'Ce geste ne s\'annule pas.' };
  if (annulable === 'toujours') return null;
  const apres = journal.filter(estLue).filter((x) => x.rang > l.rang && entreeCompte(c, x) && estGeste(x.entree) && !avec.has(x.entree.id)
    && (ou?.episode === undefined || x.entree.ou?.episode === ou.episode));
  if (annulable === 'dernier' && apres.length > 0) return { code: 'pas_le_dernier', raison: 'Un autre geste a été joué depuis : annulez-le d\'abord.' };
  if (annulable === 'repere' && apres.some((x) => x.entree.ou?.repere !== undefined)) {
    return { code: 'repere_passe', raison: 'L\'étape est passée : ce geste ne s\'annule plus seul.' };
  }
  return null;
}

/**
 * Whether what an undo would give back meets another entry played without it (§ 3.4): one that counts, writes the same
 * field, and was written while the entry given back did not count. Two settlements of one shot would then both live.
 *
 * Two entries that counted TOGETHER once may do so again: undoing two gestures then redoing them, in either order, is no
 * conflict. That is judged at the last undo, and, for an entry given back since, at the birth of the younger of the two.
 *
 * Resets are left out of it: a reset can itself be undone, and would then bring both back. So is a change of shape, which is
 * nobody's gesture: what lies under it is too old to be given back, and the documents say so.
 */
function ecritDepuis(journal: readonly Ligne[], undo: LigneLue, apres: Compte, rendues: readonly LigneLue[]): boolean {
  const revenus = rendues.filter((ligne) => entreeCompte(apres, ligne)).flatMap((ligne) => ligne.entree.ecarts.map((ecart) => ({ ligne, ecart })));
  if (revenus.length === 0) return false;
  const rendue = new Set(rendues.map((l) => l.entree.id));
  const comptes = new Map<number, Compte>();
  const juste = (rang: number): Compte => {
    const deja = comptes.get(rang) ?? compter(journal.filter((l) => l.rang < rang));
    comptes.set(rang, deja);
    return deja;
  };
  const ensemble = (x: LigneLue, y: LigneLue): boolean => {
    if (x.rang > undo.rang) return false;
    if (entreeCompte(juste(undo.rang), x)) return true;
    const [ancienne, jeune] = x.rang < y.rang ? [x, y] : [y, x];
    return entreeCompte(juste(jeune.rang), ancienne);
  };
  return journal.some((x) => estLue(x) && !rendue.has(x.entree.id) && x.entree.sorte !== MIGRER && entreeCompte(apres, x)
    && x.entree.ecarts.some((e) => revenus.some((r) => seChevauchent(e, r.ecart) && !ensemble(x, r.ligne))));
}

/**
 * Whether an undo may be undone now (§ 3.4): `null`, or the refusal, as `refusAnnulable` for an undo. It says nothing of an
 * entry too old to be folded again: only the documents know.
 */
export function refusRetablir(journal: readonly Ligne[], id: string): Refus | null {
  const c = compter(journal);
  const undo = c.entrees.get(id);
  if (!undo) return { code: 'entree_inconnue', raison: 'Cette entrée n\'est pas dans le journal.' };
  if (undo.entree.sorte !== ANNULER) return { code: 'cible_invalide', raison: 'On ne rétablit qu\'une annulation.' };
  if (!entreeCompte(c, undo)) return { code: 'deja_retablie', raison: 'Cette annulation est déjà défaite.' };
  const { cause: _cause, remplace: _remplace, ...reste } = undo.entree;
  const apres = suite(journal, {
    rang: journal.at(-1)!.rang + 1, public: null, pliee: true, entree: { ...reste, id: `${id}:retablir`, sorte: RETABLIR, cible: id, ecarts: [] },
  });
  const changees = bascules(journal, apres).map((b) => b.ligne).filter((l) => l.entree.id !== id);
  if (changees.length === 0) return { code: 'sans_effet', raison: 'Rien ne serait rétabli.' };
  if (ecritDepuis(journal, undo, compter(apres), changees.filter((l) => !entreeCompte(c, l)))) {
    return { code: 'ecrit_depuis', raison: 'Un autre geste a changé la même chose depuis : annulez-le d\'abord, ou corrigez à la main.' };
  }
  return null;
}

/**
 * The gesture the button « Annuler » aims at (§ 3.4): the last that counts, in the whole journal under a lease, of ONE
 * account online (`compte`). `null` when there is none. The button names it, and says so when it cannot be undone
 * (`refusAnnulable`): it never looks further back.
 *
 * What was written by one touch has one hour: from the last entry, one climbs to the mother written at that same hour. An
 * older mother (the shot a settlement follows from) is another gesture.
 */
export function dernierGeste(journal: readonly Ligne[], compte?: number): LigneLue | null {
  const c = compter(journal);
  for (let i = journal.length - 1; i >= 0; i--) {
    let l = journal[i]!;
    if (!estLue(l) || !entreeCompte(c, l) || !estGeste(l.entree) || (compte !== undefined && l.entree.acteur.compte !== compte)) continue;
    for (;;) {
      const mere: LigneLue | undefined = l.entree.cause === undefined ? undefined : c.entrees.get(l.entree.cause);
      if (!mere || mere.rang >= l.rang || mere.entree.le !== l.entree.le) return l;
      l = mere;
    }
  }
  return null;
}
