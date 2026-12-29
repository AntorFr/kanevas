import { Unplug } from 'lucide-react';
import { useState } from 'react';

import { Alerte, BoiteDialogue, Bouton } from '../../../../ui';
import { rompreBail } from '../donnees/rupture';
import { estErreurAcces } from '../donnees/port';
import type { SeanceLue } from '../../../../../../src/outils/table/seance/portes';

/**
 * On the SITE, beside « La séance se joue sur … »: takes the session back from a device that will not bring it back (lost,
 * broken). Draws nothing when no device holds it. `onRompue` reads the page again.
 */
export function RompreEmprunt({ univers, seance, onRompue, rompre = rompreBail }: { univers: number; seance: Pick<SeanceLue, 'cle' | 'titre' | 'bail'>; onRompue: () => unknown; rompre?: typeof rompreBail }) {
  const [ouvert, setOuvert] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [echec, setEchec] = useState<string | null>(null);
  const { bail } = seance;
  if (bail?.statut !== 'actif') return null;
  const confirmer = async (): Promise<void> => {
    setEnCours(true);
    setEchec(null);
    try {
      await rompre(univers, seance.cle, bail.bail);
      setOuvert(false);
      await onRompue();
    } catch (e) {
      setEchec(estErreurAcces(e, 'indisponible') ? 'Kanevas ne répond pas. Réessayez dans un moment.' : 'L’appareil ne tient peut-être plus cette séance : rechargez la page.');
    } finally {
      setEnCours(false);
    }
  };
  return (
    <>
      <Bouton petit icone={Unplug} onClick={() => { setEchec(null); setOuvert(true); }}>Reprendre sans l’appareil</Bouton>
      {ouvert && (
        <BoiteDialogue
          titre={`Reprendre « ${seance.titre} » sans attendre l’appareil ?`} action="Reprendre la séance" icone={Unplug} enCours={enCours}
          texte={`La séance s’écrit de nouveau ici, là où elle en était quand « ${bail.appareil || 'l’appareil'} » l’a emportée ou l’a envoyée pour la dernière fois. Ce qui s’y joue encore n’est pas perdu, mais il sera rangé à part à son retour.`}
          onFermer={() => setOuvert(false)} onConfirmer={() => void confirmer()}
        >{echec !== null && <Alerte>{echec}</Alerte>}</BoiteDialogue>
      )}
    </>
  );
}
