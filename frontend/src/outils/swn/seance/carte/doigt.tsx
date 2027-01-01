// « Pointer », on the GM's map: while it is on, one finger says something to the players instead of moving the map, two fingers still
// move and zoom it. A touch is a place, a stroke that surrounds is a region (`lireTrace`); both leave in the plan of the map.
import { useRef, useState, type PointerEvent, type RefObject } from 'react';

import type { Pointage, RectPlan } from '../../../../../../src/outils/swn/seance/carte-montree';
import { useCadrage, type Cadrage } from './montrer';
import { CalquePointage, lireTrace, type Point } from './pointage';

/** Where a point of the map's box is in the plan, and back. */
const versPlan = (r: RectPlan, b: { width: number; height: number }, p: Point): Point => ({ x: r.x + (p.x / b.width) * r.largeur, y: r.y + (p.y / b.height) * r.hauteur });
const versEcran = (r: RectPlan, b: { width: number; height: number }, p: Point): Point => ({ x: ((p.x - r.x) / r.largeur) * b.width, y: ((p.y - r.y) / r.hauteur) * b.height });

/** The commands laid on the map by the tool (its zoom) keep their own touch. */
const surCommande = (e: Element): boolean => e.closest('.commandes-carte, .gx-echec, .cs-erreur') !== null;

export interface GestesDoigt {
  /** The stroke being drawn, in the box of the map. */
  trace: readonly Point[] | null;
  /** Each returns whether it took the event: the map then knows nothing of it. */
  appuyer(e: PointerEvent): boolean;
  glisser(e: PointerEvent): boolean;
  lever(e: PointerEvent): boolean;
  /** Whether a click belongs to the finger that points. */
  prendClic(cible: Element): boolean;
}

export function useDoigt({ actif, boite, cadrage, onPointe }: {
  actif: boolean; boite: RefObject<HTMLElement | null>; cadrage: Cadrage; onPointe: (p: { repere: Point } | { region: [number, number][] }) => void;
}): GestesDoigt {
  const [trace, setTrace] = useState<readonly Point[] | null>(null);
  const cours = useRef<{ id: number; cible: Element; depart: { clientX: number; clientY: number; pointerType: string }; points: Point[] } | null>(null);
  /** The fingers down since the second one came: the map has them all, until the last is up. */
  const surLaCarte = useRef(new Set<number>());
  const ici = (e: { clientX: number; clientY: number }): Point => { const b = boite.current!.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  const lacher = () => { cours.current = null; setTrace(null); };
  return {
    trace,
    appuyer(e) {
      if (!actif || surCommande(e.target as Element)) return false;
      if (surLaCarte.current.has(e.pointerId)) return false;
      const c = cours.current;
      if (c || surLaCarte.current.size > 0) {
        surLaCarte.current.add(e.pointerId);
        if (c) {
          // A second finger: this is no stroke but a pinch. The map is told of the first finger it did not see.
          surLaCarte.current.add(c.id);
          lacher();
          c.cible.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: c.id, isPrimary: true, button: 0, buttons: 1, ...c.depart }));
        }
        return false;
      }
      if (e.button !== 0) return false;
      const p = ici(e);
      cours.current = { id: e.pointerId, cible: e.target as Element, depart: { clientX: e.clientX, clientY: e.clientY, pointerType: e.pointerType }, points: [p] };
      return true;
    },
    glisser(e) {
      const c = cours.current;
      if (!c || c.id !== e.pointerId) return false;
      c.points.push(ici(e));
      setTrace([...c.points]);
      return true;
    },
    lever(e) {
      surLaCarte.current.delete(e.pointerId);
      const c = cours.current;
      if (!c || c.id !== e.pointerId) return false;
      lacher();
      const dit = e.type === 'pointercancel' ? null : lireTrace(c.points), cadre = cadrage.lire(), b = boite.current!.getBoundingClientRect();
      if (dit && cadre) onPointe('repere' in dit ? { repere: versPlan(cadre.rect, b, dit.repere) } : { region: dit.region.map((p) => { const q = versPlan(cadre.rect, b, p); return [q.x, q.y]; }) });
      return true;
    },
    prendClic: (cible) => actif && !surCommande(cible),
  };
}

/** What the GM sees of his own finger: the layer of the players' screen, over his map, which it follows. */
export function DoigtDuMj({ boite, cadrage, lieu, pointage, trace }: {
  boite: RefObject<HTMLElement | null>; cadrage: Cadrage; lieu: string; pointage: Pointage | null; trace: readonly Point[] | null;
}) {
  const cadre = useCadrage(cadrage);
  const b = boite.current?.getBoundingClientRect();
  if (!cadre || cadre.lieu !== lieu || !b) return null;
  return <CalquePointage pointage={pointage} versEcran={(p) => versEcran(cadre.rect, b, p)} trace={trace} />;
}
