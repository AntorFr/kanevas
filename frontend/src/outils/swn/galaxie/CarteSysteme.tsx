import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as PointerReact, type ReactNode } from 'react';

import { lire, useConnexionPerdue } from '../../../api';
import { chargerModule } from '../../../wasm/charger';
import { Alerte, BandeauAnnulable, Bouton, useToasts } from '../../../ui';
import { ColonneZoom, CommandesCarte } from '../../../ui/commandes-carte';
import { LigneEtatCarte } from '../../../ui/ligne-etat-carte';
import { hauteurPage } from '../../../ui/plein-ecran';
import { usePleinEcran } from '../../../ui/usePleinEcran';
import { APPUI_LONG_MS, DELAI_FLECHES_MS, pasFleche } from '../../../ui/glisser';
import { reperesDHeure, coteDemande, ECART_FLECHE_PX, libelleDistance, pointsDeSaut, disposer, ecartsOrbites, formationAuPoint, orbitesAstres, placeApresPas, placeDepuisPoint, placeDepuisPointCompagne, autourDUneCompagne, COTE_COURONNE_PX, PORTEE_COURONNE, queueDeComete, queuesComete, RAYON_MIN_PX, RAYON_TETE_MIN_PX, rayonOrbite, trajectoireDeComete, U, zoomMaxSysteme, type CorpsPlace, type Disposition, type Plan } from './carte-geometrie';
import { lireJetonsCiel } from './ciel-dessin';
import { dessinerFondSysteme, dessinerNuageReference, dessinerRocs, dimensionsReference, haloEtoile, nuageDe, rochersDAmas, placerLunesReference, rochersDeCeinture, zoomReference, ZOOM_NOMS_LUNES, ZOOM_ORBITES_LUNES, type Roc } from './ciel-systeme';
import { typeDeRoute, type FamilleRoute } from './type-route';
import { COULEUR_ROUTE, hash32, rng } from './ciel-galaxie';
import { Sprites, dessineurDuCoeur } from './carte-sprites';
import { chargerClasses, cleSprite, eclairages, lumiereDeEtoile, type Eclairage } from './lumiere-corps';
import { placerEtiquettes, type CorpsEtiquette, type EtiquettePlacee, type Obstacle } from './etiquettes';
import { lireEchecEdition, useEdition, type EchecEdition } from './Edition';
import { COTE_MARQUE, placerMarques } from './elements-geometrie';
import { MarqueElement } from './MarqueElement';
import { deplacerElementSysteme, modifierAstreSysteme } from './ecriture';
import { estDisparue, libelleGenreElement, nomAstre, nomElement, nomFormation, placeAstre, placeElement, typeAstre } from './systeme-libelles';
import type { AstreSysteme, InterieurSysteme, SortieSysteme } from './types';
import CartePortrait, { type PropsPortrait } from './CartePortrait';
import CarteSaut, { type SautOuvert } from './CarteSaut';

/** The fit of the whole system is the lowest zoom; the highest one is `zoomMaxSysteme` (AD-pleinecran-1). */
export const ZOOM_MIN = 1;
const PAS = 1.5;
const POLICE = '12px';
const HAUTEUR_ETIQUETTE = 15;
/** A jump arrow's disc for the labels (it is 14 × 12 px) and the longest name a jump label carries. */
const RAYON_FLECHE = 9;
// Room kept round the fitted view when the transition dominates, so the hour marks and the exit labels stay inside the sky.
const RESERVE_TRANSITION_PX = 36;
// Gap (px) from the rim to the centre of an hour's number: past the 14 px arrow of a jump point and its outline.
const DISTANCE_LIBELLE_PX = 26;
const NOM_SORTIE_MAX = 24;
const coupeNom = (nom: string) => ([...nom].length > NOM_SORTIE_MAX ? `${[...nom].slice(0, NOM_SORTIE_MAX - 1).join('').trimEnd()}…` : nom);
/** A body waiting for the server's answer is dimmed by opacity alone (charte, drag gesture). */
const OPACITE_ENVOI = 0.4;
/** A finger that moves this far (px) before the long press is over is panning the view. */
const SEUIL_DEPLACEMENT = 4;

/** What a browser test reads of the map (AD-carte-4: the placement is read through a hook, never by pixels). */
export interface CroquisCarte {
  pret: boolean; largeur: number; hauteur: number; zoom: number; decalage: [number, number];
  corps: { cle: string; genre: string; x: number; y: number; rayon: number }[];
  etiquettes: EtiquettePlacee[];
  sorties: { q: number; r: number; heure: number }[];
}
declare global { interface Window { __carteSysteme?: () => CroquisCarte } }

/** A jump point as drawn: its whirl at (x, y) just past the transition, `n` the outward direction of its arrow. */
interface SortieDessinee { q: number; r: number; x: number; y: number; cap: number; nx: number; ny: number; distance: number; nom: string; type: string; famille: FamilleRoute }

type Etat = 'chargement' | 'pret' | 'indisponible';

interface Props {
  interieur: InterieurSysteme;
  /** `…/galaxies/:gid`, the base of the tool's routes. */
  base: string;
  /** Address of the neighbouring system: `…/interieur/` (the screen appends `q/r`). */
  adresseVoisin: string;
  /** `?mode=joueur` or empty. */
  suffixe: string;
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
  /** The display choices (AD-modes-2), held by the screen with the mode: names, orbits, hours, jump routes. */
  affichage?: { noms: boolean; orbites: boolean; heures: boolean; routes: boolean };
  /** The controls of the mode, top left (AD-modes-2). */
  commandes?: ReactNode;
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
function coinDuSaut(taille: { w: number; h: number }, sorties: { x: number; y: number }[]): 'bd' | 'bg' | 'hd' | 'hg' {
  const etroit = taille.w <= 760;
  const l = etroit ? taille.w - 16 : Math.min(240, taille.w - 16);
  const h = Math.min(310, taille.h - 128);
  const coins = { bd: [taille.w - 8 - l, taille.h - 112 - h], bg: [8, taille.h - 112 - h], hd: [taille.w - 8 - l, 8], hg: [8, 8] } as const;
  let meilleur: 'bd' | 'bg' | 'hd' | 'hg' = 'bd';
  let mini = Infinity;
  for (const c of ['bd', 'bg', 'hd', 'hg'] as const) {
    const [x, y] = coins[c];
    let gene = 0;
    // The zoom controls' column, top right, is never covered either.
    const cx = Math.min(x + l, taille.w) - Math.max(x, taille.w - 60);
    const cy = Math.min(y + h, 205) - Math.max(y, 0);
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
    if (gene < mini) { mini = gene; meilleur = c; }
  }
  return meilleur;
}

/** The map of a system, or with `portrait` its painted thumbnail (AD-rendu-4): no gesture, no control, no label, from the interior already read. */
export default function CarteSysteme(props: Props | PropsPortrait) {
  return 'portrait' in props ? <CartePortrait {...props} /> : <CarteSystemeComplete {...props} />;
}

function CarteSystemeComplete({ interieur, base, adresseVoisin, suffixe, selection, onSelection, selectionElement = null, onSelectionElement, selectionZone = null, onSelectionZone, children, surEchap, reserveBas = 0, barreBas, barreVoyage, surArrivee, affichage = { noms: true, orbites: true, heures: true, routes: true }, commandes, modeEdition = true }: Props) {
  const racine = useRef<HTMLDivElement>(null);
  const cadre = useRef<HTMLDivElement>(null);
  const plein = usePleinEcran();
  const [hauteur, setHauteur] = useState<number | undefined>(undefined);
  const [relance, setRelance] = useState(0);
  /** The body under the mouse (AD-modes-2): view state, read from the places already held. */
  const [survolCorps, setSurvolCorps] = useState<string | null>(null);
  const toile = useRef<HTMLCanvasElement>(null);
  // The starfield has a canvas of its own under the overlay: the map's pixels (a comet's tail read by a test) stay those of the bodies.
  const fondRef = useRef<HTMLCanvasElement>(null);
  const [etat, setEtat] = useState<Etat>('chargement');
  const planRef = useRef<Plan | null>(null);
  const [taille, setTaille] = useState({ w: 0, h: 0 });
  const [vue, setVue] = useState({ zoom: 1, dx: 0, dy: 0 });
  const vueRef = useRef(vue);
  vueRef.current = vue;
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
  const dpr = typeof window === 'undefined' ? 1 : Math.min(2, window.devicePixelRatio || 1);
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
    lire<SortieSysteme[]>(`${base}/interieur/${interieur.q}/${interieur.r}/sorties${suffixe}`).then(
      (l) => { if (vivant && Array.isArray(l)) setSorties(l); },
      () => { if (vivant) setSorties([]); },
    );
    return () => { vivant = false; };
  }, [base, interieur.q, interieur.r, suffixe]);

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

  const ajuste = dispoBrut && taille.w > 0 ? Math.max(8, Math.min(taille.w, taille.h) / 2 - (dispoBrut.transition > 0 && dispoBrut.transition >= etendue ? RESERVE_TRANSITION_PX : 0)) / (etendue * 1.12) : 1;
  const echelle = ajuste * vue.zoom;
  // The high bound grows with the window: the narrowest gap between two orbits, as fitted, fills it at the most (AD-pleinecran-1). One body: no range.
  const zoomMax = useMemo(() => {
    if (!dispoBrut || taille.w === 0 || dispoBrut.corps.length < 2) return ZOOM_MIN;
    const ecarts = [...ecartsOrbites(dispoBrut.corps).values()].filter((e) => e > 0);
    if (ecarts.length === 0) return ZOOM_MIN;
    return zoomMaxSysteme(Math.min(...ecarts) * ajuste, taille.w, taille.h);
  }, [dispoBrut, taille.w, taille.h, ajuste]);
  const aVoir = interieur.astres.length > 0 || interieur.formations.length > 0 || (interieur.elements ?? []).length > 0;

  // In the page the container takes the window below what precedes it (the header); in full screen the CSS takes over.
  useEffect(() => {
    if (plein.etat !== 'page') return;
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
  // Leaving full screen puts the focus back on its button.
  const etatPrecedent = useRef(plein.etat);
  useEffect(() => {
    if (etatPrecedent.current !== 'page' && plein.etat === 'page') {
      cadre.current?.querySelector<HTMLElement>('button[aria-label="Plein écran"]')?.focus();
    }
    etatPrecedent.current = plein.etat;
  }, [plein.etat]);
  // Radius and sprite side in screen pixels: from the fit only, so a body keeps its size at every zoom (AD-echelle-1).
  // Stars, planets and moons sized as the reference map sizes them: they grow with the zoom, slower than it.
  const dims = useMemo(() => (dispoBrut ? dimensionsReference(dispoBrut.corps, ajuste, echelle, typeof affiche.transition === 'number' ? affiche.transition : 0) : new Map<string, { rayon: number; cote: number }>()), [dispoBrut, ajuste, echelle, affiche.transition]);
  // The moons where the reference puts them at this view: clear of their planet's drawn edge, their ranks opening as the zoom goes in.
  const dispo: Disposition | null = useMemo(() => (dispoBrut && plan ? placerLunesReference(dispoBrut, dims, echelle, plan) : dispoBrut), [dispoBrut, dims, echelle, plan]);
  const astreSurvole = survolCorps ? dispo?.corps.find((c) => c.cle === survolCorps)?.astre : undefined;
  // The rocks of each belt, drawn once per formation (world places).
  const rocsCeintures = useMemo(() => {
    const m = new Map<string, Roc[]>();
    if (dispo && plan) for (const z of dispo.zones) if (z.forme === 'anneau') m.set(z.cle, rochersDeCeinture(z.formation, plan));
    return m;
  }, [dispo, plan]);
  const dimDe = (cle: string) => dims.get(cle) ?? { rayon: RAYON_MIN_PX, cote: 2 * RAYON_MIN_PX };
  const cx = taille.w / 2 + vue.dx;
  const cy = taille.h / 2 + vue.dy;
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

  const cibles = useMemo(() => {
    if (!dispo) return { liste: [] as CorpsEtiquette[], sorties: [] as SortieDessinee[] };
    const liste: CorpsEtiquette[] = dispo.corps.map((c) => {
      const [x, y] = ecran(c.x, c.y);
      return { cle: c.cle, genre: c.genre, nom: nomAstre(c.astre), x, y, rayon: dimDe(c.cle).rayon };
    });
    for (const z of dispo.zones) {
      const [x, y] = ecran(z.ancre[0], z.ancre[1]);
      liste.push({ cle: `zone:${z.cle}`, genre: 'zone', nom: nomFormation(z.formation), x, y, rayon: RAYON_MIN_PX });
    }
    // At a phone's width a crowded map labels the selected element only (the count is of the elements the reader reads).
    const sobre = taille.w < LARGEUR_COMPACTE && marques.length > ELEMENTS_ETIQUETES;
    for (const m of marques) {
      const visible = !sobre || m.cle === selectionElement;
      // One round a body is named as a moon is, from the reference's zoom 0.7.
      liste.push({ cle: `element:${m.cle}`, genre: m.autour ? 'lune' : 'element', nom: visible ? nomElement(m.element) : '', x: m.x, y: m.y, rayon: COTE_MARQUE / 2 });
    }
    const [hx, hy] = ecran(0, 0);
    // The whirls sit a quarter of an orbit past the transition circle, on the bearing of each neighbour.
    const rT = dispo.transition * echelle, f = rT > 0 ? (rT + 0.27 * U * echelle) / rT : 1;
    const ex: SortieDessinee[] = dispo.transition > 0
      ? pointsDeSaut(sorties, rT, ECART_FLECHE_PX).map((p) => ({
        q: p.q, r: p.r, x: hx + p.x * f, y: hy + p.y * f, cap: p.cap, nx: p.x / (Math.hypot(p.x, p.y) || 1), ny: p.y / (Math.hypot(p.x, p.y) || 1), distance: p.distance,
        nom: p.nom && p.nom !== '' ? p.nom : `Système sans nom (${p.q}, ${p.r})`,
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
      // Its name at the first half hour clear of the jump points, from the bottom round.
      const hl = [6.5, 7.5, 5.5, 8.5, 4.5, 9.5, 3.5].find((h) => sorties.every((x) => ecartHeures(x.heure, h) > 1)) ?? 6.5;
      const a = (hl / 12) * 2 * Math.PI, rl = (dispo.transition + 0.3 * U) * echelle;
      liste.push({ cle: 'zone:transition', genre: 'zone', nom: 'zone de transition (sauts)', x: hx + Math.sin(a) * rl, y: hy - Math.cos(a) * rl, rayon: 0 });
    }
    return { liste, sorties: ex };
  }, [dispo, ecran, echelle, sorties, marques, taille.w, taille.h, selectionElement, reserves]);

  // A comet's tail as drawn (AD-cometes-1): away from the star it turns round, in screen pixels (its length follows the fit, never the zoom).
  const LONGUEUR_BASE_QUEUE_PX = 12 + 32 + 4;
  const queueDe = (c: CorpsPlace) => {
    const etoile = dispo?.corps.find((e) => e.astre.genre === 'etoile' && e.astre.etoile_rang === c.astre.etoile_rang)
      ?? dispo?.corps.find((e) => e.astre.genre === 'etoile' && e.astre.etoile_rang === 0) ?? { x: 0, y: 0 };
    const la = typeof c.astre.aspect?.longueur === 'number' ? c.astre.aspect.longueur : 0.55;
    const q = queueDeComete({ x: c.x, y: c.y, orbite: c.astre.orbite ?? undefined, heure: c.astre.heure ?? undefined, aspect: c.astre.aspect }, etoile, la);
    // The geometry's length follows the fit; a readable base (past the 12 px coma, 32 px of tail) is added so the tail is never hidden by it.
    return { etoile, queue: { ...q, longueur: LONGUEUR_BASE_QUEUE_PX + q.longueur * ajuste } };
  };
  const cometeChoisie = dispo?.corps.find((c) => c.genre === 'comete' && c.cle === selection) ?? null;

  // The twelve hour marks on the rim of the system (AD-ciel-3), in pixels from the centre: a tick pointing outward and its number's place.
  const reperes = useMemo(() => {
    if (!dispo) return [];
    return reperesDHeure(Math.max(dispo.transition, 3 * U) * echelle).filter((r) => !sorties.some((x) => ecartHeures(x.heure, r.h) < 0.45)).map((r) => {
      const long = Math.hypot(r.x2 - r.x1, r.y2 - r.y1);
      const d = Math.hypot(r.x1, r.y1) + Math.max(long + 8, DISTANCE_LIBELLE_PX);
      const k = d / Math.max(1e-6, Math.hypot(r.x1, r.y1));
      return { ...r, lx: r.x1 * k, ly: r.y1 * k };
    });
  }, [dispo, echelle, sorties]);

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
      liste.push(...queuesComete(x, y, dimDe(c.cle).cote, c.astre.aspect, queueDe(c).queue));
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
      for (const z of dispo.zones) {
        if (z.forme === 'anneau') {
          const rocs = rocsCeintures.get(z.cle) ?? [];
          ceintures.push({ cle: z.cle, grains: rocs.length, rayon: dessinerRocs(g, rocs, ecran, echelle, soleil, taille.w, taille.h) });
        } else {
          const n = nuageDe(z.formation, p);
          dessinerNuageReference(g, n, ecran, echelle, soleil, taille.w, taille.h);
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
        dessinerRocs(g, rocs, (x, y) => [x, y], echelle, etoile ? ecran(etoile.x, etoile.y) : soleil, taille.w, taille.h);
        amas.push({ cle: m.cle, rocs: rocs.length });
      }
      t.setAttribute('data-amas', JSON.stringify(amas));
      g.globalAlpha = 1;
      const dense = ceintures.reduce((m, c) => (c.grains > m.grains ? c : m), { grains: 0, rayon: 0 });
      t.setAttribute('data-ceinture', JSON.stringify({ grains: dense.grains, rayon: dense.rayon, ceintures }));
      t.setAttribute('data-ceinture-grains', String(dense.grains));
      t.setAttribute('data-ceinture-rayon', dense.rayon.toFixed(3));
      t.setAttribute('data-nuage', JSON.stringify({ bouffees: nuage.bouffees, asteroides: nuage.asteroides, materiaux: [...nuage.materiaux].sort() }));
      // The trajectories (AD-cometes-2) under the sprites: dashes in the sky's trait colour, the chosen comet's whole and gold, on top.
      const cometes = dispo.corps.filter((c) => c.genre === 'comete');
      const rangsEtoiles = new Set(dispo.corps.filter((c) => c.astre.genre === 'etoile').map((c) => c.astre.etoile_rang));
      const rMaxExt = Math.max(0, ...dispo.corps.filter((c) => c.astre.genre !== 'lune').map((c) => c.astre.orbite ?? 0)) * 1.25;
      const trajets: { cle: string; couleur: string; epaisseur: number; tirets: boolean }[] = [];
      for (const c of [...cometes.filter((k) => k.cle !== selection), ...cometes.filter((k) => k.cle === selection)]) {
        const choisie = c.cle === selection;
        const { points } = trajectoireDeComete({ x: c.x, y: c.y, orbite: c.astre.orbite ?? undefined, heure: c.astre.heure ?? undefined, aspect: c.astre.aspect },
          queueDe(c).etoile, Math.max(rMaxExt, c.astre.orbite ?? 0), autourDUneCompagne(c.astre, rangsEtoiles));
        g.strokeStyle = choisie ? jeton.orbiteChoisie : jeton.trajetComete; g.lineWidth = 1;
        g.setLineDash(choisie ? [] : [3, 5]);
        g.beginPath();
        points.forEach(([wx, wy], i) => { const [px, py] = ecran(wx, wy); if (i === 0) g.moveTo(px, py); else g.lineTo(px, py); });
        g.stroke();
        g.setLineDash([]);
        trajets.push({ cle: c.cle, couleur: g.strokeStyle as string, epaisseur: g.lineWidth, tirets: !choisie });
      }
      t.setAttribute('data-trajet-comete', JSON.stringify(trajets));
      const queues: { cle: string; angle: number; longueur: number }[] = [];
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
      for (const c of dispo.corps) {
        const [x, y] = ecran(c.x, c.y);
        const cote = dimDe(c.cle).cote;
        if (x + cote < 0 || y + cote < 0 || x - cote > taille.w || y - cote > taille.h) continue;
        const couches = sprites.current?.couches(cleSprite(c.cle, lumieres.get(c.cle)), coteDemande(cote, dpr), maintenant) ?? [];
        if (c.genre === 'comete') {
          // The picture turned about its head, faded along the tail up to its length (the head offset turns with it).
          const { queue } = queueDe(c);
          const sens = typeof c.astre.aspect?.sens === 'number' && c.astre.aspect.sens < 0 ? -1 : 1;
          queues.push({ cle: c.cle, angle: queue.rotation + Math.atan2(0.6, -sens * 0.8), longueur: queue.longueur });
          const demi = Math.ceil(Math.max(cote * 1.5, queue.longueur + 4));
          const oc = document.createElement('canvas');
          oc.width = oc.height = Math.ceil(2 * demi * dpr);
          const o = oc.getContext('2d');
          if (o) {
            o.setTransform(dpr, 0, 0, dpr, demi * dpr, demi * dpr);
            o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high';
            o.rotate(queue.rotation);
            for (const { image: im, alpha } of couches) {
              o.globalAlpha = alpha;
              o.drawImage(im, -cote / 2 + c.decalage[0] * cote, -cote / 2 + c.decalage[1] * cote, cote, cote);
            }
            o.setTransform(dpr, 0, 0, dpr, demi * dpr, demi * dpr);
            o.globalAlpha = 1;
            o.globalCompositeOperation = 'destination-in';
            // The picture ends at its own square: the fade must reach nothing before it, whatever the tail's length.
            const ux = -sens * 0.8, uy = 0.6, hx = -c.decalage[0] * cote, hy = -c.decalage[1] * cote;
            const versBord = Math.min((Math.sign(ux) * cote / 2 - hx) / ux, (Math.sign(uy) * cote / 2 - hy) / uy);
            // The reference draws a comet's whole picture: its own tail shows to its end, fading there (carte-allure).
            const Lm = Math.max(1, versBord * 0.95);
            const fondu = o.createLinearGradient(0, 0, queue.dx * Lm, queue.dy * Lm);
            // Eased over the whole length, so the picture's own tail dies out smoothly and never ends in a cut.
            for (const [pos, a] of [[0, 1], [0.15, 0.9], [0.4, 0.55], [0.7, 0.2], [0.9, 0.05], [1, 0]] as const) fondu.addColorStop(pos, `rgba(0,0,0,${a})`);
            o.fillStyle = fondu;
            o.fillRect(-demi, -demi, 2 * demi, 2 * demi);
            g.globalAlpha = enEnvoiRef.current.has(c.cle) ? OPACITE_ENVOI : 1;
            // Added as light, as the reference draws it: the tail brightens what it crosses, never darkens it.
            g.globalCompositeOperation = 'lighter';
            g.drawImage(oc, x - demi, y - demi, 2 * demi, 2 * demi);
            g.globalCompositeOperation = 'source-over';
          }
          g.globalAlpha = enEnvoiRef.current.has(c.cle) ? OPACITE_ENVOI : 1;
          // The tail itself: a filament along the drawn direction, as long as the geometry says, tapering and fading to nothing.
          {
            const rgb = (() => {
              const h = (typeof c.astre.aspect?.couleur === 'string' && /^#[0-9a-f]{3,8}$/i.test(c.astre.aspect.couleur) ? c.astre.aspect.couleur : jeton.or).slice(1);
              const v = h.length <= 4 ? h.split('').map((k) => k + k) : (h.match(/../g) ?? []);
              const n = v.slice(0, 3).map((k) => parseInt(k, 16));
              return n.length === 3 && n.every(Number.isFinite) ? n : [242, 195, 107];
            })();
            const L = queue.longueur;
            const w0 = Math.max(1.5, Math.min(4, cote * 0.12));
            g.save();
            g.translate(x, y); g.rotate(Math.atan2(queue.dy, queue.dx));
            const f = g.createLinearGradient(0, 0, L, 0);
            for (const [pos, a] of [[0, 0.75], [0.25, 0.45], [0.55, 0.18], [0.85, 0.04], [1, 0]] as const) f.addColorStop(pos, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`);
            g.fillStyle = f;
            g.beginPath(); g.moveTo(0, -w0); g.lineTo(L, 0); g.lineTo(0, w0); g.closePath(); g.fill();
            g.restore();
          }
          // Readability (AD-cometes-3): a head never under RAYON_TETE_MIN_PX, and a coma when the picture is small.
          const teinte = typeof c.astre.aspect?.couleur === 'string' && /^#[0-9a-f]{3,8}$/i.test(c.astre.aspect.couleur) ? c.astre.aspect.couleur : jeton.or;
          g.globalAlpha = 1;
          if (cote < COTE_COURONNE_PX) {
            const coma = g.createRadialGradient(x, y, 0, x, y, 12);
            coma.addColorStop(0, teinte); coma.addColorStop(1, 'rgba(0,0,0,0)');
            g.globalCompositeOperation = 'lighter';
            g.fillStyle = coma;
            g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill();
            g.globalCompositeOperation = 'source-over';
          }
          if (dimDe(c.cle).rayon < RAYON_TETE_MIN_PX) {
            g.fillStyle = teinte;
            g.beginPath(); g.arc(x, y, RAYON_TETE_MIN_PX, 0, 7); g.fill();
          }
        } else {
          for (const { image: im, alpha } of couches) {
            g.globalAlpha = enEnvoiRef.current.has(c.cle) ? alpha * OPACITE_ENVOI : alpha;
            g.drawImage(im, x - cote / 2 + c.decalage[0] * cote, y - cote / 2 + c.decalage[1] * cote, cote, cote);
          }
        }
        g.globalAlpha = 1;
        if (c.cle === selection) {
          g.strokeStyle = jeton.accent; g.lineWidth = 2;
          g.beginPath(); g.arc(x, y, dimDe(c.cle).rayon * 1.35 + 3, 0, 7); g.stroke();
        }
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

  // Gestures: drag moves the view, wheel and pinch zoom it between the fit (1) and `zoomMax`.
  const zoomer = useCallback((facteur: number, px?: number, py?: number) => {
    setVue((v) => {
      const z = Math.min(zoomMax, Math.max(ZOOM_MIN, v.zoom * facteur));
      const k = z / v.zoom;
      const ox = (px ?? taille.w / 2) - taille.w / 2;
      const oy = (py ?? taille.h / 2) - taille.h / 2;
      return { zoom: z, dx: ox - (ox - v.dx) * k, dy: oy - (oy - v.dy) * k };
    });
  }, [taille.w, taille.h, zoomMax]);
  const recentrer = useCallback(() => setVue({ zoom: 1, dx: 0, dy: 0 }), []);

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
    return placeDepuisPoint(wx, wy);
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
      className="cs-carte conteneur-carte"
      style={!enPlein && hauteur !== undefined ? { height: hauteur } : undefined}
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
          hautDroite={enPlein ? (
            <ColonneZoom zoom={vue.zoom} zoomMin={ZOOM_MIN} zoomMax={zoomMax} pleinEcran sansZoom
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
        aria-describedby="gx-liste-corps"
        data-zoom={vue.zoom.toFixed(3)}
        data-pret={etat === 'pret' && taille.w > 0 ? 'oui' : 'non'}
        onPointerDown={abaisse}
        onPointerMove={deplace}
        onPointerUp={leve}
        onPointerCancel={leve}
        onKeyDown={clavier}
        onContextMenu={(e) => { if (mj && (e.target as HTMLElement).closest('.cs-corps')) e.preventDefault(); }}
      >
        {etat === 'chargement' && <p className="cs-etat" role="status">Chargement du système…</p>}
        {dispo && taille.w > 0 && (
          <>
            <canvas ref={fondRef} className="cs-fond" aria-hidden="true"
              width={Math.round(taille.w * dpr)} height={Math.round(taille.h * dpr)} style={{ width: taille.w, height: taille.h }} />
            <svg className="cs-traits" width={taille.w} height={taille.h} aria-hidden="true">
              {orbites && anneaux.filter((o) => o.sorte !== 'lune' || kRef > ZOOM_ORBITES_LUNES).map((o) => {
                const [ox, oy] = ecran(o.cx, o.cy);
                // As the reference: a far companion's orbit dashed and warm, a close one's dotted, a moon's fainter; the chosen body's in gold.
                return <circle key={o.cle} className={`cs-orbite ${o.sorte}${o.cle === selection ? ' choisie' : ''}`} data-cle={o.cle} cx={Math.round(ox)} cy={Math.round(oy)} r={o.rayon * echelle} />;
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
              {dispo.transition > 0 && (() => {
                // A violet glow just outside the transition circle, fading over half an orbit, and the circle dashed.
                const rT = dispo.transition * echelle, rT2 = (dispo.transition + 0.55 * U) * echelle, o = rT / rT2;
                return (
                  <>
                    <defs>
                      <radialGradient id="cs-halo-degrade" gradientUnits="userSpaceOnUse" cx={ccx} cy={ccy} r={rT2}>
                        <stop offset={0} stopColor="rgb(140,100,255)" stopOpacity={0} />
                        <stop offset={o} stopColor="rgb(140,100,255)" stopOpacity={0} />
                        <stop offset={o} stopColor="rgb(140,100,255)" stopOpacity={0.16} />
                        <stop offset={1} stopColor="rgb(140,100,255)" stopOpacity={0} />
                      </radialGradient>
                    </defs>
                    <circle className="cs-halo" cx={ccx} cy={ccy} r={rT2} fill="url(#cs-halo-degrade)" />
                    <circle className="cs-transition" cx={ccx} cy={ccy} r={rT} />
                  </>
                );
              })()}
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
                ouverte={saut} noms={affichage.noms} />}
            </svg>
            {dispo.corps.map((c) => (
              <BoutonCorps key={c.cle} c={c} rayon={dimDe(c.cle).rayon} ecran={ecran} choisi={c.cle === selection} onChoisir={() => onSelection(c.cle)}
                glissable={mj && !perdue && deplacable(c.astre)}
                onSurvol={(sur) => setSurvolCorps((v) => (sur ? c.cle : v === c.cle ? null : v))} />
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
            {affichage.routes && cibles.sorties.map((s) => (
              <button
                key={`${s.q},${s.r}`}
                type="button"
                className={`cs-sortie ${s.famille}`}
                data-famille={s.famille}
                style={{ left: s.x, top: s.y, width: 2 * rayonTourbillon(echelle), height: 2 * rayonTourbillon(echelle) }}
                aria-label={`Aller au système ${s.nom}, ${libelleDistance(s.distance)}${s.type ? `, route ${s.type}` : ''}`}
                title={s.type || undefined}
                aria-expanded={saut?.q === s.q && saut.r === s.r}
                onClick={(e) => {
                  if (saut?.q === s.q && saut.r === s.r) { fermerSaut(true); return; }
                  fleche.current = e.currentTarget;
                  setSaut({ q: s.q, r: s.r, nom: s.nom, distance: s.distance, type: s.type === '' ? null : s.type });
                }}
              >
              </button>
            ))}
            {affichage.noms && etiquettes.filter((e) => e.visible && (affichage.routes || !e.cle.startsWith('sortie:'))).map((e) => (
              <span key={e.cle} className={`cs-etiquette${e.cle.startsWith('zone:') ? ' zone' : e.cle.startsWith('sortie:') ? ' sortie' : e.cle.startsWith('element:') ? ' element' : petits.has(e.cle) ? ' petit' : ''}`}
                data-cle={e.cle} style={{ left: Math.round(e.x), top: Math.round(e.y) }}>{e.texte}</span>
            ))}
          </>
        )}
      </div>
      <CommandesCarte
        hautGauche={perdue && enPlein ? (
          <div className="cc-pile"><p className="gx-perdue echec" role="status">Connexion perdue.</p>{commandes}</div>
        ) : commandes}
        hautDroite={(
          <ColonneZoom
            zoom={vue.zoom}
            zoomMin={ZOOM_MIN}
            zoomMax={zoomMax}
            pleinEcran={enPlein}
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
            <LigneEtatCarte survol={astreSurvole ? (astreSurvole.nom ? `${placeAstre(astreSurvole)} · ${astreSurvole.nom}` : placeAstre(astreSurvole)) : null}>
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
        bas={echecGeste ? (
          <div className="ed-echec cs-echec-geste">
            <p className="echec" role="alert">{echecGeste.message}</p>
            {echecGeste.recharger && <Bouton petit onClick={() => { void edition.recharger().then(() => setEchecGeste(undefined), () => undefined); }}>Recharger</Bouton>}
          </div>
        ) : undefined}
      />
      {saut && <CarteSaut coin={coinDuSaut(taille, cibles.sorties)} saut={saut} base={base} suffixe={suffixe} adresseVoisin={adresseVoisin} onFermer={fermerSaut} surArrivee={surArrivee} />}
      {children}
    </>,
  );
}

function BoutonCorps({ c, rayon, ecran, choisi, onChoisir, glissable, onSurvol }: {
  c: CorpsPlace; rayon: number; ecran: (x: number, y: number) => [number, number]; choisi: boolean; onChoisir: () => void; glissable: boolean;
  /** The mouse (never a finger) is over the body or left it. */
  onSurvol: (sur: boolean) => void;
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
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') onSurvol(true); }}
      onPointerLeave={() => onSurvol(false)}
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
function Sauts({ sorties, echelle, graine, ouverte, noms }: { sorties: readonly SortieDessinee[]; echelle: number; graine: string; ouverte: SautOuvert | null; noms: boolean }) {
  const R = rayonTourbillon(echelle);
  const longueur = 0.88 * U * echelle;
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
        const x0 = s.x + s.nx * R * 1.3, y0 = s.y + s.ny * R * 1.3, x1 = s.x + s.nx * longueur, y1 = s.y + s.ny * longueur;
        const ancre = s.nx > 0.3 ? 'start' : s.nx < -0.3 ? 'end' : 'middle';
        const tx = x1 + s.nx * 18, ty = y1 + s.ny * 18 + (Math.abs(s.nx) < 0.3 ? s.ny * 6 : 0);
        const sous = `${libelleDistance(s.distance)}${s.famille === 'public' ? '' : ` · ${(s.type || 'autre').toLowerCase()}`}`;
        return (
          <g key={`${s.q},${s.r}`} className={`cs-saut ${s.famille}`} data-saut={`${s.q},${s.r}`}>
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
                <tspan>{coupeNom(s.nom)}</tspan>
                <tspan className="cs-saut-sous" x={tx} dy={15} fill={col}>{sous}</tspan>
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

