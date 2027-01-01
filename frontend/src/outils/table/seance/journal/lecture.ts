// The journal of a session as the screens show it (session model § 3.4, § 3.8): pure functions on the lines the access gives.
// What counts, what may be undone and what may be given back are the core's own answers (`compter.ts`): nothing is decided here.
import {
  compter, dernierGeste, descendance, entreeCompte, estLue, pourquoi, refusAnnulable, refusRetablir, type Ligne,
} from '../../../../../../src/outils/table/seance/compter';
import { jetComplet } from '../../../../../../src/outils/table/seance/dire';
import { MODULE_SOCLE, type Entree, type Jet } from '../../../../../../src/outils/table/seance/entree';
import type { LigneJournal } from '../../../../../../src/outils/table/seance/portes';

/** A line whose entry reads. */
export type LigneDite = Extract<LigneJournal, { compte: boolean }>;
export const estDite = (l: LigneJournal): l is LigneDite => !('illisible' in l);

export const SORTE_ANNULER = `${MODULE_SOCLE}:annuler`;
export const SORTE_RETABLIR = `${MODULE_SOCLE}:retablir`;

/** The whole journal, twice: as it is worded, and as the core counts it. The two arrays go line by line. */
export interface Journal { lignes: readonly LigneJournal[]; noyau: readonly Ligne[] }
export const JOURNAL_VIDE: Journal = { lignes: [], noyau: [] };

const enNoyau = (l: LigneJournal): Ligne => (estDite(l) ? { rang: l.rang, entree: l.entree, public: null, pliee: l.refus === null } : { rang: l.rang, illisible: true });

/**
 * The journal with the lines that follow it. An undo changes what EARLIER lines say of themselves: they are counted again
 * here, so that a gesture asks the access for its own lines and not for the whole evening. A line that did not change is the
 * same object.
 */
export function allonger(avant: Journal, suite: readonly LigneJournal[]): Journal {
  const dernier = avant.lignes.at(-1)?.rang ?? 0;
  const neuves = suite.filter((l) => l.rang > dernier);
  if (neuves.length === 0) return avant;
  const noyau = [...avant.noyau, ...neuves.map(enNoyau)];
  const compte = compter(noyau);
  const lignes = [...avant.lignes, ...neuves].map((l, i) => {
    const n = noyau[i]!;
    if (!estDite(l) || !estLue(n)) return l;
    const motif = pourquoi(compte, n);
    const compteEncore = entreeCompte(compte, n) && motif === null;
    return compteEncore === l.compte && motif === l.pourquoi ? l : { ...l, compte: compteEncore, pourquoi: motif };
  });
  return { lignes, noyau };
}

/** The line of an entry, by its id. */
export const ligneDe = (j: Journal, id: string): LigneDite | undefined => j.lignes.find((l): l is LigneDite => estDite(l) && l.entree.id === id);

// ───────────────────────────────────────────────────────────── undo, and give back

/** What a key « Annuler » or « Rétablir » is about: the entry, what it says, and why it cannot be done (`null`: it can). */
export interface Visee { id: string; phrase: string; raison: string | null }

/** Why the one key « Annuler » does not choose for the GM: online, several people wrote and the access does not say who reads. */
export const RAISON_PLUSIEURS = 'Plusieurs personnes ont joué : annulez depuis la ligne du journal.';
export const RAISON_RIEN = 'Rien à annuler.';

/**
 * The gesture the one key « Annuler » aims at (§ 3.4): the last that counts, NAMED, with the reason when it cannot be undone.
 * It never looks further back.
 *
 * Online it is the last one of ONE account (`compte`). The access does not say which account reads yet: without it, and as
 * soon as two accounts have a gesture that counts, the key aims at nothing and says so rather than take back someone else's.
 */
export function aAnnuler(j: Journal, { enLigne = false, compte }: { enLigne?: boolean; compte?: number } = {}): Visee | { id: null; phrase: null; raison: string } {
  if (enLigne && compte === undefined) {
    const c = compter(j.noyau);
    const comptes = new Set(j.noyau.flatMap((l) => (estLue(l) && entreeCompte(c, l) && typeof l.entree.acteur.compte === 'number' ? [l.entree.acteur.compte] : [])));
    if (comptes.size > 1) return { id: null, phrase: null, raison: RAISON_PLUSIEURS };
  }
  const l = dernierGeste(j.noyau, enLigne ? compte : undefined);
  if (!l) return { id: null, phrase: null, raison: RAISON_RIEN };
  return { id: l.entree.id, phrase: ligneDe(j, l.entree.id)?.phrase ?? l.entree.sorte, raison: refusAnnulable(j.noyau, l.entree.id)?.raison ?? null };
}

/** What an undo says it would give back when it is undone, and why it cannot be. */
export const aRetablir = (j: Journal, id: string): Visee => ({ id, phrase: ligneDe(j, id)?.phrase ?? '', raison: refusRetablir(j.noyau, id)?.raison ?? null });

/** What the menu of a line says before the line is taken back: what goes with it. */
function retourDit(j: Journal, id: string): string {
  const autres = descendance(j.noyau, id).size - 1;
  return autres === 0 ? 'La ligne reste au journal, barrée.' : `Annule aussi ${autres === 1 ? 'la ligne qui en découle' : `les ${autres} lignes qui en découlent`}.`;
}

// ───────────────────────────────────────────────────────────── the lines, by section

/** One line, ready for `JournalSeance`: words only. `retablir`: the line is an undo that can be undone. */
export interface LigneMontree {
  cle: string;
  titre: string;
  detail?: string;
  /** It no longer counts, and why. It stays in the journal, struck out. */
  annulee?: string;
  /** It can be taken back alone: what that does. */
  retour?: string;
  retablir?: boolean;
  /** What it was made of, for a caller that adds to it (the actor of a fight, what is still to settle). */
  ligne: LigneJournal;
}
export interface SectionJournal { titre: string; entrees: LigneMontree[] }

const MOTIFS = { annulee: 'Annulée', remplacee: 'Remplacée', remise: 'Remise à zéro' } as const;
function pourquoiDit(l: LigneDite): string | undefined {
  if (l.compte) return undefined;
  if (l.refus !== null) return `Jamais comptée : ${l.refus}`;
  if (l.pourquoi === 'annulee' && l.entree.sorte === SORTE_ANNULER) return 'Rétablie';
  return l.pourquoi === null ? 'Ne compte plus' : MOTIFS[l.pourquoi];
}

const signe = (n: number): string => (n === 0 ? '' : n > 0 ? ` + ${n}` : ` − ${-n}`);
/** The dice of a roll as they fell: « 2d6+1 : 4, 5 + 1 ». A die rolled and not kept is in brackets. */
export function desDits(jet: Jet): string | undefined {
  if (!jet.des?.length) return undefined;
  return `${jet.formule ? `${jet.formule} : ` : ''}${jet.des.map((d) => (d.garde ? d.valeur : `(${d.valeur})`)).join(', ')}${signe(jet.bonus ?? 0)}`;
}

/** The lines shown at once: the journal of an evening may have thousands, and what can be undone is worked out for these only. */
export const LIGNES_MONTREES = 100;

/**
 * The journal by sections, the latest first, and the latest line first in each. A section is what followed without leaving
 * one place: `lieu` gives its title (the scene by default); a place left then found again makes another section.
 * `reste`: how many older lines are not shown.
 */
export function sections(j: Journal, { lieu, combien = LIGNES_MONTREES }: { lieu: (l: LigneDite) => string; combien?: number }): { sections: SectionJournal[]; reste: number } {
  const debut = Math.max(0, j.lignes.length - combien);
  const suites: SectionJournal[] = [];
  for (const l of j.lignes.slice(debut)) {
    const titre = estDite(l) ? lieu(l) : (suites.at(-1)?.titre ?? 'Journal');
    if (suites.at(-1)?.titre !== titre) suites.push({ titre, entrees: [] });
    suites.at(-1)!.entrees.unshift(montrer(j, l));
  }
  // A title names a section on the screen: the second time in one place says so.
  const vues = new Map<string, number>();
  for (const s of suites) {
    const n = (vues.get(s.titre) ?? 0) + 1;
    vues.set(s.titre, n);
    if (n > 1) s.titre = `${s.titre}, suite${n > 2 ? ` ${n - 1}` : ''}`;
  }
  return { sections: suites.reverse(), reste: debut };
}

function montrer(j: Journal, l: LigneJournal): LigneMontree {
  if (!estDite(l)) return { cle: `rang-${l.rang}`, titre: 'Ligne illisible', detail: l.refus || undefined, annulee: 'Jamais comptée', ligne: l };
  const { id, sorte } = l.entree;
  const detail = (l.entree.jets ?? []).map(desDits).filter((t) => t !== undefined).join(' · ') || undefined;
  const annulee = pourquoiDit(l);
  const base: LigneMontree = { cle: id, titre: l.phrase, detail, annulee, ligne: l };
  if (annulee !== undefined) return base;
  if (sorte === SORTE_ANNULER) return refusRetablir(j.noyau, id) === null ? { ...base, retablir: true } : base;
  if (sorte === SORTE_RETABLIR || refusAnnulable(j.noyau, id) !== null) return base;
  return { ...base, retour: retourDit(j, id) };
}

/** Where a line falls when nothing else is said: its evening, then its scene, by the title `titres` gives its key. */
export function lieuDeScene(titres: Readonly<Record<string, string>>): (l: LigneDite) => string {
  return ({ entree: { ou } }) => {
    const scene = ou?.scene === undefined ? null : (Object.hasOwn(titres, ou.scene) ? titres[ou.scene]! : ou.scene);
    const soiree = ou?.soiree === undefined ? null : `Soirée ${ou.soiree}`;
    return [soiree, scene].filter((s) => s !== null).join(' · ') || 'Hors soirée';
  };
}

// ───────────────────────────────────────────────────────────── the rolls

/** A roll that counts, as it stands once what was added to it is in. */
export interface JetDuJournal { cle: string; nom: string; jet: Jet; attendu: boolean }

const texte = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);
/**
 * An entry that completes a roll. The thread completes those of the notes; a module that rolls its own dice completes them by a
 * command of the same name, which says which roll by the name that roll drew.
 */
export const estComplement = (sorte: string): boolean => sorte.endsWith(':jet_completer');

/**
 * Who rolled, and what for: « Teo Brandt, Réparation »; the dice alone for a free roll of the GM. A roll of another module has
 * no label of its own: it is named by the sentence of its line, when its module says one.
 */
function nomDuJet(l: LigneDite, jet: Jet): string {
  const { sorte, acteur, dit } = l.entree;
  const cle = jet.sujet ?? acteur.pour;
  const qui = cle !== undefined && Object.hasOwn(l.noms, cle) ? l.noms[cle]! : null;
  const libelle = texte(dit?.donnees.libelle);
  if (libelle === null && !sorte.startsWith('table/fil:') && l.phrase !== sorte) return l.phrase.replace(/\.$/, '');
  const quoi = libelle ?? jet.formule ?? 'Jet à la table';
  return qui === null ? quoi : `${qui}, ${quoi}`;
}

/** The sentence of a roll says its first total: once something was added, that total leaves the name, beside which stands the whole one. */
const nomComplete = (nom: string, premier: Jet, jet: Jet): string =>
  (jet.total !== premier.total && typeof premier.total === 'number' && nom.endsWith(`, ${premier.total}`) ? nom.slice(0, -`, ${premier.total}`.length) : nom);

/** The rolls of the journal that count, the latest first: an undone one is no longer one of them (its line stays, struck out). */
export function derniersJets(j: Journal, combien = 5): JetDuJournal[] {
  const out: JetDuJournal[] = [];
  const suites: LigneDite[] = [];
  for (let i = j.lignes.length - 1; i >= 0 && out.length < combien; i--) {
    const l = j.lignes[i]!;
    if (!estDite(l) || !l.compte || !l.entree.jets?.length) continue;
    if (estComplement(l.entree.sorte)) { suites.unshift(l); continue; }
    out.push(...jetsDe(l, suites));
  }
  return out.slice(0, combien);
}

/** The rolls of one entry, with what the later lines `suites` added to them. */
export function jetsDe(l: LigneDite, suites: readonly LigneDite[] = []): JetDuJournal[] {
  const cles: readonly string[] = l.entree.cles ?? [];
  const ajoute = (e: Entree): boolean => e.cause === l.entree.id || (typeof e.donnees.jet === 'string' && cles.includes(e.donnees.jet));
  return (l.entree.jets ?? []).map((premier, n) => {
    const jet = n === 0 ? jetComplet(premier, suites.filter((s) => ajoute(s.entree)).flatMap((s) => s.entree.jets ?? [])) : premier;
    return { cle: `${l.entree.id}-${n}`, nom: nomComplete(nomDuJet(l, jet), premier, jet), jet, attendu: typeof jet.total !== 'number' };
  });
}

/**
 * The roll an entry speaks of, whole: its own first roll, or the one it COMPLETES (« Jet complété » alone would not say who
 * rolled, nor what for), with everything added to it so far. `null`: it speaks of no roll.
 */
export function jetDeLEntree(j: Journal, l: LigneDite): JetDuJournal | null {
  const { cause, donnees, sorte } = l.entree;
  const mere = !estComplement(sorte) ? l : j.lignes.find((x): x is LigneDite => estDite(x) && !estComplement(x.entree.sorte) && !!x.entree.jets?.length
    && (x.entree.id === cause || (typeof donnees.jet === 'string' && (x.entree.cles ?? []).includes(donnees.jet))));
  if (!mere) return null;
  return jetsDe(mere, j.lignes.filter((x): x is LigneDite => estDite(x) && x.compte && estComplement(x.entree.sorte)))[0] ?? null;
}
