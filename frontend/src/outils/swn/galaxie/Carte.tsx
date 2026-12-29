import { Maximize, Minimize } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import type { RectVue } from '../../../cadre/etat-de-vue';
import { useDernierSurface, useSurface, useVueSurface } from '../../../cadre/surface';
import { ErreurApi, lire, useConnexionPerdue } from '../../../api';
import { Bouton } from '../../../ui';
import { ColonneZoom, CommandesCarte } from '../../../ui/commandes-carte';
import { LigneEtatCarte, lectureCase } from '../../../ui/ligne-etat-carte';
import { hauteurPage } from '../../../ui/plein-ecran';
import { usePleinEcran } from '../../../ui/usePleinEcran';
import { EtatVide } from '../../../ui/etats';
import { classeDeCle } from '../../../wasm/coeur';
import { abreger, bloc, BLOCS_MAX, cases, COTE_BLOC, distanceHex, versHex, versPlan, type Hex } from './geo';
import { estDoubleToucher, hexDuDoubleClic, retenueApresClic, suitUnToucher, type Appui, type PremierClic } from './double-toucher';
import { TAILLE_FOND, boiteZoneConnue, contientHexagone, hexagonesDeZone, zoomDecouverte, type FenetreHex } from './carte-cadrage';
import { BLOCS_GARDES, EN_VOL_MAX, PAS_CHARGEMENT, rectDeTuile, tuilesAManquer, zoneVoulue } from './chargement-blocs';
import { Ciel, HALO, S, cellules, couleursEtoile, hash32, rayonGenere, rayonSysteme, tailleDessin, teinteZone, zoomDe, ROUE_GALAXIE, ZOOM_CENTRAGE, ZOOM_GALAXIE_MAX, type SceneGalaxie } from './ciel-galaxie';
import { CielGalaxie } from './CielGalaxie';
import { placerNoms } from './noms-places';
import { ZoneHexagones } from './ZoneHexagones';
import { useSourceCarte } from './source-carte';
import { typeDeRoute } from './type-route';
import { ANCIENNES } from './ecriture';
import { cleDeZone, ancreDeZone, zonesAffichees, type ChoixZones, type FormeZone } from './zones-affichage';
import type { Geste, Reference, RouteCarte, Selection, SystemeCarte, Touche, VueBlocs, VueGalaxie, ZoneCarte } from './types';


const RACINE_3 = Math.sqrt(3);
const TAILLE_DEPART = 28;
/** World px of margin around the known zone in the opening view, and the highest opening zoom. */
const MARGE_OUVERTURE = 400;
const ZOOM_OUVERTURE_MAX = 1.2;
/** World px of margin of the reference's « Vue large ». */
const MARGE_LARGE = 300;
const AUCUNE_EXCEPTION: Readonly<Record<string, boolean>> = {};
/** The reference map's lowest zoom (`cam.k`), the floor of the galaxy's zoom once the view is framed. */
const ZOOM_REFERENCE_MIN = 0.08;

interface Donnees {
  blocs: Map<string, [number, number, number, string][]>;
  systemes: Map<string, SystemeCarte>;
  routes: Map<number, RouteCarte>;
  zones: Map<number, ZoneCarte>;
  /** `q,r` of the defined systems: the generated hexagon under one is not drawn. */
  occupes: Set<string>;
}
const vide = (): Donnees => ({ blocs: new Map(), systemes: new Map(), routes: new Map(), zones: new Map(), occupes: new Set() });
const cleBloc = (bx: number, by: number) => `${bx},${by}`;
/** A press on a control of the map (full screen, a toggle, the search): not a move of the view, the opening frame still follows the window. */
const surCommande = (t: EventTarget | null) => t instanceof Element && t.closest('button, input, select, textarea, label, a, [role="radio"]') !== null;

interface Vue { vx: number; vy: number; s: number }

interface PropsCarte {
  base: string;
  suffixe: string;
  galaxie: VueGalaxie;
  selection: Selection | null;
  onSelection: (s: Selection | null) => void;
  /** The system the distances are measured from: the chosen departure, else the galaxy's reference. */
  mesure: Reference | null;
  chemin: { q: number; r: number }[];
  /** The ends of the journey drawn (« Voyage »): marked on the map; nothing outside that mode. */
  extremites?: { depart: { q: number; r: number } | null; arrivee: { q: number; r: number } | null };
  /** The travel bar (AD-modes-3), at the foot of the map; only in « Voyage ». */
  barreVoyage?: ReactNode;
  /** A request to centre the view (a link, a search result); `n` makes each request distinct. */
  centrer: { q: number; r: number; n: number } | null;
  onIntrouvable: () => void;
  onVide: (vide: boolean) => void;
  /** Bumped after each write: the blocks kept so far are dropped and asked again. */
  rev?: number;
  /** Which zones are drawn (the browser's memory): the default ones, all, none; the chosen zone stays in every case. */
  zones?: ChoixZones;
  /** The zones ticked or unticked by themselves in the zones' menu (by key), over `zones`. */
  exceptionsZones?: Readonly<Record<string, boolean>>;
  /** « Noms » (AD-modes-2): the names of the systems and of the drawn stars; the names of the zones stay. */
  noms?: boolean;
  /** « Routes » (AD-modes-2): off, no route is drawn (the path of a journey stays). */
  routes?: boolean;
  /** The reference's « grille »: the hexagons' outlines drawn. */
  grille?: boolean;
  /** The reference's « non définis »: the drawn stars shown, read under the pointer and chosen; off, they are not there. */
  generes?: boolean;
  /** Bumped by the reference's « Vue large »: the view frames the known zone and the territories shown. */
  large?: number;
  /** The controls of the mode, top left (AD-modes-2); the lost-connection line of full screen goes above them. */
  commandes?: ReactNode;
  /** The GM's gesture in progress: the next tap goes to `onToucher` instead of selecting. */
  geste?: Geste | null;
  onToucher?: (t: Touche) => void;
  /** Double click or double tap on a defined system or a drawn star (CG-14): enters it. Never on an empty hexagon, never during a gesture. */
  onEntrer?: (q: number, r: number) => void;
  /** The systems, routes and zones loaded so far, for the panels that name them. */
  onObjets?: (o: ObjetsCarte) => void;
  /** What floats over the map inside its container (panels, forms, dialogs): it follows the container into full screen (AD-pleinecran-2). */
  children?: ReactNode;
  /** Escape reached the container with no dialog open: true when the screen closed something (a panel, a form, a gesture), so the page stays in full screen. */
  surEchap?: () => boolean;
  /** The view left when a system was entered (AD-apercus-1): the map opens there, framed as the reader left it. */
  vueInitiale?: { q: number; r: number; zoom: number } | null;
  /** The rectangle of the plan left by « Retour à la galaxie » (AD-cartes-rendu-6): framed once the map is measured; over `vueInitiale`. */
  rectInitial?: RectVue | null;
  /** A drawn hexagon restored by its place alone: once its block is in, its class is given back, or `null` when nothing is drawn there. */
  aRetrouver?: { q: number; r: number } | null;
  onRetrouve?: (tiree: { lettre: string | null } | null) => void;
  /** Receives the centre (hexagon) and zoom of the view at each render, for the screen to note when it leaves. */
  vueCourante?: { current: { q: number; r: number; zoom: number } | null };
  /** What follows, on the map, the name of what the players do not read. Absent, nothing says it there. */
  marqueSecret?: string;
  /** The rectangle of the plan shown, at each change, once the map has its opening view. */
  onVue?: (rect: RectVue) => void;
  /**
   * The map as someone else drives it (the players' screen of a session): this rectangle whole, and what lies in it, given. It asks
   * for no block, takes no gesture and bounds no zoom; its size is that of its layout, whatever the scale it is drawn at. `finesse`:
   * how many pixels of the screen a pixel of the layout takes. `nom`: the size of the names, which step aside for one another.
   */
  montree?: { rect: RectVue; blocs: VueBlocs; finesse: number; nom: number };
}

export interface ObjetsCarte { systemes: Map<string, SystemeCarte>; routes: Map<number, RouteCarte>; zones: Map<number, ZoneCarte> }

/** The hexagonal SVG: pan, zoom, pinch, and only the blocks it shows (AD-132, AD-133). */
export function CarteHex({ base, suffixe, galaxie, selection, onSelection, mesure, chemin, extremites, barreVoyage, centrer, onIntrouvable, onVide, rev = 0, zones: choixZones = 'defaut', exceptionsZones = AUCUNE_EXCEPTION, noms: avecNoms = true, routes: avecRoutes = true, grille = true, generes: avecGeneres = true, large = 0, commandes, geste: mode = null, onToucher, onEntrer, onObjets, children, surEchap, vueInitiale = null, rectInitial = null, aRetrouver = null, onRetrouve, vueCourante, onVue, montree, marqueSecret = '' }: PropsCarte) {
  const perdue = useConnexionPerdue();
  const pilotee = montree !== undefined;
  const plein = usePleinEcran();
  const surface = useSurface();
  const source = useSourceCarte();
  const [hauteur, setHauteur] = useState<number | undefined>(undefined);
  const cadre = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [taille, setTaille] = useState({ w: 600, h: 400 });
  const depart = galaxie.reference ?? { q: 0, r: 0 };
  const aCadrer = useRef(rectInitial);
  const [vueTenue, setVue] = useState<Vue>(() => {
    if (rectInitial) return { vx: rectInitial.x + rectInitial.largeur / 2, vy: rectInitial.y + rectInitial.hauteur / 2, s: TAILLE_DEPART };
    if (vueInitiale) { const o = versPlan(vueInitiale.q, vueInitiale.r); return { vx: o.x, vy: o.y, s: vueInitiale.zoom }; }
    const p = versPlan(depart.q, depart.r);
    // Starts wide (raised to the discovery zoom once measured): the first blocks tell where the systems are, then the view is framed on them.
    return { vx: p.x, vy: p.y, s: TAILLE_FOND };
  });
  const vue: Vue = montree ? { vx: montree.rect.x + montree.rect.largeur / 2, vy: montree.rect.y + montree.rect.hauteur / 2, s: Math.min(taille.w / montree.rect.largeur, taille.h / montree.rect.hauteur) } : vueTenue;
  const cadree = useRef(vueInitiale !== null || rectInitial !== null);
  // The opening frame follows the known zone while blocks still arrive (a far system only shows once its block is in), until the reader moves the view.
  const cadrageAuto = useRef(false);
  const gesteLecteur = useRef(false);
  // The map shows once its opening view is set: no star under the reader's finger moves while the first blocks come in.
  const [pret, setPret] = useState((vueInitiale !== null && rectInitial === null) || montree !== undefined);
  const [donneesTenues, setDonnees] = useState<Donnees>(vide);
  const blocsMontres = montree?.blocs;
  const donnees = useMemo(() => (blocsMontres ? fusion(vide(), blocsMontres, blocsMontres.blocs.map((b) => cleBloc(b.bx, b.by)), { vx: 0, vy: 0, s: 1 }) : donneesTenues), [blocsMontres, donneesTenues]);
  const [premier, setPremier] = useState(montree === undefined);
  const [echec, setEchec] = useState(false);
  // In the surface frame « Plein écran » is the row's last command and takes the frame's whole root (AD-cartes-rendu-5); absent where the
  // browser has no full-screen API and in the map's error state. Outside a frame the column keeps its own button.
  const pleinDuCadre = plein.etat !== 'page';
  const commandePlein = surface && !(typeof document !== 'undefined' && document.fullscreenEnabled === false) && !(echec && !pleinDuCadre)
    ? { libelle: pleinDuCadre ? 'Quitter le plein écran' : 'Plein écran', icone: pleinDuCadre ? Minimize : Maximize, appuye: pleinDuCadre,
        onChoisir: () => plein.basculer(surface.racine?.current ?? cadre.current ?? undefined) }
    : null;
  useDernierSurface(commandePlein);
  const [relance, setRelance] = useState(0);
  const [survol, setSurvol] = useState<{ cle: string; x: number; y: number } | null>(null);
  /** The hexagon under the mouse (never a finger, AD-modes-2): view state only, read from what the map already holds. */
  const [caseSurvol, setCaseSurvol] = useState<Hex | null>(null);
  const enVol = useRef(new Set<string>());
  const revVue = useRef(rev);
  // A write happened: everything loaded is stale. Requests still in flight are marked so their answer is dropped.
  const generation = useRef(0);
  const encours = useRef(0);
  const setVueUtilisateur: typeof setVue = useCallback((v) => { cadrageAuto.current = false; gesteLecteur.current = true; setVue(v); }, []);
  const vueRef = useRef(vue);
  vueRef.current = vue;
  if (vueCourante) vueCourante.current = { q: (RACINE_3 / 3) * vue.vx - vue.vy / 3, r: (2 / 3) * vue.vy, zoom: vue.s };

  // The class drawn from the key of each defined system that sets none.
  const [tirees, setTirees] = useState<ReadonlyMap<string, string>>(() => new Map());
  useEffect(() => {
    const manquantes = [...donnees.systemes.values()].filter((x) => !x.couleur && !x.classe && !tirees.has(`${x.cle}|${x.taille}`));
    if (manquantes.length === 0) return;
    let vivant = true;
    Promise.all(manquantes.map((x) => classeDeCle(x.cle, Math.min(1, Math.max(0, x.taille))).then((l): [string, string] | null => [`${x.cle}|${x.taille}`, l], () => null))).then((r) => {
      if (vivant) setTirees((t) => new Map<string, string>([...t, ...r.flatMap((e) => (e ? [e] : []))]));
    });
    return () => { vivant = false; };
  }, [donnees.systemes, tirees]);

  const boiteConnue = useMemo(() => boiteZoneConnue([...donnees.systemes.values()], [...donnees.zones.values()]), [donnees.systemes, donnees.zones]);
  /**
   * The opening view, as the reference map's: the hexagons of the known space centred — the public zones shown at the
   * opening, never a secret one nor what the reader toggled — else the known systems, with a margin of `MARGE_OUVERTURE` world px.
   */
  function ouverture(): Vue | null {
    const zones = [...donnees.zones.values()].filter((z) => !z.secret && z.affichage_defaut !== false);
    const b = zones.length > 0 ? boiteZoneConnue([], zones) : boiteConnue;
    if (!b) return null;
    // The box runs to the hexagons' edges; the margin counts from their centres.
    const k = Math.min(taille.w / ((b.x1 - b.x0 - RACINE_3) * S + MARGE_OUVERTURE), taille.h / ((b.y1 - b.y0 - 2) * S + MARGE_OUVERTURE), ZOOM_OUVERTURE_MAX);
    return { vx: (b.x0 + b.x1) / 2, vy: (b.y0 + b.y1) / 2, s: k * S };
  }
  // Before the first framing nothing is known: the view opens wide, to read the blocks where far systems may be; then the
  // reference map's floor (the galaxy loads around the view as it moves, so the zoom needs no cap of its own).
  // The floor is never lowered to fit a wider opening: a zone of hundreds of hexagons opens on its centre at that floor, as on the
  // reference (lowered, the view held tens of thousands of blocks the loader never asks for, each hatched by an SVG polygon).
  const sMin = cadree.current ? ZOOM_REFERENCE_MIN * S : zoomDecouverte(taille);
  // The reference map's highest zoom (carte-allure; it grew with the window, AD-pleinecran-1).
  const sMax = ZOOM_GALAXIE_MAX * S;
  const borne = useCallback((s: number) => Math.min(sMax, Math.max(sMin, s)), [sMin, sMax]);

  // In the page the container takes the window below what precedes it (the header); in full screen the CSS takes over.
  useEffect(() => {
    if (plein.etat !== 'page' || surface) return;
    const mesurer = () => {
      const el = cadre.current;
      if (!el) return;
      const h = Math.round(hauteurPage(window.innerHeight, el.getBoundingClientRect().top + window.scrollY));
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

  useEffect(() => {
    const el = cadre.current;
    if (!el) return;
    const lireTaille = () => {
      const r = pilotee ? { width: el.clientWidth, height: el.clientHeight } : el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      setTaille({ w: r.width, h: r.height });
      const rect = aCadrer.current;
      if (!rect) return;
      aCadrer.current = null;
      const s = Math.min(ZOOM_GALAXIE_MAX * S, Math.max(ZOOM_REFERENCE_MIN * S, Math.min(r.width / rect.largeur, r.height / rect.hauteur)));
      setVue({ vx: rect.x + rect.largeur / 2, vy: rect.y + rect.hauteur / 2, s });
      setPret(true);
    };
    lireTaille();
    if (typeof ResizeObserver === 'undefined') return;
    const o = new ResizeObserver(lireTaille);
    o.observe(el);
    return () => o.disconnect();
  }, [pilotee]);

  useEffect(() => { setVue((v) => (v.s < sMin ? { ...v, s: sMin } : v)); }, [sMin]);

  useEffect(() => {
    if (revVue.current === rev) return;
    revVue.current = rev;
    generation.current++;
    enVol.current.clear();
    setDonnees(vide());
    setEchec(false);
  }, [rev]);

  /** The view that holds the whole known zone (systems and hexagons of the zones read), or the reference at the starting zoom. */
  const cadrage = (): Vue => {
    const v = ouverture();
    if (v) return { ...v, s: borne(v.s) };
    const p = versPlan(depart.q, depart.r);
    return { vx: p.x, vy: p.y, s: borne(TAILLE_DEPART) };
  };

  // Once every visible block of the wide first view is in, frame the systems (unless a link already centred the view).
  useEffect(() => {
    if (premier || echec || pilotee) return;
    if (cadree.current && !cadrageAuto.current) return;
    if (gesteLecteur.current) { cadree.current = true; setPret(true); return; }
    for (let by = visibles.by0; by <= visibles.by1; by++) {
      for (let bx = visibles.bx0; bx <= visibles.bx1; bx++) if (!donnees.blocs.has(cleBloc(bx, by))) return;
    }
    if (centrer) { cadree.current = true; setPret(true); return; }
    const v = cadrage();
    if (!cadree.current) { cadree.current = true; cadrageAuto.current = true; setPret(true); }
    setVue((o) => (Math.abs(o.vx - v.vx) < 1e-6 && Math.abs(o.vy - v.vy) < 1e-6 && Math.abs(o.s - v.s) < 1e-6 ? o : v));
  }); // eslint-disable-line react-hooks/exhaustive-deps

  // The reference's « Vue large »: the known zone (the zones shown at the opening) and the territories shown, with a margin of
  // 300 world px, at no cap but the zoom's bounds.
  useEffect(() => {
    if (!large) return;
    const zones = [...donnees.zones.values()].filter((z) => (!z.secret && z.affichage_defaut !== false) || (z.affichage_defaut === false && cleesAffichees.has(cleDeZone(z))));
    const b = zones.length > 0 ? boiteZoneConnue([], zones) : boiteConnue;
    if (!b) return;
    const k = Math.min(taille.w / ((b.x1 - b.x0 - RACINE_3) * S + MARGE_LARGE), taille.h / ((b.y1 - b.y0 - 2) * S + MARGE_LARGE));
    setVue({ vx: (b.x0 + b.x1) / 2, vy: (b.y0 + b.y1) / 2, s: borne(k * S) });
  }, [large]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!centrer) return;
    cadree.current = true;
    setPret(true);
    // As the reference's `go`: centred, at least at its zoom 0.8.
    const p = versPlan(centrer.q, centrer.r);
    setVue((v) => ({ vx: p.x, vy: p.y, s: Math.min(ZOOM_GALAXIE_MAX * S, Math.max(v.s, ZOOM_CENTRAGE * S)) }));
  }, [centrer]);

  // What « Retour à la galaxie » will frame again; nothing before the view is set.
  useVueSurface(() => (pret ? { x: vue.vx - taille.w / 2 / vue.s, y: vue.vy - taille.h / 2 / vue.s, largeur: taille.w / vue.s, hauteur: taille.h / vue.s } : null));

  const onVueRef = useRef(onVue);
  onVueRef.current = onVue;
  useEffect(() => {
    if (pret && taille.w > 0) onVueRef.current?.({ x: vue.vx - taille.w / 2 / vue.s, y: vue.vy - taille.h / 2 / vue.s, largeur: taille.w / vue.s, hauteur: taille.h / vue.s });
  }, [pret, vue.vx, vue.vy, vue.s, taille]);

  useEffect(() => {
    if (!aRetrouver) return;
    const b = donnees.blocs.get(cleBloc(bloc(aRetrouver.q), bloc(aRetrouver.r)));
    // A defined system there now: the screen follows it from the map's objects.
    if (!b || donnees.occupes.has(`${aRetrouver.q},${aRetrouver.r}`)) return;
    const t = b.find(([q, r]) => q === aRetrouver.q && r === aRetrouver.r);
    onRetrouve?.(t ? { lettre: t[3] ?? null } : null);
  }, [aRetrouver, donnees.blocs, donnees.occupes, onRetrouve]);

  // ----- Which blocks does the view show?
  const visibles = useMemo(() => {
    const { w, h } = taille;
    const coins = [[-w / 2, -h / 2], [w / 2, -h / 2], [-w / 2, h / 2], [w / 2, h / 2]].map(([dx, dy]) => {
      const x = vue.vx + dx! / vue.s;
      const y = vue.vy + dy! / vue.s;
      return { q: (RACINE_3 / 3) * x - y / 3, r: (2 / 3) * y };
    });
    const qs = coins.map((c) => c.q);
    const rs = coins.map((c) => c.r);
    return {
      bx0: bloc(Math.min(...qs) - 1), bx1: bloc(Math.max(...qs) + 1),
      by0: bloc(Math.min(...rs) - 1), by1: bloc(Math.max(...rs) + 1),
    };
  }, [vue, taille]);

  // The view and a margin around it are asked while the view moves, at most every `PAS_CHARGEMENT` ms, the view's tiles
  // first: a missing block (hatched) only shows when the connection cannot keep up.
  const dernierTirage = useRef(0);
  useEffect(() => {
    if (echec || pilotee) return;
    const tirer = () => {
      dernierTirage.current = Date.now();
      const manque = (bx: number, by: number) => { const k = cleBloc(bx, by); return !donnees.blocs.has(k) && !enVol.current.has(k); };
      for (const t of tuilesAManquer(visibles, zoneVoulue(visibles), manque)) {
        if (encours.current >= EN_VOL_MAX) return;
        const { bx0: tx, bx1: ax, by0: ty, by1: ay } = rectDeTuile(t);
        const cles: string[] = [];
        for (let by = ty; by <= ay; by++) for (let bx = tx; bx <= ax; bx++) cles.push(cleBloc(bx, by));
        cles.forEach((k) => enVol.current.add(k));
        encours.current++;
        const mienne = generation.current;
        const lu = source ? source.blocs({ bx: tx, by: ty }, { bx: ax, by: ay })
          : lire<VueBlocs>(`${base}/blocs?de=${tx},${ty}&a=${ax},${ay}${suffixe ? `&${suffixe.slice(1)}` : ''}`);
        lu.then(
          (v) => {
            if (mienne !== generation.current) return;
            setDonnees((d) => fusion(d, v, cles, vueRef.current));
            setPremier(false);
          },
          (e: unknown) => {
            if (mienne !== generation.current) return;
            if (e instanceof ErreurApi && e.statut === 404) return onIntrouvable();
            setEchec(true);
            setPremier(false);
          },
        ).finally(() => {
          if (mienne === generation.current) cles.forEach((k) => enVol.current.delete(k));
          encours.current--;
          setRelance((n) => n + 1);
        });
      }
    };
    const t = setTimeout(tirer, Math.max(0, PAS_CHARGEMENT - (Date.now() - dernierTirage.current)));
    return () => clearTimeout(t);
  }, [visibles, donnees.blocs, echec, relance, base, suffixe, source, onIntrouvable, pilotee]);

  useEffect(() => { if (donnees.blocs.size === 0) return; onObjets?.({ systemes: donnees.systemes, routes: donnees.routes, zones: donnees.zones }); }, [donnees.systemes, donnees.routes, donnees.zones]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { onVide(!premier && donnees.systemes.size === 0 && !galaxie.reference); }, [premier, donnees.systemes.size, galaxie.reference, onVide]);

  // ----- Gestures: drag, wheel, pinch (Pointer Events, two pointers).
  const pointeurs = useRef(new Map<number, { x: number; y: number }>());
  const geste = useRef<{ bouge: boolean; d0: number; s0: number; ancre: { x: number; y: number }; depart: { x: number; y: number } | null }>({
    bouge: false, d0: 0, s0: 0, ancre: { x: 0, y: 0 }, depart: null,
  });
  const position = (e: { clientX: number; clientY: number }) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const versUnite = (p: { x: number; y: number }, v: Vue) => ({ x: v.vx + (p.x - taille.w / 2) / v.s, y: v.vy + (p.y - taille.h / 2) / v.s });
  const zoomerAutour = (v: Vue, s: number, p: { x: number; y: number }): Vue => {
    const a = versUnite(p, v);
    return { s, vx: a.x - (p.x - taille.w / 2) / s, vy: a.y - (p.y - taille.h / 2) / s };
  };

  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const roue = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const p = { x: e.clientX - r.left, y: e.clientY - r.top };
      setVueUtilisateur((v) => zoomerAutour(v, borne(v.s * Math.exp(-e.deltaY * ROUE_GALAXIE)), p));
    };
    el.addEventListener('wheel', roue, { passive: false });
    return () => el.removeEventListener('wheel', roue);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const distancePointeurs = () => {
    const [a, b] = [...pointeurs.current.values()];
    return a && b ? { d: Math.hypot(a.x - b.x, a.y - b.y), m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } } : null;
  };

  const capter = (id: number) => {
    try { svg.current?.setPointerCapture(id); } catch { /* a synthetic pointer cannot be captured */ }
  };

  function bas(e: React.PointerEvent) {
    pointeurs.current.set(e.pointerId, position(e));
    const g = geste.current;
    if (pointeurs.current.size === 1) {
      g.bouge = false;
      g.depart = position(e);
    } else if (pointeurs.current.size === 2) {
      const dm = distancePointeurs()!;
      g.d0 = Math.max(dm.d, 1);
      g.s0 = vueRef.current.s;
      g.ancre = versUnite(dm.m, vueRef.current);
      g.bouge = true;
      capter(e.pointerId);
    }
  }
  function deplace(e: React.PointerEvent) {
    const avant = pointeurs.current.get(e.pointerId);
    if (!avant) return;
    const p = position(e);
    pointeurs.current.set(e.pointerId, p);
    const g = geste.current;
    if (pointeurs.current.size >= 2) {
      const dm = distancePointeurs()!;
      const s = borne((g.s0 * dm.d) / g.d0);
      setVueUtilisateur({ s, vx: g.ancre.x - (dm.m.x - taille.w / 2) / s, vy: g.ancre.y - (dm.m.y - taille.h / 2) / s });
      return;
    }
    if (!g.bouge && g.depart && Math.hypot(p.x - g.depart.x, p.y - g.depart.y) > 4) {
      g.bouge = true;
      capter(e.pointerId);
    }
    if (g.bouge) setVueUtilisateur((v) => ({ ...v, vx: v.vx - (p.x - avant.x) / v.s, vy: v.vy - (p.y - avant.y) / v.s }));
  }
  function survolCase(e: React.PointerEvent) {
    if (e.pointerType !== 'mouse') return;
    const u = versUnite(position(e), vueRef.current);
    const h = versHex(u.x, u.y);
    // As the reference, only a drawn hexagon (known, or in the halo around it) lights up and is read.
    if (!clesHexagones.has(`${h.q},${h.r}`)) { setCaseSurvol(null); return; }
    setCaseSurvol((c) => (c && c.q === h.q && c.r === h.r ? c : h));
  }
  function haut(e: React.PointerEvent) {
    pointeurs.current.delete(e.pointerId);
    if (pointeurs.current.size === 1) {
      // Back to one finger after a pinch: continue as a drag from where it stands.
      geste.current.depart = null;
    }
    if (pointeurs.current.size === 0) setTimeout(() => { geste.current.bouge = false; }, 0);
  }

  function toucheVide(e: React.MouseEvent) {
    if (geste.current.bouge) return;
    const p = position(e);
    const u = versUnite(p, vue);
    const h = versHex(u.x, u.y);
    const b = donnees.blocs.get(cleBloc(bloc(h.q), bloc(h.r)));
    const tiree = avecGeneres ? b?.find(([q, r]) => q === h.q && r === h.r) : undefined;
    const genere = !!tiree;
    if (mode && onToucher) return onToucher({ k: 'hex', q: h.q, r: h.r, genere });
    // As the reference: the whole hexagon of a system is its target, a drawn star's its own, and a click in the void chooses nothing
    // (the panel closes).
    const defini = [...donnees.systemes.values()].find((x) => x.q === h.q && x.r === h.r);
    if (defini) return toucherSysteme(defini);
    onSelection(tiree ? { k: 'genere', q: h.q, r: h.r, lettre: tiree[3] ?? null } : null);
  }

  const dernierAppui = useRef<Appui | null>(null);
  // When a finger last tapped: `null` until one has (not 0, the page's time origin, which would swallow the mouse's clicks of its first 600 ms).
  const dernierTactile = useRef<number | null>(null);
  /** The hexagon under the first tap: the map may slide between the two taps (the panel scrolls into view), so the second one enters it, not what is now under the finger. */
  const hexPremierAppui = useRef<Hex | null>(null);

  /** The hexagon under a point of the map when it holds a defined system or a drawn star, else `null`. */
  function hexEntrable(e: { clientX: number; clientY: number }): Hex | null {
    const u = versUnite(position(e), vueRef.current);
    const h = versHex(u.x, u.y);
    const defini = [...donnees.systemes.values()].some((s) => s.q === h.q && s.r === h.r);
    const tire = avecGeneres && (donnees.blocs.get(cleBloc(bloc(h.q), bloc(h.r)))?.some(([q, r]) => q === h.q && r === h.r) ?? false);
    return defini || tire ? h : null;
  }
  function entrerPar(e: { clientX: number; clientY: number }, deja?: Hex | null) {
    if (mode || !onEntrer) return;
    const h = deja !== undefined ? deja : hexEntrable(e);
    if (h) onEntrer(h.q, h.r);
  }
  /** The first click of the mouse, retained with the view of that moment: the panel it brings up may cover the second click. */
  const premierClic = useRef<PremierClic<Hex> | null>(null);
  function clicSouris(e: MouseEvent) {
    if (e.detail !== 1) return;
    if (suitUnToucher(dernierTactile.current, performance.now())) return;
    const surCarte = !!svg.current?.contains(e.target as Node) && !geste.current.bouge && !mode;
    premierClic.current = retenueApresClic({ x: e.clientX, y: e.clientY, surCarte, hex: surCarte ? hexEntrable(e) : null });
  }
  /** The mouse's double click, read on the document; the double tap of a finger comes from `pointerup`, whatever click the browser adds. */
  function doubleClic(e: MouseEvent) {
    const h = hexDuDoubleClic(premierClic.current, { x: e.clientX, y: e.clientY });
    premierClic.current = null;
    if (suitUnToucher(dernierTactile.current, performance.now())) return;
    if (h) entrerPar(e, h);
  }
  /** The finger's taps, read on the document: the second tap of a double tap may land on the panel the first one brought into view. */
  function appuiTactile(e: PointerEvent) {
    if (e.pointerType !== 'touch') return;
    // Window coordinates: the page may scroll between the two taps, the finger does not move.
    const courant = { t: performance.now(), x: e.clientX, y: e.clientY };
    if (estDoubleToucher(dernierAppui.current, courant)) {
      const h = hexPremierAppui.current;
      dernierAppui.current = null; hexPremierAppui.current = null;
      dernierTactile.current = courant.t;
      entrerPar(e, h);
      return;
    }
    dernierAppui.current = null; hexPremierAppui.current = null;
    if (geste.current.bouge || pointeurs.current.size !== 1 || !svg.current?.contains(e.target as Node)) return;
    dernierTactile.current = courant.t;
    dernierAppui.current = courant;
    hexPremierAppui.current = hexEntrable(e);
  }
  const appuiTactileRef = useRef(appuiTactile);
  appuiTactileRef.current = appuiTactile;
  const clicRef = useRef(clicSouris);
  clicRef.current = clicSouris;
  const dblRef = useRef(doubleClic);
  dblRef.current = doubleClic;
  useEffect(() => {
    const ecoute = (e: PointerEvent) => appuiTactileRef.current(e);
    const clic = (e: MouseEvent) => clicRef.current(e);
    const dbl = (e: MouseEvent) => dblRef.current(e);
    document.addEventListener('pointerup', ecoute, true);
    document.addEventListener('click', clic, true);
    document.addEventListener('dblclick', dbl, true);
    return () => {
      document.removeEventListener('pointerup', ecoute, true);
      document.removeEventListener('click', clic, true);
      document.removeEventListener('dblclick', dbl, true);
    };
  }, []);

  /** A system tapped: selected, or handed to the gesture in progress (a route end). */
  function toucherSysteme(s: SystemeCarte) {
    if (mode?.k === 'route' && onToucher) return onToucher({ k: 'systeme', systeme: s });
    if (mode && mode.k !== 'placer' && onToucher) return onToucher({ k: 'hex', q: s.q, r: s.r, genere: false });
    onSelection({ k: 'systeme', cle: s.cle, secret: s.secret });
  }

  // ----- Drawing
  const px = (q: number, r: number) => {
    const p = versPlan(q, r);
    return { x: (p.x - vue.vx) * vue.s + taille.w / 2, y: (p.y - vue.vy) * vue.s + taille.h / 2 };
  };
  // In creation order whatever tile answered first: the first view asks for up to four tiles at once.
  const systemes = [...donnees.systemes.values()].sort((a, b) => a.id - b.id);
  const k = zoomDe(vue.s);
  /** Screen radius of a system's star: the heart of its glow (the glow reaches 3.2 times further). */
  const rayon = (t: number) => rayonSysteme(tailleDessin(t), k) * k;
  const dist = (q: number, r: number) => (mesure ? distanceHex({ q, r }, mesure) : null);
  const survole = survol ? donnees.systemes.get(survol.cle) : undefined;
  const manquants: { bx: number; by: number }[] = [];
  for (let by = visibles.by0; by <= visibles.by1; by++) for (let bx = visibles.bx0; bx <= visibles.bx1; bx++) {
    if (!pilotee && !donnees.blocs.has(cleBloc(bx, by))) manquants.push({ bx, by });
  }
  const blocPoly = ({ bx, by }: { bx: number; by: number }) => [[0, 0], [1, 0], [1, 1], [0, 1]]
    .map(([a, b]) => px(COTE_BLOC * (bx + a! ) - 0.5, COTE_BLOC * (by + b!) - 0.5)).map((p) => `${p.x},${p.y}`).join(' ');
  const decal = { x: taille.w / 2 - vue.vx * vue.s, y: taille.h / 2 - vue.vy * vue.s };
  const hexPath = (cx: number, cy: number) => {
    const pts = [30, 90, 150, 210, 270, 330].map((deg) => {
      const a = (Math.PI / 180) * deg;
      return `${cx + vue.s * Math.cos(a)},${cy + vue.s * Math.sin(a)}`;
    });
    return `M${pts.join('L')}Z`;
  };
  const etoiles = [...donnees.blocs.values()].flat().filter(([q, r]) => !donnees.occupes.has(`${q},${r}`));
  const zonesLues = useMemo(() => [...donnees.zones.values()], [donnees.zones]);
  const signatureZones = zonesLues.map((z) => `${z.id}:${z.version ?? 0}`).join('|');
  // The hexagons of the zones are listed over what the map holds — the view's blocks and their margin (`zoneVoulue`), snapped to
  // tiles so that a pan lists again only when it crosses one, widened by the halo — never a whole zone: a contour of
  // 800 × 800 hexagons froze the page. The edges of that box lie off the view, so no outline is drawn there.
  const voulue = zoneVoulue(visibles);
  const aTuile0 = (b: number) => Math.floor(b / BLOCS_MAX) * BLOCS_MAX, aTuile1 = (b: number) => aTuile0(b) + BLOCS_MAX - 1;
  const marge = HALO + 1;
  const fenetreZones: FenetreHex = {
    q0: aTuile0(voulue.bx0) * COTE_BLOC - marge, q1: (aTuile1(voulue.bx1) + 1) * COTE_BLOC - 1 + marge,
    r0: aTuile0(voulue.by0) * COTE_BLOC - marge, r1: (aTuile1(voulue.by1) + 1) * COTE_BLOC - 1 + marge,
  };
  const cleFenetre = `${fenetreZones.q0},${fenetreZones.q1},${fenetreZones.r0},${fenetreZones.r1}`;
  const casesZones = useMemo(
    () => new Map(zonesLues.map((z) => [z.id, new Set(hexagonesDeZone(z, fenetreZones).map((h) => `${h.q},${h.r}`))])),
    [signatureZones, cleFenetre], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // The sky of the galaxy: its veils take the hues of the zone they lie in (asked hexagon by hexagon, the first zone wins).
  const ciel = useMemo(() => {
    const tests = zonesLues.map((z) => ({ dans: contientHexagone(z), couleur: ANCIENNES[z.couleur] ?? z.couleur }));
    return new Ciel(hash32(`galaxie-${galaxie.id}`), (q, r) => { const z = tests.find((t) => t.dans(q, r)); return z ? teinteZone(z.couleur).voiles : null; });
  }, [galaxie.id, signatureZones]); // eslint-disable-line react-hooks/exhaustive-deps
  const cielVide = !premier && !echec && systemes.length === 0 && etoiles.length === 0;
  // Zones drawn (the chosen one stays), and the name of each at its anchor: kept only when its rectangle lies inside the zone.
  const cleChoisie = selection?.k === 'zone' ? selection.cle : null;
  const cleesAffichees = new Set(zonesAffichees(zonesLues, choixZones, cleChoisie, exceptionsZones));
  const affichees = zonesLues.filter((z) => cleesAffichees.has(cleDeZone(z)));
  // The hexagons drawn: those of the zones shown and of the systems, and `HALO` rings around them.
  const signatureConnues = `${affichees.map((z) => z.id).join(',')}/${systemes.map((x) => `${x.q},${x.r}`).join('|')}`;
  const hexagones = useMemo(
    () => cellules([...affichees.flatMap((z) => [...(casesZones.get(z.id) ?? [])]), ...systemes.map((x) => `${x.q},${x.r}`)], HALO),
    [signatureConnues, casesZones], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const clesHexagones = useMemo(() => new Set(hexagones.map((c) => c.k)), [hexagones]);
  const systemeChoisi = selection?.k === 'systeme' ? selection.cle : null;
  const scene: SceneGalaxie = {
    cellules: hexagones,
    survol: caseSurvol ? `${caseSurvol.q},${caseSurvol.r}` : null,
    zones: affichees.map((z) => ({ couleur: ANCIENNES[z.couleur] ?? z.couleur, cases: casesZones.get(z.id) ?? new Set<string>() })),
    grille,
    routes: avecRoutes ? [...donnees.routes.values()].map((r) => ({
      a: [r.depuis.q, r.depuis.r] as const, b: [r.vers.q, r.vers.r] as const, famille: typeDeRoute(r.type_lien),
      on: (systemeChoisi !== null && (r.depuis.cle === systemeChoisi || r.vers.cle === systemeChoisi)) || (selection?.k === 'route' && selection.id === r.id),
    })) : [],
    selection: selection !== null && selection.k !== 'zone',
    generes: avecGeneres ? etoiles.map(([q, r, t, lettre]) => ({ q, r, t: tailleDessin(t), c: couleursEtoile(lettre) })) : [],
    systemes: systemes.map((x) => ({ q: x.q, r: x.r, t: tailleDessin(x.taille), c: couleursEtoile(x.classe ?? tirees.get(`${x.cle}|${x.taille}`), x.couleur), fantome: x.disparue === true })),
  };
  // The line under the pointer, as the reference's: what the hexagon holds, its distance to the chosen system, its territories.
  const lectureSurvol = (() => {
    if (!caseSurvol) return null;
    const { q, r } = caseSurvol, k = `${q},${r}`;
    const ici = [...donnees.systemes.values()].find((x) => x.q === q && x.r === r);
    const genere = avecGeneres && !ici && !!donnees.blocs.get(cleBloc(bloc(q), bloc(r)))?.some(([a, b]) => a === q && b === r);
    const choisi = selection?.k === 'systeme' ? donnees.systemes.get(selection.cle) : undefined;
    const territoires = affichees.filter((z) => z.affichage_defaut === false && casesZones.get(z.id)?.has(k)).flatMap((z) => (z.nom ? [z.nom] : []));
    return lectureCase(q, r, {
      nom: ici ? ici.nom ?? `Système sans nom (${q}, ${r})` : null, genere,
      depuis: choisi ? { nom: choisi.nom ?? `Système sans nom (${choisi.q}, ${choisi.r})`, cases: distanceHex({ q, r }, choisi) } : null,
      territoires,
    });
  })();
  const formeDe = (z: ZoneCarte): FormeZone => z.plages
    ? { plages: z.plages, plan: { x0: decal.x, y0: decal.y, rayon: vue.s } }
    : { contour: z.contour.map(([q, r]) => { const p = px(q, r); return [p.x, p.y] as const; }) };
  // As the reference: only the territories carry a name, the zones shown at the opening (its AST and pirates) never do; the name
  // is always written, centred on the zone's anchor, its size following the zoom (max(16, 10 / k) world px, `drawNoms`).
  const nomsZones = new Map<string, { x: number; y: number; texte: string; taille: number }>();
  for (const z of affichees) {
    if (z.affichage_defaut !== false || !z.nom) continue;
    const a = ancreDeZone(formeDe(z));
    if (a) nomsZones.set(cleDeZone(z), { x: a.x, y: a.y, texte: z.secret ? z.nom + marqueSecret : z.nom, taille: Math.max(16 * k, 10) });
  }
  /** Names of the systems: right of the star, at the reference size (12 px at zoom 1, never under about 10 px). */
  const policeNom = Math.max(12 * k, 7.8 + 4 * k);
  const nomsPlaces = montree && avecNoms ? placerNoms(systemes.map((x) => ({ cle: x.cle, nom: abreger(x.nom), ...px(x.q, x.r), r: rayon(x.taille) })), systemeChoisi, montree.nom, taille) : null;
  const ligne = chemin.map((c) => px(c.q, c.r)).map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div
      className={`gx-carte conteneur-carte${mode ? ' en-geste' : ''}${surface ? ' en-surface' : ''}`}
      ref={cadre}
      style={plein.etat === 'page' && !surface && hauteur !== undefined ? { height: hauteur } : undefined}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && surEchap && !document.querySelector('[role="dialog"], [role="alertdialog"]') && surEchap()) e.preventDefault();
      }}
      onPointerDownCapture={(e) => { if (!surCommande(e.target)) { cadrageAuto.current = false; gesteLecteur.current = true; } }}
      onKeyDownCapture={(e) => { if (!surCommande(e.target)) { cadrageAuto.current = false; gesteLecteur.current = true; } }}>
      {pret && <CielGalaxie cle={`galaxie-${galaxie.id}`} ciel={ciel} scene={scene} vx={vue.vx} vy={vue.vy} s={vue.s} w={taille.w} h={taille.h} finesse={montree?.finesse} />}
      <svg
        ref={svg}
        className="gx-svg"
        role="img"
        aria-label="Carte de la galaxie"
        onPointerDown={bas}
        onPointerMove={(e) => { survolCase(e); deplace(e); }}
        onPointerLeave={() => setCaseSurvol(null)}
        onPointerUp={haut}
        onPointerCancel={haut}
        onClick={toucheVide}
        style={pret || echec ? undefined : { visibility: 'hidden' }}
      >
        <defs>
          <pattern id="gx-hachure" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" className="gx-hachure" />
          </pattern>
        </defs>
        {manquants.map((m) => <polygon key={cleBloc(m.bx, m.by)} points={blocPoly(m)} fill="url(#gx-hachure)" className="gx-manquant" />)}
        {affichees.map((z) => {
          const st = teinteZone(ANCIENNES[z.couleur] ?? z.couleur);
          const cle = cleDeZone(z);
          const choisie = selection?.k === 'zone' && selection.cle === cle;
          const nom = nomsZones.get(cle);
          const cible = z.cle !== undefined && !mode;
          const choisir = (e: React.MouseEvent) => { e.stopPropagation(); if (!geste.current.bouge) onSelection({ k: 'zone', cle: z.cle! }); };
          const etiquette = nom && (
            <text className={cible ? 'gx-zone-nom cible' : 'gx-zone-nom'} x={nom.x} y={nom.y} textAnchor="middle" dominantBaseline="central"
              style={{ fontSize: nom.taille }} onClick={cible ? choisir : undefined}>{nom.texte}</text>
          );
          const style = { '--zs': st.col } as React.CSSProperties;
          if (z.plages) {
            return <ZoneHexagones key={z.id} zone={z} decal={decal} echelle={vue.s} style={style} choisie={choisie} cliquable={cible} onClic={choisir}>{etiquette}</ZoneHexagones>;
          }
          const pts = z.contour.map(([q, r]) => px(q, r)).map((p) => `${p.x},${p.y}`).join(' ');
          return (
            <g key={z.id} className={`gx-zone gx-c-${z.couleur}${z.secret ? ' secrete' : ''}${choisie ? ' choisie' : ''}`} style={style} data-zone={z.cle}>
              <polygon points={pts} />
              {cible && <polygon className="gx-zone-bord" points={pts} onClick={choisir} />}
              {etiquette}
            </g>
          );
        })}
        {caseSurvol && (() => {
          const c = px(caseSurvol.q, caseSurvol.r);
          return <path className="gx-case-survol" d={hexPath(c.x, c.y)} aria-hidden="true" data-case={`${caseSurvol.q},${caseSurvol.r}`} />;
        })()}
        {avecRoutes && [...donnees.routes.values()].map((r) => {
          const a = px(r.depuis.q, r.depuis.r);
          const b = px(r.vers.q, r.vers.r);
          const famille = typeDeRoute(r.type_lien);
          return (
            <g key={r.id} data-famille={famille} className={`gx-route${r.publique === false ? ' privee' : ''}${selection?.k === 'route' && selection.id === r.id ? ' choisie' : ''}`}
              data-route={r.id}>
              {r.type_lien && <title>{r.type_lien.replace(/\s+/g, ' ').trim()}</title>}
              {r.publique !== undefined && !mode && (
                <line className="gx-route-touche" x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                  onClick={(e) => { e.stopPropagation(); if (!geste.current.bouge) onSelection({ k: 'route', id: r.id }); }} />
              )}
            </g>
          );
        })}
        {mode?.k === 'zone' && mode.points.length > 0 && (() => {
          const pts = mode.points.map(([q, r]) => px(q, r));
          const ch = pts.map((p) => `${p.x},${p.y}`).join(' ');
          return (
            <g className="gx-trace" aria-hidden="true">
              {pts.length > 1 && <polyline points={ch} fill="none" />}
              {pts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={5} />)}
            </g>
          );
        })()}
        {chemin.length > 1 && <polyline className="gx-chemin" points={ligne} fill="none" />}
        {extremites?.depart && (() => { const p = px(extremites.depart.q, extremites.depart.r); return <circle className="gx-marque-depart" data-marque="depart" cx={p.x} cy={p.y} r={14} />; })()}
        {extremites?.arrivee && (() => { const p = px(extremites.arrivee.q, extremites.arrivee.r); return <rect className="gx-marque-arrivee" data-marque="arrivee" x={p.x - 12} y={p.y - 12} width={24} height={24} transform={`rotate(45 ${p.x} ${p.y})`} />; })()}
        {/* The drawn stars are painted on the canvas; each one in view keeps here an invisible mark that takes no click, with its
            hexagon, class, the radius of its painted heart and its colour: what a screen test reads, as the system map's hook. */}
        {avecGeneres && (
          <g className="gx-generes" aria-hidden="true">
            {etoiles.map(([q, r, t, lettre]) => {
              const p = px(q, r);
              if (p.x < -40 || p.y < -40 || p.x > taille.w + 40 || p.y > taille.h + 40) return null;
              return <circle key={`${q},${r}`} className="gx-genere" cx={p.x} cy={p.y} r={rayonGenere(tailleDessin(t), k) * k}
                style={{ fill: `rgb(${couleursEtoile(lettre)[0]})` }} data-genere={`${q},${r}`} data-classe={lettre ?? undefined} />;
            })}
          </g>
        )}
        {selection?.k === 'genere' && (() => { const p = px(selection.q, selection.r); return <path className="gx-halo" d={hexPath(p.x, p.y)} aria-hidden="true" />; })()}
        {systemes.map((s) => {
          const p = px(s.q, s.r);
          if (p.x < -60 || p.y < -60 || p.x > taille.w + 60 || p.y > taille.h + 60) return null;
          const choisi = selection?.k === 'systeme' && selection.cle === s.cle;
          const rr = rayon(s.taille);
          const lettre = s.classe ?? tirees.get(`${s.cle}|${s.taille}`);
          return (
            <g
              key={s.cle}
              className={`gx-systeme${choisi ? ' choisi' : ''}${s.secret ? ' secret' : ''}${s.disparue ? ' disparue' : ''}`}
              role="button"
              tabIndex={0}
              aria-label={s.nom}
              aria-pressed={choisi}
              data-systeme={s.cle}
              onClick={(e) => { e.stopPropagation(); if (!geste.current.bouge) toucherSysteme(s); }}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toucherSysteme(s); } }}
              onPointerEnter={(e) => { if (e.pointerType === 'mouse') setSurvol({ cle: s.cle, x: p.x, y: p.y }); }}
              onPointerLeave={() => setSurvol(null)}
            >
              <circle className="gx-zone-touche" cx={p.x} cy={p.y} r={Math.max(rr, 22)} />
              {(choisi || (mode?.k === 'route' && mode.depart?.cle === s.cle)) && <path className="gx-halo" d={hexPath(p.x, p.y)} />}
              {mesure?.cle === s.cle && <circle className="gx-depart" cx={p.x} cy={p.y} r={rr + 3} />}
              <circle className="gx-point" cx={p.x} cy={p.y} r={rr} data-classe={lettre} />
              {avecNoms && (() => {
                if (!nomsPlaces) return <text x={p.x + 0.55 * vue.s} y={p.y + 0.3 * vue.s} style={{ fontSize: policeNom }}>{abreger(s.nom)}{s.secret && marqueSecret}</text>;
                const n = nomsPlaces.get(s.cle);
                return n && <text x={n.x} y={n.y} style={{ fontSize: montree!.nom }}>{abreger(s.nom)}</text>;
              })()}
            </g>
          );
        })}
      </svg>
      {cielVide && <div className="gx-vide" role="status"><EtatVide titre="Le ciel est vide ici." /></div>}
      {premier && !echec && <p className="gx-chargement" role="status">Chargement de la carte…</p>}
      {survole && (
        <p className="gx-etiquette" role="tooltip" style={{ left: survol!.x, top: survol!.y - Math.max(rayon(survole.taille), 22) - 4 }}>
          {mesure && mesure.cle !== survole.cle ? `${survole.nom} · ${cases(distanceHex(survole, mesure))}` : survole.nom}
        </p>
      )}
      {echec && (
        <div className="gx-echec echec" role="alert">
          Impossible de charger une partie de la carte.{' '}
          <Bouton petit onClick={() => { setEchec(false); setRelance((n) => n + 1); }}>Réessayer</Bouton>
        </div>
      )}
      <CommandesCarte
        hautGauche={perdue && plein.etat !== 'page' && !surface ? (
          <div className="cc-pile"><p className="gx-perdue echec" role="status">Connexion perdue.</p>{commandes}</div>
        ) : commandes}
        hautDroite={(
          <ColonneZoom
            zoom={vue.s}
            zoomMin={sMin + 1e-6}
            zoomMax={sMax}
            pleinEcran={plein.etat !== 'page'}
            sansZoom={(premier && !echec) || cielVide || (donnees.systemes.size === 1 && donnees.zones.size === 0)}
            sansPleinEcran={surface !== null || (echec && plein.etat === 'page')}
            onZoomAvant={() => setVueUtilisateur((v) => ({ ...v, s: borne(v.s * 1.4) }))}
            onZoomArriere={() => setVueUtilisateur((v) => ({ ...v, s: borne(v.s / 1.4) }))}
            onRecentrer={() => setVue(cadrage())}
            onPleinEcran={() => plein.basculer(cadre.current ?? undefined)}
          />
        )}
        basGauche={(
          <div className={`gx-bas-gauche${barreVoyage ? ' en-voyage' : ''}`}>
          <LigneEtatCarte survol={lectureSurvol} />
          {barreVoyage}
          </div>
        )}
      />
      {children}
    </div>
  );
}

/** Merges an answer into the store; blocks far from the view are dropped when too many are kept. */
function fusion(d: Donnees, v: VueBlocs, demandes: string[], vue: Vue): Donnees {
  const blocs = new Map(d.blocs);
  for (const k of demandes) blocs.set(k, []);
  for (const b of v.blocs) blocs.set(cleBloc(b.bx, b.by), b.generes);
  if (blocs.size > BLOCS_GARDES) {
    const q0 = (RACINE_3 / 3) * vue.vx - vue.vy / 3;
    const r0 = (2 / 3) * vue.vy;
    const loin = [...blocs.keys()].sort((a, b) => ecart(b, q0, r0) - ecart(a, q0, r0));
    for (const k of loin.slice(0, blocs.size - BLOCS_GARDES)) blocs.delete(k);
  }
  const systemes = new Map(d.systemes);
  for (const s of v.systemes) systemes.set(s.cle, s);
  const occupes = new Set(d.occupes);
  for (const s of v.systemes) occupes.add(`${s.q},${s.r}`);
  const routes = new Map(d.routes);
  for (const r of v.routes) routes.set(r.id, r);
  const zones = new Map(d.zones);
  for (const z of v.zones) zones.set(z.id, z);
  return { blocs, systemes, routes, zones, occupes };
}
const ecart = (k: string, q0: number, r0: number) => {
  const [bx, by] = k.split(',').map(Number) as [number, number];
  return Math.hypot(bx * COTE_BLOC + 2 - q0, by * COTE_BLOC + 2 - r0);
};
