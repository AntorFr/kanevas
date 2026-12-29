import type { CSSProperties } from 'react';

import type { VueRendue } from '../../../../../../src/outils/table/seance/types-fil';
import { corpsDuTexte } from './mesures';

/** The stars, always the same: drawn once from a fixed seed, in a box of 1600 × 900. */
const ASTRES = (() => {
  let graine = 7;
  const suivant = (): number => (graine = (graine * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 150 }, () => {
    const r = suivant();
    return { x: Math.round(suivant() * 1600), y: Math.round(suivant() * 900), r: Number((0.5 + r * r * 1.7).toFixed(1)), force: Number((0.25 + suivant() * 0.7).toFixed(2)), froid: r > 0.7 };
  });
})();

/** The night sky: the waiting screen, and the ground of whatever brings no picture. It names nothing. */
export const Ciel = () => (
  <svg className="tsj-ciel" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    {ASTRES.map((a, i) => <circle key={i} cx={a.x} cy={a.y} r={a.r} opacity={a.force} className={a.froid ? 'tsj-froid' : undefined} />)}
  </svg>
);

type PropsAttente = NonNullable<Extract<VueRendue, { genre: 'rien' }>['attente']> & { adresseMedia(jeton: string): string };
/** The waiting screen: the picture the GM chose, or the sky; the name of the universe, and under it the title of the session. */
export const Attente = ({ titre, sous_titre, media, adresseMedia }: PropsAttente) => (
  <div className="tsj-attente">
    {media === null ? <Ciel /> : <img src={adresseMedia(media)} alt="" />}
    {titre !== null && (
      <div className={`tsj-attente-mots${titre.length > 18 ? ' tsj-long' : ''}`} style={{ '--tsj-corps': `${corpsDuTexte(titre, [[9, 12.8], [18, 9.6], [36, 8]], 6)}cqh` } as CSSProperties}>
        <b>{titre}</b>{sous_titre !== null && <span>{sous_titre}</span>}
      </div>
    )}
  </div>
);
