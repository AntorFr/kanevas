// The race on the players' screen: the stage and the ranking over the picture of the stage, then who won it and what it gave, then the
// podium. It draws what the view of the module carries and nothing else: no hit point, no roll, no card, and nothing of what the GM
// alone knows.
import type { CSSProperties, ReactNode } from 'react';

import type { VueCourse } from '../../../../../../src/outils/swn/seance/course';
import { Visage } from '../../../table/seance/joueurs';
import { corpsDuTexte } from '../../../table/seance/joueurs/mesures';
import { Passage } from '../../../table/seance/joueurs/passage';
import type { PropsVueJoueurs } from '../../../table/seance/modules';
import { BOITE_TRACE, nomsLongs, rangsDe, traceDe, type RangPublic } from './vue-joueurs-rangs';
import './vue-joueurs.css';

const corps = (cqh: number): CSSProperties => ({ '--tsj-corps': `${cqh}cqh` }) as CSSProperties;
const coque = (couleur: number): CSSProperties => ({ '--j-coque': `var(--j-coque-${couleur})` }) as CSSProperties;

/** The ranking as the players may read it: at the arrival what each place gives, and the total beside it once it is counted; laid in the look of its place: their screen, or the tablet turned to them. */
export function ClassementPublic({ vue, image }: { vue: VueCourse; image?: (x: RangPublic) => ReactNode }) {
  const { titre, rangs } = rangsDe(vue);
  return (
    <ol className="tsj-crs-rangs" aria-label={titre} style={{ '--tsj-crs-n': Math.max(rangs.length, 6) } as CSSProperties}>
      {rangs.map((x) => (
        <li key={x.cle} style={coque(x.couleur)} className={[x.aNous && 'tsj-crs-nous', x.cle === vue.tour && 'tsj-crs-tour'].filter(Boolean).join(' ') || undefined}>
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

type Medaillon = (x: RangPublic) => ReactNode;

/** The first three, the first in the middle; those who follow in one line under them. */
function PodiumPublic({ rangs, medaillon }: { rangs: readonly RangPublic[]; medaillon: Medaillon }) {
  return (
    <div className="tsj-crs-podium">
      <ol className="tsj-crs-marches" aria-label="Podium">
        {[1, 0, 2].flatMap((i) => (rangs[i] ? [rangs[i]!] : [])).map((x) => (
          <li key={x.cle} className={`tsj-crs-marche-${x.place}`} style={coque(x.couleur)}>
            <span className="tsj-crs-medaille">{medaillon(x)}<em>{x.place}</em></span>
            <b style={corps(corpsDuTexte(x.nom, [[13, 6.4], [28, 5.4]], 4.5))}>{x.nom}</b>
          </li>
        ))}
      </ol>
      {rangs.length > 3 && <p className="tsj-crs-suite">{rangs.slice(3).map((x) => <span key={x.cle} className={x.aNous ? 'tsj-crs-nous' : undefined}>{x.place}. {x.nom}</span>)}</p>}
    </div>
  );
}

/** Who won the stage, large, beside what it gave. */
const Vainqueur = ({ x, de, medaillon }: { x: RangPublic; de: string; medaillon: Medaillon }) => (
  <div className="tsj-crs-vainqueur" style={coque(x.couleur)}>
    <span className="tsj-crs-medaille">{medaillon(x)}</span>
    <b style={corps(corpsDuTexte(x.nom, [[11, 13], [16, 9.6], [30, 7.6]], 6))}>{x.nom}</b>
    <span>gagne {de}</span>
  </div>
);

/** The track, at the bottom left: the stages run, the one of now with its number, those to come. */
function Trace({ etape, sur }: { etape: number; sur: number }) {
  const { marques, couru, reste } = traceDe(etape, sur);
  return (
    <svg className="tsj-crs-trace" viewBox={`0 0 ${BOITE_TRACE.l} ${BOITE_TRACE.h}`} aria-hidden="true">
      <path className="tsj-crs-reste" d={reste} />
      {couru !== null && <path className="tsj-crs-couru" d={couru} />}
      {marques.map((m) => (m.ou === 'ici'
        ? <g key={m.n} className="tsj-crs-ici"><circle cx={m.x} cy={m.y} r={52} /><circle cx={m.x} cy={m.y} r={36} /><text x={m.x} y={m.y} dy=".36em">{m.n}</text></g>
        : <circle key={m.n} className={`tsj-crs-${m.ou}`} cx={m.x} cy={m.y} r={15} />))}
    </svg>
  );
}

export default function VueJoueursCourse({ donnees, place, images = {}, calme, adresseMedia }: PropsVueJoueurs) {
  const v = donnees as VueCourse;
  const { titre: quoi, rangs } = rangsDe(v);
  const image = (nom: string): string | null => (Object.hasOwn(images, nom) ? adresseMedia(images[nom]!) : null);
  const medaillon: Medaillon = (x) => <Visage src={image(`v.${x.cle}`)} forme="vaisseaux" />;
  const longs = nomsLongs(rangs) ? ' tsj-crs-longs' : '';
  const classement = <div className="tsj-crs-droite"><ClassementPublic vue={v} image={medaillon} /></div>;
  if (place === 'calque') return <div className={`tsj-crs tsj-crs-cote${longs}`}>{classement}</div>;

  const premier = v.arrivee === null ? undefined : rangs[0];
  const finie = v.phase === 'fin';
  const titre = finie ? 'La course est finie' : v.titre ?? 'Sur la ligne de départ';
  const fond = image('fond');
  return (
    <>
      <Passage nom="tsj-fond" duree={1200} calme={calme} cle={fond} valeur={fond} rendre={(src) => src !== null && <img className="tsj-crs-fond" src={src} alt="" />} />
      {finie && v.montre !== 'resultats' ? <div className="tsj-crs tsj-crs-fin"><PodiumPublic rangs={rangs} medaillon={medaillon} /></div> : (
        <div className={`tsj-crs tsj-crs-cote tsj-crs-tableau${longs}`}>
          {premier
            ? <><p className="tsj-crs-quoi">{quoi}{v.etape > 0 && (v.chauffe ? ' du tour de chauffe' : ` de l’étape ${v.etape}`)}</p><Vainqueur x={premier} de={v.chauffe ? 'le tour de chauffe' : `l’étape ${v.etape}`} medaillon={medaillon} /></>
            : (
              <div className="tsj-crs-etape">
                {!finie && v.etape > 0 && <small>Étape {v.etape} sur {v.sur}</small>}
                <b style={corps(corpsDuTexte(titre, [[40, 9.6], [70, 7.6]], 5.6))}>{titre}</b>
              </div>
            )}
          {!premier && !finie && v.sur > 0 && <Trace etape={v.etape} sur={v.sur} />}
          {classement}
        </div>
      )}
    </>
  );
}
