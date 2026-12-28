import { Volume2, VolumeX } from 'lucide-react';
import { Fragment, useMemo, type ReactNode } from 'react';

import { useCoquille } from '../coquille/etat';
import type { PropsPanneauSeance } from '../coquille/registre';
import { useSeance } from '../donnees/contexte';
import { commandeFil } from '../gestes';
import { PanneauTable, ToucheSon, ToucheTable } from '../ui';
import { PANNEAU_VOLUME } from './bloc-sons';
import { commandeSon, useGestesRegie } from './gestes';
import { sonsOfferts, sousTitreDe, type SonOffert } from './modele';
import { sonsConnus, sonsDemandes } from './sons-regles';
import './regie.css';

/**
 * Every sound of the session. The scene in play first, by way of playing: the backgrounds add up, one music at a time, a
 * one-shot sound plays once; above it, what plays and is not of this scene: a touch stops it. Then the other scenes, in their
 * order: any sound of the evening can be played without leaving the scene. Each touch is a gesture of the session: any device that plays
 * its sound follows.
 */
export default function PanneauSons({ onFermer }: PropsPanneauSeance) {
  const { preparation, fil } = useSeance();
  const { ouvrir } = useCoquille();
  const g = useGestesRegie();
  const connus = useMemo(() => sonsConnus(preparation), [preparation]);
  const { scene, fonds, musiques, bruitages, ailleurs, autres } = sonsOfferts(preparation, fil.etat, connus);
  const ferme = g.fermee !== null;
  const rienNeJoue = sonsDemandes(fil.etat.son).length === 0;
  const groupe = (titre: string, note: string | null, sons: readonly SonOffert[]): ReactNode => sons.length > 0 && (
    <section className="ts-regie-groupe" aria-label={titre}>
      <h3 className="ts-regie-titre">{titre}{note && <small>· {note}</small>}</h3>
      <div className="ts-regie-touches">
        {sons.map((s) => <ToucheSon key={`${s.lecture}:${s.cle}`} titre={s.nom} lecture={s.lecture} joue={s.joue} disabled={ferme} onClick={() => void g.jouer([commandeSon(s)])} />)}
      </div>
    </section>
  );
  return (
    <PanneauTable
      titre="Sons" sousTitre={scene ? `${sousTitreDe(preparation, scene)}${autres.length > 0 ? ', puis les autres scènes' : ''}` : undefined} onFermer={onFermer}
      outils={<>
        <ToucheTable icone={Volume2} marge="serree" onClick={() => ouvrir(PANNEAU_VOLUME)}>Volume</ToucheTable>
        <ToucheTable icone={VolumeX} marge="serree" disabled={ferme || rienNeJoue} precision={rienNeJoue ? 'Rien ne joue' : undefined} onClick={() => void g.jouer([commandeFil('sons_couper', {})])}>Tout couper</ToucheTable>
      </>}
    >
      {g.fermee && <p className="ts-regie-vide" role="status">{g.fermee} : rien ne se lance d’ici.</p>}
      {groupe('D’une autre scène', 'un toucher les arrête', ailleurs)}
      {groupe('Fonds', 'ils s’ajoutent', fonds)}
      {groupe('Musiques', 'une à la fois', musiques)}
      {groupe('Bruitages', null, bruitages)}
      {fonds.length + musiques.length + bruitages.length === 0 && <p className="ts-regie-vide">Pas de son dans cette scène.</p>}
      {autres.map((a) => <Fragment key={a.scene.cle}>{groupe(sousTitreDe(preparation, a.scene), null, a.sons)}</Fragment>)}
    </PanneauTable>
  );
}
