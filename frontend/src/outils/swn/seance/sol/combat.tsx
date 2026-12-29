// The part « Combat » of the game screen: every fight of the session, and the one that is open, on the ground or between ships.
import { useEffect } from 'react';

import { useCoquille } from '../../../table/seance/coquille/etat';
import { MondeDeLaSeance, useMonde } from '../entites/monde';
import { CombatSpatial, SpatialMontrable } from '../espace/combat-spatial';
import { Conduite } from './conduite';
import { useCombat } from './crochets';
import { Liste } from './liste';
import { combatEnCours, estEspace, tousLesCombats } from './liste-combats';
import { useMemoire } from './memoire';
import { CombatMontrable } from './montrable';
import { Preparation } from './preparation';
import { useProfils } from './profils';
import './sol.css';

function Ecran() {
  const monde = useMonde();
  const { montrable } = useCoquille();
  const { profils } = useProfils();
  const { episode: choisi, tenue } = useMemoire();
  const combats = tousLesCombats(monde, profils);
  // Nothing chosen yet: the fight under way opens by itself, the screen was left in the middle of it. A finished one goes back to the list.
  const vise = choisi === undefined ? combatEnCours(combats) : choisi;
  const episode = vise !== null && monde.fil.episodes[vise]?.statut === 'en_cours' ? vise : null;
  const spatial = episode !== null && estEspace(monde, episode);
  const c = useCombat(spatial ? null : episode);
  // The list is where one goes to change fights, not where the tab stays: coming back to it brings the fight under way.
  useEffect(() => () => { if (tenue.lire().episode === null) tenue.changer({ episode: undefined }); }, [tenue]);
  const onListe = () => tenue.changer({ episode: null, regarde: null, saisie: null });
  if (montrable) return <div className="ts-sol">{spatial ? <SpatialMontrable episode={episode} /> : <CombatMontrable c={c} />}</div>;
  if (spatial) return <CombatSpatial key={episode} episode={episode} onListe={onListe} />;
  return (
    <div className="ts-sol">
      {!c ? (!monde.pret && combats.length === 0 ? <p className="ts-vide">Lecture des combats…</p> : <Liste combats={combats} />)
        : c.etat.phase === 'preparation' ? <Preparation c={c} onListe={onListe} /> : <Conduite c={c} onListe={onListe} />}
    </div>
  );
}

export default function Combat() {
  return <MondeDeLaSeance><Ecran /></MondeDeLaSeance>;
}
