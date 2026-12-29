// The pieces the screens of a fight share: a face in the frame of its side, a box of hit points, the states someone is under.
import { EyeOff, UserRound } from 'lucide-react';
import type { ReactNode } from 'react';

import type { EtatSol } from '../../../../../../src/outils/swn/seance/sol';
import { useMedia } from '../entites/monde';
import { Camp, CaseTable, Etiquette, Etiquettes, Portrait, ToucheTable, type FamilleTable, type TeteOrdre } from '../../../table/seance/ui';
import type { CombatOuvert } from './crochets';
import type { Combattant, Membre } from './lecture';

export function VisageDe({ de, taille = 'plein' }: { de: Pick<Combattant, 'nom' | 'media' | 'camp' | 'hors'>; taille?: number | 'plein' }) {
  const media = useMedia();
  return <Camp camp={de.camp} mot={false}><Portrait nom={de.nom} src={media(de.media)} taille={taille} eteint={de.hors} /></Camp>;
}
/** What the players see of someone, when it is not their picture. */
export const marqueDe = (x: Pick<Combattant, 'vue'>): TeteOrdre['marque'] =>
  x.vue === 'portrait' ? undefined : x.vue === 'cache' ? { icone: <EyeOff size={14} strokeWidth={2} />, dit: 'caché aux joueurs' } : { icone: <UserRound size={14} strokeWidth={2} />, dit: 'en silhouette pour les joueurs' };

/** The hit points left, in a box, never a gauge: a touch sets them. */
export function PvDe({ nom, pv, onToucher, disabled }: { nom: string; pv: number; onToucher: () => void; disabled?: boolean }) {
  return <CaseTable seule famille="sante" nom={`${nom}, points de vie`} valeur={pv} etat={pv === 0 ? 'zero' : undefined} geste="régler" disabled={disabled} onToucher={onToucher} />;
}
/** « Gardes du relais » alone, « Gardes du relais ×4 » in number. */
export const nomEnNombre = (x: Pick<Combattant, 'nom' | 'effectif' | 'debout'>, nombre = x.effectif): string => (x.effectif > 1 ? `${x.nom} ×${nombre}` : x.nom);
export const nomDuMembre = (x: Pick<Combattant, 'nom' | 'effectif'>, m: Pick<Membre, 'numero'> | null): string => (m === null || x.effectif < 2 ? x.nom : `${x.nom} n° ${m.numero}`);

const FAMILLES_ETATS: Record<string, FamilleTable> = { a_terre: 'sante', en_feu: 'combat', sonne: 'combat', a_couvert: 'comp' };
const MOMENTS: Record<string, string> = { fin_tour_cible: 'Jusqu’à la fin de son prochain tour.', fin_tour_source: 'Jusqu’à la fin du tour de celui qui l’a posé.', debut_tour_cible: 'Jusqu’au début de son prochain tour.' };
/** The states someone is under: a touch says what one does, and takes it off. */
export function EtatsDe({ c, qui }: { c: CombatOuvert; qui: string }) {
  const siens = Object.entries(c.etat.etats).filter(([, e]) => e.sur === qui);
  if (siens.length === 0) return null;
  const seul = (c.tous.find((x) => x.cle === qui)?.effectif ?? 1) < 2;
  return (
    <Etiquettes>
      {siens.map(([nom, e]) => {
        const reste = e.fin?.round === undefined ? undefined : Math.max(0, e.fin.round - c.etat.round);
        return (
          <Etiquette key={nom} nom={e.membre === null || seul ? e.nom : `${e.nom}, n° ${e.membre.slice(1)}`} famille={FAMILLES_ETATS[e.etat] ?? 'ident'} {...(reste === undefined ? {} : { reste })} bulle={{
            texte: e.dit, duree: reste !== undefined ? `Encore ${reste} round${reste > 1 ? 's' : ''}.` : e.fin?.quand ? MOMENTS[e.fin.quand] : 'Jusqu’à ce que tu le retires.',
            actions: <ToucheTable marge="serree" disabled={!c.ouvert} onClick={() => void c.faire(c.sur('etat_retirer', { etat: nom }))}>Retirer</ToucheTable>,
          }} />
        );
      })}
    </Etiquettes>
  );
}
/** The heading of a screen of this part: a small line, the title, and its keys at the right. */
export const Entete = ({ dessus, titre, children }: { dessus: string; titre: string; children?: ReactNode }) => (
  <header className="ts-sol-entete"><div><span>{dessus}</span><h1>{titre}</h1></div>{children}</header>
);
