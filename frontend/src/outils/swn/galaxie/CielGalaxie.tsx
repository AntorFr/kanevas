import { useEffect, useRef } from 'react';

import { dessinerGalaxie, type Ciel, type SceneGalaxie } from './ciel-galaxie';

interface Props {
  /** Stable key of the galaxy (the seed of its sky). */
  cle: string;
  ciel: Ciel;
  scene: SceneGalaxie;
  /** Centre (plan units, one unit = one hexagon radius) and scale (screen px per unit) of the map's view. */
  vx: number;
  vy: number;
  s: number;
  w: number;
  h: number;
  /** Pixels of the screen for one of the layout, when the map is drawn at another scale; the screen's own by default. */
  finesse?: number;
}

/**
 * The drawn galaxy under the map's SVG: sky, hexagons, zones, routes and stars on a `<canvas>`, at the SVG's pan and
 * zoom, redrawn at the next frame after any change. It carries no text, no control and no pointer event: the SVG over it
 * holds the names, the targets and the marks.
 */
export function CielGalaxie({ cle, ciel, scene, vx, vy, s, w, h, finesse }: Props) {
  const toile = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = toile.current;
    if (!c || w <= 0 || h <= 0) return;
    const id = requestAnimationFrame(() => {
      const cx = c.getContext('2d');
      if (!cx) return;
      const dpr = finesse ?? (window.devicePixelRatio || 1);
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      dessinerGalaxie(cx, ciel, scene, { vx, vy, s, w, h }, dpr);
    });
    return () => cancelAnimationFrame(id);
  }, [ciel, scene, vx, vy, s, w, h, finesse]);
  return <canvas ref={toile} className="gx-fond" aria-hidden="true" data-fond={cle} style={{ width: w, height: h }} />;
}
