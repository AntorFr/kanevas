import type { LucideIcon } from 'lucide-react';
import { Fragment, type ReactNode } from 'react';

import { useGarderVisible } from './garder-visible';
import { ToucheTable } from './touche-table';

export type VisageRuban = {
  cle: string;
  nom: string;
  /** The picture: it fills its box. */
  image: ReactNode;
  /** The players see it on their screen: green, and said in words. */
  montre?: boolean;
};

/** A name on two lines, cut at the space nearest to its middle; one word stays whole. */
export function enDeux(nom: string): string[] {
  const mots = nom.trim().split(/\s+/);
  let ecart = Infinity;
  let coupe = [nom.trim()];
  for (let i = 1; i < mots.length; i++) {
    const deux = [mots.slice(0, i).join(' '), mots.slice(i).join(' ')];
    const d = Math.abs(deux[0]!.length - deux[1]!.length);
    if (d < ecart) [ecart, coupe] = [d, deux];
  }
  return coupe;
}

/** The ribbon of faces above a sheet: from one person to the next without going back. The groups are parted by a line. */
export function RubanTable({ nom = 'Passer à une autre personne', retour, groupes, courant, format = 'personnes', onChoisir }: {
  nom?: string;
  /** The key at the left: the gallery, or where one came from. */
  retour?: { icone: LucideIcon; nom: string; onToucher: () => void };
  groupes: VisageRuban[][];
  courant: string;
  format?: 'personnes' | 'vaisseaux';
  onChoisir: (cle: string) => void;
}) {
  const file = useGarderVisible<HTMLDivElement>(courant);
  return (
    <nav className={`ts-ruban${format === 'vaisseaux' ? ' ts-ruban-vaisseaux' : ''}`} aria-label={nom}>
      {retour && <ToucheTable forme="icone" icone={retour.icone} nom={retour.nom} onClick={retour.onToucher} />}
      <div className="ts-ruban-file" ref={file}>
        {groupes.filter((g) => g.length > 0).map((groupe, i) => (
          <Fragment key={groupe[0]!.cle}>
            {i > 0 && <span className="ts-ruban-trait" aria-hidden="true" />}
            {groupe.map((v) => (
              <button
                key={v.cle} type="button" className={`ts-ruban-visage${v.montre ? ' ts-ruban-montre' : ''}`}
                aria-current={v.cle === courant || undefined} data-courant={v.cle === courant || undefined}
                aria-label={v.montre ? `${v.nom}, montré aux joueurs` : undefined} onClick={() => onChoisir(v.cle)}
              >
                <span className="ts-ruban-image">{v.image}</span>
                <span>{(format === 'vaisseaux' ? [v.nom] : enDeux(v.nom)).map((l, k) => <Fragment key={k}>{k > 0 && <>{' '}<br /></>}{l}</Fragment>)}</span>
              </button>
            ))}
          </Fragment>
        ))}
      </div>
    </nav>
  );
}
