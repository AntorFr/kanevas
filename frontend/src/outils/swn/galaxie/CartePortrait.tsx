import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { chargerModule } from '../../../wasm/charger';
import './CartePortrait.css';
import { aspectDe, coteDemande } from './carte-geometrie';
import { composerPortrait, PORTRAIT_RATIO } from './carte-portrait';
import { Sprites, dessineurDuCoeur } from './carte-sprites';
import { chargerClasses, cleSprite, eclairages, lumiereDeEtoile } from './lumiere-corps';
import type { AstreSysteme, InterieurSysteme } from './types';

/** No body of the row is drawn larger than this, in CSS pixels (AD-apercus-1). */
const COTE_MAX = 64;
/** Width (px) assumed before the frame is measured. */
const LARGEUR_DEFAUT = 240;

export interface PropsPortrait {
  portrait: true;
  /** The interior as the guarded read gave it; `null` while it loads. */
  interieur: InterieurSysteme | null;
  /** The read failed (unknown, hidden, foreign hexagon, network): nothing at all is drawn. */
  echec?: boolean;
  /** The free colour of the system, which lights its star as on the map (as `lumiereDeEtoile` takes it). */
  couleur?: string | null;
}

/** `n` planets and comets that did not fit the row, said under the frame. */
export const libelleOmis = (n: number): string => `+ ${n} ${n === 1 ? 'astre' : 'astres'}`;

/**
 * The portrait of a system (B-119, AD-rendu-4, AD-apercus-1): the star's edge at the left, the planets and comets in a row, a moon
 * at a third of its planet. It takes the interior already read, draws it with the core's sprites and carries no gesture, no
 * control and no label; the counts are said in words by whoever mounts it.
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

  const mise = interieur ? composerPortrait(interieur, { largeur, hauteur }) : null;
  const astres = interieur?.astres ?? [];
  const etoile: AstreSysteme | undefined = astres.find((a) => a.genre === 'etoile' && a.etoile_rang === 0);
  const parCle = new Map(astres.map((a) => [a.cle, a]));
  const lumiere = lumiereDeEtoile(etoile, couleur);
  const lumieres = (() => {
    if (!mise || !etoile || !classesLues) return new Map<string, { angle?: number; lumiere?: string }>();
    const lignes = mise.corps.map((c) => ({ cle: c.cle, astre: parCle.get(c.cle)!, x: c.x, y: c.y }));
    lignes.push({ cle: etoile.cle, astre: etoile, x: mise.etoile.cx, y: mise.etoile.cy });
    return eclairages(lignes);
  })();

  // One set of sprites per read: the keys of two systems do not mean the same body.
  useEffect(() => {
    if (!mise || !coeur) return;
    const s = new Sprites(dessineurDuCoeur, () => retracer((n) => n + 1), true, () => undefined);
    sprites.current = s;
    for (const c of mise.corps) {
      const a = parCle.get(c.cle);
      if (!a) continue;
      const e = lumieres.get(c.cle);
      s.demander(cleSprite(c.cle, e), aspectDe(a), coteDemande(Math.min(COTE_MAX, c.cote), dpr, 128), e?.angle, e?.lumiere);
    }
    return () => { s.arreter(); sprites.current = null; };
  }, [interieur, coeur, classesLues, largeur]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = toile.current;
    const g = t?.getContext('2d');
    if (!t || !g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, largeur, hauteur);
    const m = mise ?? composerPortrait(null, { largeur, hauteur });
    // The star's edge is always there: a flat disc of its light, under its sprite when the core answers.
    g.globalAlpha = 1;
    g.fillStyle = lumiere;
    g.beginPath(); g.arc(m.etoile.cx, m.etoile.cy, m.etoile.rayon, 0, Math.PI * 2); g.fill();
    if (!mise || !coeur) return;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    for (const c of mise.corps) {
      const a = parCle.get(c.cle);
      if (!a) continue;
      const cc = Math.min(COTE_MAX, Math.max(4, c.cote));
      for (const { image, alpha } of sprites.current?.couches(cleSprite(c.cle, lumieres.get(c.cle)), coteDemande(cc, dpr, 128), performance.now()) ?? []) {
        g.globalAlpha = alpha;
        g.drawImage(image, c.x - cc / 2, c.y - cc / 2, cc, cc);
      }
    }
    g.globalAlpha = 1;
  });

  if (echec) return null;
  const attente = interieur === null;
  return (
    <div className="rg-portrait">
      <div ref={cadre} className="rg-portrait-cadre" aria-hidden="true" aria-busy={attente ? 'true' : undefined} data-corps={mise ? mise.corps.filter((c) => parCle.get(c.cle)?.genre !== 'lune').length : 0}>
        <canvas ref={toile} width={Math.round(largeur * dpr)} height={Math.round(hauteur * dpr)} style={{ width: largeur, height: hauteur }} />
      </div>
      {mise && mise.omis > 0 ? <p className="rg-portrait-omis">{libelleOmis(mise.omis)}</p> : null}
    </div>
  );
}
