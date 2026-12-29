import { ChevronsUpDown, Flag } from 'lucide-react';

/** At the left of the top bar: the scene being played. It opens the list of scenes. */
export function SelecteurScene({ sceau, statut, titre, ouvert, onToucher }: {
  /** The number on the seal; absent, a flag (a scene without a number). */
  sceau?: number | string;
  /** « Scène 2 en cours », « Épilogue ». */
  statut: string;
  titre: string;
  ouvert: boolean;
  onToucher: () => void;
}) {
  return (
    <button type="button" className="ts-selecteur" aria-expanded={ouvert} onClick={onToucher}>
      <span className="ts-sceau" aria-hidden="true">{sceau ?? <Flag size={18} strokeWidth={1.75} />}</span>
      <span className="ts-selecteur-mots"><span className="ts-selecteur-statut">{statut}</span><span className="ts-selecteur-titre">{titre}</span></span>
      <ChevronsUpDown className="ts-selecteur-fleche" size={18} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}
