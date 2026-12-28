import { general } from '../../../../../../src/outils/swn/seance/course-regles';
import { BlocTable } from '../../../table/seance/ui';
import { ImageVaisseau } from './commun';
import { useCourse } from './contexte';
import { classement, enPoints } from './modele';

/** The arrival of the stage, what each place gives, and what it makes. Nothing is counted before « Valider les points ». */
export function Classement() {
  const c = useCourse();
  return (
    <BlocTable famille="attr" titre={c.etat.valide ? 'Classement de l’étape' : 'Arrivée de l’étape'} aide={c.etat.valide ? 'Points comptés' : 'Les points ne sont pas encore comptés'} nu>
      <ol className="ts-crs-lignes">
        {classement(c).map((x) => (
          <li key={x.cle} className={`ts-crs-ligne ts-crs-ligne-arrivee${c.etat.v[x.cle]!.joueurs ? ' ts-crs-nous' : ''}`}>
            <b className="ts-crs-place-ligne">{x.place}</b>
            <span className="ts-crs-vignette"><ImageVaisseau cle={x.cle} /></span>
            <span className="ts-crs-mots"><b>{x.nom}</b><small>{[x.bloque ? 'Moteurs bloqués' : x.jet === null ? 'Sans jet' : `Jet de ${x.jet}`, x.perdu > 0 && `−${x.perdu} PV à cette étape`, x.du > 0 && `−${x.du} PV au départ arrêté, à la validation`].filter(Boolean).join(' · ')}</small></span>
            <b className="ts-crs-gain">+{x.gain}</b>
            <span className="ts-crs-apres"><b>{x.apres}</b><small>{x.apres > 1 ? 'points' : 'point'}</small></span>
          </li>
        ))}
      </ol>
    </BlocTable>
  );
}

/** The end: three steps, and everyone after them. */
export function Podium() {
  const c = useCourse();
  const ordre = general(c.etat, null);
  const marches = [1, 0, 2].filter((i) => i < ordre.length);
  return (
    <div className="ts-crs-podium">
      <ol className="ts-crs-marches" aria-label="Podium">
        {marches.map((i) => {
          const v = c.etat.v[ordre[i]!]!;
          return (
            <li key={ordre[i]} className={`ts-crs-marche ts-crs-marche-${i + 1}${v.joueurs ? ' ts-crs-nous' : ''}`}>
              <span className="ts-crs-grande"><ImageVaisseau cle={ordre[i]!} tour={i === 0} /></span>
              <b className="ts-crs-podium-nom">{v.nom}</b><small>{enPoints(v.points)}</small>
              <span className="ts-crs-socle">{i + 1}</span>
            </li>
          );
        })}
      </ol>
      {ordre.length > 3 && <ol className="ts-crs-lignes ts-crs-suite" start={4}>{ordre.slice(3).map((k, i) => <li key={k} className="ts-crs-ligne ts-crs-ligne-suite"><b className="ts-crs-place-ligne">{i + 4}</b><span className="ts-crs-vignette"><ImageVaisseau cle={k} /></span><span className="ts-crs-mots"><b>{c.etat.v[k]!.nom}</b><small>{enPoints(c.etat.v[k]!.points)}</small></span></li>)}</ol>}
    </div>
  );
}
