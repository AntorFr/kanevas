import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { chargerModule } from '../../../wasm/charger';
import './CartePortrait.css';
import { aspectDe, coteDemande } from './carte-geometrie';
import { cielPortrait, composerPortrait, grainsArc, partDisque, PORTRAIT_HAUT, PORTRAIT_RATIO, type EtoilePortrait } from './carte-portrait';
import { Sprites, dessineurDuCoeur } from './carte-sprites';
import { angleVersEtoile, chargerClasses, cleSprite, etoileDe, lumiereDeEtoile, type Eclairage } from './lumiere-corps';
import type { AstreSysteme, InterieurSysteme } from './types';

/** Width (px) assumed before the frame is measured. */
const LARGEUR_DEFAUT = 300;
/** The ground of the sky, the reference's. */
const FOND = '#03040a';

export interface PropsPortrait {
  portrait: true;
  /** The interior as the guarded read gave it; `null` while it loads. */
  interieur: InterieurSysteme | null;
  /** The read failed (unknown, hidden, foreign hexagon, network): nothing at all is drawn. */
  echec?: boolean;
  /** The colour the map gives the star of this system (its free colour, else its class colour). */
  couleur?: string | null;
}

/**
 * The portrait of a system (B-119, AD-rendu-4, AD-apercus-1, amended by carte-allure): the reference map's system picture — the
 * main star's limb at the left, the companions, the orbit arcs, the planets in a row and the belts as arcs of grains — laid out by
 * `composerPortrait` and painted with the core's sprites. It takes the interior already read and carries no gesture, no control
 * and no label; whoever mounts it says the counts in words.
 */
export default function CartePortrait({ interieur, echec = false, couleur = null }: PropsPortrait) {
  const cadre = useRef<HTMLDivElement>(null);
  const toile = useRef<HTMLCanvasElement>(null);
  const [largeur, setLargeur] = useState(LARGEUR_DEFAUT);
  const [coeur, setCoeur] = useState(false);
  const [classesLues, setClassesLues] = useState(false);
  const [, retracer] = useState(0);
  const sprites = useRef<Sprites | null>(null);
  const dpr = typeof window === 'undefined' ? 1 : Math.min(2, window.devicePixelRatio || 1);
  const hauteur = largeur / PORTRAIT_RATIO;

  useEffect(() => {
    let vivant = true;
    chargerModule('coeur').then(() => { if (vivant) setCoeur(true); }, () => undefined);
    void chargerClasses().then(() => { if (vivant) setClassesLues(true); }, () => undefined);
    return () => { vivant = false; };
  }, []);

  useLayoutEffect(() => {
    const el = cadre.current;
    if (!el) return;
    const mesurer = () => { const w = el.clientWidth; if (w > 0) setLargeur(w); };
    mesurer();
    if (typeof ResizeObserver === 'undefined') return;
    const o = new ResizeObserver(mesurer);
    o.observe(el);
    return () => o.disconnect();
  }, [echec]);

  const scene = useMemo(() => (interieur ? composerPortrait(interieur) : null), [interieur]);
  const astres = useMemo(() => interieur?.astres ?? [], [interieur]);
  const parCle = useMemo(() => new Map(astres.map((a) => [a.cle, a])), [astres]);
  const principale: AstreSysteme | undefined = astres.find((a) => a.genre === 'etoile' && a.etoile_rang === 0);
  const ciel = useMemo(() => cielPortrait(interieur ? `${interieur.q},${interieur.r}` : '', Math.round(largeur * dpr)), [interieur, largeur, dpr]);
  // Every body is lit from the left, toward the main star as in the reference, in the light of the star it circles.
  const lumieres = useMemo(() => {
    const m = new Map<string, Eclairage>();
    if (!scene || !classesLues) return m;
    for (const c of scene.corps) {
      const a = parCle.get(c.cle);
      if (!a) continue;
      const angle = angleVersEtoile({ x: c.x, y: c.y }, scene.etoile ? scene.centre : null);
      if (angle !== null) m.set(c.cle, { angle, lumiere: lumiereDeEtoile(etoileDe(a, astres) ?? principale, couleur) });
    }
    return m;
  }, [scene, classesLues, parCle, astres, principale, couleur]);

  // Sides in CSS pixels: a sprite is its disc's diameter over the part of the picture the disc takes.
  const cote = (a: AstreSysteme, rayon: number) => (2 * rayon * largeur) / partDisque(a);
  const etoiles: EtoilePortrait[] = scene ? [...(scene.etoile ? [scene.etoile] : []), ...scene.compagnes] : [];

  // One set of sprites per read: the keys of two systems do not mean the same body.
  useEffect(() => {
    if (!scene || !coeur) return;
    const s = new Sprites(dessineurDuCoeur, () => retracer((n) => n + 1), true, () => undefined);
    sprites.current = s;
    for (const e of etoiles) {
      const a = parCle.get(e.cle);
      if (a) s.demander(e.cle, aspectDe(a), coteDemande(cote(a, e.rayon), dpr), undefined, undefined);
    }
    for (const c of scene.corps) {
      const a = parCle.get(c.cle);
      if (!a) continue;
      const l = lumieres.get(c.cle);
      s.demander(cleSprite(c.cle, l), aspectDe(a), coteDemande(cote(a, c.rayon), dpr), l?.angle, l?.lumiere);
    }
    return () => { s.arreter(); sprites.current = null; };
  }, [scene, coeur, lumieres, largeur]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = toile.current;
    const g = t?.getContext('2d');
    if (!t || !g) return;
    const px = (x: number) => x * largeur;
    const py = (y: number) => (y - PORTRAIT_HAUT) * largeur;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.fillStyle = FOND; g.fillRect(0, 0, largeur, hauteur);
    // The sky: one-pixel dust, then soft dots, added as light.
    g.globalCompositeOperation = 'lighter';
    for (const e of ciel) {
      const x = px(e.x), y = py(e.y);
      if (y < -4 || y > hauteur + 4) continue;
      if (e.s === 0) { g.globalAlpha = Math.min(1, e.l); g.fillStyle = e.c; g.fillRect(x, y, 1 / dpr, 1 / dpr); continue; }
      const r = (e.s * 2.5) / dpr;
      const d = g.createRadialGradient(x, y, 0, x, y, r);
      d.addColorStop(0, e.c); d.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = Math.min(1, e.l); g.fillStyle = d;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (!scene) return;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    // A disc of the star's light with a glow: until the core answers, and for a system with no star read (its colour).
    const disque = (lum: string, x: number, y: number, rayon: number) => {
      const halo = g.createRadialGradient(px(x), py(y), rayon * largeur * 0.9, px(x), py(y), rayon * largeur * 1.6);
      halo.addColorStop(0, lum); halo.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = halo; g.beginPath(); g.arc(px(x), py(y), rayon * largeur * 1.6, 0, 7); g.fill();
      g.fillStyle = lum; g.beginPath(); g.arc(px(x), py(y), rayon * largeur, 0, 7); g.fill();
    };
    const peindre = (cle: string, a: AstreSysteme, x: number, y: number, rayon: number) => {
      const c = cote(a, rayon);
      const couches = coeur ? sprites.current?.couches(cle, coteDemande(c, dpr), performance.now()) ?? [] : [];
      if (couches.length === 0 && a.genre === 'etoile') disque(lumiereDeEtoile(a, a === principale ? couleur : null), x, y, rayon);
      for (const { image, alpha } of couches) { g.globalAlpha = alpha; g.drawImage(image, px(x) - c / 2, py(y) - c / 2, c, c); }
      g.globalAlpha = 1;
    };
    for (const e of etoiles) {
      const a = parCle.get(e.cle);
      if (a) peindre(e.cle, a, e.x, e.y, e.rayon);
      else if (e.cle === '') disque(lumiereDeEtoile(null, couleur), e.x, e.y, e.rayon);
    }
    // The orbit arcs, faint light around the main star.
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = 'rgba(159,180,208,0.24)'; g.lineWidth = 1.1 / dpr;
    for (const rho of scene.orbites) { g.beginPath(); g.arc(px(scene.centre.x), py(scene.centre.y), rho * largeur, 0, Math.PI * 2); g.stroke(); }
    // The belts: grains spread along their arc.
    for (const b of scene.ceintures) {
      for (const p of grainsArc(b.cle, b.rho, scene.centre, Math.round(largeur * dpr))) {
        const x = px(p.x), y = py(p.y);
        if (x < 0 || x > largeur || y < 0 || y > hauteur) continue;
        g.fillStyle = `rgba(184,171,152,${Math.min(1, p.l * 0.8).toFixed(3)})`;
        g.fillRect(x, y, 1.4 / dpr, 1.4 / dpr);
      }
    }
    g.globalCompositeOperation = 'source-over';
    for (const c of scene.corps) { const a = parCle.get(c.cle); if (a) peindre(cleSprite(c.cle, lumieres.get(c.cle)), a, c.x, c.y, c.rayon); }
  });

  if (echec) return null;
  const attente = interieur === null;
  return (
    <div className="rg-portrait">
      <div ref={cadre} className="rg-portrait-cadre" aria-hidden="true" aria-busy={attente ? 'true' : undefined} data-corps={scene ? scene.corps.length : 0}>
        <canvas ref={toile} width={Math.round(largeur * dpr)} height={Math.round(hauteur * dpr)} style={{ width: largeur, height: hauteur }} />
      </div>
    </div>
  );
}
