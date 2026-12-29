import { useSeance } from '../donnees/contexte';
import { ApercuEcran } from '../ui';
import { etatDeLEcran, manifesteDe } from './reglages';
import { useVueTenue, type VueTenue } from './tenue-vue';
import { VueJoueurs } from './vue-joueurs';

/** What the players see, read through the access of the GM: the very view of the television. */
export function useVueDuMj(): VueTenue {
  return useVueTenue(useSeance().acces);
}

/** The drawing of the players' screen in the game screen of the GM: `VueJoueurs`, with the addresses of the GM's access. */
export function ApercuJoueurs() {
  const { acces, preparation } = useSeance();
  const { vue } = useVueDuMj();
  if (!vue) return null;
  return (
    <VueJoueurs vue={vue} adresseMedia={(jeton) => acces.adresseMediaVue(jeton)} adresseArtefact={(cle, chemin) => acces.adresseArtefact(cle, chemin)}
      entree={(cle) => manifesteDe(preparation, cle)?.entree} />
  );
}

/** The same drawing in its frame, that nobody can touch: all the column holds while the tablet is shown to the players. */
export function ApercuEncadre() {
  const { vue } = useVueDuMj();
  return <ApercuEcran etat={vue ? etatDeLEcran(vue) : 'rien'}><ApercuJoueurs /></ApercuEcran>;
}
