import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';

import type { Fiche } from '../ecrans/fiche/types';
import type { BlocMenu } from '../menu';
import { OuvertureRapide as PaletteOuverture, type EtatFiches } from '../ui/ouverture-rapide';
import { chercherFiches, filtrer, lignesOuverture, ouvrirDocuments, rechercheDifferee, type Choix } from './ouverture';

interface Ouverture {
  ouverte: boolean;
  ouvrirPalette: () => void;
  fermerPalette: () => void;
}

const Contexte = createContext<Ouverture | null>(null);

/** Holds the open state of E-44 for the universe frame (AD-ouverture-4); only `cadre/` provides it. */
export function FournisseurOuverture({ children }: { children: ReactNode }) {
  const [ouverte, setOuverte] = useState(false);
  const valeur = useMemo(
    () => ({ ouverte, ouvrirPalette: () => setOuverte(true), fermerPalette: () => setOuverte(false) }),
    [ouverte],
  );
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

/** `ouvrirPalette()` opens E-44. Outside the universe frame it does nothing. */
export function useOuverture(): Ouverture {
  return useContext(Contexte) ?? { ouverte: false, ouvrirPalette: () => {}, fermerPalette: () => {} };
}

/**
 * The mount of E-44 (documents frame): the lines of the menu, the search of sheets and the navigation of a choice.
 * Mounted once by the frame, next to the universe menu; the typed words and the list die with the dialog.
 */
export function MontageOuverture({ universId, refUnivers, blocs, joueur }: {
  universId: number | string;
  refUnivers: number | string;
  blocs: { gauche: BlocMenu[]; droite: BlocMenu[] };
  joueur: boolean;
}) {
  const { ouverte, fermerPalette } = useOuverture();
  if (!ouverte) return null;
  return <Palette universId={universId} refUnivers={refUnivers} blocs={blocs} joueur={joueur} onFermer={fermerPalette} />;
}

function Palette({ universId, refUnivers, blocs, joueur, onFermer }: {
  universId: number | string;
  refUnivers: number | string;
  blocs: { gauche: BlocMenu[]; droite: BlocMenu[] };
  joueur: boolean;
  onFermer: () => void;
}) {
  const navigate = useNavigate();
  const [saisie, setSaisie] = useState('');
  const [fiches, setFiches] = useState<Fiche[]>([]);
  const [etat, setEtat] = useState<EtatFiches>('inactif');
  const joueurRef = useRef(joueur);
  joueurRef.current = joueur;
  const differee = useMemo(
    () =>
      rechercheDifferee((mots, signal) => chercherFiches(universId, mots, { joueur: joueurRef.current, signal }), {
        surResultat: (_m, r) => {
          setFiches(r);
          setEtat('pret');
        },
        surErreur: () => {
          setFiches([]);
          setEtat('echec');
        },
      }),
    [universId],
  );
  useEffect(() => () => differee.fermer(), [differee]);

  // E-44 in Player mode lists a player's lines: the GM's own screens stay in the menu but not here (docs/ecrans.md, E-44 matrix).
  const reserveesMJ = ['membres', 'parametres', 'acces-api', 'historique'];
  const groupes = lignesOuverture(blocs)
    .map((g) => ({ ...g, lignes: filtrer(joueur ? g.lignes.filter((l) => !reserveesMJ.includes(l.cle)) : g.lignes, saisie) }))
    .filter((g) => g.lignes.length > 0);

  const surSaisie = (s: string) => {
    setSaisie(s);
    setFiches([]);
    if (s.trim() === '') {
      differee.fermer();
      setEtat('inactif');
    } else {
      setEtat('chargement');
      differee.saisir(s.trim());
    }
  };
  const surChoix = (choix: Choix) => {
    differee.fermer();
    onFermer();
    // A tool line keeps the Player mode of the GM (docs/ecrans.md, E-44: « ?mode=joueur kept for a tool line »), Cartes and Base included.
    const garde: Choix = choix.nature === 'ligne' && choix.ligne.bloc === 'outils-univers' ? { nature: 'ligne', ligne: { ...choix.ligne, garderMode: true } } : choix;
    navigate(ouvrirDocuments(garde, { universId: refUnivers, joueur }));
  };
  return (
    <PaletteOuverture
      universId={universId}
      saisie={saisie}
      groupes={groupes}
      fiches={fiches}
      etatFiches={etat}
      onSaisie={surSaisie}
      onChoix={surChoix}
      onFermer={() => {
        differee.fermer();
        onFermer();
      }}
    />
  );
}
