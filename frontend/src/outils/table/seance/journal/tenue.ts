// The store of the journal of one open session: every line, read by pages then by what follows, and what was just done.
// One per access, whatever the number of screens that show it (the panel, the column, a fight). No React in it: it is tried alone.
import type { CommandeEnvoyee } from '../../../../../../src/outils/table/seance/contrat';
import { dernierGeste, refusAnnulable } from '../../../../../../src/outils/table/seance/compter';
import type { AccesSeance, Changement, ResultatCommandes } from '../donnees/port';
import { direEchec } from './echecs';
import { JOURNAL_VIDE, SORTE_ANNULER, SORTE_RETABLIR, aRetablir, allonger, estDite, ligneDe, type Journal, type LigneDite, type Visee } from './lecture';

/** How long what was just done stays offered, in seconds. The journal keeps the way back afterwards. */
export const SECONDES_BANDEAU = 6;

/**
 * What the banner says. `fait`: a gesture was played (or given back), its key undoes it. `annule`: it was undone, its key gives
 * it back. `echec`: nothing was written, and why. `ligne`: the entry it speaks of, for its dice.
 */
export type Bandeau =
  | { genre: 'fait'; visee: Visee; phrase: string; ligne: LigneDite }
  | { genre: 'annule'; visee: Visee; phrase: string; ligne: LigneDite }
  | { genre: 'echec'; phrase: string };

export interface JournalTenu {
  journal: Journal;
  /** A first reading answered. */
  pret: boolean;
  /** The last reading failed: what is shown may be late. */
  enRetard: boolean;
  bandeau: Bandeau | null;
  /** A gesture asked from here is on its way: its keys wait. */
  occupe: boolean;
}

export interface TenueJournal {
  lire(): JournalTenu;
  /** Reads and follows while someone listens. Returns the function that stops. */
  abonner(surChangement: () => void): () => void;
  /** Plays commands; the failure is said in the banner. Whether they were written. */
  jouer(commandes: readonly CommandeEnvoyee[]): Promise<boolean>;
  annuler(id: string): Promise<boolean>;
  retablir(id: string): Promise<boolean>;
  fermerBandeau(): void;
}

/** Calls `f` once after `ms`; returns what cancels it. */
export type Minuteur = (f: () => void, ms: number) => () => void;
const minuteurReel: Minuteur = (f, ms) => { const t = setTimeout(f, ms); return () => clearTimeout(t); };

const VIDE: JournalTenu = { journal: JOURNAL_VIDE, pret: false, enRetard: false, bandeau: null, occupe: false };

/** What the lines after rank `avant` call for: the way back from the last gesture, or from its undo. `null` when there is none. */
export function bandeauDe(j: Journal, avant: number): Bandeau | null {
  const l = j.lignes.at(-1);
  if (!l || l.rang <= avant || !estDite(l) || l.entree.acteur.role !== 'mj') return null;
  if (l.entree.sorte === SORTE_ANNULER) {
    const defait = l.entree.cible === undefined ? undefined : ligneDe(j, l.entree.cible);
    return l.compte ? { genre: 'annule', visee: aRetablir(j, l.entree.id), phrase: defait ? `Annulé : ${defait.phrase}` : l.phrase, ligne: l } : null;
  }
  // Given back: what may be undone again is the gesture, not the « Rétabli ».
  const undo = l.entree.sorte === SORTE_RETABLIR && l.entree.cible !== undefined ? ligneDe(j, l.entree.cible) : undefined;
  const id = undo ? undo.entree.cible : dernierGeste(j.noyau)?.entree.id;
  const vise = id === undefined ? undefined : ligneDe(j, id);
  if (!vise || (!undo && vise.rang <= avant) || refusAnnulable(j.noyau, vise.entree.id) !== null) return null;
  return { genre: 'fait', visee: { id: vise.entree.id, phrase: vise.phrase, raison: null }, phrase: undo ? `Rétabli : ${vise.phrase}` : vise.phrase, ligne: vise };
}

export function tenirJournal(acces: AccesSeance, minuteur: Minuteur = minuteurReel): TenueJournal {
  let tenu = VIDE;
  let arreter: (() => void) | null = null;
  let arreterMinuteur: (() => void) | null = null;
  // Grows each time the store starts or stops following: the answer of an older turn is dropped.
  let tour = 0;
  let enLecture = false;
  let aRelire: 'suite' | 'tout' | null = null;
  // The first reading of a turn is not something that was just done.
  let reprise = true;
  const abonnes = new Set<() => void>();
  const poser = (de: Partial<JournalTenu>): void => { tenu = { ...tenu, ...de }; for (const f of [...abonnes]) f(); };

  function poserBandeau(bandeau: Bandeau | null): Partial<JournalTenu> {
    arreterMinuteur?.();
    arreterMinuteur = bandeau === null ? null : minuteur(() => { arreterMinuteur = null; if (tenu.bandeau === bandeau) poser({ bandeau: null }); }, SECONDES_BANDEAU * 1000);
    return { bandeau };
  }

  async function lireSuite(t: number, depuis: Journal): Promise<Journal | null> {
    let apres: number | null = depuis.lignes.at(-1)?.rang ?? 0;
    const neuves: Journal['lignes'][number][] = [];
    while (apres !== null) {
      const page = await acces.lireJournal(apres === 0 ? {} : { apres });
      if (t !== tour) return null;
      neuves.push(...page.lignes);
      apres = page.suite;
    }
    return allonger(depuis, neuves);
  }

  async function relire(quoi: 'suite' | 'tout'): Promise<void> {
    if (aRelire !== 'tout') aRelire = quoi;
    if (enLecture) return;
    enLecture = true;
    const t = tour;
    try {
      while (aRelire !== null && t === tour) {
        const tout: boolean = aRelire === 'tout';
        aRelire = null;
        const avant = tenu.journal.lignes.at(-1)?.rang ?? 0;
        try {
          const journal = await lireSuite(t, tout ? JOURNAL_VIDE : tenu.journal);
          if (journal === null) return;
          const b = reprise || journal === tenu.journal ? null : bandeauDe(journal, avant);
          reprise = false;
          poser({ journal, pret: true, enRetard: false, ...(b ? poserBandeau(b) : {}) });
        } catch {
          if (t !== tour) return;
          poser({ enRetard: true });
        }
      }
    } finally { if (t === tour) enLecture = false; }
  }

  const surChangement = (c: Changement): void => {
    // A session whose header or lease changed may have changed journal: a lease broken sends what a device played to a branch.
    if (c.seance) void relire('tout');
    // A free roll writes a line and touches no state: a signal that names nothing at all is about the journal.
    else if (Object.keys(c.versions).length > 0 || !c.preparation) void relire('suite');
  };

  async function jouer(commandes: readonly CommandeEnvoyee[]): Promise<boolean> {
    if (tenu.occupe) return false;
    poser({ occupe: true });
    let ecrit: ResultatCommandes | null = null;
    let raison = '';
    try { ecrit = await acces.commander(commandes); } catch (e) { raison = direEchec(e); }
    poser({ occupe: false, ...(ecrit ? {} : poserBandeau({ genre: 'echec', phrase: raison })) });
    // The access signals its own writes; reading again costs one empty page when it already did.
    if (ecrit && arreter) await relire('suite');
    return ecrit !== null;
  }
  const viser = (sorte: string) => (id: string) => jouer([{ sorte, forme: 1, donnees: { cible: id } }]);

  return {
    lire: () => tenu,
    abonner(f) {
      const abonne = (): void => f();
      abonnes.add(abonne);
      if (!arreter) {
        tour += 1;
        enLecture = false;
        reprise = true;
        arreter = acces.suivre(surChangement);
        void relire('tout');
      }
      return () => {
        abonnes.delete(abonne);
        if (abonnes.size > 0 || !arreter) return;
        arreter();
        arreter = null;
        tour += 1;
        arreterMinuteur?.();
        arreterMinuteur = null;
        tenu = { ...tenu, bandeau: null };
      };
    },
    jouer,
    annuler: viser(SORTE_ANNULER),
    retablir: viser(SORTE_RETABLIR),
    fermerBandeau: () => poser(poserBandeau(null)),
  };
}

const tenues = new WeakMap<AccesSeance, TenueJournal>();
/** The store of the journal of this access: the same for every screen that asks. */
export function journalDe(acces: AccesSeance): TenueJournal {
  let t = tenues.get(acces);
  if (!t) { t = tenirJournal(acces); tenues.set(acces, t); }
  return t;
}
