import { ChevronUp, Dices, GripVertical } from 'lucide-react';
import { useRef, useState, type PointerEvent, type ReactNode } from 'react';

import { ToucheTable } from './touche-table';

export type LigneEgalite = {
  cle: string;
  nom: string;
  image?: ReactNode;
  /** « relance 5, puis 3 ». */
  detail?: string;
};

/** The list with the one at `de` moved to `vers`; the same list when nothing moves. */
export function deplacer<T>(liste: readonly T[], de: number, vers: number): T[] {
  const suite = [...liste];
  if (de === vers || de < 0 || de >= liste.length) return suite;
  const [pris] = suite.splice(de, 1);
  suite.splice(Math.max(0, Math.min(vers, suite.length)), 0, pris!);
  return suite;
}

/** The place aimed at by the row `de`, pulled by `dy`: it takes a neighbour's place once past its middle. `milieux` are those of the rows at rest. */
export function rangVise(milieux: readonly number[], de: number, dy: number): number {
  const y = milieux[de]! + dy;
  let vers = de;
  while (vers < milieux.length - 1 && y > milieux[vers + 1]!) vers++;
  while (vers > 0 && y < milieux[vers - 1]!) vers--;
  return vers;
}

type Tenu = { de: number; vers: number; dy: number; milieux: number[]; pas: number };

/** The equals of one initiative: roll again, or set them by hand, by pulling a row or with its key. It gives back the whole new order. */
export function OrdreEgalites({ titre, aide, lignes, relance, format = 'personnes', onOrdre }: {
  /** « Égalité à 6, à départager ». */
  titre: string;
  aide?: string;
  lignes: LigneEgalite[];
  relance?: { libelle: string; onToucher: () => void };
  format?: 'personnes' | 'vaisseaux';
  onOrdre: (cles: string[]) => void;
}) {
  const liste = useRef<HTMLOListElement>(null);
  const depart = useRef(0);
  const [tenu, setTenu] = useState<Tenu | null>(null);

  const prendre = (e: PointerEvent<HTMLLIElement>, de: number) => {
    if (e.button !== 0 || (e.target as Element).closest('button') || !liste.current) return;
    const boites = [...liste.current.children].map((l) => l.getBoundingClientRect());
    const ecart = boites.length > 1 ? boites[1]!.top - boites[0]!.bottom : 0;
    depart.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
    setTenu({ de, vers: de, dy: 0, milieux: boites.map((b) => b.top + b.height / 2), pas: boites[de]!.height + ecart });
  };
  const tirer = (e: PointerEvent) => {
    if (!tenu) return;
    const dy = e.clientY - depart.current;
    setTenu({ ...tenu, dy, vers: rangVise(tenu.milieux, tenu.de, dy) });
  };
  const lacher = () => {
    if (!tenu) return;
    setTenu(null);
    if (tenu.vers !== tenu.de) onOrdre(deplacer(lignes, tenu.de, tenu.vers).map((l) => l.cle));
  };
  /** The row held follows the finger, those between its two places make room. */
  const decalage = (i: number): string | undefined => {
    if (!tenu) return undefined;
    if (i === tenu.de) return `0 ${tenu.dy}px`;
    if (i > tenu.de && i <= tenu.vers) return `0 ${-tenu.pas}px`;
    if (i < tenu.de && i >= tenu.vers) return `0 ${tenu.pas}px`;
    return undefined;
  };

  return (
    <section className={`ts-egalites${format === 'vaisseaux' ? ' ts-egalites-vaisseaux' : ''}`} aria-label={titre}>
      <div className="ts-egalites-tete">
        <div><b>{titre}</b>{aide && <span className="ts-petit">{aide}</span>}</div>
        {relance && <ToucheTable jet="comp" marge="serree" icone={Dices} onClick={relance.onToucher}>{relance.libelle}</ToucheTable>}
      </div>
      <ol className="ts-egalites-liste" ref={liste}>
        {lignes.map((l, i) => (
          <li
            key={l.cle} className={`ts-egalite${tenu?.de === i ? ' ts-egalite-tenue' : ''}${tenu && tenu.de !== i ? ' ts-egalite-glisse' : ''}`}
            style={{ translate: decalage(i) }}
            onPointerDown={(e) => prendre(e, i)} onPointerMove={tirer} onPointerUp={lacher} onPointerCancel={() => setTenu(null)}
          >
            <GripVertical className="ts-egalite-poignee" size={18} strokeWidth={1.75} aria-hidden="true" />
            {l.image && <span className="ts-egalite-image">{l.image}</span>}
            <span className="ts-egalite-nom"><b>{l.nom}</b>{l.detail && <span className="ts-petit">{l.detail}</span>}</span>
            {i > 0 && <ToucheTable forme="icone" variante="fantome" icone={ChevronUp} nom={`${l.nom} passe devant ${lignes[i - 1]!.nom}`} onClick={() => onOrdre(deplacer(lignes, i, i - 1).map((x) => x.cle))} />}
          </li>
        ))}
      </ol>
    </section>
  );
}
