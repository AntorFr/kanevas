import { ShieldAlert } from 'lucide-react';

import { general } from '../../../../../../src/outils/swn/seance/course-regles';
import { NOMS_CLASSES } from '../entites/lecture';
import { BlocTable } from '../../../table/seance/ui';
import { ImageVaisseau } from './commun';
import { useCourse, type CourseOuverte } from './contexte';
import { classement, enPoints, equipiers } from './modele';

/** The arrival of the stage, what each place gives, and what it makes. Nothing is counted before « Valider les points ». */
export function Classement() {
  const c = useCourse();
  const { etat, d } = c;
  const lignes = classement(c);
  return (
    <ol className="ts-crs-plaque ts-crs-lignes ts-crs-hautes" aria-label={etat.valide ? 'Classement de l’étape' : 'Arrivée de l’étape'}>
      {lignes.map((x) => {
        const v = etat.v[x.cle]!;
        // The initiative is what separates two equal rolls: it is said where it did.
        const egal = x.jet !== null && lignes.some((y) => y.cle !== x.cle && y.jet === x.jet);
        const alertes = [
          x.perdu > 0 && `−${x.perdu} PV à cette étape`,
          x.du > 0 && `−${x.du} PV au départ arrêté, à la validation`,
          v.pv === 0 && !etat.valide && d && `0 PV : −${enPoints(d.zero_pv.points)}, repart à ${d.zero_pv.pv} PV`,
        ].filter(Boolean);
        return (
          <li key={x.cle} className={`ts-crs-ligne ts-crs-ligne-arrivee${v.joueurs ? ' ts-crs-nous' : ''}`}>
            <b className="ts-crs-place-ligne">{x.place}</b>
            <span className="ts-crs-vignette"><ImageVaisseau cle={x.cle} nue /></span>
            <span className="ts-crs-mots">
              <b>{x.nom}</b>
              <small>{x.bloque ? 'Moteurs bloqués, pas de jet' : x.jet === null ? 'Sans jet' : `Jet ${x.jet}${egal && v.initiative !== null ? `, initiative ${v.initiative}` : ''}`}</small>
              {alertes.length > 0 && <span className="ts-crs-choc"><ShieldAlert size={16} strokeWidth={1.75} aria-hidden="true" />{alertes.join(' · ')}</span>}
            </span>
            <b className="ts-crs-gain">+{x.gain}</b>
            <span className="ts-crs-apres">{x.avant} <span aria-hidden="true">→</span><span className="ts-lu"> devient </span> <b>{x.apres}</b></span>
          </li>
        );
      })}
    </ol>
  );
}

/** Who flies it: the crew of a ship of the players by name; of the others the class of the hull, no field says who is aboard. */
const equipageDit = (c: CourseOuverte, cle: string): string => {
  const v = c.etat.v[cle]!;
  const gens = v.joueurs ? equipiers(v).map((k) => (c.monde.fil.participants[k]?.nom ?? k).split(' ')[0]) : [];
  return gens.length > 0 ? gens.join(', ') : NOMS_CLASSES[v.classe];
};

/** The end: the podium at the top, everyone after it, then what is to be handed over, as the arrival was prepared. */
export function Podium() {
  const c = useCourse();
  const { etat, e } = c;
  const ordre = general(etat, null);
  const aRemettre = (e?.regles ?? '').split('\n').map((l) => l.replace(/^\s*[-*•]\s*/, '').trim()).filter(Boolean);
  return (
    <div className="ts-crs-podium">
      <ol className="ts-crs-plaque ts-crs-marches" aria-label="Podium">
        {[1, 0, 2].filter((i) => i < ordre.length).map((i) => {
          const v = etat.v[ordre[i]!]!;
          return (
            <li key={ordre[i]} className={`ts-crs-marche ts-crs-marche-${i + 1}`}>
              <span className="ts-crs-photo"><ImageVaisseau cle={ordre[i]!} /></span>
              <b className="ts-crs-podium-nom">{v.nom}</b>
              <small>{equipageDit(c, ordre[i]!)}</small>
              <span className="ts-crs-socle ts-fam-ident"><b>{i + 1}</b>{enPoints(v.points)}</span>
            </li>
          );
        })}
      </ol>
      {ordre.length > 3 && (
        <ol className="ts-crs-plaque ts-crs-suivants" start={4} aria-label="Les suivants">
          {ordre.slice(3).map((k, i) => (
            <li key={k}><b>{i + 4}</b><span className="ts-crs-vignette"><ImageVaisseau cle={k} /></span><span className="ts-crs-qui-suit">{etat.v[k]!.nom}</span><b aria-label={enPoints(etat.v[k]!.points)}>{etat.v[k]!.points}</b></li>
          ))}
        </ol>
      )}
      {aRemettre.length > 0 && <BlocTable famille="objet" titre="À remettre"><ul className="ts-crs-remettre">{aRemettre.map((l) => <li key={l}>{l}</li>)}</ul></BlocTable>}
    </div>
  );
}
