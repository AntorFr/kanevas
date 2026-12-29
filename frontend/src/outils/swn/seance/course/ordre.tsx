import { Check } from 'lucide-react';

import { estChasseur, general, ordreDeJeu, pointsDe } from '../../../../../../src/outils/swn/seance/course-regles';
import { CaseTable, ToucheTable } from '../../../table/seance/ui';
import { NOMS_CLASSES } from '../entites/lecture';
import { ImageVaisseau, chiffresDe } from './commun';
import { useCourse, type CourseOuverte } from './contexte';
import { enPoints, enPts, nomCourt, nomDe } from './modele';

/** Who the screen shows: the one looked at while the turn does not pass, else the one who plays, else the first of ours. */
export function vaisseauVu(c: Pick<CourseOuverte, 'etat' | 'e' | 'memoire'>): string | null {
  const { etat, e, memoire: { regarde } } = c;
  const la = (k: string): boolean => Object.hasOwn(etat.v, k) || Object.hasOwn(etat.patrouille, k);
  if (regarde && regarde.pas === etat.pas && la(regarde.cle)) return regarde.cle;
  if (etat.actif !== null && la(etat.actif)) return etat.actif;
  const ordre = general(etat, e);
  return ordre.find((k) => etat.v[k]!.joueurs) ?? ordre[0] ?? null;
}

/**
 * The order of the race while the turn passes, in one strip: the place, who has played, whose turn it is, and the hit points in a box
 * that is touched to set them. A touch on a picture looks at a ship.
 */
export function Ordre() {
  const c = useCourse();
  const { etat, e, memoire: { tenue } } = c;
  const vu = vaisseauVu(c);
  const places = general(etat, e);
  return (
    <ol className="ts-crs-ordre" aria-label="Ordre de la course">
      {ordreDeJeu(etat, e).map((cle) => {
        const v = etat.v[cle];
        const tour = cle === etat.actif;
        const joue = Object.hasOwn(etat.joues, cle) && !tour;
        const chasseur = estChasseur(cle) ? etat.patrouille[cle] : undefined;
        const hors = v ? v.pv === 0 : chasseur?.etat === 'abattu' || chasseur?.etat === 'desactive';
        const nom = nomDe(c, cle);
        const dit = [nom, NOMS_CLASSES[v?.classe ?? 'chasseur'].toLowerCase(), v && enPoints(pointsDe(v, e)), tour ? 'à son tour' : joue && 'a joué'].filter(Boolean).join(', ');
        return (
          <li key={cle} className={`ts-crs-tete-ordre${tour ? ' ts-crs-a-son-tour' : ''}`} aria-current={tour ? 'step' : undefined}>
            <ToucheTable forme="libre" variante="fantome" className="ts-crs-regarder" choisie={vu === cle} nom={dit} onClick={() => tenue.changer({ regarde: { cle, pas: etat.pas } })}>
              <span className="ts-crs-image">
                <ImageVaisseau cle={cle} tour={tour} eteint={hors} />
                {v && <b className="ts-crs-place">{places.indexOf(cle) + 1}</b>}
                {joue && <span className="ts-crs-joue"><Check size={16} strokeWidth={3} aria-hidden="true" /></span>}
              </span>
              <span className="ts-crs-nom">{v ? nomCourt(nom) : nom}</span>
            </ToucheTable>
            {v && (
              <span className="ts-crs-pv">
                <CaseTable famille="sante" seule nom={`PV ${nom}`} valeur={v.pv} etat={v.pv === 0 ? 'zero' : undefined} onToucher={() => tenue.changer({ panneau: { t: 'regler', concurrent: cle } })} geste="régler" />
              </span>
            )}
            <small>{v ? <>CA <b>{chiffresDe(c, cle).ca}</b> · {enPts(pointsDe(v, e))}</> : chasseur && `sur ${nomCourt(nomDe(c, chasseur.cible))}`}</small>
            <small>{NOMS_CLASSES[v?.classe ?? 'chasseur']}</small>
          </li>
        );
      })}
    </ol>
  );
}
