import { Dices, Eye } from 'lucide-react';

import type { SystemeCompte } from '../../types';
import { Pastille } from '../../ui';

/** True when the account is a GM of an attached universe and is not in player mode: the « Outils » block is for it (B-145). */
export const peutLireOutils = (systeme: Pick<SystemeCompte, 'mesUnivers'>, mode: string | null) =>
  mode !== 'joueur' && systeme.mesUnivers.some((u) => u.role === 'mj');

/** The page header of a system (E-15), above every page of its bar: name, common reference, read-only badge. */
export function EnteteSysteme({ systeme, sansLectureSeule = false, sansNombre = false }: { systeme: SystemeCompte; sansLectureSeule?: boolean; sansNombre?: boolean }) {
  return (
    <div className="entete-sys">
      <header className="tete-liste">
        <span className="glyphe-type" aria-hidden="true">
          <Dices size={20} strokeWidth={1.75} />
        </span>
        <h1 title={systeme.nom}>{systeme.nom}</h1>
      </header>
      {(!sansNombre || (!systeme.peutEcrire && !sansLectureSeule)) && (
        <p className="sous-sys">
          {/* `sansNombre`: « Vos univers » never shows the total of attached universes (E-41, AD-84). */}
          <span>{sansNombre ? 'Référentiel commun' : `Référentiel commun · utilisé par ${systeme.nbUnivers} univers`}</span>
          {!systeme.peutEcrire && !sansLectureSeule && (
            <Pastille sens="neutre" icone={Eye}>
              Lecture seule
            </Pastille>
          )}
        </p>
      )}
    </div>
  );
}
