import { Ellipsis as EllipsisIcone, type LucideIcon } from 'lucide-react';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { Bouton, BoutonIcone, Menu, type EntreeMenu } from '../ui';
import type { RectVue } from './etat-de-vue';

/**
 * What a screen puts in the surface frame (AD-surfaces-2): the tool's commands, its panels and its banners. The frame's nodes
 * (`CadreSurface.tsx`) reach the screen through a React context, never through the document; outside a surface frame the three
 * components draw their content in place, so a screen stays usable under the documents frame (a refusal, a test).
 */
export interface NoeudsSurface {
  /** The empty place of the mode control (filled by the tool's `-modes` slice). */
  modes: HTMLElement | null;
  /** The tool's own commands, in the row between the Mode toggle and « Commandes ». */
  outil: HTMLElement | null;
  panneaux: HTMLElement | null;
  bandeaux: HTMLElement | null;
}

/** A command of the tool's row: a button with its label from 760 px, a line of « Commandes » below. */
export interface CommandeSurface {
  libelle: string;
  icone?: LucideIcon;
  onChoisir: () => void;
  /** Visible, reachable, inert. */
  impossible?: boolean;
  /** The row's one primary action. */
  primaire?: boolean;
  /** Icon only in the row (its label is the accessible name and the tooltip): for a tool whose row must stay narrow. */
  compacte?: boolean;
}

/** What a screen declares to the frame's « Commandes » menu and row (AD-surfaces-4). */
export interface CommandesDeclarees {
  principales: CommandeSurface[];
  secondaires: EntreeMenu[];
}

export interface ContexteSurface {
  noeuds: NoeudsSurface;
  declarer: (commandes: CommandesDeclarees | null) => void;
  /** What the screen lent the frame for a change of mode: how to read its view, what to wait for first (`useVueSurface`, `useAvantBascule`). */
  liaisons?: LiaisonsMode;
}

export interface LiaisonsMode {
  vue: { current: (() => RectVue | null) | null };
  avant: { current: (() => unknown) | null };
  /** The state a surface published by `useEtatDeVue` (AD-annexe-4). */
  etat: { current: (() => import('./retour').Enregistrement) | null };
}

export const ContexteSurface = createContext<ContexteSurface | null>(null);

/** The frame's nodes, or null outside a surface frame. */
export function useSurface(): ContexteSurface | null {
  return useContext(ContexteSurface);
}

/**
 * The screen tells the frame how to read its view (a rectangle of cells) at the moment of a change of mode. The latest function is
 * kept, never a copy of the view: the frame asks when it needs it.
 */
export function useVueSurface(lire: () => RectVue | null): void {
  const liaison = useSurface()?.liaisons?.vue;
  const dernier = useRef(lire);
  dernier.current = lire;
  useEffect(() => {
    if (!liaison) return;
    const f = () => dernier.current();
    liaison.current = f;
    return () => {
      if (liaison.current === f) liaison.current = null;
    };
  }, [liaison]);
}

/**
 * The screen asks to be waited for before a change of mode (a save under way): the frame keeps the control on the requested mode, busy,
 * and navigates once the promise is kept; a rejection leaves the screen where it is.
 */
export function useAvantBascule(avant: () => unknown): void {
  const liaison = useSurface()?.liaisons?.avant;
  const dernier = useRef(avant);
  dernier.current = avant;
  useEffect(() => {
    if (!liaison) return;
    const f = () => dernier.current();
    liaison.current = f;
    return () => {
      if (liaison.current === f) liaison.current = null;
    };
  }, [liaison]);
}

const estCommande = (x: unknown): x is CommandeSurface => typeof x === 'object' && x !== null && 'libelle' in x && 'onChoisir' in x;
const sontCommandes = (x: unknown): x is CommandeSurface[] => Array.isArray(x) && x.length > 0 && x.every(estCommande);

/** The command row's buttons: the primary one keeps its variant, the label is hidden below 760 px by the frame (CSS). */
export function BoutonsCommandes({ commandes }: { commandes: CommandeSurface[] }) {
  return (
    <>
      {commandes.map((c) => c.compacte && c.icone ? (
        <BoutonIcone key={c.libelle} etiquette={c.libelle} icone={c.icone} disabled={c.impossible} onClick={c.onChoisir} />
      ) : (
        <Bouton key={c.libelle} variante={c.primaire ? 'principal' : undefined} icone={c.icone} disabled={c.impossible} onClick={c.onChoisir}>
          {c.libelle}
        </Bouton>
      ))}
    </>
  );
}

/**
 * The tool's commands. `principales` are in the row (a list of commands, or free nodes for a status the row draws itself: they stay
 * in the row at every width); `secondaires` are always lines of « Commandes ». Below 760 px the listed commands fold into that menu.
 */
export function CommandesSurface({ principales, secondaires, children }: { principales?: CommandeSurface[] | ReactNode; secondaires?: EntreeMenu[]; children?: ReactNode }) {
  const surface = useSurface();
  const liste = sontCommandes(principales) ? principales : [];
  const noeuds = sontCommandes(principales) ? null : (principales as ReactNode);
  // The frame holds the latest declaration; only a change of what is *shown* (labels, states) re-declares, never a new closure.
  const dernier = useRef<CommandesDeclarees>({ principales: liste, secondaires: secondaires ?? [] });
  dernier.current = { principales: liste, secondaires: secondaires ?? [] };
  const signature = JSON.stringify([liste.map((c) => [c.libelle, c.impossible, c.primaire]), (secondaires ?? []).map((e) => ('libelle' in e ? [e.libelle, e.impossible, 'interrupteur' in e ? e.interrupteur.actif : e.danger] : Object.keys(e)))]);
  const declarer = surface?.declarer;
  useEffect(() => {
    if (!declarer) return;
    const vers = <T extends { onChoisir: () => void }>(e: T, i: number, cle: 'principales' | 'secondaires'): T => ({ ...e, onChoisir: () => (dernier.current[cle][i] as unknown as T | undefined)?.onChoisir() });
    declarer({
      principales: dernier.current.principales.map((c, i) => vers(c, i, 'principales')),
      secondaires: dernier.current.secondaires.map((e, i) => {
        if ('onChoisir' in e) return vers(e, i, 'secondaires');
        if (!('interrupteur' in e)) return e;
        const onBasculer = (actif: boolean) => {
          const courant = dernier.current.secondaires[i];
          if (courant && 'interrupteur' in courant) courant.interrupteur.onBasculer(actif);
        };
        return { ...e, interrupteur: { ...e.interrupteur, onBasculer } };
      }),
    });
    return () => declarer(null);
  }, [declarer, signature]);

  const contenu = (
    <>
      {noeuds}
      {children}
    </>
  );
  if (!surface) {
    return (
      <div className="commandes-surface-sur-place">
        <BoutonsCommandes commandes={liste} />
        {contenu}
        {(secondaires?.length ?? 0) > 0 && <Menu etiquette="Commandes" icone={EllipsisIcone} entrees={secondaires!} />}
      </div>
    );
  }
  return surface.noeuds.outil ? createPortal(contenu, surface.noeuds.outil) : null;
}

/** A panel of the tool, on the left, the right, the top centre or the bottom centre of the surface; a floating column, a bottom sheet below 760 px (CSS). */
export function PanneauSurface({ cote, etiquette, children }: { cote: 'gauche' | 'droite' | 'bas' | 'haut'; etiquette: string; children: ReactNode }) {
  const surface = useSurface();
  const contenu = (
    <div className={`panneau-surface ${cote}`} role="group" aria-label={etiquette}>
      {children}
    </div>
  );
  if (!surface) return contenu;
  return surface.noeuds.panneaux ? createPortal(contenu, surface.noeuds.panneaux) : null;
}

/** A banner of the tool, under the pill. */
export function BandeauSurface({ children }: { children: ReactNode }) {
  const surface = useSurface();
  if (!surface) return <>{children}</>;
  return surface.noeuds.bandeaux ? createPortal(children, surface.noeuds.bandeaux) : null;
}

/** The nodes a frame gives its screens, as state so that the portals draw once the frame is mounted. */
export function useNoeuds(): [NoeudsSurface, Record<keyof NoeudsSurface, (el: HTMLElement | null) => void>] {
  const [modes, setModes] = useState<HTMLElement | null>(null);
  const [outil, setOutil] = useState<HTMLElement | null>(null);
  const [panneaux, setPanneaux] = useState<HTMLElement | null>(null);
  const [bandeaux, setBandeaux] = useState<HTMLElement | null>(null);
  return [{ modes, outil, panneaux, bandeaux }, { modes: setModes, outil: setOutil, panneaux: setPanneaux, bandeaux: setBandeaux }];
}
