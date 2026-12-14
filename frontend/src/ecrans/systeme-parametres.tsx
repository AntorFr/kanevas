import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { useMoi, useTitreAriane } from '../cadre-contexte';
import { GROUPE_ADMIN, rolesDeSysteme } from '../items';
import type { Ecran } from '../registre';
import { useSysteme } from '../systeme-contexte';
import type { SystemeComplet } from '../types';
import { ChargementListe, ErreurChargement, PageIntrouvable } from '../ui';
import { EnteteSysteme, peutLireOutils } from './systeme/entete';
import { PanneauOutils } from './outils/panneau';
import { ResponsableSysteme } from './outils/responsable';
import { OngletTypesSysteme } from './types-reglage/onglet-systeme';
import './ecrans.css';
import './liste.css';
import './reglages.css';

const PLUS_DROIT = 'Vous ne pouvez plus modifier ce système.';

/** The three callbacks `BlocsParametres` gives the types block, without React: a saved switch reads the system again. */
export function rappelsTypes(recharger: () => void, setPlusDroit: (v: boolean) => void, setSurcharge: (f: (s: Record<string, boolean>) => Record<string, boolean>) => void) {
  return {
    onChange: (t: string, active: boolean) => setSurcharge((s) => ({ ...s, [t]: active })),
    onEnregistre: recharger,
    onDroitPerdu: () => {
      setPlusDroit(true);
      recharger();
    },
  };
}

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
      <div role="group" className="bloc-param" aria-labelledby={`types-${sid}`}>
      <h2 id={`types-${sid}`}>Types de fiche</h2>
      <OngletTypesSysteme
        systemeId={sid}
        systemeNom={systeme.nom}
        actifs={types}
        nbUnivers={systeme.nbUnivers}
        peutEcrire={systeme.peutEcrire}
        {...rappelsTypes(recharger, setPlusDroit, setSurcharge)}
      />
      </div>
      {peutLireOutils(systeme, mode) && (
        <>
          <div role="group" className="bloc-param" aria-labelledby={`outils-${sid}`}>
            <h2 id={`outils-${sid}`}>Outils</h2>
            <PanneauOutils key={sid} id={sid} niveau="systeme" />
          </div>
          <div role="group" className="bloc-param" aria-label="Responsable">
            <ResponsableSysteme key={`r${sid}`} id={sid} />
          </div>
        </>
      )}
    </>
  );
}

/** E-15 « Paramètres » of a system (`/systemes/:sid/parametres`): its types (read only for a GM of an attached universe), « Responsable » and its tools. */
function SystemeParametres() {
  const { etat, systeme, recharger } = useSysteme();
  const [params] = useSearchParams();
  const moi = useMoi();
  const admin = moi.etat === 'ok' && moi.valeur.groups.includes(GROUPE_ADMIN);
  useTitreAriane(systeme?.nom);
  if (moi.etat === 'chargement') return <ChargementListe texte="Chargement du système…" />;
  if (etat === 'introuvable') return <PageIntrouvable retour="systemes" />;
  if (etat === 'erreur') return <ErreurChargement texte="Impossible de charger ce système." onReessayer={recharger} />;
  if (!systeme) return <ChargementListe texte="Chargement du système…" />;
  // Only a GM of the system or of an attached universe (outside player mode) has this page; a player, the admin alone, never (AD-espace-systeme-4).
  const roles = rolesDeSysteme(systeme, admin, params.get('mode') === 'joueur');
  if (!roles.includes('mj-systeme') && !roles.includes('mj-univers')) return <PageIntrouvable retour="systemes" />;
  return (
    <div className="page-liste page-systeme">
      <EnteteSysteme systeme={systeme} />
      <BlocsParametres systeme={systeme} mode={params.get('mode')} recharger={recharger} />
    </div>
  );
}

export default { chemin: '/systemes/:sid/parametres', composant: SystemeParametres } satisfies Ecran;
