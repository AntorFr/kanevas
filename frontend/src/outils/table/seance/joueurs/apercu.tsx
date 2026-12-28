import { useSeance } from '../donnees/contexte';
import { manifesteDe } from './reglages';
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
