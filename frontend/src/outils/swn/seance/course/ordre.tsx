import { Check } from 'lucide-react';

import { estChasseur, general, ordreDeJeu, pointsDe } from '../../../../../../src/outils/swn/seance/course-regles';
import { ToucheTable } from '../../../table/seance/ui';
import { NOMS_CLASSES } from '../entites/lecture';
import { ImageVaisseau, chiffresDe } from './commun';
import { useCourse, type CourseOuverte } from './contexte';
import { enPoints, enPts, nomDe } from './modele';

/** Who the screen shows: the one looked at while the turn does not pass, else the one who plays, else the first of ours. */
export function vaisseauVu(c: Pick<CourseOuverte, 'etat' | 'e' | 'memoire'>): string | null {
  const { etat, e, memoire: { regarde } } = c;
  const la = (k: string): boolean => Object.hasOwn(etat.v, k) || Object.hasOwn(etat.patrouille, k);
  if (regarde && regarde.pas === etat.pas && la(regarde.cle)) return regarde.cle;
  if (etat.actif !== null && la(etat.actif)) return etat.actif;
  const ordre = general(etat, e);
  return ordre.find((k) => etat.v[k]!.joueurs) ?? ordre[0] ?? null;
}

/** The order of the race, always in sight: the place, the hit points in a box, who has played, whose turn it is. A touch looks at a ship. */
export function Ordre() {
  const c = useCourse();
  const { etat, e, memoire } = c;
  const { phase } = etat;
  const actions = phase === 'actions';
  const vu = actions ? vaisseauVu(c) : null;
  return (
    <ol className="ts-crs-ordre" aria-label="Ordre de la course">
      {(actions ? ordreDeJeu(etat, e) : general(etat, e)).map((cle, i) => {
        const v = etat.v[cle];
        const chasseur = estChasseur(cle);
        const joue = actions && Object.hasOwn(etat.joues, cle) && cle !== etat.actif;
        const hors = chasseur ? etat.patrouille[cle]!.etat === 'abattu' || etat.patrouille[cle]!.etat === 'desactive' : v!.pv === 0;
        const nom = nomDe(c, cle);
        const dit = v ? `${nom}, ${NOMS_CLASSES[v.classe].toLowerCase()}, ${v.pv} PV, ${enPoints(pointsDe(v, e))}${cle === etat.actif ? ', à son tour' : joue ? ', a joué' : ''}` : `${nom}${joue ? ', a joué' : ''}`;
        return (
          <li key={cle}>
            <ToucheTable forme="libre" className={`ts-crs-tete-ordre${v?.joueurs ? ' ts-crs-nous' : ''}`} choisie={actions ? vu === cle : undefined} nom={dit} disabled={!actions && !v}
              onClick={() => memoire.tenue.changer(actions ? { regarde: { cle, pas: etat.pas } } : { panneau: { t: 'regler', concurrent: cle } })}>
              <span className="ts-crs-image">
                <ImageVaisseau cle={cle} tour={cle === etat.actif} eteint={hors} />
                {!chasseur && <b className="ts-crs-place">{i + 1}</b>}
                {joue && <span className="ts-crs-joue"><Check size={16} strokeWidth={3} aria-hidden="true" /></span>}
              </span>
              <b className="ts-crs-nom">{nom}</b>
              <small>{NOMS_CLASSES[v?.classe ?? 'chasseur']}</small>
              {v
                ? <span className="ts-crs-chiffres"><span className="ts-crs-pv"><b>{v.pv}</b> PV</span><small>CA {chiffresDe(c, cle).ca} · {enPts(pointsDe(v, e))}</small></span>
                : <small>{etat.patrouille[cle] && `sur ${nomDe(c, etat.patrouille[cle]!.cible)}`}</small>}
            </ToucheTable>
          </li>
        );
      })}
    </ol>
  );
}
