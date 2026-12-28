import { ArrowLeft, Flag, Plus, User } from 'lucide-react';
import type { ReactNode } from 'react';

import { BlocTable } from './bloc-table';
import { useGarderVisible } from './garder-visible';
import { ToucheTable } from './touche-table';

/** Someone, a group or a ship in the order of a fight. */
export type TeteOrdre = {
  cle: string;
  nom: string;
  /** The picture, with the frame of its side; it fills its box. */
  image: ReactNode;
  /** The figure under the name, a key of its own (the points left). */
  chiffre?: ReactNode;
  /** Said in place of the figure: « Encore 3 tours », « Détruit ». */
  phrase?: string;
  /** The small line under the figure. */
  ligne?: ReactNode;
  /** A group: how many still stand, out of how many. */
  groupe?: { debout: number; effectif: number };
  /** A sign over the picture: hidden from the players, seen as a shape. The words go to the accessible name. */
  marque?: { icone: ReactNode; dit: string };
  /** Out of the fight: dull. */
  hors?: boolean;
};
/** Between two rounds, or before those who are out. */
export type SeparateurOrdre = { cle: string; separateur: string; dit: string };

type Suivant = { precision?: string; raison?: string; onToucher: () => void };

function Silhouettes({ debout, effectif }: { debout: number; effectif: number }) {
  return (
    <span className="ts-ordre-groupe" role="img" aria-label={`${debout} debout sur ${effectif}`}>
      {Array.from({ length: effectif }, (_, i) => <User key={i} size={14} strokeWidth={1.75} fill={i < debout ? 'currentColor' : 'none'} />)}
    </span>
  );
}

function Tete({ tete, tour, regardee, onRegarder }: { tete: TeteOrdre; tour: boolean; regardee: boolean; onRegarder: (cle: string) => void }) {
  const dit = [tete.nom, tour && 'à son tour', tete.marque?.dit, tete.hors && 'hors de combat'].filter(Boolean).join(', ');
  return (
    <li className={`ts-ordre-tete${tour ? ' ts-ordre-tour' : ''}${tete.hors ? ' ts-ordre-hors' : ''}`} aria-current={tour ? 'step' : undefined} data-courant={tour || undefined}>
      <button type="button" className="ts-ordre-qui" aria-pressed={regardee} aria-label={dit} onClick={() => onRegarder(tete.cle)}>
        <span className="ts-ordre-image">{tete.image}{tete.marque && <span className="ts-ordre-marque" aria-hidden="true">{tete.marque.icone}</span>}</span>
        <span className="ts-ordre-nom">{tete.nom}</span>
      </button>
      {tete.phrase ? <span className="ts-ordre-phrase">{tete.phrase}</span> : tete.chiffre}
      {tete.ligne && <span className="ts-ordre-ligne">{tete.ligne}</span>}
      {tete.groupe && <Silhouettes {...tete.groupe} />}
    </li>
  );
}

/**
 * The order of the fight, across the centre: who plays, who comes next, what they have left. A touch on a face LOOKS at it, the
 * turn passes by its key only. The row scrolls, and follows the one whose turn it is.
 */
export function OrdreCombat({ titre, round, aide, onTous, tetes, tour, regardee, onRegarder, format = 'personnes', suivant, onAjouter, onFinir }: {
  titre: string;
  round: number;
  /** « touche les PV pour les changer ». */
  aide?: string;
  onTous?: () => void;
  tetes: (TeteOrdre | SeparateurOrdre)[];
  /** The key of the one whose turn it is. */
  tour: string;
  /** The key of the one looked at, when it is not the turn's. */
  regardee?: string | null;
  onRegarder: (cle: string) => void;
  format?: 'personnes' | 'vaisseaux';
  suivant: Suivant;
  onAjouter?: () => void;
  onFinir?: () => void;
}) {
  const file = useGarderVisible<HTMLOListElement>(tour);
  return (
    <BlocTable
      famille="combat" titre={titre} bord="aucun" className={`ts-ordre${format === 'vaisseaux' ? ' ts-ordre-vaisseaux' : ''}`}
      outils={onTous && <ToucheTable icone={ArrowLeft} marge="etroite" className="ts-ordre-tous" onClick={onTous}>Tous les combats</ToucheTable>}
      aide={<>{aide}<b>Round {round}</b></>}
    >
      <div className="ts-ordre-rang">
        <ol className="ts-ordre-file" ref={file} aria-label="Ordre du combat">
          {tetes.map((t) => ('separateur' in t
            ? <li key={t.cle} className="ts-ordre-separateur"><span aria-hidden="true">{t.separateur}</span><span className="ts-lu">{t.dit}</span></li>
            : <Tete key={t.cle} tete={t} tour={t.cle === tour} regardee={t.cle === regardee} onRegarder={onRegarder} />))}
        </ol>
        <div className="ts-ordre-touches">
          <ToucheTable variante="principal" marge="etroite" className="ts-ordre-suivant" disabled={suivant.raison !== undefined} precision={suivant.raison ?? suivant.precision} onClick={suivant.onToucher}>Tour suivant</ToucheTable>
          {onAjouter && <ToucheTable icone={Plus} marge="etroite" onClick={onAjouter}>Ajouter</ToucheTable>}
          {onFinir && <ToucheTable icone={Flag} marge="etroite" onClick={onFinir}>Finir</ToucheTable>}
        </div>
      </div>
    </BlocTable>
  );
}

/** The same order in one strip, above another tab: the round, who plays, the faces, and the way back to the fight. */
export function OrdreMini({ round, nom, puis, tetes, tour, format = 'personnes', onRegarder }: {
  round: number;
  /** Who plays. */
  nom: string;
  puis?: string;
  tetes: Pick<TeteOrdre, 'cle' | 'nom' | 'image' | 'hors'>[];
  tour: string;
  format?: 'personnes' | 'vaisseaux';
  /** Leads to the fight, on that one. */
  onRegarder: (cle: string) => void;
}) {
  const file = useGarderVisible<HTMLOListElement>(tour, 12);
  return (
    <section className={`ts-ordre-mini${format === 'vaisseaux' ? ' ts-ordre-mini-vaisseaux' : ''}`} aria-label="Combat en cours">
      <span className="ts-ordre-mini-round">Round {round}</span>
      <span className="ts-ordre-mini-qui"><b>{nom}</b>{puis && <span>puis {puis}</span>}</span>
      <ol className="ts-ordre-mini-file" ref={file}>
        {tetes.map((t) => (
          <li key={t.cle} data-courant={t.cle === tour || undefined} aria-current={t.cle === tour ? 'step' : undefined}>
            <button type="button" className={`ts-ordre-mini-tete${t.hors ? ' ts-ordre-hors' : ''}`} aria-label={t.nom} onClick={() => onRegarder(t.cle)}><span className="ts-ordre-mini-image">{t.image}</span></button>
          </li>
        ))}
      </ol>
    </section>
  );
}
