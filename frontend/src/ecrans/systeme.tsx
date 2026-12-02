import { useCallback, useEffect, useState } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';

import { ErreurApi, appeler } from '../api';
import { useTitreAriane } from '../cadre-contexte';
import type { SystemeCompte } from '../types';
import type { Ecran } from '../registre';
import { ChargementListe, ErreurChargement, PageIntrouvable } from '../ui';
import { OngletElements, type TypeSysteme } from './systeme/onglet-elements';
import type { Fiche } from './fiche/types';
import { EnteteSysteme } from './systeme/entete';
import './ecrans.css';
import './liste.css';
import './reglages.css';
import './cartes.css';

interface Page extends SystemeCompte {
  types: { type: string; active: boolean }[];
  mots: Omit<TypeSysteme, 'active'>[];
  /** The elements, for who reads them; absent for the instance admin who reads nothing of the system. */
  fiches?: Fiche[];
  suivant?: string | null;
}

/**
 * E-15 Système de jeu, at its own address (AD-94): the system's elements. « Paramètres » and « Membres » are pages of the bar of their own.
 */
function Systeme() {
  const { sid } = useParams();
  const [params] = useSearchParams();
  const [entete, setEntete] = useState<Page>();
  const [etat, setEtat] = useState<'chargement' | 'ok' | 'erreur' | 'introuvable'>('chargement');
  const [essai, setEssai] = useState(0);
  useTitreAriane(entete?.nom);

  const base = `/api/systemes/${sid}`;
  const charger = useCallback(() => appeler<Page>('GET', base), [base]);

  // Another system's address: nothing of the previous one stays.
  useEffect(() => {
    setEntete(undefined);
  }, [sid]);

  useEffect(() => {
    let actif = true;
    setEtat('chargement');
    charger().then(
      (p) => {
        if (!actif) return;
        setEntete(p);
        setEtat('ok');
      },
      (e: unknown) => {
        if (actif) setEtat(e instanceof ErreurApi && e.statut === 404 ? 'introuvable' : 'erreur');
      },
    );
    return () => {
      actif = false;
    };
  }, [charger, essai]);

  if (etat === 'introuvable') return <PageIntrouvable retour="systemes" />;
  if (!entete) {
    if (etat === 'erreur') return <ErreurChargement texte="Impossible de charger ce système." onReessayer={() => setEssai((n) => n + 1)} />;
    return <ChargementListe texte="Chargement du système…" />;
  }
  const peutEcrire = entete.peutEcrire;
  const types: TypeSysteme[] = entete.types.flatMap((t) => {
    const m = entete.mots.find((x) => x.type === t.type);
    return m ? [{ ...m, active: t.active }] : [];
  });
  // The admin with no role reads no element: their page is « Membres ».
  if (entete.fiches === undefined) return <Navigate to={{ pathname: `/systemes/${sid}/membres`, search: params.toString() }} replace />;

  return (
    <div className="page-liste page-systeme">
      <EnteteSysteme systeme={entete} />
      <OngletElements systemeId={sid!} types={types} fiches={entete.fiches} suite={Boolean(entete.suivant)} peutEcrire={peutEcrire} />
    </div>
  );
}

export default { chemin: '/systemes/:sid', composant: Systeme } satisfies Ecran;
