import { fileCaisses, general, pointsDe } from '../../../../../../src/outils/swn/seance/course-regles';
import { BlocTable, ClavierNombre } from '../../../table/seance/ui';
import { DeApp, ImageVaisseau } from './commun';
import { CarteTenue } from './actions';
import { useCourse } from './contexte';
import { carteDe, deNom, enPoints } from './modele';

/** The crates: the last of the race rolls first. A die said by the players, or rolled by the app; the ships of the GM follow by themselves. */
export function Caisses() {
  const c = useCourse();
  const { etat, e } = c;
  const file = fileCaisses(etat, e);
  const ordre = general(etat, e).reverse();
  return (
    <BlocTable famille="objet" titre="Les caisses" aide="Le dernier de la course lance en premier" nu>
      <ol className="ts-crs-lignes">
        {ordre.map((cle) => {
          const v = etat.v[cle]!;
          const carte = carteDe(c.d, v.carte);
          const premier = file[0] === cle;
          const dit = (de: number) => ({ nom: 'caisse', donnees: { concurrent: cle, de } });
          return (
            <li key={cle} className={`ts-crs-ligne${v.joueurs ? ' ts-crs-nous' : ''}${premier ? ' ts-crs-attendue' : ''}`}>
              <b className="ts-crs-place-ligne">{general(etat, e).indexOf(cle) + 1}</b>
              <span className="ts-crs-vignette"><ImageVaisseau cle={cle} /></span>
              <span className="ts-crs-mots"><b>{v.nom}</b><small>{enPoints(pointsDe(v, e))}</small></span>
              <span className="ts-crs-de">
                {v.manche.d6 !== null ? <span className="ts-crs-resultat"><b>{v.manche.d6}</b><small>{carte ? carte.nom : v.manche.d6 >= 5 ? 'carte ramassée' : 'rien'}</small></span>
                  : carte ? <small>Tient déjà : {carte.nom}</small>
                  : !file.includes(cle) ? <small>Plus de caisse</small>
                  : v.joueurs ? <><ClavierNombre nom={`Dé ${deNom(v.nom)}`} de={1} a={6} colonnes={6} hauteur={48} marques={{ 5: { sens: 'bon' }, 6: { sens: 'bon' } }} disabled={!c.libre || !premier} onChoisir={(de) => void c.jouer(dit(de))} />
                    {premier && <DeApp famille="objet" nom={`L’app lance le dé ${deNom(v.nom)}`} onLancer={() => void c.lancer('1d6', dit, true)} />}</>
                  : <small>{premier ? 'À toi de lancer' : 'Lancera à son tour'}</small>}
              </span>
              {v.joueurs && carte && <span className="ts-crs-carte-ligne"><CarteTenue cle={cle} /></span>}
            </li>
          );
        })}
      </ol>
    </BlocTable>
  );
}
