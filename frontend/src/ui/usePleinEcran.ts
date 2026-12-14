// Full-screen controller and its React hook (AD-pleinecran-1). The controller is the only DOM frontier: it takes an `env`
// (`{document, window}`, the globals by default) so that a hand-written fake plays it without a browser.
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { apresRefus, apresSortieNative, basculer, type EtatPlein } from './plein-ecran';

/** Class set on `body` while the container takes the window by layout (the CSS of the layer reads it). */
export const CLASSE_FENETRE = 'plein-fenetre';
/** Marker class set on `body` in every full-screen state; no CSS rule reads it (scroll is held by `plein-fenetre`, or by the browser in native mode). */
export const CLASSE_VERROU = 'plein-verrou';

/** What the controller needs of a full-screen target: the standard API and its `webkit` twin. */
export interface CiblePlein {
  requestFullscreen?: () => Promise<void> | void;
  webkitRequestFullscreen?: () => Promise<void> | void;
}

/** What the controller needs of the browser; the real `document` and `window` fit. */
export interface EnvPleinEcran {
  document: {
    fullscreenElement?: unknown;
    webkitFullscreenElement?: unknown;
    fullscreenEnabled?: boolean;
    exitFullscreen?: () => Promise<void> | void;
    webkitExitFullscreen?: () => Promise<void> | void;
    body: { classList: { add(...c: string[]): void; remove(...c: string[]): void }; style?: { minHeight: string } };
    documentElement?: { scrollHeight: number };
    addEventListener(type: string, fn: (e: never) => void): void;
    removeEventListener(type: string, fn: (e: never) => void): void;
  } & CiblePlein;
  window: { scrollY: number; scrollTo(x: number, y: number): void; requestAnimationFrame?: (fn: () => void) => number };
}

export interface PleinEcran {
  etat(): EtatPlein;
  /** The button: enters (native when the target offers the API, else by layout) or leaves. `cible` defaults to the document. */
  basculer(cible?: CiblePlein): void;
  /** The one way out, called by the button, Escape, the native exit and the unmount; a no-op in the page. */
  sortir(): void;
  abonner(fn: () => void): () => void;
  /** The unmount: leaves (class, lock, scroll) and drops every listener. */
  detruire(): void;
}

const fonction = (v: unknown): boolean => typeof v === 'function';

export function creerPleinEcran(env: EnvPleinEcran = { document, window } as unknown as EnvPleinEcran): PleinEcran {
  const doc = env.document;
  let etat: EtatPlein = 'page';
  let defilement = 0;
  let jeton = 0; // an entry is cancelled when a later exit or entry made its promise obsolete
  const ecouteurs = new Set<() => void>();

  const natifActif = () => Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement);
  const change = (e: EtatPlein) => { etat = e; ecouteurs.forEach((f) => f()); };

  const surTouche = (e: { key?: string; defaultPrevented?: boolean }) => {
    // A dialog open takes Escape first (its own listener closes it).
    const dialogue = (doc as { querySelector?: (s: string) => unknown }).querySelector?.('[role="dialog"], [role="alertdialog"]');
    if (e.key === 'Escape' && !e.defaultPrevented && !dialogue) sortir();
  };
  const surChangement = () => {
    if (etat === 'natif' && !natifActif()) {
      if (apresSortieNative(etat) === 'page') sortir();
    }
  };
  const ecouter = () => {
    doc.addEventListener('keydown', surTouche as (e: never) => void);
    doc.addEventListener('fullscreenchange', surChangement);
    doc.addEventListener('webkitfullscreenchange', surChangement);
  };
  const taire = () => {
    doc.removeEventListener('keydown', surTouche as (e: never) => void);
    doc.removeEventListener('fullscreenchange', surChangement);
    doc.removeEventListener('webkitfullscreenchange', surChangement);
  };
  // The container leaves the page flow while full screen (fixed, or the top layer): the page would shrink and the scroll
  // be clamped on the way back. The body keeps the height the page had on entry until the scroll is given back.
  let hauteurGardee = false;
  const garderHauteur = () => {
    const h = doc.documentElement?.scrollHeight;
    if (hauteurGardee || !doc.body.style || !h) return;
    doc.body.style.minHeight = `${h}px`;
    hauteurGardee = true;
  };
  const libererHauteur = () => {
    if (!hauteurGardee || !doc.body.style) return;
    doc.body.style.minHeight = '';
    hauteurGardee = false;
  };
  const verrouiller = (fenetre: boolean) => {
    garderHauteur();
    doc.body.classList.add(CLASSE_VERROU);
    if (fenetre) doc.body.classList.add(CLASSE_FENETRE);
  };

  // The layout may not have its height back in the tick of the exit (the scroll is then clamped): put it back again after
  // the re-render, over the next frames, until it holds. A later entry or exit cancels it (token).
  function rendreDefilement(cible: number, moi: number, essais = 6): void {
    const raf = env.window.requestAnimationFrame;
    if (!raf || essais <= 0) { if (moi === jeton) libererHauteur(); return; }
    raf.call(env.window, () => {
      if (moi !== jeton || etat !== 'page') return;
      if (Math.abs(env.window.scrollY - cible) > 0.5) {
        env.window.scrollTo(0, cible);
        rendreDefilement(cible, moi, essais - 1);
      } else libererHauteur();
    });
  }

  function sortir(): void {
    if (etat === 'page') return;
    jeton += 1;
    const natif = etat === 'natif' && natifActif();
    taire();
    doc.body.classList.remove(CLASSE_FENETRE, CLASSE_VERROU);
    etat = 'page';
    if (natif) {
      try {
        const r = fonction(doc.exitFullscreen) ? doc.exitFullscreen?.() : doc.webkitExitFullscreen?.();
        if (r && fonction((r as Promise<void>).catch)) (r as Promise<void>).catch(() => {});
      } catch { /* the page is already back */ }
    }
    env.window.scrollTo(0, defilement);
    ecouteurs.forEach((f) => f());
    if (env.window.requestAnimationFrame) rendreDefilement(defilement, jeton);
    else libererHauteur();
  }

  function entrer(cible: CiblePlein): void {
    defilement = env.window.scrollY;
    garderHauteur();
    ecouter();
    const natif = fonction(cible.requestFullscreen) || fonction(cible.webkitRequestFullscreen);
    const voulu = basculer('page', natif && doc.fullscreenEnabled !== false);
    if (voulu === 'fenetre') {
      verrouiller(true);
      change('fenetre');
      return;
    }
    const moi = ++jeton;
    change('natif');
    const refus = () => {
      if (moi !== jeton || etat !== 'natif') return;
      verrouiller(true);
      change(apresRefus(etat));
    };
    try {
      const r = fonction(cible.requestFullscreen) ? cible.requestFullscreen?.() : cible.webkitRequestFullscreen?.();
      Promise.resolve(r).catch(refus);
    } catch {
      refus();
    }
  }

  return {
    etat: () => etat,
    basculer(cible) {
      if (basculer(etat, true) === 'page') sortir();
      else entrer(cible ?? (doc as CiblePlein));
    },
    sortir,
    abonner(fn) { ecouteurs.add(fn); return () => { ecouteurs.delete(fn); }; },
    detruire() { sortir(); },
  };
}

/** The hook: a thin React shell around the controller; the button calls `basculer(conteneur)`. */
export function usePleinEcran(): { etat: EtatPlein; basculer: (cible?: CiblePlein) => void; sortir: () => void } {
  const ctrl = useMemo(() => creerPleinEcran(), []);
  const etat = useSyncExternalStore(ctrl.abonner, ctrl.etat, () => 'page' as EtatPlein);
  useEffect(() => () => ctrl.detruire(), [ctrl]);
  return { etat, basculer: ctrl.basculer, sortir: ctrl.sortir };
}
