// The fight on the ground, for the players' screen: who plays and who follows, in pictures. The view it draws carries no figure of
// anyone but the round (`schemaVueSol`), and this drawing asks for none.
import type { VueSol } from '../../../../../../src/outils/swn/seance/sol';
import { OrdreJoueurs, tetesDe } from '../../../table/seance/joueurs/ordre';
import type { PropsVueJoueurs } from '../../../table/seance/modules';

export default function VueJoueursSol({ place, donnees, annuaire, calme, adresseMedia }: PropsVueJoueurs) {
  const d = donnees as VueSol; // the core has read it by `schemaVueSol` before it left
  // Before the first round there is no order yet: as a layer it leaves the picture alone, on its own it says what to do.
  if (d.phase === 'preparation') return place === 'calque' ? null : <div className="tsj-centre"><b>Lancez l’initiative !</b></div>;
  if (d.liste.length === 0) return null;
  return <OrdreJoueurs tetes={tetesDe(d.liste, annuaire, adresseMedia)} tour={d.tour} round={d.round} calme={calme} />;
}
