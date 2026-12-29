import { fileCaisses, general, pointsDe } from '../../../../../../src/outils/swn/seance/course-regles';
import { ClavierNombre } from '../../../table/seance/ui';
import { DeApp, ImageVaisseau } from './commun';
import { CarteTenue } from './actions';
import { useCourse } from './contexte';
import { carteDe, deNom, enPoints } from './modele';

/**
 * The crates, in the order of the race: the last one rolls first, and the line that is awaited is ringed. A die said by the players, or
 * rolled by the app; the ships of the GM follow by themselves.
 */
export function Caisses() {
  const c = useCourse();
  const { etat, e } = c;
  const file = fileCaisses(etat, e);
  return (
    <ol className="ts-crs-plaque ts-crs-lignes ts-crs-hautes" aria-label="Les caisses">
      {general(etat, e).map((cle, i) => {
        const v = etat.v[cle]!;
        const carte = carteDe(c.d, v.carte);
        const premier = file[0] === cle;
        const { d6 } = v.manche;
        const dit = (de: number) => ({ nom: 'caisse', donnees: { concurrent: cle, de } });
        return (
          <li key={cle} className={`ts-crs-ligne ts-crs-ligne-caisse${v.joueurs ? ' ts-crs-nous' : ''}${premier ? ' ts-crs-attendue' : ''}`}>
            <b className="ts-crs-place-ligne">{i + 1}</b>
            <span className="ts-crs-vignette"><ImageVaisseau cle={cle} nue /></span>
            <span className="ts-crs-mots"><b>{v.nom}</b><small>{enPoints(pointsDe(v, e))}</small></span>
            <span className="ts-crs-de">
              {v.joueurs && carte ? <CarteTenue cle={cle} />
                : d6 !== null ? <span className="ts-crs-mots"><b>{carte ? carte.nom : d6 >= 5 ? 'Carte ramassée' : 'Manquée'}</b><small>Dé {d6}{carte && ` : ${carte.texte}`}</small></span>
                : carte ? <span className="ts-crs-mots"><b>{carte.nom}</b><small>Déjà en main</small></span>
                : !file.includes(cle) ? <small>Plus de caisse</small>
                : v.joueurs ? <><ClavierNombre nom={`Dé ${deNom(v.nom)}`} de={1} a={6} colonnes={6} hauteur={48} marques={{ 5: { sens: 'bon' }, 6: { sens: 'bon' } }} disabled={!c.libre || !premier} onChoisir={(de) => void c.jouer(dit(de))} />
                  <DeApp famille="objet" ferme={!premier} nom={`L’app lance le dé ${deNom(v.nom)}`} onLancer={() => void c.lancer('1d6', dit, true)} /></>
                : <small>{premier ? 'À toi de lancer' : 'Lancera à son tour'}</small>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
