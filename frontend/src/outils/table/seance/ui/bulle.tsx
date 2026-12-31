import { Hourglass, type LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

import { CLASSE_RACINE, classeFamille, type FamilleTable } from './racine';

/** A rectangle of the window, as `getBoundingClientRect` gives it. */
export interface Cadre { left: number; top: number; width: number; height: number }

/** Between the bubble and what was touched; between the bubble and the edge of the screen. */
const ECART = 10;
const BORD = 8;
/** The arrow keeps off the rounded corners. */
const COIN = 26;

/**
 * Where a bubble goes, in the coordinates of the window: under what was touched, centred on it, held inside `visible`; above it when
 * there is no room below. `fleche` is where the arrow points, from the left of the bubble. Pure: the measures come from the caller.
 */
export function placerBulle(ancre: Cadre, taille: { largeur: number; hauteur: number }, visible: Cadre): { x: number; y: number; fleche: number; dessus: boolean } {
  const milieu = ancre.left + ancre.width / 2;
  const borne = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
  const x = borne(milieu - taille.largeur / 2, visible.left + BORD, Math.max(visible.left + BORD, visible.left + visible.width - taille.largeur - BORD));
  const sous = ancre.top + ancre.height + ECART;
  const sur = ancre.top - taille.hauteur - ECART;
  const bas = visible.top + visible.height - BORD;
  const dessus = sous + taille.hauteur > bas && sur >= visible.top + BORD;
  return { x, y: dessus ? sur : sous, fleche: borne(milieu - x, COIN, taille.largeur - COIN), dessus };
}

/** Closes the bubble that is open: there is one at a time. */
let fermerOuverte: (() => void) | null = null;

/** What opens a bubble: a `ref` for the key, whether it is open, the gesture of the key. */
export function useBulle<T extends HTMLElement = HTMLButtonElement>() {
  const ref = useRef<T>(null);
  const [ouverte, setOuverte] = useState(false);
  const basculer = useCallback(() => setOuverte((o) => !o), []);
  const fermer = useCallback(() => setOuverte(false), []);
  return { ref, ouverte, basculer, fermer };
}

export interface ContenuBulle {
  titre?: string;
  icone?: LucideIcon;
  /** What it does, in a sentence. */
  texte?: ReactNode;
  /** How long it still lasts, in full words. */
  duree?: ReactNode;
  /** Keys: « Retirer », « Annuler l’action ». */
  actions?: ReactNode;
}

/** The bubble itself, without its place: what `Bulle` floats, and what the control board shows. */
export function CorpsBulle({ famille = 'ident', titre, icone: Icone, texte, duree, actions }: ContenuBulle & { famille?: FamilleTable }) {
  return (
    <div className={`ts-bulle ${classeFamille(famille)}`} role={actions ? 'group' : 'status'} aria-label={actions ? titre : undefined}>
      {titre && <b className="ts-bulle-titre">{Icone && <Icone size={18} strokeWidth={1.75} aria-hidden="true" />}{titre}</b>}
      {texte && <p>{texte}</p>}
      {duree && <p className="ts-bulle-duree"><Hourglass size={17} strokeWidth={1.75} aria-hidden="true" /><span>{duree}</span></p>}
      {actions && <div className="ts-bulle-actions">{actions}</div>}
    </div>
  );
}

/**
 * A bubble beside what was touched. One at a time; a touch elsewhere, Escape or a scroll closes it (Escape closes it before the panel
 * under it). Drawn at the end of the session's root, so that no scrolling column cuts it and the palette still holds.
 * Mount it only while it is open: `{b.ouverte && <Bulle ancre={b.ref} onFermer={b.fermer} … />}`.
 */
export function Bulle({ ancre, onFermer, ...contenu }: ContenuBulle & { ancre: RefObject<HTMLElement | null>; famille?: FamilleTable; onFermer: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const fermer = useRef(onFermer);
  fermer.current = onFermer;
  const [racine, setRacine] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => setRacine(ancre.current?.closest<HTMLElement>(`.${CLASSE_RACINE}`) ?? null), [ancre]);

  useLayoutEffect(() => {
    const boite = ref.current;
    if (!boite || !racine || !ancre.current) return;
    const r = racine.getBoundingClientRect();
    const gauche = Math.max(0, r.left);
    const haut = Math.max(0, r.top);
    const visible = { left: gauche, top: haut, width: Math.min(window.innerWidth, r.right) - gauche, height: Math.min(window.innerHeight, r.bottom) - haut };
    const p = placerBulle(ancre.current.getBoundingClientRect(), { largeur: boite.offsetWidth, hauteur: boite.offsetHeight }, visible);
    boite.style.left = `${p.x - r.left}px`;
    boite.style.top = `${p.y - r.top}px`;
    boite.style.setProperty('--ts-fleche', `${p.fleche}px`);
    boite.classList.toggle('ts-dessus', p.dessus);
  });

  useEffect(() => {
    const moi = () => fermer.current();
    if (fermerOuverte) fermerOuverte();
    fermerOuverte = moi;
    const dedans = (cible: EventTarget | null) => cible instanceof Node && Boolean(ref.current?.contains(cible) || ancre.current?.contains(cible));
    const appui = (e: PointerEvent) => { if (!dedans(e.target)) moi(); };
    // The end of an earlier scroll arrives after the touch that opened: only an anchor that moved closes the bubble.
    const place = () => ancre.current?.getBoundingClientRect();
    const depart = place();
    const defile = () => {
      const p = place();
      if (!p || !depart || Math.abs(p.top - depart.top) + Math.abs(p.left - depart.left) > 2) moi();
    };
    // On the way down: the panel under the bubble listens on the way up, and leaves an Escape already taken.
    const touche = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      moi();
      ancre.current?.focus();
    };
    document.addEventListener('pointerdown', appui, true);
    document.addEventListener('scroll', defile, true);
    document.addEventListener('keydown', touche, true);
    window.addEventListener('resize', moi);
    return () => {
      if (fermerOuverte === moi) fermerOuverte = null;
      document.removeEventListener('pointerdown', appui, true);
      document.removeEventListener('scroll', defile, true);
      document.removeEventListener('keydown', touche, true);
      window.removeEventListener('resize', moi);
    };
  }, [ancre]);

  return racine && createPortal(<div className={`ts-bulle-place ${classeFamille(contenu.famille ?? 'ident')}`} ref={ref}><CorpsBulle {...contenu} /></div>, racine);
}
