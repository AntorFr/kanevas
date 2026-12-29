// The right-hand column of the game screen (card of the notes, « La colonne de droite, de haut en bas »): what the players
// see, the block of the moment, what comes next, what was just done (for a few seconds: its place is always kept, so nothing
// moves), the sounds. The last rolls are not here: they live in the panel « Dés et journal ». While the tablet is shown to the players nothing but the preview is in the page.
//
// It is also where the SOUND of the session comes out of this device: the column is mounted for as long as the game screen
// shows an open session, whatever the tab, the panel, or the side the tablet is turned to.
import { RotateCcw } from 'lucide-react';
import { useEffect, useMemo } from 'react';

import type { SonDemande } from '../../../../../../src/outils/table/seance/types-fil';
import { useSeance } from '../donnees/contexte';
import { ecouterGestes } from '../donnees/echo';
import { commandeSocle } from '../gestes';
import { ApercuEncadre, BlocEcranJoueurs } from '../joueurs';
import { BlocMoment } from '../regie/bloc-moment';
import { BlocSons } from '../regie/bloc-sons';
import { BlocSuite } from '../regie/bloc-suite';
import { useGestesRegie } from '../regie/gestes';
import { lecteurDe } from '../regie/lecteur';
import { PANNEAU_IMAGES } from '../regie/registre';
import { bruitagesDe, sonsConnus } from '../regie/sons-regles';
import { RegieTable, SectionRegie, ToucheTable } from '../ui';
import { useCoquille } from './etat';
import type { PropsRegieSeance } from './registre';
import '../regie/regie.css';

const SILENCE: SonDemande = { musique: null, fonds: {} };

/** The sound of the session, out of this device: what the session asks, each time it changes, and the one-shot sounds of the gestures sent from here. */
function useSortieDuSon(): void {
  const { acces, seance, preparation, fil } = useSeance();
  const connus = useMemo(() => sonsConnus(preparation), [preparation]);
  // A closed session plays nothing, whatever it still asks.
  const close = seance.entete.statut === 'close';
  const demande = close ? SILENCE : fil.etat.son;
  useEffect(() => { lecteurDe(acces).accorder(demande, connus); }, [acces, demande, connus]);
  // A one-shot sound is no state: it would go on to its end over a session that is over.
  useEffect(() => { if (close) lecteurDe(acces).taireBruitages(); }, [acces, close]);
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

export default function RegieSeance({ messages, moment }: PropsRegieSeance) {
  const { montrable, rendreMontrable } = useCoquille();
  const close = useSeance().seance.entete.statut === 'close';
  useSortieDuSon();
  if (montrable) return <RegieTable modeJoueur apercu={<ApercuEncadre />} onRevenir={() => rendreMontrable(false)} />;
  return (
    <RegieTable
      ecran={<><BlocClose /><BlocEcranJoueurs panneauImages={PANNEAU_IMAGES} /></>}
      tour={<>{!close && <BlocMoment />}{!close && moment}<BlocSuite /></>}
      journal={<div className="ts-geste-place">{messages}</div>}
      sons={<BlocSons />}
    />
  );
}
