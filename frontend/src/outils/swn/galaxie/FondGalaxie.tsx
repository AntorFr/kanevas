import { useEffect, useRef, useState } from 'react';

import { fondDeLaGalaxie, preparerFond, RAYON_HEX_PX, type ZoneLue } from './fond-etoile';

interface Props {
  /** Stable key of the galaxy: the seed of the sky. */
  cle: string;
  /** Centre (plan units, one unit = one hexagon radius) and scale (screen px per unit) of the map's view. */
  vx: number;
  vy: number;
  s: number;
  w: number;
  h: number;
  /** The zones the reader holds (guarded read): they only tint the veils. */
  zones: readonly ZoneLue[];
}

/** Hex colour `#rrggbb` as an `rgba()` string. */
function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/**
 * The sky under the galaxy's SVG (AD-fond-1): dust grains and veils on a `<canvas>`, at the SVG's pan and zoom, redrawn at each
 * view change and at theme change. It carries no text, no control and no pointer event.
 */
export function FondGalaxie({ cle, vx, vy, s, w, h, zones }: Props) {
  const toile = useRef<HTMLCanvasElement>(null);
  const [pret, setPret] = useState(false);
  const [theme, setTheme] = useState(() => (typeof document === 'undefined' ? '' : document.documentElement.dataset.theme ?? ''));

  useEffect(() => {
    let vivant = true;
    preparerFond().then(() => { if (vivant) setPret(true); }, () => { /* no sky: the map stays plain */ });
    return () => { vivant = false; };
  }, []);
  useEffect(() => {
    const el = document.documentElement;
    const o = new MutationObserver(() => setTheme(el.dataset.theme ?? ''));
    o.observe(el, { attributes: true, attributeFilter: ['data-theme'] });
    return () => o.disconnect();
  }, []);

  useEffect(() => {
    const c = toile.current;
    if (!pret || !c || w <= 0 || h <= 0) return;
    const id = requestAnimationFrame(() => {
      const ctx = c.getContext('2d');
      if (!ctx) return;
      const dpr = window.devicePixelRatio || 1;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const k = s / RAYON_HEX_PX;
      const cx = vx * RAYON_HEX_PX;
      const cy = vy * RAYON_HEX_PX;
      const vue = { x0: cx - w / 2 / k, y0: cy - h / 2 / k, x1: cx + w / 2 / k, y1: cy + h / 2 / k };
      const fond = fondDeLaGalaxie({ cle, vue, k, zonesLues: zones });
      const X = (x: number) => (x - cx) * k + w / 2;
      const Y = (y: number) => (y - cy) * k + h / 2;
      const voile = (v: { x: number; y: number; rayon: number; couleur: string; opacite: number }) => {
        const r = v.rayon * k;
        const g = ctx.createRadialGradient(X(v.x), Y(v.y), 0, X(v.x), Y(v.y), r);
        g.addColorStop(0, rgba(v.couleur, v.opacite));
        g.addColorStop(1, rgba(v.couleur, 0));
        ctx.fillStyle = g;
        ctx.fillRect(X(v.x) - r, Y(v.y) - r, 2 * r, 2 * r);
      };
      fond.voilesRegion.forEach(voile);
      fond.voiles.forEach(voile);
      // Grains take the neutral text token, so they read in both themes.
      const grain = getComputedStyle(c).getPropertyValue('--texte-3').trim() || '#888888';
      ctx.fillStyle = grain;
      for (const g of fond.grains) {
        ctx.globalAlpha = g.opacite;
        ctx.beginPath();
        ctx.arc(X(g.x), Y(g.y), Math.max(0.5, g.rayon * Math.min(1, k)), 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    });
    return () => cancelAnimationFrame(id);
  }, [pret, cle, vx, vy, s, w, h, zones, theme]);

  return <canvas ref={toile} className="gx-fond" aria-hidden="true" data-fond={cle} style={{ width: w, height: h }} />;
}
