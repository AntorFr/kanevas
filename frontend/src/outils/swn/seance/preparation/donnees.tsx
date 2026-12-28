// What the forms of the preparation read of the catalogues, and how a line of a fight gets its key. Online only, like the
// preparation itself.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { appeler } from '../../../../api';
import type { LectureResolution } from '../../../../../../src/outils/swn/seance/profil';
import type { ArmeSaisie, Equipage, SourceCombat } from '../../../../../../src/outils/swn/seance/types-combat';
import { cleDepuis } from '../../../table/seance/preparer/composition';
import type { PropsFormulaireElement } from '../../../table/seance/modules';
import { accesCataloguesHttp } from '../catalogues/acces';
import { armesParCle, lectureDe, type ElementCombat, type ElementProfil } from '../catalogues/modele';

export type Preparation = PropsFormulaireElement['preparation'];

/** The two catalogues of the universe, without what it withdrew. */
export interface Catalogues { profils: ElementProfil[]; vaisseaux: ElementCombat[]; lecture: LectureResolution; armesDe: (cle: string) => Promise<{ cle: string; nom: string }[]> }
export type LectureCatalogues = Catalogues | 'lecture' | 'echec';

const Donnes = createContext<{ lus: LectureCatalogues; relire: () => void }>({ lus: 'lecture', relire: () => {} });
/** Hands catalogues already read: a test, a board. */
export const CataloguesDonnes = ({ lus, children }: { lus: LectureCatalogues; children: ReactNode }) => <Donnes.Provider value={{ lus, relire: () => {} }}>{children}</Donnes.Provider>;
export const useCatalogues = () => useContext(Donnes);

export async function lireCatalogues(univers: number): Promise<Catalogues> {
  const acces = accesCataloguesHttp(univers);
  const [profils, vaisseaux] = await Promise.all([acces.lister('profils'), acces.lister('vaisseaux_combat')]);
  const garder = <T extends { origine: string; masque: boolean }>(l: T[]): T[] => l.filter((e) => e.origine !== 'retire' && !e.masque);
  return {
    profils: garder(profils), vaisseaux: garder(vaisseaux), lecture: lectureDe(profils, []),
    // The weapons of a hull that follows a design: worked out by the server.
    armesDe: async (cle) => (await acces.lireCombat(cle))?.combat?.armes ?? [],
  };
}

/** Reads the catalogues for the form under it; ones already handed above serve as they are. */
export function CataloguesLus({ univers, children }: { univers: number; children: ReactNode }) {
  const donnes = useCatalogues();
  const deja = typeof donnes.lus === 'object';
  const [lus, setLus] = useState<LectureCatalogues>('lecture');
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    if (deja) return;
    let actif = true;
    setLus('lecture');
    lireCatalogues(univers).then((c) => { if (actif) setLus(c); }, () => { if (actif) setLus('echec'); });
    return () => { actif = false; };
  }, [univers, deja, essai]);
  return deja ? <>{children}</> : <Donnes.Provider value={{ lus, relire: () => setEssai((n) => n + 1) }}>{children}</Donnes.Provider>;
}

export async function lireCompetences(univers: number): Promise<{ cle: string; nom: string }[]> {
  const lu = await appeler<{ natures?: { competences?: { cle: string; nom: string }[] } }>('GET', `/api/univers/${univers}/outils/swn/personnages/catalogue`);
  return (lu.natures?.competences ?? []).map(({ cle, nom }) => ({ cle, nom })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}

/** The longest key a line is given: behind the key of its element and the prefix of its scenario, it names a participant. */
export const CLE_LIGNE_MAX = 20;
/**
 * The key of a new line, drawn from its name and never shown. It is given once: renaming the line keeps it, for what the
 * session already played, and the lines that name one another, hold on to it.
 */
export const cleDeLigne = (nom: string, lignes: readonly { cle: string }[], sinon: string, reservees: RegExp | null = null): string => {
  const prises = new Set(lignes.map((l) => l.cle));
  const nue = cleDepuis(nom, prises, CLE_LIGNE_MAX);
  return nue === '' || reservees?.test(nue) ? cleDepuis(`${sinon} ${lignes.length + 1}`, prises, CLE_LIGNE_MAX) : nue;
};

/** What a source of a ship is called, and what is said of it. `null`: named by the element, and found nowhere. */
export function nomDeSource(source: SourceCombat, lus: LectureCatalogues, p: Preparation): { nom: string | null; dit: string } {
  if ('participant' in source) return { nom: p.participants.find((x) => x.cle === source.participant)?.nom ?? null, dit: 'attendu dans la séance' };
  if ('libre' in source) return { nom: 'Vaisseau improvisé', dit: 'ses chiffres sont écrits dans cet élément' };
  return { nom: typeof lus === 'object' ? lus.vaisseaux.find((v) => v.cle === source.combat)?.nom ?? null : null, dit: 'du catalogue' };
}
/** The crew a source comes with; `null` while nobody knows (not read yet, or a ship of the session). */
export function equipageDeSource(source: SourceCombat, lus: LectureCatalogues): Equipage | null {
  if ('libre' in source) return source.libre.equipage;
  return 'combat' in source && typeof lus === 'object' ? lus.vaisseaux.find((v) => v.cle === source.combat)?.donnees?.equipage ?? null : null;
}
/** The weapons of a source, by name; `null` when they are not known. */
export function useArmes(source: SourceCombat): { cle: string; nom: string }[] | null {
  const { lus } = useCatalogues();
  const fiche = 'libre' in source ? source.libre : 'combat' in source && typeof lus === 'object' ? lus.vaisseaux.find((v) => v.cle === source.combat)?.donnees ?? null : null;
  const suit = fiche?.coque.source === 'conception' && 'combat' in source ? source.combat : null;
  const [lues, setLues] = useState<{ cle: string; nom: string }[] | null>(null);
  useEffect(() => {
    if (suit === null || typeof lus !== 'object') return;
    let actif = true;
    setLues(null);
    lus.armesDe(suit).then((l) => { if (actif) setLues(armesParCle(l)); }, () => {});
    return () => { actif = false; };
  }, [suit, lus]);
  return fiche?.coque.source === 'saisie' ? armesParCle(fiche.coque.armes as ArmeSaisie[]) : lues;
}
