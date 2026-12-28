// The part « Combat » of the game screen: the fights on the ground of the session, and the one that is open.
import { useCoquille } from '../../../table/seance/coquille/etat';
import { MondeDeLaSeance, useMonde } from '../entites/monde';
import { Conduite } from './conduite';
import { useCombat } from './crochets';
import { combatsDe } from './lecture';
import { Liste } from './liste';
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
  const combats = combatsDe(monde, profils);
  // Nothing chosen yet: the fight under way opens by itself, the screen was left in the middle of it. A finished one goes back to the list.
  const vise = choisi === undefined ? combats.find((c) => c.statut === 'cours')?.episode ?? null : choisi;
  const c = useCombat(vise !== null && monde.fil.episodes[vise]?.statut === 'en_cours' ? vise : null);
  const onListe = () => tenue.changer({ episode: null, regarde: null, saisie: null });
  if (montrable) return <div className="ts-sol"><CombatMontrable c={c} /></div>;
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
