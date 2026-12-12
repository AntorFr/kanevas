import { useMemo } from 'react';

import { nomFormation } from './systeme-libelles';
import { familleDe, primitivesDe, RATIO_HAUTEUR, type Famille } from './illustration-formation';
import type { FormationSysteme } from './types';

const COTE = 280;
const TYPE: Record<Famille, string> = { ceinture: 'ceinture', nebuleuse: 'nébuleuse', anomalie: 'anomalie' };

/** E-23: the picture of a formation, painted from its list of pure primitives in the existing `.cs-illustration` frame. No state, no animation. */
export default function IllustrationFormation({ formation }: { formation: FormationSysteme }) {
  const liste = useMemo(() => primitivesDe(formation, COTE), [formation]);
  const libelle = `Illustration de ${nomFormation(formation)}, ${TYPE[familleDe(formation)]}`;
  return (
    <div className="cs-illustration" role="img" aria-label={libelle}>
      <svg viewBox={`0 0 ${COTE} ${COTE * RATIO_HAUTEUR}`} width="100%" height="100%" aria-hidden="true" focusable="false">
        {liste.map((p, i) => p.k === 'anneau'
          ? <circle key={i} cx={p.x} cy={p.y} r={p.r} fill="none" stroke={p.couleur} strokeWidth={p.epaisseur} opacity={p.opacite} />
          : <circle key={i} cx={p.x} cy={p.y} r={p.r} fill={p.couleur} opacity={p.opacite} />)}
      </svg>
    </div>
  );
}
