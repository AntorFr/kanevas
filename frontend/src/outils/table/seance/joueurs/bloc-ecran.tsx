import { useCoquille } from '../coquille/etat';
import { useSeance } from '../donnees/contexte';
import { RegieEcran } from '../ui';
import { ApercuJoueurs, useVueDuMj } from './apercu';
import { useGestesEcran } from './gestes';
import { direVue, etatDeLEcran } from './reglages';

/** The key of the panel of the enlarged view, in the registry of the shell. */
export const PANNEAU_ECRAN = 'ecran-joueurs';

/**
 * The first block of the right-hand column: what the players see, small, and in words; hide everything, or put it back. A touch on the
 * preview opens the enlarged view. `panneauImages` is the key of the panel of the pictures. Nothing of it is for the players' eyes: the
 * column does not draw it while the tablet is shown to them (`ApercuJoueurs` alone may be).
 */
export function BlocEcranJoueurs({ panneauImages = 'images', branche }: { panneauImages?: string; branche?: boolean }) {
  const { preparation, fil } = useSeance();
  const { panneau, ouvrir, fermer } = useCoquille();
  const { vue, echec: illisible } = useVueDuMj();
  const { ouvert, echec, faire } = useGestesEcran();
  const basculer = (cle: string): void => (panneau === cle ? fermer() : ouvrir(cle));
  const etat = vue ? etatDeLEcran(vue, branche) : 'rien';
  const phrase = vue ? (etat === 'debranche' ? undefined : direVue(preparation, fil.etat, vue) ?? undefined) : illisible ? 'Leur écran ne se lit pas' : 'Lecture de leur écran…';
  return (
    <RegieEcran etat={etat} phrase={phrase} apercu={<ApercuJoueurs />} agrandi={panneau === PANNEAU_ECRAN} onAgrandir={() => basculer(PANNEAU_ECRAN)}
      imagesOuvertes={panneau === panneauImages} onImages={() => basculer(panneauImages)}
      masque={fil.etat.ecran.garde !== null} onMasquer={() => { if (ouvert) void faire('masquer', {}); }} onRemettre={() => { if (ouvert) void faire('remettre_ecran', {}); }}>
      {echec && <p className="ts-ecran-echec" role="alert">{echec}</p>}
    </RegieEcran>
  );
}
