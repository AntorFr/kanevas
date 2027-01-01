import { Ellipsis as EllipsisIcone, type LucideIcon } from 'lucide-react';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

import { Bouton, BoutonIcone, Menu, type EntreeMenu } from '../ui';
import { ControleModes } from './ControleModes';
import { useDialogueOuvert } from './dialogue-ouvert';
import type { RectVue } from './etat-de-vue';
import { TELEPHONE, useMedia } from './media';
import type { ModeOutil } from './modes';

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
  /** The middle of the top row, between the pill and the commands. It exists only while a screen fills it (`CentreSurface`). */
  centre: HTMLElement | null;
}

/** What a screen that fills the middle of the top row asks of the frame (`CentreSurface`). */
export interface CentreDeclare {
  /** Classes added to the frame's root for as long: the screen's own palette dresses the row, and `--h-centre` there sets its height. */
  classe?: string;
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
  /** A command with two states (« Voyage », « Plein écran »): drawn pressed or not, `aria-pressed`. */
  appuye?: boolean;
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
  /** The frame's root: what « Plein écran » takes (AD-cartes-rendu-5). */
  racine?: RefObject<HTMLElement | null>;
  /** The mode control a screen draws with `ModesSurface`, for the phone's « Commandes » (AD-cartes-rendu-2). */
  declarerModes?: (m: ModesDeclares | null) => void;
  /** The last command of the row, before the assistant (AD-cartes-rendu-5). */
  declarerDernier?: (c: CommandeSurface | null) => void;
  /** A screen fills the middle of the top row, or leaves it (`CentreSurface`). */
  declarerCentre?: (c: CentreDeclare | null) => void;
  /** The screen says the lost connection itself (`useSigneConnexionPropre`). */
  declarerSigneConnexion?: (propre: boolean) => void;
}

/** A mode of the frame's control: « Explorer », « Éditer ». */
export interface ModeDeCadre {
  cle: string;
  libelle: string;
  icone: LucideIcon;
}

export interface ModesDeclares {
  modes: ModeDeCadre[];
  valeur: string;
  onChoisir: (cle: string) => void;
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

/**
 * The screen has its own sign of a lost connection among the banners (E-29): the frame draws none, so there is never two (charte,
 * `PastilleConnexion`). The screen's sign must then also cover what the frame saw (`useConnexionPerdue`).
 */
export function useSigneConnexionPropre(): void {
  const declarer = useSurface()?.declarerSigneConnexion;
  useEffect(() => {
    if (!declarer) return;
    declarer(true);
    return () => declarer(false);
  }, [declarer]);
}

/** The frame's root, or null outside a surface frame. */
export function useRacineSurface(): HTMLElement | null {
  return useSurface()?.racine?.current ?? null;
}

/**
 * The last command of the row (« Plein écran »): after « Commandes », before the assistant; below 760 px the last line of « Commandes ».
 * `null` draws nothing. Outside a surface frame nothing is drawn (the screen keeps its own button).
 */
export function useDernierSurface(commande: CommandeSurface | null): void {
  const declarer = useSurface()?.declarerDernier;
  const dernier = useRef(commande);
  dernier.current = commande;
  const signature = commande ? JSON.stringify([commande.libelle, commande.appuye, commande.impossible]) : '';
  useEffect(() => {
    if (!declarer) return;
    const c = dernier.current;
    if (!c) return;
    declarer({ ...c, onChoisir: () => dernier.current?.onChoisir() });
    return () => declarer(null);
  }, [declarer, signature]);
}

/**
 * « Explorer | Éditer » (AD-cartes-rendu-2): the frame's mode control for a screen whose modes are held elsewhere (`useMode`), not by
 * addresses. Drawn in the mode slot of `.commandes` (the phone's line of « Commandes » is the frame's); in place outside a surface
 * frame. Nothing under two modes.
 */
export function ModesSurface({ modes, valeur, onChoisir }: ModesDeclares) {
  const surface = useSurface();
  const telephone = useMedia(TELEPHONE);
  const declarer = surface?.declarerModes;
  const dialogue = useDialogueOuvert();
  const dernier = useRef(onChoisir);
  dernier.current = onChoisir;
  const signature = JSON.stringify([modes.map((m) => [m.cle, m.libelle]), valeur]);
  useEffect(() => {
    if (!declarer) return;
    if (modes.length < 2) return;
    declarer({ modes, valeur, onChoisir: (cle) => dernier.current(cle) });
    return () => declarer(null);
  }, [declarer, signature]); // eslint-disable-line react-hooks/exhaustive-deps
  const ouverts = useMemo<ModeOutil[]>(() => modes.map((m) => ({ ...m, chemin: '' })), [modes]);
  if (modes.length < 2) return null;
  // Not reachable, by click or keyboard, while a dialog is open (AD-modes-2).
  const controle = (
    <div className={surface ? 'modes-surface' : 'modes-surface modes-surface-place'} inert={dialogue}>
      <ControleModes ouverts={ouverts} courant={valeur} occupe={false} onBasculer={(m) => { if (m.cle !== valeur) onChoisir(m.cle); }} />
    </div>
  );
  if (!surface) return controle;
  if (telephone) return null;
  return surface.noeuds.modes ? createPortal(controle, surface.noeuds.modes) : null;
}

const estCommande = (x: unknown): x is CommandeSurface => typeof x === 'object' && x !== null && 'libelle' in x && 'onChoisir' in x;
const sontCommandes = (x: unknown): x is CommandeSurface[] => Array.isArray(x) && x.length > 0 && x.every(estCommande);

/** The command row's buttons: the primary one keeps its variant, the label is hidden below 760 px by the frame (CSS). */
export function BoutonsCommandes({ commandes }: { commandes: CommandeSurface[] }) {
  return (
    <>
      {commandes.map((c) => c.compacte && c.icone ? (
        <BoutonIcone key={c.libelle} etiquette={c.libelle} icone={c.icone} aria-pressed={c.appuye} disabled={c.impossible} onClick={c.onChoisir} />
      ) : (
        <Bouton key={c.libelle} variante={c.primaire ? 'principal' : c.appuye !== undefined ? 'appuye' : undefined} aria-pressed={c.appuye} icone={c.icone} disabled={c.impossible} onClick={c.onChoisir}>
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
export function CommandesSurface({ principales, secondaires, dernier, children }: { principales?: CommandeSurface[] | ReactNode; secondaires?: EntreeMenu[]; dernier?: CommandeSurface | null; children?: ReactNode }) {
  const surface = useSurface();
  useDernierSurface(dernier ?? null);
  const liste = sontCommandes(principales) ? principales : [];
  const noeuds = sontCommandes(principales) ? null : (principales as ReactNode);
  // The frame holds the latest declaration; only a change of what is *shown* (labels, states) re-declares, never a new closure.
  const derniere = useRef<CommandesDeclarees>({ principales: liste, secondaires: secondaires ?? [] });
  derniere.current = { principales: liste, secondaires: secondaires ?? [] };
  const signature = JSON.stringify([liste.map((c) => [c.libelle, c.impossible, c.primaire, c.appuye]), (secondaires ?? []).map((e) => ('libelle' in e ? [e.libelle, e.impossible, 'interrupteur' in e ? e.interrupteur.actif : e.danger] : Object.keys(e)))]);
  const declarer = surface?.declarer;
  useEffect(() => {
    if (!declarer) return;
    const vers = <T extends { onChoisir: () => void }>(e: T, i: number, cle: 'principales' | 'secondaires'): T => ({ ...e, onChoisir: () => (derniere.current[cle][i] as unknown as T | undefined)?.onChoisir() });
    declarer({
      principales: derniere.current.principales.map((c, i) => vers(c, i, 'principales')),
      secondaires: derniere.current.secondaires.map((e, i) => {
        if ('onChoisir' in e) return vers(e, i, 'secondaires');
        if (!('interrupteur' in e)) return e;
        const onBasculer = (actif: boolean) => {
          const courant = derniere.current.secondaires[i];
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

/**
 * The middle of the top row: what a screen draws BETWEEN the pill and the commands, in the row itself — a bar of its own (where it
 * is, its tabs), not a panel floating under the row (`PanneauSurface cote="haut"`). It is a variant of the frame, on for as long as a
 * screen fills the place: the row touches the top of the window, the pill keeps its seal, its tool and its search, and everything of
 * the commands but the assistant is a line of « Commandes », as below 760 px (`CadreSurface.tsx`, `surface.css`). `classe` is added
 * to the frame's root meanwhile. One screen fills the place at a time; outside a surface frame the content is drawn in place.
 */
export function CentreSurface({ classe, children }: CentreDeclare & { children: ReactNode }) {
  const surface = useSurface();
  const declarer = surface?.declarerCentre;
  useEffect(() => {
    if (!declarer) return;
    declarer(classe === undefined ? {} : { classe });
    return () => declarer(null);
  }, [declarer, classe]);
  if (!surface) return <>{children}</>;
  return surface.noeuds.centre ? createPortal(children, surface.noeuds.centre) : null;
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
  const [centre, setCentre] = useState<HTMLElement | null>(null);
  return [{ modes, outil, panneaux, bandeaux, centre }, { modes: setModes, outil: setOutil, panneaux: setPanneaux, bandeaux: setBandeaux, centre: setCentre }];
}
