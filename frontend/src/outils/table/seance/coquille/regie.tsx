// The right-hand column of the game screen (card of the notes, « La colonne de droite, de haut en bas »): what the players
// see, the block of the moment, what comes next, the sounds. The last rolls are not here: they live in the panel « Dés et
// journal ». While the tablet is shown to the players nothing but the preview is in the page.
//
// It is also where the SOUND of the session comes out of this device: the column is mounted for as long as the game screen
// shows an open session, whatever the tab, the panel, or the side the tablet is turned to.
import { RotateCcw } from 'lucide-react';
import { useEffect, useMemo } from 'react';

import { useSeance } from '../donnees/contexte';
import { ecouterGestes } from '../donnees/echo';
import { commandeSocle } from '../gestes';
import { ApercuJoueurs, BlocEcranJoueurs } from '../joueurs';
import { BlocMoment } from '../regie/bloc-moment';
import { BlocSons } from '../regie/bloc-sons';
import { BlocSuite } from '../regie/bloc-suite';
import { useGestesRegie } from '../regie/gestes';
import { lecteurDe } from '../regie/lecteur';
import { PANNEAU_IMAGES } from '../regie/registre';
import { bruitagesDe, sonsConnus } from '../regie/sons-regles';
import { RegieTable, SectionRegie, ToucheTable } from '../ui';
import { useCoquille } from './etat';
import '../regie/regie.css';

/** The sound of the session, out of this device: what the session asks, each time it changes, and the one-shot sounds of the gestures sent from here. */
function useSortieDuSon(): void {
  const { acces, preparation, fil } = useSeance();
  const connus = useMemo(() => sonsConnus(preparation), [preparation]);
  const demande = fil.etat.son;
  useEffect(() => { lecteurDe(acces).accorder(demande, connus); }, [acces, demande, connus]);
  useEffect(() => ecouterGestes(acces, (r) => lecteurDe(acces).jouer(bruitagesDe(r.entrees.map((e) => e.entree), connus))), [acces, connus]);
  // The screen leaves: in a browser the sound stops with it; in the app it goes on, and the home says what plays.
  useEffect(() => () => lecteurDe(acces).fermer(), [acces]);
}

/** A closed session plays nothing: the column says so first, with the key that opens it again. */
function BlocClose() {
  const { seance } = useSeance();
  const g = useGestesRegie();
  // (the menu « … » of the shell has the same key, and the one that closes)
  if (seance.entete.statut !== 'close') return null;
  return (
    <SectionRegie nom="Séance close" className="ts-regie-etat">
      <p className="ts-regie-note">La séance est close : rien ne s’y écrit.</p>
      <ToucheTable icone={RotateCcw} large disabled={g.occupe} onClick={() => void g.jouer([commandeSocle('rouvrir')])}>Rouvrir la séance</ToucheTable>
    </SectionRegie>
  );
}

export default function RegieSeance() {
  const { montrable, rendreMontrable } = useCoquille();
  useSortieDuSon();
  if (montrable) return <RegieTable modeJoueur apercu={<ApercuJoueurs />} onRevenir={() => rendreMontrable(false)} />;
  return (
    <RegieTable
      ecran={<><BlocClose /><BlocEcranJoueurs panneauImages={PANNEAU_IMAGES} /></>}
      tour={<><BlocMoment /><BlocSuite /></>}
      sons={<BlocSons />}
    />
  );
}
