// What the finger of the GM points at, drawn over a map: the SAME layer on his screen and on the players', from the same message. It
// knows the plan and how to put it on the screen, nothing of what is there.
import { useEffect, useState } from 'react';

import { POINTS_MAX, type Pointage } from '../../../../../../src/outils/swn/seance/carte-montree';

export interface Point { x: number; y: number }

/** How long the mark of a place lives. It goes by itself on every screen, whatever the one that laid it becomes. */
export const DUREE_REPERE_MS = 3000;
/** Under this many pixels a trace is a touch. */
const TOUCHE_PX = 14;
/** The gap between two points kept of a trace. */
const PAS_PX = 5;

/** What a trace of the finger says, in pixels of the screen: a place touched, a region drawn, or nothing (a stroke that surrounds nothing). */
export function lireTrace(trace: readonly Point[]): { repere: Point } | { region: Point[] } | null {
  const premier = trace[0];
  if (!premier) return null;
  const etendue = (f: (p: Point) => number) => Math.max(...trace.map(f)) - Math.min(...trace.map(f));
  if (Math.max(etendue((p) => p.x), etendue((p) => p.y)) < TOUCHE_PX) return { repere: premier };
  const gardes: Point[] = [];
  for (const p of trace) { const d = gardes.at(-1); if (!d || Math.hypot(p.x - d.x, p.y - d.y) >= PAS_PX) gardes.push(p); }
  const pas = Math.max(1, Math.ceil(gardes.length / POINTS_MAX));
  const region = gardes.filter((_, i) => i % pas === 0);
  // The surface it closes: a stroke there and back surrounds nothing.
  const aire = Math.abs(region.reduce((n, p, i) => { const q = region[(i + 1) % region.length]!; return n + p.x * q.y - q.x * p.y; }, 0)) / 2;
  return region.length >= 3 && aire > 400 ? { region } : null;
}

const chemin = (points: readonly Point[], ferme: boolean): string => `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}${ferme ? 'Z' : ''}`;

/** The mark of a place: it pulses, then it is gone. Mounted again for each one. */
function Repere({ p, taille }: { p: Point; taille: number }) {
  const [la, setLa] = useState(true);
  useEffect(() => { const t = setTimeout(() => setLa(false), DUREE_REPERE_MS); return () => clearTimeout(t); }, []);
  if (!la) return null;
  return (
    <g className="ts-doigt-repere" transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${taille})`}>
      <circle className="ts-doigt-onde" r={30} /><circle className="ts-doigt-onde ts-doigt-suite" r={30} />
      <circle className="ts-doigt-anneau" r={13} /><circle className="ts-doigt-coeur" r={4} />
    </g>
  );
}

/**
 * The layer. `versEcran`: from the plan to the pixels of the layer. `trace`: the finger is drawing, in these pixels. `taille`: how large
 * the mark is. `calme`: nothing moves, the mark stays and then goes.
 */
export function CalquePointage({ pointage, versEcran, trace = null, taille = 1, calme = false }: {
  pointage: Pointage | null; versEcran: (p: Point) => Point; trace?: readonly Point[] | null; taille?: number; calme?: boolean;
}) {
  if (!pointage?.repere && !pointage?.region && !trace) return null;
  return (
    <svg className={`ts-doigt${calme ? ' ts-doigt-calme' : ''}`} aria-hidden="true" style={{ '--ts-doigt-trait': `${3 * taille}px` } as React.CSSProperties}>
      {pointage?.region && <path className="ts-doigt-region" d={chemin(pointage.region.map(([x, y]) => versEcran({ x, y })), true)} />}
      {trace && trace.length > 1 && <path className="ts-doigt-trace" d={chemin(trace, false)} />}
      {pointage?.repere && <Repere key={pointage.repere.n} p={versEcran(pointage.repere)} taille={taille} />}
    </svg>
  );
}
