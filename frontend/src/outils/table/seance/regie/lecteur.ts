// The sound of the session as it comes out of THIS device: the one place that orders the output (`SortieSon`). It brings the
// output to what the session asks each time that changes, plays once the one-shot sounds of the gestures sent from here, and
// remembers what the device could not play. No React in it: it is tried alone, on a recorded output.
//
// One per access (`lecteurDe`), whatever the number of parts that read it (the column, the panels of the sounds and of the volume).
import type { SonDemande } from '../../../../../../src/outils/table/seance/types-fil';
import { sortieDeLAcces } from '../donnees/sortie-son';
import type { AccesSeance, RefusSon, SonADemarrer, SortieSon } from '../donnees/port';
import { FONDU_S, accorder, type OrdreSortie, type SonConnu } from './sons-regles';

/** What the device could not do with the sound asked. */
export interface EtatLecteur {
  /** The sounds asked whose bytes are missing here or do not decode, by key. Forgotten when the session stops asking for them. */
  refuses: Readonly<Record<string, RefusSon>>;
  /** The sounds asked that no scene of the preparation lists. */
  inconnus: readonly string[];
}

export interface LecteurSon {
  sortie: SortieSon;
  /** Brings the output to what the session asks. The last call wins: orders are sent one after the other, never two series at once. */
  accorder(demande: SonDemande, connus: ReadonlyMap<string, SonConnu>): void;
  /** Plays one-shot sounds, once. */
  jouer(sons: readonly SonADemarrer[]): void;
  /** Stops the one-shot sounds still playing: the session was closed. */
  taireBruitages(): void;
  /** Resolves when everything asked so far was ordered: for a test, and for nothing else. */
  repos(): Promise<void>;
  lire(): EtatLecteur;
  abonner(surChangement: () => void): () => void;
  /**
   * The game screen leaves: what was asked is forgotten, and an output that does not outlive the screen is cut at once. The
   * player stays usable: the next `accorder` orders again (the screen may come back on the same access).
   */
  fermer(): void;
}

const refusDe = (e: unknown): RefusSon | null => {
  const m = (e as { message?: unknown } | null)?.message;
  return m === 'media_absent' || m === 'son_illisible' ? m : null;
};
const RIEN: EtatLecteur = { refuses: {}, inconnus: [] };

export function tenirLecteur({ sortie, survit, pret }: { sortie: SortieSon; survit: boolean; pret: Promise<void> }): LecteurSon {
  let etat = RIEN;
  let voulu: { demande: SonDemande; connus: ReadonlyMap<string, SonConnu> } | null = null;
  let file: Promise<void> = pret.catch(() => {});
  const abonnes = new Set<() => void>();
  const poser = (e: EtatLecteur): void => {
    if (JSON.stringify(e) === JSON.stringify(etat)) return;
    etat = e;
    for (const f of [...abonnes]) f();
  };
  const refuser = (cle: string, refus: RefusSon): void => poser({ ...etat, refuses: { ...etat.refuses, [cle]: refus } });

  async function executer(o: OrdreSortie): Promise<void> {
    try {
      if (o.ordre === 'demarrer') await sortie.demarrer(o.son);
      else if (o.ordre === 'arreter') await sortie.arreter(o.id, o.fonduS);
      else await sortie.reglerGain(o.id, o.gainDb, o.fonduS);
    } catch (e) {
      const refus = refusDe(e);
      // Any other failure is the output's own (a lost answer of the app): the next change of the session orders again.
      if (o.ordre === 'demarrer' && refus) refuser(o.son.id, refus);
    }
  }

  /** One series: from what the output holds NOW to what is asked NOW. */
  async function serie(): Promise<void> {
    if (!voulu) return;
    const { demande, connus } = voulu;
    const demandes = new Set([demande.musique?.son, ...Object.keys(demande.fonds)]);
    const refuses = Object.fromEntries(Object.entries(etat.refuses).filter(([cle]) => demandes.has(cle)));
    const { ordres, inconnus } = accorder(demande, connus, sortie.etat().sons, new Set(Object.keys(refuses)));
    poser({ refuses, inconnus });
    for (const o of ordres) {
      // The screen left, or the session asks for something else: the next series starts from what the output then holds.
      if (voulu?.demande !== demande) return;
      await executer(o);
    }
  }
  const apres = (f: () => Promise<void>): void => { file = file.then(f, f); };

  return {
    sortie,
    accorder(demande, connus) {
      voulu = { demande, connus };
      apres(serie);
    },
    jouer(sons) {
      for (const son of sons) apres(() => executer({ ordre: 'demarrer', son }));
    },
    taireBruitages: () => apres(() => sortie.toutCouper(FONDU_S, ['bruitage']).catch(() => {})),
    repos: () => file,
    lire: () => etat,
    abonner(surChangement) {
      const abonne = (): void => surChangement();
      abonnes.add(abonne);
      return () => void abonnes.delete(abonne);
    },
    fermer() {
      voulu = null;
      if (!survit) apres(() => sortie.toutCouper(0).catch(() => {}));
    },
  };
}

const lecteurs = new WeakMap<AccesSeance, LecteurSon>();
/** The player of this access, the same for every part that asks; made at the first call, on the output of the page. */
export function lecteurDe(acces: AccesSeance): LecteurSon {
  let lecteur = lecteurs.get(acces);
  if (!lecteur) lecteurs.set(acces, (lecteur = tenirLecteur(sortieDeLAcces(acces))));
  return lecteur;
}
