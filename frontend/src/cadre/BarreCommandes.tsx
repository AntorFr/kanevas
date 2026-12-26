import { Ellipsis } from 'lucide-react';
import { useMemo, type Ref } from 'react';

import { useVue } from '../cadre-contexte';
import { BoutonIcone, Menu, type EntreeMenu } from '../ui';
import { BasculeMode } from './BasculeMode';
import { ControleModes, useBasculerMode } from './ControleModes';
import { controleDessine, modesOuverts, type ModeOutil } from './modes';
import { TELEPHONE, useMedia } from './media';
import { BoutonsCommandes, type CommandeSurface, type CommandesDeclarees, type ModesDeclares } from './surface';

/**
 * The commands row of the surface frame (`.commandes`, AD-surfaces-4): the place of the mode control, the Mode toggle (GM), the tool's
 * commands, « Commandes » when there is something in it, the assistant's slot last. It never wraps. Below 760 px everything but the
 * assistant is a line of « Commandes » (the Mode toggle last, as one line « Mode MJ · activé »); there is no other threshold.
 */
export function BarreCommandes({ serre = false, commandes, modesCadre = null, dernier = null, modes, role, refModes, refOutil }: { serre?: boolean; commandes: CommandesDeclarees | null; modesCadre?: ModesDeclares | null; dernier?: CommandeSurface | null; modes?: ModeOutil[]; role?: 'mj' | 'joueur'; refModes: Ref<HTMLDivElement>; refOutil: Ref<HTMLDivElement> }) {
  const { mode, setMode, bascule } = useVue();
  const telephone = useMedia(TELEPHONE);
  const ouverts = useMemo(() => modesOuverts(modes, role, mode === 'joueur'), [modes, role, mode]);
  const dessine = controleDessine(ouverts);
  const { basculerMode, courant, occupe } = useBasculerMode(ouverts);
  const ouvertsCadre = useMemo<ModeOutil[]>(() => (modesCadre?.modes ?? []).map((m) => ({ ...m, chemin: '' })), [modesCadre]);
  // A screen's `ModesSurface` draws its control itself from 760 px (a portal); below, its control is the first line of « Commandes ».
  const controleDeclare = dessine ? <ControleModes ouverts={ouverts} courant={courant} occupe={occupe} onBasculer={basculerMode} /> : null;
  const controle = controleDeclare ?? (modesCadre ? <ControleModes ouverts={ouvertsCadre} courant={modesCadre.valeur} occupe={false} onBasculer={(m) => { if (m.cle !== modesCadre.valeur) modesCadre.onChoisir(m.cle); }} /> : null);
  const entrees = useMemo(() => {
    const sortie: EntreeMenu[] = [];
    // Below 760 px the control is the first line of « Commandes », full width.
    if (telephone && controle) sortie.push({ contenu: controle });
    if (telephone) {
      for (const c of commandes?.principales ?? []) sortie.push({ libelle: c.libelle, icone: c.icone, onChoisir: c.onChoisir, impossible: c.impossible, coche: c.appuye });
    }
    sortie.push(...(commandes?.secondaires ?? []));
    if (telephone && bascule) {
      sortie.push({ libelle: `Mode ${mode === 'joueur' ? 'Joueur' : 'MJ'} · activé`, onChoisir: () => setMode(mode === 'joueur' ? 'mj' : 'joueur') });
    }
    if (telephone && dernier) sortie.push({ libelle: dernier.libelle, icone: dernier.icone, onChoisir: dernier.onChoisir, impossible: dernier.impossible });
    return sortie;
  }, [commandes, telephone, bascule, mode, setMode, controle, dernier]);

  return (
    <div className="commandes">
      <div className="commandes-modes" ref={refModes}>
        {!telephone && controleDeclare}
      </div>
      {bascule && !telephone && <BasculeMode compact={serre} />}
      <div className="commandes-outil" ref={refOutil}>
        {!telephone && <BoutonsCommandes commandes={commandes?.principales ?? []} />}
      </div>
      {entrees.length > 0 && <Menu etiquette="Commandes" icone={Ellipsis} entrees={entrees} />}
      {!telephone && dernier?.icone && (
        <BoutonIcone etiquette={dernier.libelle} icone={dernier.icone} aria-pressed={dernier.appuye} disabled={dernier.impossible} onClick={dernier.onChoisir} />
      )}
      <span id="assistant-bouton" className="emplacement-assistant" />
    </div>
  );
}
