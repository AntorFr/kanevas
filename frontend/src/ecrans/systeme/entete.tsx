import { Dices, Eye } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';

import type { SystemeCompte } from '../../types';
import { Pastille } from '../../ui';
import { ResponsableSysteme } from '../outils/responsable';
import { PucesUnivers } from './puces';

/** True when the account is a GM of an attached universe and is not in player mode: the « Outils » block is for it (B-145). */
export const peutLireOutils = (systeme: Pick<SystemeCompte, 'mesUnivers'>, mode: string | null) =>
  mode !== 'joueur' && systeme.mesUnivers.some((u) => u.role === 'mj');

/** The page header of a system (E-15), above every page of its bar: name, common reference, read-only badge, « Dans vos univers ». */
export function EnteteSysteme({ systeme }: { systeme: SystemeCompte }) {
  const [params] = useSearchParams();
  const responsables = peutLireOutils(systeme, params.get('mode'));
  return (
    <div className="entete-sys">
      <header className="tete-liste">
        <span className="glyphe-type" aria-hidden="true">
          <Dices size={20} strokeWidth={1.75} />
        </span>
        <h1 title={systeme.nom}>{systeme.nom}</h1>
      </header>
      <p className="sous-sys">
        <span>Référentiel commun · utilisé par {systeme.nbUnivers} univers</span>
        {!systeme.peutEcrire && (
          <Pastille sens="neutre" icone={Eye}>
            Lecture seule
          </Pastille>
        )}
      </p>
      <div className="vos-univers">
        <span>Dans vos univers</span>
        <PucesUnivers univers={systeme.mesUnivers} lien />
      </div>
      {responsables && <ResponsableSysteme key={systeme.id} id={String(systeme.id)} />}
    </div>
  );
}
