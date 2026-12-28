// The race on the players' screen: the stage and the ranking, then what the stage gave, then the podium. It draws what the view of the
// module carries and nothing else: no hit point, no roll, no card, and nothing of what the GM alone knows.
import { Rocket } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';

import type { VueCourse } from '../../../../../../src/outils/swn/seance/course';
import { corpsDuTexte } from '../../../table/seance/joueurs/mesures';
import type { PropsVueJoueurs } from '../../../table/seance/modules';
import { enPoints } from './modele';
import { rangsDe, type RangPublic } from './vue-joueurs-rangs';
import './vue-joueurs.css';

/** The ranking as the players may read it: at the arrival what each place gives, and the total beside it once it is counted; laid in the look of its place: their screen, or the tablet turned to them. */
export function ClassementPublic({ vue, image }: { vue: VueCourse; image?: (x: RangPublic) => ReactNode }) {
  const { titre, rangs } = rangsDe(vue);
  return (
    <ol className="tsj-crs-rangs" aria-label={titre} style={{ '--tsj-crs-n': Math.max(rangs.length, 4) } as CSSProperties}>
      {rangs.map((x) => (
        <li key={x.cle} className={[x.aNous && 'tsj-crs-nous', x.cle === vue.tour && 'tsj-crs-tour'].filter(Boolean).join(' ') || undefined}>
          <b className="tsj-crs-place">{x.place}</b>
          {image && <span className="tsj-crs-image">{image(x)}</span>}
          <span className="tsj-crs-nom">{x.nom}</span>
          {x.gain !== null && vue.valide && <span className="tsj-crs-gain">+{x.gain}</span>}
          <b className="tsj-crs-points">{x.gain === null || vue.valide ? x.points : `+${x.gain}`}</b>
        </li>
      ))}
    </ol>
  );
}

function PodiumPublic({ vue }: { vue: VueCourse }) {
  const { classement: l } = vue;
  return (
    <div className="tsj-crs-podium">
      <ol className="tsj-crs-marches" aria-label="Podium">
        {[1, 0, 2].filter((i) => i < l.length).map((i) => (
          <li key={l[i]!.cle} className={`tsj-crs-marche-${i + 1}${l[i]!.a_nous ? ' tsj-crs-nous' : ''}`}>
            <Rocket strokeWidth={1.5} aria-hidden="true" />
            <b>{l[i]!.nom}</b><span>{enPoints(l[i]!.points)}</span><i>{i + 1}</i>
          </li>
        ))}
      </ol>
      {l.length > 3 && <p className="tsj-crs-suite">{l.slice(3).map((x, i) => <span key={x.cle} className={x.a_nous ? 'tsj-crs-nous' : undefined}>{i + 4}. {x.nom}</span>)}</p>}
    </div>
  );
}

export default function VueJoueursCourse({ donnees, place }: PropsVueJoueurs) {
  const v = donnees as VueCourse;
  if (place === 'calque') return <div className="tsj-crs tsj-crs-calque"><ClassementPublic vue={v} /></div>;
  if (v.phase === 'fin') return <div className="tsj-crs tsj-crs-fin"><PodiumPublic vue={v} /></div>;
  const titre = v.titre ?? 'Sur la ligne de départ';
  const { titre: quoi } = rangsDe(v);
  return (
    <div className="tsj-crs">
      <div className="tsj-crs-etape">
        {v.etape > 0 && <span>Étape {v.etape} sur {v.sur}</span>}
        <b style={{ '--tsj-corps': `${corpsDuTexte(titre, [[14, 13], [26, 10.5], [48, 8]], 6)}cqh` } as CSSProperties}>{titre}</b>
        <span className="tsj-crs-pastilles" aria-hidden="true">{Array.from({ length: v.sur }, (_, i) => <i key={i} className={i + 1 < v.etape || (i + 1 === v.etape && v.valide) ? 'tsj-crs-courue' : i + 1 === v.etape ? 'tsj-crs-ici' : undefined} />)}</span>
      </div>
      <div className="tsj-crs-droite"><span className="tsj-crs-quoi">{quoi}</span><ClassementPublic vue={v} /></div>
    </div>
  );
}
