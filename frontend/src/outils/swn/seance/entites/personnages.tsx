import { LayoutGrid } from 'lucide-react';
import { useEffect, useRef, type PointerEvent } from 'react';

import { useCoquille, useSelectionDeVue } from '../../../table/seance/coquille/etat';
import { RubanTable } from '../../../table/seance/ui';
import { AvisGeste, Pied, PortraitDe } from './commun';
import { FichePj } from './fiche-pj';
import { FichePnj } from './fiche-pnj';
import { Galerie, GalerieMontrable } from './galerie';
import { estMontre, gensDe, toutLeMonde, voisin, type Personne } from './lecture';
import { useMemoire } from './memoire';
import { MondeDeLaSeance, useMonde } from './monde';

/** A swipe: this wide at least, and this flat at most. Anything else is a touch, or a scroll. */
const [LARGE, PLAT] = [90, 60];
/** What a finger sets, or scrolls sideways, is not a swipe. */
const TOUCHABLES = 'button, input, select, textarea, nav, [role="dialog"], [role="alertdialog"]';

function useBalayage(onPas: (pas: 1 | -1) => void) {
  const depart = useRef<{ x: number; y: number } | null>(null);
  return {
    onPointerDown: (e: PointerEvent) => { depart.current = e.pointerType !== 'mouse' && !(e.target as Element).closest(TOUCHABLES) ? { x: e.clientX, y: e.clientY } : null; },
    onPointerCancel: () => { depart.current = null; },
    onPointerUp: (e: PointerEvent) => {
      const d = depart.current;
      depart.current = null;
      if (d && Math.abs(e.clientX - d.x) > LARGE && Math.abs(e.clientY - d.y) < PLAT) onPas(e.clientX < d.x ? 1 : -1);
    },
  };
}

function Ecran() {
  const monde = useMonde();
  const { montrable } = useCoquille();
  const { ouverte, tenue } = useMemoire();
  const gens = gensDe(monde);
  const tous = toutLeMonde(gens);
  const x = montrable ? undefined : tous.find((y) => y.cle === ouverte);
  const ouvrir = (cle: string | null) => tenue.changer({ ouverte: cle, jet: null });
  // « Retour à la séance », from the whole sheet: the sheet that was left, when that person is still there.
  useSelectionDeVue(() => (x ? [x.cle] : []), ([cle]) => { if (tous.some((y) => y.cle === cle)) ouvrir(cle!); });
  const balayage = useBalayage((pas) => { if (x) ouvrir(voisin(tous, x.cle, pas)); });
  const page = useRef<HTMLDivElement>(null);
  // Another sheet starts at its top.
  useEffect(() => { page.current?.scrollTo({ top: 0 }); }, [x?.cle]);
  if (montrable) return <div className="ts-ent"><div className="ts-ent-defile"><GalerieMontrable gens={gens} /></div><div className="ts-ent-pied"><AvisGeste parmi={gens.joueurs} /></div></div>;
  const visage = (y: Personne) => ({ cle: y.cle, nom: y.nom, image: <PortraitDe personne={y} taille="plein" eteint={y.hors} />, montre: estMontre(monde.fil, y.vue) });
  return (
    <div className="ts-ent">
      {x && <div className="ts-ent-ruban"><RubanTable retour={{ icone: LayoutGrid, nom: 'Tous les personnages', onToucher: () => ouvrir(null) }} groupes={[gens.joueurs, gens.ici, gens.ailleurs].map((g) => g.map(visage))} courant={x.cle} onChoisir={ouvrir} /></div>}
      <div className="ts-ent-defile" ref={page} {...(x ? balayage : {})}>
        {!x ? <Galerie gens={gens} onOuvrir={ouvrir} /> : x.genre === 'pj' ? <FichePj key={x.cle} participant={x.cle} /> : <FichePnj key={x.cle} personne={x} />}
      </div>
      <Pied />
    </div>
  );
}

/** The part « Personnages » of the game screen: everyone, then the sheet of one of them. */
export default function Personnages() {
  return <MondeDeLaSeance><Ecran /></MondeDeLaSeance>;
}
