// The right-hand column of the game screen, as far as the slices built so far fill it: what the players see, and the last
// rolls. The block of the moment, what comes next and the sounds have no component of their own yet: they are left out, not
// faked. While the tablet is shown to the players nothing but the preview is in the page.
import { ApercuJoueurs, BlocEcranJoueurs } from '../joueurs';
import { JetsDeSeance } from '../journal/des';
import { RegieTable } from '../ui/regie';
import { useCoquille } from './etat';

export default function RegieSeance() {
  const { montrable, rendreMontrable } = useCoquille();
  if (montrable) return <RegieTable modeJoueur apercu={<ApercuJoueurs />} onRevenir={() => rendreMontrable(false)} />;
  return <RegieTable ecran={<BlocEcranJoueurs />} journal={<JetsDeSeance />} />;
}
