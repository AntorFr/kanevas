import { Minus, Plus, Siren } from 'lucide-react';
import type { ReactNode } from 'react';

import { useCoquille } from '../coquille/etat';
import type { CleOnglet } from '../coquille/onglets';
import { useSeance } from '../donnees/contexte';
import { commandeFil } from '../gestes';
import { useVueDuMj } from '../joueurs/apercu';
import { fichierDe } from '../notes/modele';
import { RegieTour, ToucheTable } from '../ui';
import { useGestesRegie } from './gestes';
import { VUE_VIDE, momentDe, type CalqueDuMoment, type Moment } from './modele';
import './regie.css';

const ONGLETS_DU_COMBAT: readonly CleOnglet[] = ['combat', 'vaisseaux', 'course'];

/**
 * The block of the moment. While an episode runs: its order shown to the players or not, and the alert. Outside of one: the
 * tracker of the scene with the key of its next stage, and its counter, one more or one less. A layer that is laid is taken off
 * by the same key; a stage or a point is taken back by « Annuler », or set in the enlarged view. With nothing to offer the
 * block is not there.
 */
export function BlocMoment() {
  const { acces, preparation, fil } = useSeance();
  const { vue } = useVueDuMj();
  const { onglet } = useCoquille();
  const g = useGestesRegie();
  const { initiative, suivi, compteur, alerte } = momentDe(preparation, fil.etat, vue ?? VUE_VIDE, ONGLETS_DU_COMBAT.includes(onglet));
  const basculer = (c: CalqueDuMoment) => () => void g.jouer([commandeFil('calque', { calque: c.cle, pose: c.pose ? null : c.calque })]);
  // Beside a counter the alert is a key of its line; while it sounds, its way back takes the whole width, as in a fight.
  const surLaLigne = compteur !== undefined && alerte !== undefined && !alerte.pose;
  const plus: ReactNode = (suivi || compteur) && (
    <>
      {suivi && <Suivi suivi={suivi} image={suivi.image === null ? null : fichierDe(preparation, suivi.image)?.media ?? null} adresse={(m) => acces.adresseMedia(m)} fermee={g.fermee !== null} onAller={(jalon) => void g.jouer([commandeFil('jalon', { suivi: suivi.suivi, jalon })])} />}
      {compteur && (
        <div className="ts-regie-compteur">
          <ToucheTable forme="icone" icone={Minus} nom={`${compteur.nom} : un de moins`} disabled={g.fermee !== null || compteur.valeur <= 0} onClick={() => void g.jouer([commandeFil('compteur', { sur: compteur.sur, delta: -1 })])} />
          <ToucheTable icone={Plus} marge="serree" large nom={`${compteur.nom} : un de plus, ${compteur.valeur} maintenant`} disabled={g.fermee !== null || compteur.valeur >= (compteur.max ?? Infinity)} onClick={() => void g.jouer([commandeFil('compteur', { sur: compteur.sur, delta: 1 })])}>
            <span className="ts-regie-compteur-nom">{compteur.nom}</span><b className="ts-regie-valeur">{compteur.valeur}</b>
          </ToucheTable>
          {surLaLigne && <ToucheTable variante="danger" marge="serree" icone={Siren} choisie={false} onClick={basculer(alerte)}>Alerte</ToucheTable>}
        </div>
      )}
    </>
  );
  return (
    <RegieTour
      initiative={initiative && { montree: initiative.pose, onBasculer: basculer(initiative) }}
      alerte={alerte && !surLaLigne ? { sonne: alerte.pose, onBasculer: basculer(alerte) } : undefined}
    >
      {plus}
    </RegieTour>
  );
}

/** A tracker: the picture and the name of its stage, where it stands, and the key of the next one. */
function Suivi({ suivi: s, image, adresse, fermee, onAller }: { suivi: NonNullable<Moment['suivi']>; image: string | null; adresse: (media: string) => string; fermee: boolean; onAller: (jalon: string) => void }) {
  const suivant = s.jalons[s.rang + 1];
  return (
    <div className="ts-regie-suivi">
      {image !== null && <img src={adresse(image)} alt="" />}
      <div className="ts-regie-suivi-mots">
        <b>{s.jalons[s.rang]?.nom ?? s.nom}</b>
        <small>{s.rang < 0 ? 'Pas commencé' : `${s.rang + 1} sur ${s.jalons.length}`}{s.pose ? '' : ', caché aux joueurs'}</small>
      </div>
      <ToucheTable marge="etroite" disabled={fermee || !suivant} nom={suivant ? `${s.nom} : passer à « ${suivant.nom} »` : `${s.nom} : c’est la dernière étape`} onClick={() => { if (suivant) onAller(suivant.cle); }}>{s.rang < 0 ? 'Commencer' : 'Suivant'}</ToucheTable>
    </div>
  );
}
