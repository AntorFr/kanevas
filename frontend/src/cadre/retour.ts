import { useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { ecrireCopie, ecrireRetourAttendu, lireCopie, lireRetourAttendu } from './retour-stockage';
import { useSurface } from './surface';

/**
 * What a surface publishes of its view for the return (AD-annexe-4): ids, tab and tool keys only. The camera is not here — it is the
 * `vue` rectangle of `useVueSurface`. No string field but ids and keys: a title or a text does not compile.
 */
export interface EtatVue {
  selection?: string[];
  panneau?: { ouvert: boolean; onglet?: string };
  outil?: string;
  /** The GM left the surface in Player mode (AD-cartes-rendu-6). */
  modeJoueur?: boolean;
}

/** What a page entry carries so that « Retour à … » exists (`location.state.retour`, `history.state.usr.retour`). */
export interface Retour {
  adresse: string;
  libelle: string;
  cle: string;
}

const estTexte = (v: unknown): v is string => typeof v === 'string';

/** Reads an `etat` from untrusted JSON (navigation state or storage): keeps only what has the shape of an `EtatVue`. */
export function lireEtatVue(v: unknown): EtatVue | null {
  if (typeof v !== 'object' || v === null) return null;
  const r = v as Record<string, unknown>;
  const e: EtatVue = {};
  if (Array.isArray(r.selection)) e.selection = r.selection.filter(estTexte);
  const p = r.panneau as Record<string, unknown> | undefined;
  if (p && typeof p === 'object' && typeof p.ouvert === 'boolean') e.panneau = { ouvert: p.ouvert, ...(estTexte(p.onglet) ? { onglet: p.onglet } : {}) };
  if (estTexte(r.outil)) e.outil = r.outil;
  if (typeof r.modeJoueur === 'boolean') e.modeJoueur = r.modeJoueur;
  return e;
}

/** The state left on an entry: its `location.state.etat`, else the copy kept under its key. */
export function etatDeLEntree(state: unknown, cle: string): EtatVue | null {
  return lireEtatVue((state as { etat?: unknown } | null)?.etat) ?? lireEtatVue(lireCopie(cle)?.etat);
}

/** Forgets the view and the state left on the current entry: the surface is being left by another way, which keeps its own. */
export function oublierVueDeLEntree(): void {
  const h = window.history.state as { usr?: Record<string, unknown> | null; key?: unknown; idx?: number } | null;
  if (!h) return;
  if (h.usr) {
    const { vue: _vue, etat: _etat, ...reste } = h.usr;
    window.history.replaceState({ ...h, usr: reste }, '');
  }
  if (typeof h.key === 'string' && lireCopie(h.key)) ecrireCopie(h.key, { idx: h.idx });
}

/**
 * The GM left Player mode on the surface: the current entry and its copy no longer ask for it, so that the next mount of the screen
 * (change of frame, reload) does not set it back.
 */
export function oublierModeJoueurDeLEntree(cle: string): void {
  const h = window.history.state as { usr?: { etat?: unknown } | null } | null;
  const porte = lireEtatVue(h?.usr?.etat);
  if (porte?.modeJoueur) {
    delete porte.modeJoueur;
    window.history.replaceState({ ...h, usr: { ...h?.usr, etat: porte } }, '');
  }
  const copie = lireCopie(cle);
  const etat = lireEtatVue(copie?.etat);
  if (etat?.modeJoueur) {
    delete etat.modeJoueur;
    ecrireCopie(cle, { ...copie, etat });
  }
}

/** Applies an `EtatVue` after the surface's own read: an id the read does not know is dropped (`connus`). */
export function appliquerApresLecture(etat: EtatVue, connus: ReadonlySet<string>): EtatVue {
  return etat.selection ? { ...etat, selection: etat.selection.filter((id) => connus.has(id)) } : etat;
}

/** The choice of « Retour à … »: back one entry when the previous one is the surface, else its address (new tab, reload of a lone entry). */
export function choisirRetour(retour: Retour, idxCourant: number | undefined, idxSurface: number | undefined): { type: 'arriere' } | { type: 'adresse'; adresse: string } {
  if (idxCourant !== undefined && idxCourant > 0 && idxSurface !== undefined && idxSurface === idxCourant - 1) return { type: 'arriere' };
  return { type: 'adresse', adresse: retour.adresse };
}

export function retourDeLocation(state: unknown): Retour | null {
  const r = (state as { retour?: Partial<Retour> } | null)?.retour;
  return r && estTexte(r.adresse) && estTexte(r.libelle) && estTexte(r.cle) ? { adresse: r.adresse, libelle: r.libelle, cle: r.cle } : null;
}

/**
 * The return of an entry: its `location.state.retour`; failing that, when the entry lost its state (a reload before the router wrote
 * it: `history.state` is `{idx: 0}`), the one `quitterSurface` kept for this path.
 */
export function retourDeEntree(state: unknown, pathname: string): Retour | null {
  const propre = retourDeLocation(state);
  if (propre) return propre;
  const idx = (window.history.state as { idx?: unknown } | null)?.idx;
  if (idx !== undefined && idx !== 0) return null;
  return retourDeLocation({ retour: lireRetourAttendu(pathname) });
}

/** The router's index of the current entry (the only thing read at the root of `history.state`). */
export const idxCourant = (): number | undefined => {
  const i = (window.history.state as { idx?: unknown } | null)?.idx;
  return typeof i === 'number' ? i : undefined;
};

/** The index of the surface entry a `retour.cle` names, from its stored copy. */
export const idxDeLaSurface = (cle: string): number | undefined => lireCopie(cle)?.idx;

export interface Enregistrement {
  libelle: string;
  lire: () => EtatVue;
  appliquer: (e: EtatVue) => void;
}

/**
 * A surface registers how to read and apply its state (AD-annexe-4). At mount the state left on the entry (`location.state.etat`,
 * else the copy) is handed to `appliquer`, which the surface runs after its own read. Returns what `quitterSurface` / `ouvrirFiche` use.
 */
export function useEtatDeVue(libelle: string, lire: () => EtatVue, appliquer: (e: EtatVue) => void): void {
  const location = useLocation();
  const reg = useRef<Enregistrement>({ libelle, lire, appliquer });
  reg.current = { libelle, lire, appliquer };
  const surface = useSurface();
  const liaison = surface?.liaisons?.etat;
  useEffect(() => {
    if (!liaison) return;
    const f = () => reg.current;
    liaison.current = f;
    return () => {
      if (liaison.current === f) liaison.current = null;
    };
  }, [liaison]);
  const cle = location.key;
  const etatNav = location.state;
  useEffect(() => {
    const etat = etatDeLEntree(etatNav, cle);
    if (etat) reg.current.appliquer(etat);
    // Once, at mount: the entry's state is what the surface was left with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

export interface OptionsOuvrir {
  /** The universe's reference (id or key) of the sheet's address. */
  depuis: string;
}

/** The key of the current entry as the router wrote it (a `replace` gives the entry a new key; `history.state.key` is where it stays). */
const cleDeLEntree = (repli: string): string => {
  const k = (window.history.state as { key?: unknown } | null)?.key;
  return typeof k === 'string' ? k : repli;
};

/** The two ways out of a surface: they keep its view on the entry, then push the destination carrying « Retour à … ». */
export function useQuitterSurface() {
  const navigate = useNavigate();
  const location = useLocation();
  const surface = useSurface();
  const courant = useRef(location);
  courant.current = location;
  const quitterSurface = useCallback(
    (adresse: string) => {
      const loc = courant.current;
      const reg = surface?.liaisons?.etat?.current?.();
      const rect = surface?.liaisons?.vue.current?.() ?? null;
      const etat = reg?.lire();
      const ancien = (loc.state ?? {}) as Record<string, unknown>;
      const vue = rect ?? ancien.vue;
      // A screen may have written its own `?mode=` with `history.replaceState`, which the router does not see.
      const chemin = loc.pathname + (window.location.pathname === loc.pathname ? window.location.search : loc.search);
      navigate(chemin, { replace: true, state: { ...ancien, ...(vue ? { vue } : {}), ...(etat ? { etat } : {}) } });
      const cle = cleDeLEntree(loc.key);
      ecrireCopie(cle, { vue, etat, idx: idxCourant() });
      const retour: Retour = { adresse: chemin, libelle: reg?.libelle ?? 'la surface', cle };
      ecrireRetourAttendu(adresse.split(/[?#]/)[0] ?? adresse, retour);
      navigate(adresse, { state: { retour } });
    },
    [navigate, surface],
  );
  const ouvrirFiche = useCallback((fid: number | string, { depuis }: OptionsOuvrir) => quitterSurface(`/univers/${depuis}/fiche/${fid}`), [quitterSurface]);
  return { quitterSurface, ouvrirFiche };
}
