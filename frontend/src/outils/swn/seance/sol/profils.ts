// The profiles of NPC this session may call: what the GM adds from, and the names of those who wait. Read once per access.
import { useEffect, useState } from 'react';

import { useSeance } from '../../../table/seance/donnees/contexte';
import { lirePartOutil, type PartLue } from '../../../table/seance/donnees/part-outil';
import type { AccesSeance } from '../../../table/seance/donnees/port';
import type { Profils } from './lecture';

/** Enough pages of the catalogue for any campaign; past it the list is cut, never endless. */
const PAGES_MAX = 20;
type LigneCatalogue = { cle: string; nom: string; resume?: string | null; origine?: string; masque?: boolean };

/** The profiles of an answer, whichever side it comes from, and the next page when the site has one. */
export function profilsLus({ source, part }: PartLue): { profils: Profils; suivant: string | null } {
  if (source === 'paquet') {
    const p = (part as { profils?: Record<string, { nom: string }> } | null)?.profils ?? {};
    return { profils: Object.fromEntries(Object.entries(p).map(([cle, x]) => [cle, { nom: x.nom }])), suivant: null };
  }
  const { elements = [], suivant } = part as { elements?: LigneCatalogue[]; suivant?: string | null };
  const offerts = elements.filter((e) => !e.masque && e.origine !== 'retire');
  return { profils: Object.fromEntries(offerts.map((e) => [e.cle, { nom: e.nom, ...(e.resume ? { resume: e.resume } : {}) }])), suivant: suivant ?? null };
}

const lus = new WeakMap<AccesSeance, Promise<Profils>>();
async function lire(univers: number, seance: string): Promise<Profils> {
  let profils: Profils = {};
  let curseur: string | null = null;
  for (let n = 0; n < PAGES_MAX; n += 1) {
    const page = profilsLus(await lirePartOutil({ univers, seance, outil: 'swn/seance', chemin: `swn/seance/catalogue/gestion?nature=profils${curseur === null ? '' : `&curseur=${encodeURIComponent(curseur)}`}` }));
    profils = { ...profils, ...page.profils };
    if (page.suivant === null) break;
    curseur = page.suivant;
  }
  return profils;
}

export interface ProfilsLus { profils: Profils; /** `absent`: the catalogue could not be read; the fight goes on without its names. */ etat: 'lecture' | 'pret' | 'absent' }
const RIEN: ProfilsLus = { profils: {}, etat: 'lecture' };

export function useProfils(): ProfilsLus {
  const { acces, seance: { univers, entete: { cle } } } = useSeance();
  const [lu, setLu] = useState(RIEN);
  useEffect(() => {
    let vivant = true;
    let lecture = lus.get(acces);
    if (!lecture) {
      lecture = lire(univers, cle);
      lus.set(acces, lecture);
      // A failure is asked again at the next mount.
      lecture.catch(() => { lus.delete(acces); });
    }
    lecture.then((profils) => { if (vivant) setLu({ profils, etat: 'pret' }); }, () => { if (vivant) setLu({ profils: {}, etat: 'absent' }); });
    return () => { vivant = false; };
  }, [acces, univers, cle]);
  return lu;
}
