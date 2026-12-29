// What every panel of this folder reads, read ONCE: the thread, the preparation, the documents of the entities, and what
// computes the sheet of a character. The part « Personnages » and the panels of the three modules lay it; a test hands its own.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { ContextePj, EtatPj } from '../../../../../../src/outils/swn/seance/pj';
import { useEtats, useSeance } from '../../../table/seance/donnees/contexte';
import { lirePartOutil } from '../../../table/seance/donnees/part-outil';
import type { AccesSeance } from '../../../table/seance/donnees/port';
import { PJ, type Monde } from './lecture';

/** Where the reading of the catalogue stands. `absent`: it could not be read, and the sheets show what the state alone says. */
export type LectureCatalogue = 'lecture' | 'pret' | 'absent';
export interface MondeLu extends Monde {
  catalogue: LectureCatalogue;
  /** The documents of the entities were read at least once. */
  pret: boolean;
}

const lus = new WeakMap<AccesSeance, Promise<ContextePj>>();
/** The catalogue of the characters, asked once per access; a failure is asked again at the next mount. */
export function lireContexte(acces: AccesSeance, univers: number, seance: string): Promise<ContextePj> {
  let lecture = lus.get(acces);
  if (!lecture) {
    lecture = lirePartOutil({ univers, seance, outil: 'swn/seance', chemin: 'swn/personnages/catalogue' }).then(({ source, part }) => {
      const personnages = source === 'paquet' ? (part as Partial<ContextePj>).personnages : { catalogue: part as ContextePj['personnages']['catalogue'], reglages: {} };
      if (!personnages?.catalogue?.natures) throw new Error('No catalogue of characters.');
      return { personnages };
    });
    lus.set(acces, lecture);
    lecture.catch(() => { lus.delete(acces); });
  }
  return lecture;
}

const ContexteDonne = createContext<ContextePj | null>(null);
/** Hands the catalogue already read: a board, a test. */
export const FournisseurCatalogue = ({ ctx, children }: { ctx: ContextePj; children: ReactNode }) => <ContexteDonne.Provider value={ctx}>{children}</ContexteDonne.Provider>;

function useCataloguePj(): { ctx: ContextePj | null; catalogue: LectureCatalogue } {
  const donne = useContext(ContexteDonne);
  const { acces, seance } = useSeance();
  const [lu, setLu] = useState<{ ctx: ContextePj | null; catalogue: LectureCatalogue }>({ ctx: null, catalogue: 'lecture' });
  const { univers, entete: { cle } } = seance;
  useEffect(() => {
    if (donne) return;
    let vivant = true;
    lireContexte(acces, univers, cle).then((ctx) => { if (vivant) setLu({ ctx, catalogue: 'pret' }); }, () => { if (vivant) setLu({ ctx: null, catalogue: 'absent' }); });
    return () => { vivant = false; };
  }, [acces, univers, cle, donne]);
  return donne ? { ctx: donne, catalogue: 'pret' } : lu;
}

const ContexteMonde = createContext<MondeLu | null>(null);
/** Hands a world already read. */
export const FournisseurMonde = ({ monde, children }: { monde: MondeLu; children: ReactNode }) => <ContexteMonde.Provider value={monde}>{children}</ContexteMonde.Provider>;

/** Reads the world of the open session for what is under it; one that is already laid above serves as it is. */
export function MondeDeLaSeance({ children }: { children: ReactNode }) {
  return useContext(ContexteMonde) ? <>{children}</> : <Lecteur>{children}</Lecteur>;
}
function Lecteur({ children }: { children: ReactNode }) {
  const { fil, preparation } = useSeance();
  const { etats, pret } = useEtats();
  const { ctx, catalogue } = useCataloguePj();
  const monde = useMemo<MondeLu>(() => ({ fil: fil.etat, preparation, etats, pret, ctx: avecReglages(ctx, etats), catalogue }), [fil, preparation, etats, pret, ctx, catalogue]);
  return <FournisseurMonde monde={monde}>{children}</FournisseurMonde>;
}
/** The site serves the catalogue without the version of the settings: the start of each character names it. */
export function avecReglages(ctx: ContextePj | null, etats: Monde['etats']): ContextePj | null {
  if (!ctx || ctx.personnages.reglages.version !== undefined) return ctx;
  const pj = Object.values(etats).find((e) => e.module === PJ)?.etat as EtatPj | undefined;
  return pj ? { personnages: { ...ctx.personnages, reglages: { ...ctx.personnages.reglages, version: pj.source.reglages } } } : ctx;
}

export function useMonde(): MondeLu {
  const monde = useContext(ContexteMonde);
  if (!monde) throw new Error('useMonde: outside MondeDeLaSeance.');
  return monde;
}
/** The address of a medium of the preparation. */
export function useMedia(): (ref: string | null) => string | null {
  const { acces } = useSeance();
  return (ref) => (ref === null ? null : acces.adresseMedia(ref));
}
