import { createContext, useCallback, useContext, useRef, useState } from 'react';

import type { ScenarioSeance } from '../../../../../../src/outils/table/seance/paquet';
import type { SeanceLue } from '../../../../../../src/outils/table/seance/portes';
import { useToasts } from '../../../../ui';
import type { Aventure, Entourage, JournalAnnexe } from '../donnees/entourage';
import { estErreurAcces, type AccesPreparation, type PreparationJouee } from '../donnees/port';
import { direErreur } from './textes';

/** What the page of a session was last read as. */
export interface Lecture {
  seance: SeanceLue;
  scenarios: ScenarioSeance[];
  preparation: PreparationJouee;
  /** The keys of the elements the session carries itself, over those of its scenarios. */
  propres: ReadonlySet<string>;
  /** The adventures of the universe, for their titles and for the choice of a scenario; empty when they could not be read. */
  aventures: Aventure[];
  /** What a device played apart from this session. */
  aPart: JournalAnnexe[];
}

/** What every part of the page of a session shares. */
export interface PageSeance {
  univers: number;
  acces: AccesPreparation;
  entourage: Entourage;
  lecture: Lecture;
  /** The composition is closed for now: the session is played on a device. */
  emportee: boolean;
  /** Reads everything again; the new reading. */
  relire(): Promise<Lecture>;
  /** Replaces what is missing by what was just checked. */
  poserManques(manques: PreparationJouee['manques']): void;
  /** Changes the address of the page: the tab, the element opened. Asks first when a draft would be lost; `alors` runs once it is done. */
  aller(requete: Record<string, string>, alors?: () => void): void;
  /** Says whether a draft would be lost by leaving. */
  noterBrouillon(brouillon: boolean): void;
  /** The source of each participant this page wrote, by key: the preparation does not say it (`sourceDe`). */
  sources: Map<string, string>;
}
const Contexte = createContext<PageSeance | null>(null);
export const FournisseurPage = Contexte.Provider;
export function usePage(): PageSeance {
  const page = useContext(Contexte);
  if (!page) throw new Error('usePage: outside the page of a session');
  return page;
}

/** The name of a scenario for a reader: the title of its sheet, else its key. */
export const titreScenario = (l: Lecture, fiche: string | null): string =>
  fiche === null ? 'Scénario disparu' : l.aventures.find((a) => a.cle === fiche)?.titre ?? fiche;

/** One writing gesture at a time: in flight, its failure in words, and what follows it. */
export function useGeste(): { enCours: boolean; erreur: string | null; oublier(): void; faire(ecrire: () => Promise<void>, dit?: string, apresPerime?: () => Promise<unknown>): Promise<boolean> } {
  const { toast } = useToasts();
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const occupe = useRef(false);
  const faire = useCallback(async (ecrire: () => Promise<void>, dit?: string, apresPerime?: () => Promise<unknown>): Promise<boolean> => {
    if (occupe.current) return false;
    occupe.current = true;
    setEnCours(true);
    setErreur(null);
    try {
      await ecrire();
      if (dit) toast(dit);
      return true;
    } catch (e) {
      setErreur(direErreur(e));
      // What was read is out of date: it is read again under the message, which says so.
      if (estErreurAcces(e) && (e.code === 'seance_perimee' || e.code === 'seance_emportee' || e.code === 'introuvable')) await apresPerime?.().catch(() => {});
      return false;
    } finally {
      occupe.current = false;
      setEnCours(false);
    }
  }, [toast]);
  return { enCours, erreur, oublier: useCallback(() => setErreur(null), []), faire };
}
