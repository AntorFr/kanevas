import { useEffect, useState } from 'react';

import { lire } from '../../../api';
import type { SautOuvert } from './CarteSaut';
import { Trajet } from './Panneaux';
import type { InterieurSysteme, Resultat, VueGalaxie, VueTrajet } from './types';

/** The system of a hexagon, by the tool's own search of its name (the answer of a system map carries no key): the one found at `q, r`, else `null`. */
async function resoudre(base: string, suffixe: string, nom: string | null, q: number, r: number): Promise<Resultat | null> {
  if (nom === null || [...nom.trim()].length < 2) return null;
  const liste = await lire<Resultat[]>(`${base}/recherche?q=${encodeURIComponent(nom.trim())}${suffixe ? `&${suffixe.slice(1)}` : ''}`);
  return liste.find((x) => x.q === q && x.r === r) ?? null;
}

/**
 * The travel bar of a system map (E-23, AD-modes-3): the same `Trajet` component as the galaxy's. « Départ » is this system,
 * « Arrivée » is the neighbour whose jump point's card was used. Mounted in « Voyage » only; the calculation is the server's.
 */
export default function VoyageSysteme({ base, suffixe, mj, interieur, saut }: {
  base: string; suffixe: string; mj: boolean; interieur: InterieurSysteme; saut: SautOuvert | null;
}) {
  const [depart, setDepart] = useState<Resultat | null>(null);
  const [arrivee, setArrivee] = useState<Resultat | null>(null);
  const [resultat, setResultat] = useState<VueTrajet | null>(null);
  const [porteeSaut, setPorteeSaut] = useState<number | undefined>(undefined);

  useEffect(() => {
    let actif = true;
    lire<VueGalaxie>(`${base}${suffixe}`).then((g) => actif && setPorteeSaut(g.porteeSaut), () => undefined);
    return () => { actif = false; };
  }, [base, suffixe]);

  useEffect(() => {
    let actif = true;
    resoudre(base, suffixe, interieur.nom, interieur.q, interieur.r).then((r) => actif && setDepart((d) => d ?? r), () => undefined);
    return () => { actif = false; };
  }, [base, suffixe, interieur.nom, interieur.q, interieur.r]);

  useEffect(() => {
    if (saut === null) return;
    let actif = true;
    resoudre(base, suffixe, saut.nom, saut.q, saut.r).then((r) => { if (actif && r) { setArrivee(r); setResultat(null); } }, () => undefined);
    return () => { actif = false; };
  }, [base, suffixe, saut]);

  return (
    <Trajet base={base} suffixe={suffixe} mj={mj} porteeSaut={porteeSaut} depart={depart} arrivee={arrivee}
      onDepart={(r) => { setDepart(r); setResultat(null); }} onArrivee={(r) => { setArrivee(r); setResultat(null); }}
      resultat={resultat} onResultat={setResultat} />
  );
}
