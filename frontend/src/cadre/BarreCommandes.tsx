import { Ellipsis } from 'lucide-react';
import { useMemo, type Ref } from 'react';

import { useVue } from '../cadre-contexte';
import { Menu, type EntreeMenu } from '../ui';
import { BasculeMode } from './BasculeMode';
import { TELEPHONE, useMedia } from './media';
import { BoutonsCommandes, type CommandesDeclarees } from './surface';

/**
 * The commands row of the surface frame (`.commandes`, AD-surfaces-4): the place of the mode control, the Mode toggle (GM), the tool's
 * commands, « Commandes » when there is something in it, the assistant's slot last. It never wraps. Below 760 px everything but the
 * assistant is a line of « Commandes » (the Mode toggle last, as one line « Mode MJ · activé »); there is no other threshold.
 */
export function BarreCommandes({ commandes, refModes, refOutil }: { commandes: CommandesDeclarees | null; refModes: Ref<HTMLDivElement>; refOutil: Ref<HTMLDivElement> }) {
  const { mode, setMode, bascule } = useVue();
  const telephone = useMedia(TELEPHONE);
  const entrees = useMemo(() => {
    const sortie: EntreeMenu[] = [];
    if (telephone) {
      for (const c of commandes?.principales ?? []) sortie.push({ libelle: c.libelle, icone: c.icone, onChoisir: c.onChoisir, impossible: c.impossible });
    }
    sortie.push(...(commandes?.secondaires ?? []));
    if (telephone && bascule) {
      sortie.push({ libelle: `Mode ${mode === 'joueur' ? 'Joueur' : 'MJ'} · activé`, onChoisir: () => setMode(mode === 'joueur' ? 'mj' : 'joueur') });
    }
    return sortie;
  }, [commandes, telephone, bascule, mode, setMode]);

  return (
    <div className="commandes">
      <div className="commandes-modes" ref={refModes} />
      {bascule && !telephone && <BasculeMode />}
      <div className="commandes-outil" ref={refOutil}>
        {!telephone && <BoutonsCommandes commandes={commandes?.principales ?? []} />}
      </div>
      {entrees.length > 0 && <Menu etiquette="Commandes" icone={Ellipsis} entrees={entrees} />}
      <span id="assistant-bouton" className="emplacement-assistant" />
    </div>
  );
}
