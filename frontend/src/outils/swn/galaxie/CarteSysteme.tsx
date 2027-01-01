import { Maximize, Minimize } from 'lucide-react';
import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState, type PointerEvent as PointerReact, type ReactNode } from 'react';

import { lire, useConnexionPerdue } from '../../../api';
import { vueInitiale as rectDeLEntree, type RectVue } from '../../../cadre/etat-de-vue';
import { BandeauSurface, useDernierSurface, useSurface, useVueSurface } from '../../../cadre/surface';
import { chargerModule } from '../../../wasm/charger';
import { Alerte, BandeauAnnulable, Bouton, useToasts } from '../../../ui';
import { ColonneZoom, CommandesCarte } from '../../../ui/commandes-carte';
import { LigneEtatCarte } from '../../../ui/ligne-etat-carte';
import { hauteurPage } from '../../../ui/plein-ecran';
import { usePleinEcran } from '../../../ui/usePleinEcran';
import { APPUI_LONG_MS, DELAI_FLECHES_MS, pasFleche } from '../../../ui/glisser';
import { centreDe, centresDesRangs, reperesReference, coteDemande, libelleDistance, pointsDeSaut, disposer, formationAuPoint, orbitesAstres, placeApresPas, placeDepuisPoint, placeDepuisPointCompagne, autourDUneCompagne, orbiteDepuisRayon, PORTEE_COURONNE, RAYON_MIN_PX, rayonOrbite, sensDeTraine, trajectoireDeComete, U, type CorpsPlace, type Disposition, type Plan } from './carte-geometrie';
import { lireJetonsCiel } from './ciel-dessin';
import { ajusteReference, ANNEAU_COMETE, aspectDessus, cleDessus, DECALAGE_CENTRE_PX, retourneVignette, TETE_COMETE, vignetteComete, ZOOM_CIBLE_REF, dessinerFondSysteme, dessinerNuageReference, dessinerRocs, dimensionsReference, echelleComete, haloEtoile, obstaclesDeTrace, traceComete, nuageDe, rochersDAmas, placerLunesReference, rochersDeCeinture, U_REF, zoomReference, ZOOM_NOMS_LUNES, ZOOM_ORBITES_LUNES, ZOOM_REF_MAX, ZOOM_REF_MIN, type Roc } from './ciel-systeme';
import { useSourceCarte } from './source-carte';
import { typeDeRoute, type FamilleRoute } from './type-route';
import { COULEUR_ROUTE, hash32, rng } from './ciel-galaxie';
import { Sprites, dessineurDuCoeur } from './carte-sprites';
import { planchesDeLaPage } from './carte-rochers';
import { chargerClasses, cleSprite, eclairages, lumiereDeEtoile, type Eclairage } from './lumiere-corps';
import { placerEtiquettes, type CorpsEtiquette, type EtiquettePlacee, type Obstacle } from './etiquettes';
import { lireEchecEdition, useEdition, type EchecEdition } from './Edition';
import { COTE_MARQUE, placerMarques } from './elements-geometrie';
import { MarqueElement } from './MarqueElement';
import { deplacerElementSysteme, modifierAstreSysteme } from './ecriture';
import { estDisparue, lecturePointeur, libelleGenreElement, nomAstre, nomElement, nomFormation, placeAstre, placeElement, typeAstre } from './systeme-libelles';
import type { AstreSysteme, InterieurSysteme, SortieSysteme } from './types';
import CartePortrait, { type PropsPortrait } from './CartePortrait';
import CarteSaut, { type SautOuvert } from './CarteSaut';

const PAS = 1.5;
const POLICE = '12px';
const HAUTEUR_ETIQUETTE = 15;
/** A jump arrow's disc for the labels (it is 14 × 12 px) and the longest name a jump label carries. */
const RAYON_FLECHE = 9;
/** A body waiting for the server's answer is dimmed by opacity alone (charte, drag gesture). */
const OPACITE_ENVOI = 0.4;
/** A finger that moves this far (px) before the long press is over is panning the view. */
const SEUIL_DEPLACEMENT = 4;

/** What a browser test reads of the map (AD-carte-4: the placement is read through a hook, never by pixels). */
interface CroquisCarte {
  pret: boolean; largeur: number; hauteur: number; zoom: number; decalage: [number, number];
  corps: { cle: string; genre: string; x: number; y: number; rayon: number }[];
  etiquettes: EtiquettePlacee[];
  sorties: { q: number; r: number; heure: number }[];
}
declare global { interface Window { __carteSysteme?: () => CroquisCarte } }

/** A jump point as drawn: its whirl at (x, y) just past the transition, `n` the outward direction of its arrow. */
interface SortieDessinee { q: number; r: number; x: number; y: number; cap: number; nx: number; ny: number; distance: number; nom: string; type: string; famille: FamilleRoute; secret?: true }

type Etat = 'chargement' | 'pret' | 'indisponible';

interface Props {
  interieur: InterieurSysteme;
  /** `…/galaxies/:gid`, the base of the tool's routes. */
  base: string;
  /** Address of the neighbouring system: `…/interieur/` (the screen appends `q/r`). */
  adresseVoisin: string;
  /** `?mode=joueur` or empty. */
  suffixe: string;
  /** Id of the list of bodies describing the map, when it is on screen. */
  decritPar?: string;
  selection: string | null;
  onSelection: (cle: string | null) => void;
  /** The selected element (a key of `interieur.elements`) and its setter: the marks are buttons of the sky. */
  selectionElement?: string | null;
  onSelectionElement?: (cle: string | null) => void;
  /** The selected formation (a key of `interieur.formations`) and its setter: a click on the empty sky over a ring or a cloud chooses it (B-119). */
  selectionZone?: string | null;
  onSelectionZone?: (cle: string | null) => void;
  /** What floats over the map inside its container (panel, forms, dialogs): it follows the container into full screen (AD-pleinecran-2). */
  children?: ReactNode;
  /** Escape reached the container with no dialog open: true when the screen closed something (a panel, a form), so the page stays in full screen. */
  surEchap?: () => boolean;
  /** Height (px) the page keeps under the map for its bottom bar: the map takes the window less this. */
  reserveBas?: number;
  /** Bottom bar of the map (E-23), laid over it above the checkboxes, bottom left. */
  barreBas?: ReactNode;
  /** « Voyage » (AD-modes-3): the travel bar at the foot of the map, and the pick of a jump point's neighbour as the arrival. */
  barreVoyage?: ReactNode;
  surArrivee?: (saut: SautOuvert) => void;
  /** A jump point touched: the caller says what is there, in place of the map's own card (which links to the page of the neighbour). */
  onSaut?: (saut: SautOuvert) => void;
  /** The display choices (AD-modes-2), held by the screen with the mode: names, orbits, hours, jump routes. */
  affichage?: { noms: boolean; orbites: boolean; heures: boolean; routes: boolean };
  /** The controls of the mode, top left (AD-modes-2). */
  commandes?: ReactNode;
  /** What follows, on the map, the name of what the players do not read. Absent, nothing says it there. */
  marqueSecret?: string;
  /** Whether the system a jump leads to is one the players do not read: its name then carries the mark too. */
  voisinSecret?: (q: number, r: number) => boolean;
  /** The rectangle of the plan shown, at each change, once the map is laid out and measured. */
  onVue?: (rect: RectVue) => void;
  /** The map as someone else drives it (the players' screen of a session): this rectangle whole. `null`: the system at its own framing. */
  montree?: RectVue | null;
  /** Pixels of the screen for one of the layout, when the map is drawn at another scale; the screen's own by default. */
  finesse?: number;
  /** The mode is « Créer / modifier » (AD-modes-4): the drag, the arrow keys and the undo of a move exist only then, besides the GM's right. */
  modeEdition?: boolean;
}

/** Under this width (px) of the sky, the labels of the elements show on selection only when the map holds more than `ELEMENTS_ETIQUETES`. */
const LARGEUR_COMPACTE = 560;
const ELEMENTS_ETIQUETES = 8;

/** The sky's colours for the canvas, read from the tokens (a canvas cannot take a CSS variable). */
const lireTokens = (el: Element) => {
  const s = getComputedStyle(el);
  return { accent: s.getPropertyValue('--accent').trim(), trait: s.getPropertyValue('--ciel-trait').trim(), or: s.getPropertyValue('--ciel-or').trim(), ciel: lireJetonsCiel(el),
    trajetComete: s.getPropertyValue('--nuit-trajet-comete').trim(), orbiteChoisie: s.getPropertyValue('--nuit-orbite-choisie').trim() };
};

/** E-23, the canvas (AD-carte-3): the interior as `lireInterieur` answered it, drawn by the core; nothing is filtered here. */
/** A body placed by hand and not yet answered by the server (drag, arrows): shown at once, dropped when the answer is in. */
type Provisoire = Record<string, { orbite: number | null; heure: number }>;
/** The star of rank 0 has no place of its own: it is the centre. */
const deplacable = (a: AstreSysteme | undefined): a is AstreSysteme => a !== undefined && !(a.genre === 'etoile' && a.etoile_rang === 0);

/** The corner the jump card takes: the one that covers the least of the arrows and their labels (E-23, nothing hides another element). */
function coinDuSaut(taille: { w: number; h: number }, sorties: { x: number; y: number }[], etiquettes: { x0: number; x1: number; y0: number; y1: number }[] = [], retrait = { haut: 8, pied: 0 }): 'bd' | 'bg' | 'hd' | 'hg' {
  const etroit = taille.w <= 760;
  const l = etroit ? taille.w - 16 : Math.min(240, taille.w - 16);
  // About the card's height: a thumbnail 2:1 in 240 px, the route line and the actions.
  const { haut, pied } = retrait;
  const h = Math.min(230, taille.h - 112 - pied - Math.max(16, haut));
  const bas = taille.h - 112 - pied - h;
  const coins = { bd: [taille.w - 8 - l, bas], bg: [8, bas], hd: [taille.w - 8 - l, haut], hg: [8, haut] } as const;
  let meilleur: 'bd' | 'bg' | 'hd' | 'hg' = 'bd';
  let mini = Infinity;
  for (const c of ['bd', 'bg', 'hd', 'hg'] as const) {
    const [x, y] = coins[c];
    let gene = 0;
    // The zoom controls' column, top right, is never covered either.
    const cx = Math.min(x + l, taille.w) - Math.max(x, taille.w - 60);
    const cy = Math.min(y + h, haut + 197) - Math.max(y, haut - 8);
    if (cx > 0 && cy > 0) gene += 100 * cx * cy;
    for (const s of sorties) {
      // The arrow itself (its hit area) weighs far more than its label, whose side is not known here.
      const fx = Math.min(x + l, s.x + 14) - Math.max(x, s.x - 14);
      const fy = Math.min(y + h, s.y + 14) - Math.max(y, s.y - 14);
      if (fx > 0 && fy > 0) gene += 100 * fx * fy;
      const dx = Math.min(x + l, s.x + 170) - Math.max(x, s.x - 170);
      const dy = Math.min(y + h, s.y + 14) - Math.max(y, s.y - 14);
      if (dx > 0 && dy > 0) gene += dx * dy;
    }
    // The written label (name and distance, past the arrow's tip): its real box, as heavy as the arrow.
    for (const e of etiquettes) {
      const ex = Math.min(x + l, e.x1) - Math.max(x, e.x0);
      const ey = Math.min(y + h, e.y1) - Math.max(y, e.y0);
      if (ex > 0 && ey > 0) gene += 100 * ex * ey;
    }
    if (gene < mini) { mini = gene; meilleur = c; }
  }
  return meilleur;
}

/** In the surface frame the card's corners start under the frame's row and end above its foot slot (galaxie.css). */
function retraitDuCadre(carte: HTMLElement | null) {
  return {
    haut: carte?.querySelector<HTMLElement>('.cc-haut-droite')?.offsetTop ?? 8,
    pied: carte ? parseFloat(getComputedStyle(carte).getPropertyValue('--h-pied')) || 0 : 0,
  };
}

/** The map of a system, or with `portrait` its painted thumbnail (AD-rendu-4): no gesture, no control, no label, from the interior already read. */
export default function CarteSysteme(props: Props | PropsPortrait) {
  return 'portrait' in props ? <CartePortrait {...props} /> : <CarteSystemeComplete {...props} />;
}

function CarteSystemeComplete({ interieur, base, adresseVoisin, suffixe, decritPar, selection, onSelection, selectionElement = null, onSelectionElement, selectionZone = null, onSelectionZone, children, surEchap, reserveBas = 0, barreBas, barreVoyage, surArrivee, onSaut, affichage = { noms: true, orbites: true, heures: true, routes: true }, commandes, modeEdition = true, onVue, montree, finesse, marqueSecret = '', voisinSecret }: Props) {
  const halo = useId();
  const racine = useRef<HTMLDivElement>(null);
  const cadre = useRef<HTMLDivElement>(null);
  const plein = usePleinEcran();
  const surface = useSurface();
  const source = useSourceCarte();
  const [hauteur, setHauteur] = useState<number | undefined>(undefined);
  const [relance, setRelance] = useState(0);
  const toile = useRef<HTMLCanvasElement>(null);
  // The starfield has a canvas of its own under the overlay: the map's pixels (a comet's tail read by a test) stay those of the bodies.
  const fondRef = useRef<HTMLCanvasElement>(null);
  // Belts and clouds have their own layer, under the orbits (as the reference draws its orbits over its zones), over the starfield.
  const zonesRef = useRef<HTMLCanvasElement>(null);
  const [etat, setEtat] = useState<Etat>('chargement');
  // In the surface frame « Plein écran » is the row's last command and takes the frame's whole root (AD-cartes-rendu-5); absent where the
  // browser has no full-screen API and in the map's error state. Outside a frame the column keeps its own button.
  const pleinDuCadre = plein.etat !== 'page';
  const commandePlein = surface && !(typeof document !== 'undefined' && document.fullscreenEnabled === false) && !(etat === 'indisponible' && !pleinDuCadre)
    ? { libelle: pleinDuCadre ? 'Quitter le plein écran' : 'Plein écran', icone: pleinDuCadre ? Minimize : Maximize, appuye: pleinDuCadre,
        onChoisir: () => plein.basculer(surface.racine?.current ?? cadre.current ?? undefined) }
    : null;
  useDernierSurface(commandePlein);
  const planRef = useRef<Plan | null>(null);
  const [taille, setTaille] = useState({ w: 0, h: 0 });
  const [vueTenue, setVue] = useState({ zoom: 1, dx: 0, dy: 0 });
  const { orbites, heures } = affichage;
  const [sorties, setSorties] = useState<SortieSysteme[]>([]);
  const [, retracer] = useState(0);
  // The card of a jump point (E-23): opened by its arrow, which gets the focus back when it closes.
  const [saut, setSaut] = useState<SautOuvert | null>(null);
  const fleche = useRef<HTMLElement | null>(null);
  const fermerSaut = useCallback((rendreFocus = false) => {
    setSaut(null);
    const f = fleche.current;
    fleche.current = null;
    if (rendreFocus) queueMicrotask(() => f?.isConnected && f.focus());
  }, []);
  /** Opens (or, when open, closes) the card of a jump point; its arrow's button gets the focus back. */
  const ouvrirSaut = (s: SortieDessinee, bouton: HTMLElement | null) => {
    if (saut?.q === s.q && saut.r === s.r) { fermerSaut(true); return; }
    const ouvert = { q: s.q, r: s.r, nom: s.nom, distance: s.distance, type: s.type === '' ? null : s.type };
    if (onSaut) { onSaut(ouvert); return; }
    fleche.current = bouton;
    setSaut(ouvert);
  };
  /** The jump point under the pointer: its name turns gold and underlined, as in the reference. */
  const [survolSaut, setSurvolSaut] = useState<string | null>(null);
  useEffect(() => { setSaut(null); }, [interieur.q, interieur.r]);
  // The GM's gestures on the bodies (E-23, Déplacer 1 and 2): none of this exists for who may not write.
  const edition = useEdition();
  const editionRef = useRef(edition);
  editionRef.current = edition;
  const mj = edition.peutEcrire && modeEdition;
  const perdue = useConnexionPerdue();
  const { toast } = useToasts();
  const [provisoire, setProvisoire] = useState<Provisoire>({});
  const provRef = useRef<Provisoire>({});
  const [enEnvoi, setEnEnvoi] = useState<Set<string>>(new Set());
  const enEnvoiRef = useRef(enEnvoi);
  const [echecGeste, setEchecGeste] = useState<EchecEdition>();
  const poser = (p: Provisoire) => { provRef.current = p; setProvisoire(p); };
  const changerEnvoi = (f: (s: Set<string>) => Set<string>) => { const n = f(enEnvoiRef.current); enEnvoiRef.current = n; setEnEnvoi(n); };
  const dpr = finesse ?? (typeof window === 'undefined' ? 1 : Math.min(2, window.devicePixelRatio || 1));
  const reduit = useMemo(() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches, []);

  // The core loads once per page (the socle's loader caches it); a failure puts the lists in its place.
  const [plan, setPlan] = useState<Plan | null>(null);
  useEffect(() => {
    let vivant = true;
    chargerModule('coeur').then(
      (c) => {
        if (!vivant) return;
        const p: Plan = (r, h) => { const v = c.orbite_heure_vers_plan(r, h); return [v[0]!, v[1]!]; };
        planRef.current = p;
        setPlan(() => p);
        setEtat('pret');
      },
      () => { if (vivant) setEtat('indisponible'); },
    );
    return () => { vivant = false; };
  }, [relance]);

  // The exits: a second read of the tool, under the same guards; a failure draws none (the map is not blocked by it).
  useEffect(() => {
    let vivant = true;
    const lues = source ? source.sorties(interieur.q, interieur.r) : lire<SortieSysteme[]>(`${base}/interieur/${interieur.q}/${interieur.r}/sorties${suffixe}`);
    lues.then(
      (l) => { if (vivant && Array.isArray(l)) setSorties(l); },
      () => { if (vivant) setSorties([]); },
    );
    return () => { vivant = false; };
  }, [base, interieur.q, interieur.r, suffixe, source]);

  // The interior as shown: the places set by hand over the one the answer gave (a moon follows its planet in `disposer`).
  const affiche = useMemo<InterieurSysteme>(() => (
    Object.keys(provisoire).length === 0 ? interieur
      : { ...interieur, astres: interieur.astres.map((a) => (provisoire[a.cle] ? { ...a, ...provisoire[a.cle] } : a)) }
  ), [interieur, provisoire]);
  // The layout of the answer; the moons are placed again for each view below (`placerLunesReference`).
  const dispoBrut: Disposition | null = useMemo(() => (plan ? disposer(affiche, plan) : null), [plan, affiche]);
  // The scale is that of the answer, so the view does not move under the pointer while a body is dragged.
  const etendue = useMemo(() => (plan ? disposer(interieur, plan).etendue : 1), [plan, interieur]);

  // Size of the sky.
  useEffect(() => {
    const el = racine.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const o = new ResizeObserver(() => setTaille({ w: Math.round(el.clientWidth), h: Math.round(el.clientHeight) }));
    o.observe(el);
    setTaille({ w: Math.round(el.clientWidth), h: Math.round(el.clientHeight) });
    return () => o.disconnect();
  }, [etat]);

  // The floating controls' boxes (zoom column, cases, bottom bar), in the map's pixels: a jump arrow never sits under one (E-23, it must stay clickable).
  const [reserves, setReserves] = useState<{ x0: number; y0: number; x1: number; y1: number }[]>([]);
  useEffect(() => {
    const el = racine.current;
    if (!el || taille.w === 0) return;
    const r = el.getBoundingClientRect();
    const boites = [...(cadre.current?.querySelectorAll<HTMLElement>('.cc-place > *') ?? [])].map((b) => {
      const c = b.getBoundingClientRect();
      return { x0: c.left - r.left, y0: c.top - r.top, x1: c.right - r.left, y1: c.bottom - r.top };
    });
    setReserves((avant) => (JSON.stringify(avant) === JSON.stringify(boites) ? avant : boites));
  }, [taille.w, taille.h, etat, barreBas, saut === null]); // eslint-disable-line react-hooks/exhaustive-deps

  // The system's transition in orbit units (the core gives every system one); else the orbit of what the map holds.
  const transitionU = typeof affiche.transition === 'number' && affiche.transition > 0 ? affiche.transition : orbiteDepuisRayon(etendue);
  // The fit and the zoom bounds of the reference (carte-allure, AD-pleinecran-1 amended): the transition framed, its camera between
  // 0.12 and 6 (`zoomReference`), so one zooms out below the fit as there.
  const ajuste = dispoBrut && taille.w > 0 ? ajusteReference(transitionU, taille.w, taille.h) : 1;
  // Driven by someone else, the rectangle is shown whole and nothing bounds it; else the view is the reader's own.
  const vue = montree && taille.w > 0 && taille.h > 0 ? (() => {
    const e = Math.min(taille.w / montree.largeur, taille.h / montree.hauteur);
    return { zoom: e / ajuste, dx: -(montree.x + montree.largeur / 2) * e, dy: -DECALAGE_CENTRE_PX - (montree.y + montree.hauteur / 2) * e };
  })() : vueTenue;
  const vueRef = useRef(vue);
  vueRef.current = vue;
  const echelle = ajuste * vue.zoom;
  const zoomMin = Math.min(1, (ZOOM_REF_MIN * U_REF) / U / ajuste);
  const zoomMax = Math.max(1, (ZOOM_REF_MAX * U_REF) / U / ajuste);
  const aVoir = interieur.astres.length > 0 || interieur.formations.length > 0 || (interieur.elements ?? []).length > 0;

  // In the page the container takes the window below what precedes it (the header); in full screen the CSS takes over.
  useEffect(() => {
    if (plein.etat !== 'page' || surface) return;
    const mesurer = () => {
      const el = cadre.current;
      if (!el) return;
      const h = Math.round(hauteurPage(window.innerHeight - reserveBas, el.getBoundingClientRect().top + window.scrollY));
      setHauteur((p) => (p === h ? p : h));
    };
    mesurer();
    window.addEventListener('resize', mesurer);
    return () => window.removeEventListener('resize', mesurer);
  });
  // Leaving full screen puts the focus back on its button; the frame redraws the command (its label changes) after this render, so the
  // button is awaited in the DOM and focused the moment it is there (a mutation callback runs before the next paint).
  const etatPrecedent = useRef(plein.etat);
  useEffect(() => {
    let fin = () => {};
    if (etatPrecedent.current !== 'page' && plein.etat === 'page') {
      const chercher = () => (cadre.current?.querySelector<HTMLElement>('button[aria-label="Plein écran"]') ?? document.querySelector<HTMLElement>('.commandes button[aria-label="Plein écran"]'));
      const b = chercher();
      if (b) b.focus();
      else {
        const o = new MutationObserver(() => {
          const x = chercher();
          if (x) {
            x.focus();
            fin();
          }
        });
        o.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-label'] });
        const t = window.setTimeout(() => fin(), 2000);
        fin = () => {
          o.disconnect();
          window.clearTimeout(t);
        };
      }
    }
    etatPrecedent.current = plein.etat;
    return () => fin();
  }, [plein.etat]);
  // Radius and sprite side in screen pixels: from the fit only, so a body keeps its size at every zoom (AD-echelle-1).
  // Stars, planets and moons sized as the reference map sizes them: they grow with the zoom, slower than it.
  const dims = useMemo(() => (dispoBrut ? dimensionsReference(dispoBrut.corps, ajuste, echelle, typeof affiche.transition === 'number' ? affiche.transition : 0) : new Map<string, { rayon: number; cote: number }>()), [dispoBrut, ajuste, echelle, affiche.transition]);
  // The moons where the reference puts them at this view: clear of their planet's drawn edge, their ranks opening as the zoom goes in.
  const dispo: Disposition | null = useMemo(() => (dispoBrut && plan ? placerLunesReference(dispoBrut, dims, echelle, plan) : dispoBrut), [dispoBrut, dims, echelle, plan]);
  // The rocks of each belt, drawn once per formation (world places).
  const rocsCeintures = useMemo(() => {
    const m = new Map<string, Roc[]>();
    if (dispo && plan) for (const z of dispo.zones) if (z.forme === 'anneau') m.set(z.cle, rochersDeCeinture(z.formation, plan, z));
    return m;
  }, [dispo, plan]);
  const dimDe = (cle: string) => dims.get(cle) ?? { rayon: RAYON_MIN_PX, cote: 2 * RAYON_MIN_PX };
  const cx = taille.w / 2 + vue.dx;
  const cy = taille.h / 2 + DECALAGE_CENTRE_PX + vue.dy;
  const ecran = useCallback((x: number, y: number): [number, number] => [cx + x * echelle, cy + y * echelle], [cx, cy, echelle]);

  // The light of each body (E-23): the angle toward its star and that star's colour, once the core's class colours are read.
  const [classesLues, setClassesLues] = useState(false);
  useEffect(() => { void chargerClasses().then(() => setClassesLues(true)); }, []);
  // From the answer's layout: a moon moved for the view keeps the light (and the sprite) it had.
  const lumieres = useMemo(() => (dispoBrut && classesLues ? eclairages(dispoBrut.corps) : new Map<string, Eclairage>()), [dispoBrut, classesLues]);

  // Sprites: the blurred version of every body at once, the sharp one once the zoom has settled.
  const sprites = useRef<Sprites | null>(null);
  useEffect(() => {
    const s = new Sprites(dessineurDuCoeur, () => retracer((n) => n + 1), reduit, () => setEtat('indisponible'));
    sprites.current = s;
    return () => { s.arreter(); sprites.current = null; };
  }, [reduit]);
  useEffect(() => {
    if (!dispo || taille.w === 0) return;
    const demander = () => {
      for (const c of dispo.corps) {
        if (c.genre === 'comete') {
          // A comet's top view, its own light, at the size the reference gives its picture (no light of a star on it).
          const v = vignetteComete(c.astre.orbite ?? 0, transitionU, echelle);
          sprites.current?.demander(cleDessus(c.cle), aspectDessus(c.astre), coteDemande(Math.max(v.hauteur, v.largeur), dpr));
          continue;
        }
        const e = lumieres.get(c.cle);
        sprites.current?.demander(cleSprite(c.cle, e), c.aspect, coteDemande(dimDe(c.cle).cote, dpr), e?.angle, e?.lumiere);
      }
    };
    // First pass at once (the blurred versions come first in the queue); later zooms wait for the gesture to settle.
    const t = setTimeout(demander, 0);
    return () => clearTimeout(t);
  }, [dispo, taille.w, dims, dpr, lumieres]);  // eslint-disable-line react-hooks/exhaustive-deps

  // Labels.
  const mesureur = useMemo(() => {
    const c = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
    const police = racine.current ? getComputedStyle(racine.current).fontFamily : 'sans-serif';
    if (c) c.font = `${POLICE} ${police}`;
    return (t: string) => ({ largeur: Math.ceil(c ? c.measureText(t).width : t.length * 7) + 2, hauteur: HAUTEUR_ETIQUETTE });
  }, [etat]); // eslint-disable-line react-hooks/exhaustive-deps

  // The marks of the elements the reader reads (the answer holds no other): on an orbit, or round their body when in orbit
  // round it (carte-allure, as the reference); one on a body's surface is not drawn (CS-9), its dialog lists it.
  const marques = useMemo(
    () => (dispo && plan ? placerMarques(affiche.elements ?? [], dispo.corps, plan, ecran, echelle, new Map([...dims].map(([k, v]) => [k, v.rayon]))) : []),
    [dispo, plan, affiche, ecran, echelle, dims],
  );

  // As text, so that a function made again at each drawing does not compute the plan again.
  const voisinsSecrets = sorties.filter((s) => voisinSecret?.(s.q, s.r)).map((s) => `${s.q},${s.r}`).join(' ');
  const cibles = useMemo(() => {
    if (!dispo) return { liste: [] as CorpsEtiquette[], sorties: [] as SortieDessinee[] };
    const liste: CorpsEtiquette[] = dispo.corps.map((c) => {
      const [x, y] = ecran(c.x, c.y);
      // As the reference: every star and planet is named, whatever the room.
      const toujours = c.astre.genre === 'etoile' || c.astre.genre === 'planete';
      return { cle: c.cle, genre: c.genre, nom: nomAstre(c.astre), x, y, rayon: dimDe(c.cle).rayon, toujours };
    });
    // As the reference: a cloud's name sits on its first centre; a belt has none on the map.
    for (const z of dispo.zones) {
      if (z.forme === 'anneau') continue;
      const [x, y] = ecran(z.ancre[0], z.ancre[1]);
      liste.push({ cle: `zone:${z.cle}`, genre: 'zone', nom: nomFormation(z.formation), x, y, rayon: 0, centre: true });
    }
    // At a phone's width a crowded map labels the selected element only (the count is of the elements the reader reads).
    const sobre = taille.w < LARGEUR_COMPACTE && marques.length > ELEMENTS_ETIQUETES;
    for (const m of marques) {
      const visible = !sobre || m.cle === selectionElement;
      // One round a body is named as a moon is, from the reference's zoom 0.7.
      liste.push({ cle: `element:${m.cle}`, genre: m.autour ? 'lune' : 'element', nom: !visible ? '' : m.element.reserve ? nomElement(m.element) + marqueSecret : nomElement(m.element), x: m.x, y: m.y, rayon: COTE_MARQUE / 2 });
    }
    const [hx, hy] = ecran(0, 0);
    const secrets = new Set(voisinsSecrets.split(' '));
    // The whirls sit a quarter of an orbit past the transition circle, on the bearing of each neighbour.
    const rT = dispo.transition * echelle, f = rT > 0 ? (rT + 0.27 * U * echelle) / rT : 1;
    const ex: SortieDessinee[] = dispo.transition > 0
      // As the reference: each whirl at its neighbour's exact hour, never pushed apart.
      ? pointsDeSaut(sorties, rT, 0).map((p) => ({
        q: p.q, r: p.r, x: hx + p.x * f, y: hy + p.y * f, cap: p.cap, nx: p.x / (Math.hypot(p.x, p.y) || 1), ny: p.y / (Math.hypot(p.x, p.y) || 1), distance: p.distance,
        nom: (p.nom && p.nom !== '' ? p.nom : `Système sans nom (${p.q}, ${p.r})`) + (secrets.has(`${p.q},${p.r}`) ? marqueSecret : ''),
        ...(secrets.has(`${p.q},${p.r}`) ? { secret: true as const } : {}),
        type: (p.type_lien ?? '').trim(), famille: typeDeRoute(p.type_lien),
      }))
      : [];
    // An arrow under a control moves out of its box along the nearest side (the hit area is 44 px on a touch screen).
    for (const e of ex) {
      for (const b of reserves) {
        const m = 24;
        if (e.x > b.x0 - m && e.x < b.x1 + m && e.y > b.y0 - m && e.y < b.y1 + m) {
          const haut = b.y0 - m, bas = b.y1 + m, gauche = b.x0 - m, droite = b.x1 + m;
          const choix = [
            { d: e.y - haut, x: e.x, y: haut }, { d: bas - e.y, x: e.x, y: bas },
            { d: e.x - gauche, x: gauche, y: e.y }, { d: droite - e.x, x: droite, y: e.y },
          ].filter((c) => c.x > 12 && c.x < taille.w - 12 && c.y > 12 && c.y < taille.h - 12).sort((a, c) => a.d - c.d)[0];
          if (choix) { e.x = choix.x; e.y = choix.y; }
        }
      }
    }
    if (dispo.transition > 0) {
      // Its name at the first half hour clear of the jump points, from the bottom round: whole and always written, centred under
      // that point as the reference writes it (its top on the point).
      const hl = [6.5, 7.5, 5.5, 8.5, 4.5, 9.5, 3.5].find((h) => sorties.every((x) => ecartHeures(x.heure, h) > 1)) ?? 6.5;
      const a = (hl / 12) * 2 * Math.PI, rl = (dispo.transition + 0.3 * U) * echelle;
      liste.push({ cle: 'zone:transition', genre: 'zone', nom: 'zone de transition (sauts)', x: hx + Math.sin(a) * rl, y: hy - Math.cos(a) * rl + 7, rayon: 0, centre: true });
    }
    return { liste, sorties: ex };
  }, [dispo, ecran, echelle, sorties, marques, taille.w, taille.h, selectionElement, reserves, marqueSecret, voisinsSecrets]);

  // A comet as the reference map traces it (carte-allure, systeme.html `comete`): its tails away from the star it turns round, its dust
  // lagging on the side of the orbit already run, at the size the reference gives its comet's picture.
  const traceDe = (c: CorpsPlace) => {
    // The centre of its star's rank (`centresDesRangs`: the centre of gravity of a tight couple), as the reference's `centreDe`.
    const rangs = new Set(dispo?.corps.filter((e) => e.astre.genre === 'etoile').map((e) => e.astre.etoile_rang) ?? []);
    const etoile = centreDe(rangs.has(c.astre.etoile_rang) ? c.astre.etoile_rang : 0, centresDesRangs(dispo?.corps ?? []));
    const compagne = autourDUneCompagne(c.astre, rangs);
    // A comet on its star has its tails straight up (the reference would draw them nowhere).
    const vx = c.x - etoile.x, vy = c.y - etoile.y, d = Math.hypot(vx, vy), [ux, uy] = d > 1e-9 ? [vx / d, vy / d] : [0, -1];
    const geo = { x: c.x, y: c.y, orbite: c.astre.orbite ?? undefined, heure: c.astre.heure ?? undefined, aspect: c.astre.aspect };
    const traine = sensDeTraine(geo, etoile, transitionU, compagne, ux, uy);
    const [x, y] = ecran(c.x, c.y);
    return { etoile, compagne, geo, ux, uy, traine, trace: traceComete(x, y, ux, uy, traine, c.astre.aspect, echelleComete(c.astre.orbite ?? 0, transitionU, echelle)) };
  };
  const cometeChoisie = dispo?.corps.find((c) => c.genre === 'comete' && c.cle === selection) ?? null;

  // The twelve hour marks past the transition circle, as the reference draws them (AD-ciel-3, amended by carte-allure), in pixels from
  // the centre; none within 0.45 h of a jump point.
  const reperes = useMemo(() => {
    if (!dispo) return [];
    return reperesReference(transitionU, echelle).filter((r) => !sorties.some((x) => ecartHeures(x.heure, r.h) < 0.45));
  }, [dispo, echelle, sorties, transitionU]);

  // What a label must clear besides the bodies: the hour marks (when drawn) and the transition circle.
  const obstacles = useMemo(() => {
    const liste: Obstacle[] = [];
    const p = planRef.current;
    if (!dispo || !p) return liste;
    const [cx, cy] = ecran(0, 0);
    if (dispo.transition > 0) liste.push({ type: 'anneau', x: cx, y: cy, rayon: dispo.transition * echelle });
    for (const e of cibles.sorties) liste.push({ type: 'disque', x: e.x, y: e.y, rayon: RAYON_FLECHE });
    for (const c of dispo.corps) {
      const [x, y] = ecran(c.x, c.y);
      // A star's glow is drawn out to ~0.9 of its sprite's half-side: a label does not sit on it (an obstacle, never part of the radius).
      if (c.astre.genre === 'etoile' && !estDisparue(c.astre)) liste.push({ type: 'disque', x, y, rayon: dimDe(c.cle).cote / 2 * PORTEE_COURONNE });
      if (c.genre !== 'comete') continue;
      // A label does not sit on a comet's tails.
      liste.push(...obstaclesDeTrace(x, y, traceDe(c).trace));
    }
    if (heures) {
      const [ox, oy] = ecran(0, 0);
      for (const r of reperes) {
        const m = mesureur(`${r.h} h`);
        liste.push({ type: 'rect', x: ox + r.lx - m.largeur / 2, y: oy + r.ly - m.hauteur / 2, largeur: m.largeur, hauteur: m.hauteur });
      }
    }
    return liste;
  }, [dispo, ecran, echelle, heures, mesureur, plan, dims, cibles.sorties, reperes]); // eslint-disable-line react-hooks/exhaustive-deps

  const etiquettes = useMemo(
    () => (taille.w > 0 ? placerEtiquettes(cibles.liste, { largeur: taille.w, hauteur: taille.h, zoom: vue.zoom, lunes: zoomReference(echelle) > ZOOM_NOMS_LUNES }, mesureur, obstacles) : []),
    [cibles, taille, vue.zoom, echelle, mesureur, obstacles],
  );

  // The canvas: zones, then sprites, then the selection ring.
  useEffect(() => {
    const t = toile.current;
    if (!t || !dispo || taille.w === 0) return;
    let image = 0;
    const tracer = () => {
      const g = t.getContext('2d');
      if (!g) return;
      const jeton = lireTokens(t);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, taille.w, taille.h);
      const p = planRef.current!;
      // The sky, under every other pass: the starfield and the wash of the `voile`, then the belts and the clouds (AD-ciel-1, AD-ciel-2).
      const gf = fondRef.current?.getContext('2d');
      if (gf) { gf.setTransform(dpr, 0, 0, dpr, 0, 0); gf.clearRect(0, 0, taille.w, taille.h); }
      const fond = dessinerFondSysteme(gf ?? g, taille.w, taille.h, [vueRef.current.dx, vueRef.current.dy], [cx, cy], interieur.voile ?? null);
      t.setAttribute('data-ciel-fond', JSON.stringify({ etoiles: fond.etoiles, rayon: fond.rayon, voile: fond.voile }));
      t.setAttribute('data-etoiles-rayon', fond.rayon.toFixed(3));
      const ceintures: { cle: string; grains: number; rayon: number }[] = [];
      const nuage = { bouffees: 0, asteroides: 0, materiaux: new Set<string>() };
      // Belts and clouds as the reference draws them: grains and stones lit from the star, the gas of a cloud computed once.
      const soleil = ecran(0, 0);
      // The core's stones once their sheet is there (drawn off the main thread, then the map is drawn again).
      const planche = (m: string) => planchesDeLaPage.planche(m, () => retracer((n) => n + 1));
      const gz = zonesRef.current?.getContext('2d') ?? g;
      if (gz !== g) { gz.setTransform(dpr, 0, 0, dpr, 0, 0); gz.clearRect(0, 0, taille.w, taille.h); }
      for (const z of dispo.zones) {
        const astre = z.centre ? ecran(z.centre[0], z.centre[1]) : soleil; // lit from its own star (a companion's zone too)
        if (z.forme === 'anneau') {
          const rocs = rocsCeintures.get(z.cle) ?? [];
          ceintures.push({ cle: z.cle, grains: rocs.length, rayon: dessinerRocs(gz, rocs, ecran, echelle, astre, taille.w, taille.h, planche) });
        } else {
          const n = nuageDe(z.formation, p, z);
          dessinerNuageReference(gz, n, ecran, echelle, astre, taille.w, taille.h, planche);
          nuage.bouffees += n.bouffees; nuage.asteroides += n.rocs.length; n.rocs.forEach((o) => nuage.materiaux.add(o.mat));
        }
      }
      // A field of asteroids (an `amas` element) is the reference's: 30 rocks round its place, lit from its body's star.
      const amas: { cle: string; rocs: number }[] = [];
      for (const m of marques) {
        if (m.element.genre !== 'amas') continue;
        const mere = m.element.sur === null ? undefined : dispo.corps.find((c) => c.cle === m.element.sur);
        const etoile = dispo.corps.find((c) => c.astre.genre === 'etoile' && c.astre.etoile_rang === (mere?.astre.etoile_rang ?? 0));
        const rocs = rochersDAmas(m.cle, m.x, m.y, zoomReference(echelle), m.element.aspect.materiaux ?? []);
        dessinerRocs(g, rocs, (x, y) => [x, y], echelle, etoile ? ecran(etoile.x, etoile.y) : soleil, taille.w, taille.h, planche);
        amas.push({ cle: m.cle, rocs: rocs.length });
      }
      t.setAttribute('data-amas', JSON.stringify(amas));
      g.globalAlpha = 1; gz.globalAlpha = 1;
      const dense = ceintures.reduce((m, c) => (c.grains > m.grains ? c : m), { grains: 0, rayon: 0 });
      t.setAttribute('data-ceinture', JSON.stringify({ grains: dense.grains, rayon: dense.rayon, ceintures }));
      t.setAttribute('data-ceinture-grains', String(dense.grains));
      t.setAttribute('data-ceinture-rayon', dense.rayon.toFixed(3));
      t.setAttribute('data-nuage', JSON.stringify({ bouffees: nuage.bouffees, asteroides: nuage.asteroides, materiaux: [...nuage.materiaux].sort() }));
      // The trajectories (carte-allure: the reference's ellipse, systeme.html `orbiteComete`, only for a comet with a perihelion; one
      // without has a faint ring, `orbitesAstres`) under the bodies, with the orbits (hidden with them): dashes in the sky's trait
      // colour, the chosen comet's whole and gold, on top.
      const cometes = orbites ? dispo.corps.filter((c) => c.genre === 'comete' && typeof c.astre.aspect?.perihelie === 'number') : [];
      const trajets: { cle: string; couleur: string; epaisseur: number; tirets: boolean }[] = [];
      for (const c of [...cometes.filter((k) => k.cle !== selection), ...cometes.filter((k) => k.cle === selection)]) {
        const choisie = c.cle === selection;
        const { etoile, compagne, geo } = traceDe(c);
        const { points } = trajectoireDeComete(geo, etoile, transitionU, compagne);
        g.strokeStyle = choisie ? jeton.orbiteChoisie : jeton.trajetComete; g.lineWidth = 1;
        g.setLineDash(choisie ? [] : [3, 5]);
        g.beginPath();
        points.forEach(([wx, wy], i) => { const [px, py] = ecran(wx, wy); if (i === 0) g.moveTo(px, py); else g.lineTo(px, py); });
        g.stroke();
        g.setLineDash([]);
        trajets.push({ cle: c.cle, couleur: g.strokeStyle as string, epaisseur: g.lineWidth, tirets: !choisie });
      }
      t.setAttribute('data-trajet-comete', JSON.stringify(trajets));
      // `image`: drawn from the core's top view (false while it is traced).
      const queues: { cle: string; angle: number; longueur: number; poussiere: [number, number]; gaz: [number, number]; tete: number; image: boolean; nette: boolean }[] = [];
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      // Every star's halo first, under the sprites, as the reference draws it (a vanished star has none).
      for (const c of dispo.corps) {
        if (c.astre.genre !== 'etoile' || estDisparue(c.astre)) continue;
        const [x, y] = ecran(c.x, c.y);
        const h = haloEtoile(c.astre, dimDe(c.cle).rayon, lumiereDeEtoile(c.astre));
        if (x + h.a < 0 || y + h.a < 0 || x - h.a > taille.w || y - h.a > taille.h) continue;
        const [r, v, b] = [1, 3, 5].map((i) => parseInt(h.couleur.slice(i, i + 2), 16));
        const fondu = g.createRadialGradient(x, y, h.de, x, y, h.a);
        fondu.addColorStop(0, `rgba(${r},${v},${b},${h.alpha})`); fondu.addColorStop(1, `rgba(${r},${v},${b},0)`);
        g.fillStyle = fondu; g.beginPath(); g.arc(x, y, h.a, 0, 7); g.fill();
      }
      const maintenant = performance.now();
      // In the reference's order: the stars, then the moons, then the planets over them.
      const rang = (c: CorpsPlace) => (c.astre.genre === 'etoile' ? 0 : c.astre.genre === 'lune' ? 1 : 2);
      for (const c of [...dispo.corps].sort((a, b) => rang(a) - rang(b))) {
        const [x, y] = ecran(c.x, c.y);
        const cote = dimDe(c.cle).cote;
        if (x + cote < 0 || y + cote < 0 || x - cote > taille.w || y - cote > taille.h) continue;
        if (c.genre === 'comete') continue;
        const couches = sprites.current?.couches(cleSprite(c.cle, lumieres.get(c.cle)), coteDemande(cote, dpr), maintenant) ?? [];
        for (const { image: im, alpha } of couches) {
          g.globalAlpha = enEnvoiRef.current.has(c.cle) ? alpha * OPACITE_ENVOI : alpha;
          g.drawImage(im, x - cote / 2 + c.decalage[0] * cote, y - cote / 2 + c.decalage[1] * cote, cote, cote);
        }
        g.globalAlpha = 1;
        // As the reference: a gold ring round a chosen planet or moon only (a chosen star has none).
        if (c.cle === selection && (c.astre.genre === 'planete' || c.astre.genre === 'lune')) {
          g.strokeStyle = jeton.accent; g.lineWidth = 2;
          g.beginPath(); g.arc(x, y, dimDe(c.cle).rayon * 1.35 + 3, 0, 7); g.stroke();
        }
      }
      // The comets after the bodies, as the reference draws them (systeme.html `comete`): its top view, the core's picture of its own
      // light, added to the sky, turned away from its star and mirrored so its dust trails on the side of the orbit already run; traced
      // from its settings until that picture is there (the reference's last branch).
      for (const c of dispo.corps) {
        if (c.genre !== 'comete') continue;
        const [x, y] = ecran(c.x, c.y);
        const { ux, uy, traine, trace } = traceDe(c);
        const v = vignetteComete(c.astre.orbite ?? 0, transitionU, echelle);
        const L = Math.max(trace.longueur * 1.3, v.largeur, v.hauteur);
        if (x + L < 0 || y + L < 0 || x - L > taille.w || y - L > taille.h) continue;
        const envoi = enEnvoiRef.current.has(c.cle) ? OPACITE_ENVOI : 1;
        const coteDessus = coteDemande(Math.max(v.hauteur, v.largeur), dpr);
        const couches = sprites.current?.couches(cleDessus(c.cle), coteDessus, maintenant) ?? [];
        if (couches.length > 0) {
          g.save();
          g.translate(x, y); g.rotate(Math.atan2(uy, ux)); g.globalCompositeOperation = 'lighter';
          if (retourneVignette(traine, c.astre.aspect?.courbure)) g.scale(1, -1);
          for (const { image: im, alpha } of couches) {
            g.globalAlpha = alpha * envoi;
            g.drawImage(im, -v.largeur * TETE_COMETE, -v.hauteur / 2, v.largeur, v.hauteur);
          }
          g.restore();
          if (c.cle === selection) {
            g.strokeStyle = jeton.accent; g.lineWidth = 2;
            g.beginPath(); g.arc(x, y, ANNEAU_COMETE, 0, 7); g.stroke();
          }
          const [gx, gy] = trace.gaz.bout;
          queues.push({ cle: c.cle, angle: Math.atan2(gy - y, gx - x), longueur: Math.hypot(gx - x, gy - y), poussiere: trace.poussiere.bout, gaz: trace.gaz.bout, tete: trace.tete.rayon, image: true, nette: sprites.current?.nette(cleDessus(c.cle), coteDessus, maintenant) ?? false });
          continue;
        }
        g.globalAlpha = envoi;
        for (const q of [trace.poussiere, trace.gaz]) {
          const f = g.createLinearGradient(x, y, q.bout[0], q.bout[1]);
          f.addColorStop(0, `rgba(${q.rgb},${q.alpha})`); f.addColorStop(1, `rgba(${q.rgb},0)`);
          g.fillStyle = f;
          g.beginPath();
          q.contour.forEach(([px, py], i) => (i === 0 ? g.moveTo(px, py) : g.lineTo(px, py)));
          g.fill();
        }
        const R = trace.tete.rayon, h = g.createRadialGradient(x, y, 0, x, y, R);
        h.addColorStop(0, '#fff'); h.addColorStop(0.25, `rgba(${trace.tete.rgb},.9)`); h.addColorStop(1, `rgba(${trace.tete.rgb},0)`);
        g.fillStyle = h;
        g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
        g.globalAlpha = 1;
        if (c.cle === selection) {
          g.strokeStyle = jeton.accent; g.lineWidth = 2;
          g.beginPath(); g.arc(x, y, ANNEAU_COMETE, 0, 7); g.stroke();
        }
        // For the browser tests: the tails' axis (the straight gas tail, star → comet), its length, both ends and the head's radius.
        const [gx, gy] = trace.gaz.bout;
        queues.push({ cle: c.cle, angle: Math.atan2(gy - y, gx - x), longueur: Math.hypot(gx - x, gy - y), poussiere: trace.poussiere.bout, gaz: trace.gaz.bout, tete: R, image: false, nette: false });
      }
      t.setAttribute('data-queue-comete', JSON.stringify(queues));
      const zoneRing = selectionZone === null ? undefined : dispo.zones.find((z) => z.cle === selectionZone);
      if (zoneRing) {
        const [x, y] = ecran(zoneRing.ancre[0], zoneRing.ancre[1]);
        g.strokeStyle = jeton.accent; g.lineWidth = 2;
        g.beginPath(); g.arc(x, y, Math.max(8, RAYON_MIN_PX + 5), 0, 7); g.stroke();
      }
      if (sprites.current?.enFondu(performance.now())) image = requestAnimationFrame(tracer);
    };
    tracer();
    return () => cancelAnimationFrame(image);
  });

  // Gestures: drag moves the view, wheel and pinch zoom it between `zoomMin` and `zoomMax` (the fit is 1).
  const zoomer = useCallback((facteur: number, px?: number, py?: number) => {
    setVue((v) => {
      const z = Math.min(zoomMax, Math.max(zoomMin, v.zoom * facteur));
      const k = z / v.zoom;
      const ox = (px ?? taille.w / 2) - taille.w / 2;
      const oy = (py ?? taille.h / 2 + DECALAGE_CENTRE_PX) - taille.h / 2 - DECALAGE_CENTRE_PX;
      return { zoom: z, dx: ox - (ox - v.dx) * k, dy: oy - (oy - v.dy) * k };
    });
  }, [taille.w, taille.h, zoomMin, zoomMax]);
  const recentrer = useCallback(() => setVue({ zoom: 1, dx: 0, dy: 0 }), []);
  // « Retour à la carte du système » (AD-cartes-rendu-6): the rectangle of the plan left, framed once the map is laid out and measured.
  const [rectEntree] = useState(rectDeLEntree);
  const aCadrer = useRef<RectVue | null>(rectEntree);
  useVueSurface(() => (dispo && taille.w > 0 && !aCadrer.current ? { x: -cx / echelle, y: -cy / echelle, largeur: taille.w / echelle, hauteur: taille.h / echelle } : null));

  const onVueRef = useRef(onVue);
  onVueRef.current = onVue;
  const pose = dispo !== null && taille.w > 0 && taille.h > 0;
  useEffect(() => {
    if (pose && !aCadrer.current) onVueRef.current?.({ x: -cx / echelle, y: -cy / echelle, largeur: taille.w / echelle, hauteur: taille.h / echelle });
  }, [pose, cx, cy, echelle, taille]);

  // An address that names a body (`?astre=`) opens centred on it at the reference's zoom 2.6, as the reference opens its targets.
  const cibleAdresse = useRef(selection);
  useEffect(() => {
    const cle = cibleAdresse.current;
    if (!cle || !dispo || taille.w === 0) return;
    const c = dispo.corps.find((k) => k.cle === cle);
    cibleAdresse.current = null;
    if (!c || rectEntree) return;
    const zoom = Math.min(zoomMax, Math.max(zoomMin, (ZOOM_CIBLE_REF * U_REF) / U / ajuste)), e = ajuste * zoom;
    setVue({ zoom, dx: -c.x * e, dy: -DECALAGE_CENTRE_PX - c.y * e });
  }, [dispo, taille.w, ajuste, zoomMin, zoomMax]);
  useEffect(() => {
    const rect = aCadrer.current;
    if (!rect || !dispo || taille.w === 0 || taille.h === 0) return;
    aCadrer.current = null;
    const zoom = Math.min(zoomMax, Math.max(zoomMin, Math.min(taille.w / rect.largeur, taille.h / rect.hauteur) / ajuste)), e = ajuste * zoom;
    setVue({ zoom, dx: -(rect.x + rect.largeur / 2) * e, dy: -DECALAGE_CENTRE_PX - (rect.y + rect.hauteur / 2) * e });
  }, [dispo, taille.w, taille.h, ajuste, zoomMin, zoomMax]);

  useEffect(() => {
    const el = racine.current;
    if (!el || etat !== 'pret') return;
    const roue = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomer(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015)), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener('wheel', roue, { passive: false });
    return () => el.removeEventListener('wheel', roue);
  }, [etat, zoomer]);

  const pointeurs = useRef(new Map<number, { x: number; y: number }>());
  const geste = useRef({ bouge: false, depart: { x: 0, y: 0 }, dist: 0 });

  // A body taken by the pointer: waiting (a touch must hold 300 ms; a mouse must move), armed (the hold is done), dragged.
  const corpsGeste = useRef<{ cle: string; id: number; etat: 'attente' | 'arme' | 'glisse'; tactile: boolean; minuteur?: ReturnType<typeof setTimeout>; depart: { x: number; y: number } } | null>(null);
  const finCorps = () => { if (corpsGeste.current) clearTimeout(corpsGeste.current.minuteur); corpsGeste.current = null; };
  useEffect(() => finCorps, []);

  /** The world point under a pointer. */
  const versMonde = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = racine.current!.getBoundingClientRect();
    return [(e.clientX - r.left - cx) / echelle, (e.clientY - r.top - cy) / echelle];
  };
  /** The reference's reading under the mouse, written straight into the status line (no render: the map is not redrawn for it). */
  const lecture = useRef<HTMLParagraphElement>(null);
  const lirePointeur = (e: PointerReact<HTMLDivElement>) => {
    const p = lecture.current;
    if (!p || e.pointerType !== 'mouse' || pointeurs.current.size > 0 || !dispo) return;
    const [wx, wy] = versMonde(e), { orbite, heure } = placeDepuisPoint(wx, wy), cible = e.target as HTMLElement;
    const saut = cible.closest<HTMLElement>('[data-saut]')?.dataset.saut, sortie = saut ? cibles.sorties.find((x) => `${x.q},${x.r}` === saut) : undefined;
    if (sortie && cible.closest('[data-nom-saut]')) { p.textContent = `${sortie.nom} : voir le système`; return; }
    const corps = cible.closest<HTMLElement>('.cs-corps, .cs-queue-cible')?.dataset.cle, element = cible.closest<HTMLElement>('.cs-element')?.dataset.cle;
    const zone = plan ? formationAuPoint(dispo.zones, [wx, wy], plan) : null;
    const astre = corps ? interieur.astres.find((a) => a.cle === corps) : undefined, marque = element ? marques.find((m) => m.cle === element) : undefined;
    const nom = sortie ? `point de saut vers ${sortie.nom}` : astre ? nomAstre(astre) : marque ? nomElement(marque.element) : zone ? nomFormation(zone.formation) : null;
    p.textContent = lecturePointeur(orbite, heure, nom);
  };
  /** The place a pointer designates for a body: a moon turns around its planet, the others around the centre. */
  const placeSous = (astre: AstreSysteme, e: { clientX: number; clientY: number }) => {
    const [wx, wy] = versMonde(e);
    if (astre.genre === 'lune') {
      const mere = dispo?.corps.find((c) => c.cle === astre.parent_cle);
      return { orbite: null, heure: placeDepuisPoint(wx - (mere?.x ?? 0), wy - (mere?.y ?? 0)).heure };
    }
    // A body of a companion turns round its companion, on the linear scale (amended by carte-allure).
    const etoile = dispo?.corps.find((c) => c.astre.genre === 'etoile' && c.astre.etoile_rang === astre.etoile_rang && c.astre.etoile_rang > 0);
    if (etoile && astre.genre !== 'etoile') return placeDepuisPointCompagne(wx - etoile.x, wy - etoile.y);
    // A tight companion is placed from the main star, as the reference; a body of the main rank from its centre (`centresDesRangs`).
    const principale = dispo?.corps.find((c) => c.astre.genre === 'etoile' && c.astre.etoile_rang === 0);
    if (astre.genre === 'etoile' && astre.aspect?.serree === true && principale) return placeDepuisPoint(wx - principale.x, wy - principale.y);
    const c0 = centreDe(0, centresDesRangs(dispo?.corps ?? []));
    return placeDepuisPoint(wx - (astre.genre === 'etoile' ? 0 : c0.x), wy - (astre.genre === 'etoile' ? 0 : c0.y));
  };

  /** Writes a body's place through the anchoring door; the body stays where it was put (dimmed) on a defined system, and goes back otherwise or on a failure. */
  const enregistrer = async (cle: string, place: { orbite: number | null; heure: number }) => {
    const ed = editionRef.current;
    const astre = ed.interieur.astres.find((a) => a.cle === cle);
    if (!astre) { poser({}); return; }
    setEchecGeste(undefined);
    const lune = astre.genre === 'lune';
    const dessous = ed.interieur.etat === 'tire';
    // On a drawn system the anchoring dialog opens now and the body returns to its place under it.
    if (dessous) { const { [cle]: _, ...reste } = provRef.current; poser(reste); } else changerEnvoi((s) => new Set(s).add(cle));
    try {
      const r = await ed.avecAncrage((jeton) => modifierAstreSysteme(ed.place, cle, {
        ...jeton, version: astre.version ?? 1, ...(lune ? { heure: place.heure } : { orbite: place.orbite ?? 0, heure: place.heure }),
      }));
      if (r) { ed.noterDeplacement(cle, 'astre', { orbite: astre.orbite, heure: astre.heure }, r); }
    } catch (e) {
      const f = lireEchecEdition(e);
      if (f.sorte === 'refus') toast(f.message); else setEchecGeste(f);
    } finally {
      const { [cle]: _, ...reste } = provRef.current;
      poser(reste);
      changerEnvoi((s) => { const n = new Set(s); n.delete(cle); return n; });
    }
  };

  /** « Annuler le déplacement »: the position before goes back through the same function as the move, with the version the write returned. */
  const [annulation, setAnnulation] = useState<{ enCours: boolean; erreur?: string }>({ enCours: false });
  useEffect(() => { setAnnulation({ enCours: false }); }, [edition.deplacement]);
  const annulerDeplacement = async () => {
    const ed = editionRef.current;
    const d = ed.deplacement;
    if (!d || annulation.enCours) return;
    setAnnulation({ enCours: true });
    setEchecGeste(undefined);
    try {
      const r = await ed.avecAncrage((jeton) => {
        if (d.genre === 'element') {
          return deplacerElementSysteme(ed.place, d.cle, { ...jeton, version: d.version, ...(d.avant.sur ? { sur: d.avant.sur } : { orbite: d.avant.orbite ?? 0, heure: d.avant.heure }) });
        }
        return modifierAstreSysteme(ed.place, d.cle, { ...jeton, version: d.version, ...(d.avant.orbite === null ? { heure: d.avant.heure } : { orbite: d.avant.orbite, heure: d.avant.heure }) });
      });
      if (r) { ed.oublierDeplacement(); toast(`${d.nom} remis en place.`); }
      setAnnulation({ enCours: false });
    } catch (e) {
      const f = lireEchecEdition(e);
      if (f.sorte === 'perdu' || f.sorte === 'autre') { setAnnulation({ enCours: false, erreur: f.message }); return; }
      // A conflict (or a body gone): the button goes, the position is not forced.
      ed.oublierDeplacement();
      setAnnulation({ enCours: false });
      if (f.sorte === 'refus') toast(f.message); else setEchecGeste(f);
    }
  };

  const fleches = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(fleches.current), []);

  const clavier = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!mj || e.altKey || e.ctrlKey || e.metaKey || selection === null) return;
    const pas = pasFleche(e.key, e.shiftKey);
    const astre = interieur.astres.find((a) => a.cle === selection);
    if (!pas || !deplacable(astre)) return;
    e.preventDefault();
    const lune = astre.genre === 'lune';
    if (perdue || enEnvoiRef.current.has(astre.cle) || (lune && pas.heure === 0)) return;
    setEchecGeste(undefined);
    const avant = provRef.current[astre.cle] ?? { orbite: astre.orbite, heure: astre.heure };
    poser({ ...provRef.current, [astre.cle]: placeApresPas(avant.orbite, avant.heure, pas, lune) });
    clearTimeout(fleches.current);
    const cle = astre.cle;
    fleches.current = setTimeout(() => { const p = provRef.current[cle]; if (p) void enregistrer(cle, p); }, DELAI_FLECHES_MS);
  };

  const abaisse = (e: PointerReact<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointeurs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointeurs.current.size === 1) {
      geste.current = { bouge: false, depart: { x: e.clientX, y: e.clientY }, dist: 0 };
      finCorps();
      const cle = (e.target as HTMLElement).closest<HTMLElement>('.cs-corps')?.dataset.cle;
      const astre = cle === undefined ? undefined : interieur.astres.find((a) => a.cle === cle);
      if (mj && !perdue && deplacable(astre) && !enEnvoiRef.current.has(astre.cle)) {
        const tactile = e.pointerType !== 'mouse';
        const c: NonNullable<typeof corpsGeste.current> = { cle: astre.cle, id: e.pointerId, etat: 'attente', tactile, depart: { x: e.clientX, y: e.clientY } };
        if (tactile) c.minuteur = setTimeout(() => { if (corpsGeste.current === c && !geste.current.bouge) c.etat = 'arme'; }, APPUI_LONG_MS);
        corpsGeste.current = c;
      }
    } else {
      finCorps();
      const [a, b] = [...pointeurs.current.values()]; geste.current.dist = Math.hypot(a!.x - b!.x, a!.y - b!.y); geste.current.bouge = true;
    }
  };
  /** The pointer moves a body: true when this move was the body's (the view stays still). */
  const suivreCorps = (e: PointerReact<HTMLDivElement>): boolean => {
    const c = corpsGeste.current;
    if (!c || c.id !== e.pointerId) return false;
    const loin = Math.hypot(e.clientX - c.depart.x, e.clientY - c.depart.y) > SEUIL_DEPLACEMENT;
    if (c.etat === 'attente') {
      // A mouse takes the body at once; a finger that moves before the hold is over pans the view instead.
      if (c.tactile) { if (loin) finCorps(); return false; }
      if (!loin) return true;
    }
    if (c.etat === 'arme' && !loin) return true;
    if (c.etat !== 'glisse') {
      c.etat = 'glisse';
      geste.current.bouge = true;
      try { racine.current?.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer cannot be captured */ }
      onSelection(c.cle);
      setEchecGeste(undefined);
    }
    const astre = interieur.astres.find((a) => a.cle === c.cle);
    if (astre) poser({ ...provRef.current, [c.cle]: placeSous(astre, e) });
    return true;
  };
  const retirerProvisoire = (cle: string) => { const { [cle]: _, ...reste } = provRef.current; poser(reste); };
  /** A drag taken back (Escape, the mode left): the body returns to its place and nothing is sent — what a cancelled pointer does. */
  const abandonnerGlisse = () => {
    const c = corpsGeste.current;
    if (!c) return;
    finCorps();
    pointeurs.current.delete(c.id);
    try { racine.current?.releasePointerCapture(c.id); } catch { /* not captured */ }
    if (pointeurs.current.size < 2) geste.current.dist = 0;
    if (c.etat === 'glisse') retirerProvisoire(c.cle);
  };
  const abandonnerRef = useRef(abandonnerGlisse);
  abandonnerRef.current = abandonnerGlisse;
  // Escape during the drag of a body abandons it; an open dialog takes Escape first.
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || corpsGeste.current?.etat !== 'glisse' || document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      e.preventDefault();
      e.stopPropagation();
      abandonnerRef.current();
    };
    document.addEventListener('keydown', touche, true);
    return () => document.removeEventListener('keydown', touche, true);
  }, []);
  // The mode left: a drag in progress and the arrows still waiting are abandoned, nothing is sent.
  useEffect(() => {
    if (modeEdition) return;
    abandonnerRef.current();
    clearTimeout(fleches.current);
    const garde = Object.fromEntries(Object.entries(provRef.current).filter(([cle]) => enEnvoiRef.current.has(cle)));
    if (Object.keys(garde).length !== Object.keys(provRef.current).length) poser(garde);
  }, [modeEdition]); // eslint-disable-line react-hooks/exhaustive-deps
  const deplace = (e: PointerReact<HTMLDivElement>) => {
    const avant = pointeurs.current.get(e.pointerId);
    if (!avant) return;
    const r = racine.current!.getBoundingClientRect();
    pointeurs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (suivreCorps(e)) return;
    if (pointeurs.current.size >= 2) {
      const [a, b] = [...pointeurs.current.values()];
      const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      if (geste.current.dist > 0 && d > 0) zoomer(d / geste.current.dist, (a!.x + b!.x) / 2 - r.left, (a!.y + b!.y) / 2 - r.top);
      geste.current.dist = d;
      return;
    }
    if (!geste.current.bouge && Math.hypot(e.clientX - geste.current.depart.x, e.clientY - geste.current.depart.y) < 5) return;
    geste.current.bouge = true;
    const ddx = e.clientX - avant.x, ddy = e.clientY - avant.y;
    setVue((v) => ({ ...v, dx: v.dx + ddx, dy: v.dy + ddy }));
  };
  const leve = (e: PointerReact<HTMLDivElement>) => {
    if (!pointeurs.current.delete(e.pointerId)) return;
    const c = corpsGeste.current;
    if (c && c.id === e.pointerId) {
      finCorps();
      const p = provRef.current[c.cle];
      if (c.etat === 'glisse' && p) {
        if (e.type === 'pointerup') void enregistrer(c.cle, p); else retirerProvisoire(c.cle);
        if (pointeurs.current.size < 2) geste.current.dist = 0;
        return;
      }
    }
    if (pointeurs.current.size === 0 && !geste.current.bouge && e.type === 'pointerup' && !(e.target as HTMLElement).closest('button')) {
      const zone = plan ? formationAuPoint(dispo?.zones ?? [], versMonde(e), plan) : null;
      if (zone && onSelectionZone) onSelectionZone(zone.cle); else { onSelection(null); onSelectionZone?.(null); }
    }
    if (pointeurs.current.size < 2) geste.current.dist = 0;
  };

  // What a browser test reads.
  useEffect(() => {
    window.__carteSysteme = () => ({
      pret: etat === 'pret' && taille.w > 0, largeur: taille.w, hauteur: taille.h, zoom: vueRef.current.zoom, decalage: [vueRef.current.dx, vueRef.current.dy],
      corps: cibles.liste.filter((c) => c.cle !== 'zone:transition').map((c) => ({ cle: c.cle, genre: c.genre, x: c.x, y: c.y, rayon: dimDe(c.cle).rayon })),
      etiquettes,
      sorties: sorties.map((s) => ({ q: s.q, r: s.r, heure: s.heure })),
    });
    return () => { delete window.__carteSysteme; };
  });

  const anneaux = dispo ? orbitesAstres(dispo) : [];
  const kRef = zoomReference(echelle);
  // Moons and comets are named small and grey, as the reference map names its secondary points.
  const petits = new Set(dispo?.corps.filter((c) => c.genre === 'lune' || c.genre === 'comete').map((c) => c.cle) ?? []);
  const [ccx, ccy] = ecran(0, 0);
  const enPlein = plein.etat !== 'page';

  const conteneur = (contenu: ReactNode) => (
    <div
      ref={cadre}
      className={`cs-carte conteneur-carte${surface ? ' en-surface' : ''}`}
      style={!enPlein && !surface && hauteur !== undefined ? { height: hauteur } : undefined}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && saut && !document.querySelector('[role="dialog"], [role="alertdialog"]')) { fermerSaut(true); e.preventDefault(); e.stopPropagation(); return; }
        if (e.key === 'Escape' && surEchap && !document.querySelector('[role="dialog"], [role="alertdialog"]') && surEchap()) e.preventDefault();
      }}
    >
      {contenu}
    </div>
  );

  if (etat === 'indisponible') {
    return conteneur(
      <>
        <div className="cs-erreur">
          <Alerte action={<Bouton petit onClick={() => { setEtat('chargement'); setRelance((n) => n + 1); }}>Réessayer</Bouton>}>La carte ne peut pas s’afficher ici.</Alerte>
        </div>
        <CommandesCarte
          hautDroite={enPlein && !surface ? (
            <ColonneZoom zoom={vue.zoom} zoomMin={zoomMin} zoomMax={zoomMax} pleinEcran sansZoom
              onZoomAvant={() => undefined} onZoomArriere={() => undefined} onRecentrer={() => undefined} onPleinEcran={() => plein.basculer(cadre.current ?? undefined)} />
          ) : undefined}
        />
        {children}
      </>,
    );
  }

  return conteneur(
    <>
      <div
        ref={racine}
        className="cs-ciel"
        role="application"
        aria-label={cometeChoisie ? `Carte du système. Trajectoire de ${nomAstre(cometeChoisie.astre)} affichée` : 'Carte du système'}
        aria-describedby={decritPar}
        data-zoom={vue.zoom.toFixed(3)}
        data-pret={etat === 'pret' && taille.w > 0 ? 'oui' : 'non'}
        onPointerDown={abaisse}
        onPointerMove={(e) => { deplace(e); lirePointeur(e); }}
        onPointerUp={leve}
        onPointerCancel={leve}
        onPointerLeave={() => { if (lecture.current) lecture.current.textContent = ''; }}
        onKeyDown={clavier}
        onContextMenu={(e) => { if (mj && (e.target as HTMLElement).closest('.cs-corps')) e.preventDefault(); }}
      >
        {etat === 'chargement' && <p className="cs-etat" role="status">Chargement du système…</p>}
        {dispo && taille.w > 0 && (
          <>
            <canvas ref={fondRef} className="cs-fond" aria-hidden="true"
              width={Math.round(taille.w * dpr)} height={Math.round(taille.h * dpr)} style={{ width: taille.w, height: taille.h }} />
            {/* The transition under the belts and clouds, the orbits over them, as the reference draws them. */}
            <svg className="cs-traits cs-traits-transition" width={taille.w} height={taille.h} aria-hidden="true">
              {dispo.transition > 0 && (() => {
                // A violet glow just outside the transition circle, fading over half an orbit, and the circle dashed.
                const rT = dispo.transition * echelle, rT2 = (dispo.transition + 0.55 * U) * echelle, o = rT / rT2;
                return (
                  <>
                    <defs>
                      <radialGradient id={halo} gradientUnits="userSpaceOnUse" cx={ccx} cy={ccy} r={rT2}>
                        <stop offset={0} stopColor="rgb(140,100,255)" stopOpacity={0} />
                        <stop offset={o} stopColor="rgb(140,100,255)" stopOpacity={0} />
                        <stop offset={o} stopColor="rgb(140,100,255)" stopOpacity={0.16} />
                        <stop offset={1} stopColor="rgb(140,100,255)" stopOpacity={0} />
                      </radialGradient>
                    </defs>
                    <circle className="cs-halo" cx={ccx} cy={ccy} r={rT2} fill={`url(#${halo})`} />
                    <circle className="cs-transition" cx={ccx} cy={ccy} r={rT} />
                  </>
                );
              })()}
            </svg>
            <canvas ref={zonesRef} className="cs-zones" aria-hidden="true"
              width={Math.round(taille.w * dpr)} height={Math.round(taille.h * dpr)} style={{ width: taille.w, height: taille.h }} />
            <svg className="cs-traits" width={taille.w} height={taille.h} aria-hidden="true">
              {orbites && anneaux.filter((o) => o.sorte !== 'lune' || kRef > ZOOM_ORBITES_LUNES).map((o) => {
                const [ox, oy] = ecran(o.cx, o.cy);
                // As the reference: a far companion's orbit dashed and warm, a close one's dotted, a moon's fainter; the chosen planet's or
                // far companion's in gold (a moon's, a close companion's and a point's never).
                const or = o.cle === selection && (o.sorte === 'corps' || o.sorte === 'compagne');
                return <circle key={o.cle} className={`cs-orbite ${o.sorte}${or ? ' choisie' : ''}`} data-cle={o.cle} cx={Math.round(ox)} cy={Math.round(oy)} r={o.rayon * echelle} />;
              })}
              {orbites && kRef > ZOOM_ORBITES_LUNES && marques.filter((m) => m.autour).map((m) => (
                // An element round a body has its orbit, as a moon's, from the same zoom.
                <circle key={`autour:${m.cle}`} className="cs-orbite lune" data-cle={`autour:${m.cle}`} cx={Math.round(m.autour!.cx)} cy={Math.round(m.autour!.cy)} r={m.autour!.rayon} />
              ))}
              {orbites && (affiche.elements ?? []).filter((e) => e.sur === null && e.orbite !== null).map((e) => {
                // As the reference: an element on an orbit has its orbit, faint and dashed.
                const [ox, oy] = ecran(0, 0);
                return <circle key={`element:${e.cle}`} className="cs-orbite point" data-cle={`element:${e.cle}`} cx={Math.round(ox)} cy={Math.round(oy)} r={rayonOrbite(Math.max(0, e.orbite ?? 0)) * echelle} />;
              })}
            </svg>
            <canvas ref={toile} className="cs-toile" aria-hidden="true"
              width={Math.round(taille.w * dpr)} height={Math.round(taille.h * dpr)} style={{ width: taille.w, height: taille.h }} />
            {/* The hour marks read above the sky (gas, rocks), under the bodies. */}
            <svg className="cs-traits cs-reperes" width={taille.w} height={taille.h} aria-hidden="true">
              {heures && reperes.map((r) => (
                  <g key={r.h} className="cs-heure" data-heure={r.h % 12}>
                    <line x1={ccx + r.x1} y1={ccy + r.y1} x2={ccx + r.x2} y2={ccy + r.y2} />
                    <text x={Math.round(ccx + r.lx)} y={Math.round(ccy + r.ly)} textAnchor="middle" dominantBaseline="middle">{r.h} h</text>
                  </g>
                ))}
              {affichage.routes && cibles.sorties.length > 0 && <Sauts sorties={cibles.sorties} echelle={echelle} graine={`${interieur.q},${interieur.r}`}
                ouverte={saut} noms={affichage.noms} survol={survolSaut} />}
            </svg>
            {dispo.corps.filter((c) => c.genre === 'comete').map((c) => {
              // As the reference, a click along a comet's tail chooses it too: a cone from its head (12 px either side) widening by
              // 0.15 px per px, as long as its dust tail. Its head's button stays the one target of the keyboard.
              const { ux, uy, trace } = traceDe(c);
              const [x, y] = ecran(c.x, c.y), L = trace.longueur, H = 12 + 0.15 * L;
              return <span key={`queue:${c.cle}`} className="cs-queue-cible" data-cle={c.cle} aria-hidden="true" onClick={() => onSelection(c.cle)}
                style={{ left: x, top: y - H, width: L, height: 2 * H, transform: `rotate(${Math.atan2(uy, ux)}rad)`, transformOrigin: `0 ${H}px`,
                  clipPath: `polygon(0 ${H - 12}px, ${L}px 0, ${L}px ${2 * H}px, 0 ${H + 12}px)` }} />;
            })}
            {dispo.corps.map((c) => (
              <BoutonCorps key={c.cle} c={c} rayon={dimDe(c.cle).rayon} ecran={ecran} choisi={c.cle === selection} onChoisir={() => onSelection(c.cle)}
                glissable={mj && !perdue && deplacable(c.astre)} />
            ))}
            {dispo.corps.filter((c) => enEnvoi.has(c.cle)).map((c) => {
              const [x, y] = ecran(c.x, c.y);
              return <span key={c.cle} className="cs-enregistrement" style={{ left: x, top: y + Math.max(10, dimDe(c.cle).rayon) + 4 }}>Enregistrement…</span>;
            })}
            {marques.map((m) => (
              <MarqueElement key={m.cle} cle={m.cle} x={m.x} y={m.y} icone={m.element.aspect.icone} couleur={m.element.aspect.couleur}
                reserve={m.element.reserve === true} choisi={m.cle === selectionElement} amas={m.element.genre === 'amas'}
                libelle={`${nomElement(m.element)}, ${libelleGenreElement(m.element.genre)}, ${placeElement(m.element, interieur.astres)}${m.element.reserve ? ', réservé au MJ' : ''}`}
                onChoisir={() => onSelectionElement?.(m.cle)} />
            ))}
            {affichage.routes && cibles.sorties.map((s) => {
              // As the reference, the arrow's tip (22 px round it) and the neighbour's name open it too: extra targets for the pointer,
              // the whirl's button staying the one of the keyboard,
              // and above them where they meet.
              const g = geometrieSaut(s, echelle), entrer = () => setSurvolSaut(`${s.q},${s.r}`), sortir = () => setSurvolSaut(null);
              const ouvrir = () => ouvrirSaut(s, racine.current?.querySelector<HTMLElement>(`.cs-sortie[data-saut="${s.q},${s.r}"]`) ?? null);
              const l = Math.max(mesureur(s.nom).largeur * 1.15, mesureur(sousSaut(s)).largeur * 0.95);
              const lx = g.ancre === 'start' ? g.tx : g.ancre === 'end' ? g.tx - l : g.tx - l / 2;
              return (
                <Fragment key={`cibles:${s.q},${s.r}`}>
                  <span className="cs-saut-cible" aria-hidden="true" data-saut={`${s.q},${s.r}`} onClick={ouvrir} onPointerEnter={entrer} onPointerLeave={sortir}
                    style={{ left: g.x1 - 22, top: g.y1 - 22, width: 44, height: 44, borderRadius: '50%' }} />
                  {affichage.noms && <span className="cs-saut-cible" aria-hidden="true" data-saut={`${s.q},${s.r}`} data-nom-saut="" onClick={ouvrir} onPointerEnter={entrer} onPointerLeave={sortir}
                    style={{ left: lx - 4, top: g.ty - 10, width: l + 8, height: 34 }} />}
                </Fragment>
              );
            })}
            {affichage.routes && cibles.sorties.map((s) => (
              <button
                key={`${s.q},${s.r}`}
                type="button"
                className={`cs-sortie ${s.famille}`}
                data-famille={s.famille}
                data-saut={`${s.q},${s.r}`}
                style={{ left: s.x, top: s.y, width: 2 * rayonTourbillon(echelle), height: 2 * rayonTourbillon(echelle) }}
                aria-label={`Aller au système ${s.nom}, ${libelleDistance(s.distance)}${s.type ? `, route ${s.type}` : ''}`}
                title={s.type || undefined}
                aria-expanded={saut?.q === s.q && saut.r === s.r}
                onClick={(e) => ouvrirSaut(s, e.currentTarget)}
                onPointerEnter={() => setSurvolSaut(`${s.q},${s.r}`)}
                onPointerLeave={() => setSurvolSaut(null)}
              >
              </button>
            ))}
            {affichage.noms && etiquettes.filter((e) => e.visible && (affichage.routes || !e.cle.startsWith('sortie:'))).map((e) => (
              <span key={e.cle} className={`cs-etiquette${e.cle.startsWith('zone:') ? ' zone' : e.cle.startsWith('sortie:') ? ' sortie' : e.cle.startsWith('element:') ? ' element' : petits.has(e.cle) ? ' petit' : ''}`}
                data-cle={e.cle} data-secret={marqueSecret !== '' && e.texte.endsWith(marqueSecret) ? '' : undefined} style={{ left: Math.round(e.x), top: Math.round(e.y) }}>{e.texte}</span>
            ))}
          </>
        )}
      </div>
      <CommandesCarte
        hautGauche={perdue && enPlein && !surface ? (
          <div className="cc-pile"><p className="gx-perdue echec" role="status">Connexion perdue.</p>{commandes}</div>
        ) : commandes}
        hautDroite={(
          <ColonneZoom
            zoom={vue.zoom}
            zoomMin={zoomMin}
            zoomMax={zoomMax}
            pleinEcran={enPlein}
            sansPleinEcran={surface !== null}
            sansZoom={etat !== 'pret' || taille.w === 0 || !aVoir}
            onZoomAvant={() => zoomer(PAS)}
            onZoomArriere={() => zoomer(1 / PAS)}
            onRecentrer={recentrer}
            onPleinEcran={() => plein.basculer(cadre.current ?? undefined)}
          />
        )}
        basGauche={(
          <div className="cs-bas-pile">
            {barreBas}
            <LigneEtatCarte>
              <p className="lec-survol" data-survol="" ref={lecture} />
              {mj && edition.deplacement && (
                <BandeauAnnulable onAnnuler={() => void annulerDeplacement()} enCours={annulation.enCours} horsConnexion={perdue} erreur={annulation.erreur}
                  libelle="Annuler le déplacement" nomAccessible="Annuler le déplacement">
                  {edition.deplacement.nom} déplacé.
                </BandeauAnnulable>
              )}
            </LigneEtatCarte>
            {barreVoyage}
          </div>
        )}
      />
      {echecGeste && (
        <BandeauSurface>
          <div className="ed-echec cs-echec-geste">
            <p className="echec" role="alert">{echecGeste.message}</p>
            {echecGeste.recharger && <Bouton petit onClick={() => { void edition.recharger().then(() => setEchecGeste(undefined), () => undefined); }}>Recharger</Bouton>}
          </div>
        </BandeauSurface>
      )}
      {saut && <CarteSaut coin={coinDuSaut(taille, cibles.sorties, etiquettesDesSauts(cibles.sorties, echelle), surface ? retraitDuCadre(cadre.current) : undefined)} saut={saut} base={base} suffixe={suffixe} adresseVoisin={adresseVoisin} onFermer={fermerSaut} surArrivee={surArrivee} />}
      {children}
    </>,
  );
}

function BoutonCorps({ c, rayon, ecran, choisi, onChoisir, glissable }: {
  c: CorpsPlace; rayon: number; ecran: (x: number, y: number) => [number, number]; choisi: boolean; onChoisir: () => void; glissable: boolean;
}) {
  const [x, y] = ecran(c.x, c.y);
  const d = Math.max(22, rayon * 2);
  return (
    <button
      type="button"
      className={`cs-corps${glissable ? ' glissable' : ''}`}
      data-cle={c.cle}
      aria-pressed={choisi}
      aria-label={`${nomAstre(c.astre)}, ${typeAstre(c.astre)}, ${placeAstre(c.astre)}`}
      style={{ left: x, top: y, width: d, height: d }}
      onClick={onChoisir}
    />
  );
}

/** Hours apart on the dial (0 to 6). */
const ecartHeures = (a: number, b: number) => { const d = Math.abs(a - b) % 12; return Math.min(d, 12 - d); };
/** A whirl's radius in px: a quarter of a body's size at the reference's zoom, never under 9 px. */
const rayonTourbillon = (echelle: number) => Math.max(31.2 * Math.pow((U * echelle) / 260, 0.8), 9);

/**
 * The jump points: a violet whirl past the transition circle on the neighbour's bearing, an arrow in the route's colour
 * (dashed when private) and, at its tip, the neighbour's name over its distance and kind.
 */
/** Where a jump point's arrow ends and its name sits (systeme.html: the arrow from the whirl to T + 1.15, the name 18 px past its tip). */
function geometrieSaut(s: SortieDessinee, echelle: number) {
  const R = rayonTourbillon(echelle), longueur = 0.88 * U * echelle;
  const x0 = s.x + s.nx * R * 1.3, y0 = s.y + s.ny * R * 1.3, x1 = s.x + s.nx * longueur, y1 = s.y + s.ny * longueur;
  const ancre: 'start' | 'end' | 'middle' = s.nx > 0.3 ? 'start' : s.nx < -0.3 ? 'end' : 'middle';
  const tx = x1 + s.nx * 18, ty = y1 + s.ny * 18 + (Math.abs(s.nx) < 0.3 ? s.ny * 6 : 0);
  return { R, x0, y0, x1, y1, ancre, tx, ty };
}
/** The box of each jump label as drawn (`Sauts`): the longer of the name and the distance line, 7.5 px a letter, two lines high. */
function etiquettesDesSauts(sorties: SortieDessinee[], echelle: number) {
  return sorties.map((s) => {
    const { ancre, tx, ty } = geometrieSaut(s, echelle);
    const w = Math.max(s.nom.length, sousSaut(s).length) * 7.5 + 6;
    const x0 = ancre === 'end' ? tx - w : ancre === 'middle' ? tx - w / 2 : tx;
    return { x0, x1: x0 + w, y0: ty - 10, y1: ty + 24 };
  });
}
const sousSaut = (s: SortieDessinee) => `${libelleDistance(s.distance)}${s.famille === 'public' ? '' : ` · ${(s.type || 'autre').toLowerCase()}`}`;

function Sauts({ sorties, echelle, graine, ouverte, noms, survol }: { sorties: readonly SortieDessinee[]; echelle: number; graine: string; ouverte: SautOuvert | null; noms: boolean; survol: string | null }) {
  const R = rayonTourbillon(echelle);
  return (
    <g className="cs-sauts">
      <defs>
        <radialGradient id="cs-tourbillon">
          <stop offset="0" stopColor="rgb(210,170,255)" stopOpacity={0.55} />
          <stop offset=".35" stopColor="rgb(140,80,255)" stopOpacity={0.28} />
          <stop offset="1" stopColor="rgb(110,60,255)" stopOpacity={0} />
        </radialGradient>
      </defs>
      {sorties.map((s) => {
        const on = ouverte?.q === s.q && ouverte.r === s.r;
        const col = COULEUR_ROUTE[s.famille];
        const r = rng(hash32(`${graine}>${s.q},${s.r}`));
        const bras = [0, 1, 2, 3].map((b) => {
          const a0 = (b * Math.PI) / 2 + r() * 0.6, largeur = 1 + r() * 1.2, alpha = 0.35 + r() * 0.3;
          const pts: string[] = [];
          for (let t = 0.08; t <= 1; t += 0.03) { const a = a0 + t * 4.2; pts.push(`${s.x + Math.cos(a) * R * t},${s.y + Math.sin(a) * R * t * 0.85}`); }
          return { pts: pts.join(' '), largeur, alpha };
        });
        const { x0, y0, x1, y1, ancre, tx, ty } = geometrieSaut(s, echelle);
        const sous = sousSaut(s);
        return (
          <g key={`${s.q},${s.r}`} className={`cs-saut-dessin ${s.famille}${survol === `${s.q},${s.r}` ? ' survol' : ''}`} data-saut={`${s.q},${s.r}`} data-secret={s.secret ? '' : undefined}>
            <circle cx={s.x} cy={s.y} r={R * 1.7} fill="url(#cs-tourbillon)" />
            <g style={{ mixBlendMode: 'plus-lighter' }}>
              {bras.map((b, i) => <polyline key={i} points={b.pts} fill="none" stroke={`rgba(190,150,255,${b.alpha})`} strokeWidth={b.largeur} />)}
            </g>
            <circle cx={s.x} cy={s.y} r={Math.max(R * 0.12, 1.5)} fill="#f4ecff" />
            {on && <circle cx={s.x} cy={s.y} r={R * 1.25} fill="none" stroke="#e7c35a" strokeWidth={2} />}
            <line x1={x0} y1={y0} x2={x1} y2={y1} stroke={col} strokeWidth={on ? 3.5 : 2.2} strokeDasharray={s.famille === 'private' ? '7 5' : undefined} />
            <polygon points={`${x1 + s.nx * 10},${y1 + s.ny * 10} ${x1 - s.ny * 6},${y1 + s.nx * 6} ${x1 + s.ny * 6},${y1 - s.nx * 6}`} fill={col} />
            {noms && (
              <text className="cs-saut-nom" x={tx} y={ty} textAnchor={ancre} dominantBaseline="middle">
                <tspan className="cs-saut-titre">{s.nom}</tspan>
                <tspan className="cs-saut-sous" x={tx} dy={15} fill={col}>{sous}</tspan>
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

