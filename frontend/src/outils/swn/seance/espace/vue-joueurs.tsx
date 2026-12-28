import type { VueEspace } from '../../../../../../src/outils/swn/seance/espace';
import { OrdreJoueurs, tetesDe } from '../../../table/seance/joueurs';
import type { PropsVueJoueurs } from '../../../table/seance/modules';

/**
 * The space fight on the players' screen: who plays, who comes next, the round. No figure of any ship: the view the server gives
 * has none. A ship kept as a shape has its name of this episode, or none at all; when a hidden one plays, nobody is lit.
 */
export default function VueJoueursEspace({ donnees, annuaire, calme, adresseMedia }: PropsVueJoueurs) {
  const vue = donnees as VueEspace;
  // Before the first turn nobody has an order to show yet.
  if (vue.phase !== 'cours') return null;
  const tetes = tetesDe(vue.ordre.map((x, i) => ({ qui: x.qui ?? `inconnu ${i}`, a_nous: x.a_nous, a_terre: x.sorti })), annuaire, adresseMedia);
  return <OrdreJoueurs tetes={tetes} tour={vue.tour} round={vue.round} forme="vaisseaux" calme={calme} />;
}
