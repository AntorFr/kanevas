import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { useTitreAriane } from '../cadre-contexte';
import type { Ecran } from '../registre';
import { useSysteme } from '../systeme-contexte';
import type { SystemeComplet } from '../types';
import { ChargementListe, ErreurChargement, PageIntrouvable } from '../ui';
import { EnteteSysteme, peutLireOutils } from './systeme/entete';
import { PanneauOutils } from './outils/panneau';
import { OngletTypesSysteme } from './types-reglage/onglet-systeme';
import './ecrans.css';
import './liste.css';
import './reglages.css';

const PLUS_DROIT = 'Vous ne pouvez plus modifier ce système.';

/** The blocks « Types de fiche » and « Outils » of a system; a change of types read again so the bar follows. */
export function BlocsParametres({ systeme, mode, recharger }: { systeme: SystemeComplet; mode: string | null; recharger: () => void }) {
  const [surcharge, setSurcharge] = useState<Record<string, boolean>>({});
  const [plusDroit, setPlusDroit] = useState(false);
  // A fresh read is the truth again.
  useEffect(() => setSurcharge({}), [systeme]);
  const sid = String(systeme.id);
  const types = systeme.types.flatMap((t) => {
    const m = systeme.mots.find((x) => x.type === t.type);
    return m ? [{ ...m, active: surcharge[t.type] ?? t.active }] : [];
  });
  return (
    <>
      {plusDroit && (
        <div className="echec" role="alert">
          {PLUS_DROIT}
        </div>
      )}
      <OngletTypesSysteme
        systemeId={sid}
        systemeNom={systeme.nom}
        actifs={types}
        nbUnivers={systeme.nbUnivers}
        peutEcrire={systeme.peutEcrire}
        onChange={(t, active) => setSurcharge((s) => ({ ...s, [t]: active }))}
        onEnregistre={recharger}
        onDroitPerdu={() => {
          setPlusDroit(true);
          recharger();
        }}
      />
      {peutLireOutils(systeme, mode) && <PanneauOutils key={sid} id={sid} niveau="systeme" />}
    </>
  );
}

/** E-15 « Paramètres » of a system (`/systemes/:sid/parametres`): its types and its tools, read only for a reader. */
function SystemeParametres() {
  const { etat, systeme, recharger } = useSysteme();
  const [params] = useSearchParams();
  useTitreAriane(systeme?.nom);
  if (etat === 'introuvable') return <PageIntrouvable retour="systemes" />;
  if (etat === 'erreur') return <ErreurChargement texte="Impossible de charger ce système." onReessayer={recharger} />;
  if (!systeme) return <ChargementListe texte="Chargement du système…" />;
  // The instance admin with no role reads no types: this page is not for them.
  if (systeme.fiches === undefined) return <PageIntrouvable retour="systemes" />;
  return (
    <div className="page-liste page-systeme">
      <EnteteSysteme systeme={systeme} />
      <BlocsParametres systeme={systeme} mode={params.get('mode')} recharger={recharger} />
    </div>
  );
}

export default { chemin: '/systemes/:sid/parametres', composant: SystemeParametres } satisfies Ecran;
