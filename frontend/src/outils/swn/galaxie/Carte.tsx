import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { ErreurApi, lire, useConnexionPerdue } from '../../../api';
import { Bouton } from '../../../ui';
import { ColonneZoom, CommandesCarte } from '../../../ui/commandes-carte';
import { LigneEtatCarte, texteSurvolCase } from '../../../ui/ligne-etat-carte';
import { hauteurPage } from '../../../ui/plein-ecran';
import { usePleinEcran } from '../../../ui/usePleinEcran';
import { EtatVide } from '../../../ui/etats';
import { classeDeCle, classesEtoile } from '../../../wasm/coeur';
import { abreger, abregerType, placerEtiquetteType, BLOCS_MAX, bloc, cases, COTE_BLOC, distanceHex, tailleMaximaleGalaxie, versHex, versPlan, type Hex } from './geo';
import { estDoubleToucher, hexDuDoubleClic, retenueApresClic, suitUnToucher, type Appui, type PremierClic } from './double-toucher';
import { BLOCS_FENETRE_MAX, TAILLE_FOND, boiteGrille, boiteZoneConnue, cadrerZoneConnue, zoomDecouverte, zoomMinimal } from './carte-cadrage';
import { couleurEtoile, rayonEtoile } from './carte-geometrie';
import { nomsVisibles, SEUIL_NOMS, type CandidatNom } from './carte-noms';
import { FondGalaxie } from './FondGalaxie';
import { ZoneHexagones } from './ZoneHexagones';
import { placerEtiquettes, type CorpsEtiquette } from './etiquettes';
import { typeDeRoute, type FamilleRoute } from './type-route';
import { MARQUE_NON_PUBLIQUE, STYLE_ROUTE, styleDeZone, traitDeRoute } from './zones-style';
import { ANCIENNES } from './ecriture';
import { cleDeZone, ancreDeZone, rectDansZone, zonesAffichees, type ChoixZones, type FormeZone } from './zones-affichage';
import type { Geste, Reference, RouteCarte, Selection, SystemeCarte, Touche, VueBlocs, VueGalaxie, ZoneCarte } from './types';

const RACINE_3 = Math.sqrt(3);
const TAILLE_DEPART = 28;
/** Below this radius (px) the name labels collapse. */
const SEUIL_ETIQUETTES = SEUIL_NOMS;
/** Share of the window the opening fit uses: the zoom column and the legend sit over the corners and must not hide a system. */
const ENCART_COMMANDES = 0.7;
const EN_VOL_MAX = 4;
/** Blocks kept in memory: the whole window at the lowest zoom (`BLOCS_FENETRE_MAX` per side, one block more on each edge), so the first view never evicts what it shows. */
const BLOCS_GARDES = (BLOCS_FENETRE_MAX + 2) ** 2;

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

interface Vue { vx: number; vy: number; s: number }

export interface PropsCarte {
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
  /** « Noms » (AD-modes-2): the names of the systems and of the drawn stars; the names of the zones stay. */
  noms?: boolean;
  /** « Routes » (AD-modes-2): off, no route is drawn (the path of a journey stays). */
  routes?: boolean;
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
  /** Receives the centre (hexagon) and zoom of the view at each render, for the screen to note when it leaves. */
  vueCourante?: { current: { q: number; r: number; zoom: number } | null };
}

export interface ObjetsCarte { systemes: Map<string, SystemeCarte>; routes: Map<number, RouteCarte>; zones: Map<number, ZoneCarte> }

/** The hexagonal SVG: pan, zoom, pinch, and only the blocks it shows (AD-132, AD-133). */
export function CarteHex({ base, suffixe, galaxie, selection, onSelection, mesure, chemin, extremites, barreVoyage, centrer, onIntrouvable, onVide, rev = 0, zones: choixZones = 'defaut', noms: avecNoms = true, routes: avecRoutes = true, commandes, geste: mode = null, onToucher, onEntrer, onObjets, children, surEchap, vueInitiale = null, vueCourante }: PropsCarte) {
  const perdue = useConnexionPerdue();
  const plein = usePleinEcran();
  const [hauteur, setHauteur] = useState<number | undefined>(undefined);
  const cadre = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [taille, setTaille] = useState({ w: 600, h: 400 });
  const depart = galaxie.reference ?? { q: 0, r: 0 };
  const [vue, setVue] = useState<Vue>(() => {
    if (vueInitiale) { const o = versPlan(vueInitiale.q, vueInitiale.r); return { vx: o.x, vy: o.y, s: vueInitiale.zoom }; }
    const p = versPlan(depart.q, depart.r);
    // Starts wide (raised to the discovery zoom once measured): the first blocks tell where the systems are, then the view is framed on them.
    return { vx: p.x, vy: p.y, s: TAILLE_FOND };
  });
  const cadree = useRef(vueInitiale !== null);
  // The opening frame follows the known zone while blocks still arrive (a far system only shows once its block is in), until the reader moves the view.
  const cadrageAuto = useRef(false);
  const gesteLecteur = useRef(false);
  // The map shows once its opening view is set: no star under the reader's finger moves while the first blocks come in.
  const [pret, setPret] = useState(vueInitiale !== null);
  const [donnees, setDonnees] = useState<Donnees>(vide);
  const [premier, setPremier] = useState(true);
  const [echec, setEchec] = useState(false);
  const [relance, setRelance] = useState(0);
  const [survol, setSurvol] = useState<{ cle: string; x: number; y: number } | null>(null);
  const [legende, setLegende] = useState(false);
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

  // The star classes of the core (letter → colour) and the class drawn from the key of each defined system that sets none.
  const [classes, setClasses] = useState<ReadonlyMap<string, string>>(() => new Map());
  const [tirees, setTirees] = useState<ReadonlyMap<string, string>>(() => new Map());
  useEffect(() => {
    let vivant = true;
    classesEtoile().then((j) => {
      if (vivant) setClasses(new Map((JSON.parse(j) as { lettre: string; couleur: string }[]).map((c) => [c.lettre, c.couleur])));
    }, () => { /* the discs keep the neutral fill */ });
    return () => { vivant = false; };
  }, []);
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
  // Before the first framing nothing is known: the view opens as wide as the cap allows, to read the blocks where far systems may be.
  const sMin = cadree.current ? zoomMinimal(taille, boiteConnue, ENCART_COMMANDES) : zoomDecouverte(taille);
  // The high bound grows with the window: one hexagon fills it at the most (AD-pleinecran-1).
  const sMax = tailleMaximaleGalaxie(taille.w, taille.h);
  const borne = useCallback((s: number) => Math.min(sMax, Math.max(sMin, s)), [sMin, sMax]);

  // In the page the container takes the window below what precedes it (the header); in full screen the CSS takes over.
  useEffect(() => {
    if (plein.etat !== 'page') return;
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
  // Leaving full screen puts the focus back on its button.
  const etatPrecedent = useRef(plein.etat);
  useEffect(() => {
    if (etatPrecedent.current !== 'page' && plein.etat === 'page') {
      cadre.current?.querySelector<HTMLElement>('button[aria-label="Plein écran"]')?.focus();
    }
    etatPrecedent.current = plein.etat;
  }, [plein.etat]);

  useEffect(() => {
    const el = cadre.current;
    if (!el) return;
    const lireTaille = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setTaille({ w: r.width, h: r.height });
    };
    lireTaille();
    if (typeof ResizeObserver === 'undefined') return;
    const o = new ResizeObserver(lireTaille);
    o.observe(el);
    return () => o.disconnect();
  }, []);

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
    const v = cadrerZoneConnue([...donnees.systemes.values()], [...donnees.zones.values()], { w: taille.w * ENCART_COMMANDES, h: taille.h * ENCART_COMMANDES });
    if (v) return { ...v, s: borne(v.s) };
    const p = versPlan(depart.q, depart.r);
    return { vx: p.x, vy: p.y, s: borne(TAILLE_DEPART) };
  };

  // Once every visible block of the wide first view is in, frame the systems (unless a link already centred the view).
  useEffect(() => {
    if (premier || echec) return;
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

  useEffect(() => {
    if (!centrer) return;
    cadree.current = true;
    setPret(true);
    const p = versPlan(centrer.q, centrer.r);
    setVue((v) => ({ ...v, vx: p.x, vy: p.y }));
  }, [centrer]);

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

  // Missing blocks are asked 150 ms after the view settles, in rectangles of at most 12 × 12 blocks.
  useEffect(() => {
    if (echec) return;
    const t = setTimeout(() => {
      const manquants: [number, number][] = [];
      for (let by = visibles.by0; by <= visibles.by1; by++) {
        for (let bx = visibles.bx0; bx <= visibles.bx1; bx++) {
          const k = cleBloc(bx, by);
          if (!donnees.blocs.has(k) && !enVol.current.has(k)) manquants.push([bx, by]);
        }
      }
      if (manquants.length === 0) return;
      const bxs = manquants.map((m) => m[0]);
      const bys = manquants.map((m) => m[1]);
      const x0 = Math.min(...bxs), x1 = Math.max(...bxs), y0 = Math.min(...bys), y1 = Math.max(...bys);
      for (let ty = y0; ty <= y1; ty += BLOCS_MAX) {
        for (let tx = x0; tx <= x1; tx += BLOCS_MAX) {
          const ax = Math.min(tx + BLOCS_MAX - 1, x1);
          const ay = Math.min(ty + BLOCS_MAX - 1, y1);
          if (!manquants.some(([bx, by]) => bx >= tx && bx <= ax && by >= ty && by <= ay)) continue;
          if (encours.current >= EN_VOL_MAX) return;
          const cles: string[] = [];
          for (let by = ty; by <= ay; by++) for (let bx = tx; bx <= ax; bx++) cles.push(cleBloc(bx, by));
          cles.forEach((k) => enVol.current.add(k));
          encours.current++;
          const mienne = generation.current;
          lire<VueBlocs>(`${base}/blocs?de=${tx},${ty}&a=${ax},${ay}${suffixe ? `&${suffixe.slice(1)}` : ''}`).then(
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
      }
    }, 150);
    return () => clearTimeout(t);
  }, [visibles, donnees.blocs, echec, relance, base, suffixe, onIntrouvable]);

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
      setVueUtilisateur((v) => zoomerAutour(v, borne(v.s * Math.exp(-e.deltaY / 400)), p));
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
    const genere = !!b?.some(([q, r]) => q === h.q && r === h.r);
    if (mode && onToucher) return onToucher({ k: 'hex', q: h.q, r: h.r, genere });
    if (genere) onSelection({ k: 'genere', q: h.q, r: h.r });
  }

  const dernierAppui = useRef<Appui | null>(null);
  const dernierTactile = useRef<number | null>(null);
  /** The hexagon under the first tap: the map may slide between the two taps (the panel scrolls into view), so the second one enters it, not what is now under the finger. */
  const hexPremierAppui = useRef<Hex | null>(null);

  /** The hexagon under a point of the map when it holds a defined system or a drawn star, else `null`. */
  function hexEntrable(e: { clientX: number; clientY: number }): Hex | null {
    const u = versUnite(position(e), vueRef.current);
    const h = versHex(u.x, u.y);
    const defini = [...donnees.systemes.values()].some((s) => s.q === h.q && s.r === h.r);
    const tire = donnees.blocs.get(cleBloc(bloc(h.q), bloc(h.r)))?.some(([q, r]) => q === h.q && r === h.r) ?? false;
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
  const rayon = (t: number) => rayonEtoile(t);
  const dist = (q: number, r: number) => (mesure ? distanceHex({ q, r }, mesure) : null);
  const survole = survol ? donnees.systemes.get(survol.cle) : undefined;
  const nomSurCase = caseSurvol ? [...donnees.systemes.values()].find((x) => x.q === caseSurvol.q && x.r === caseSurvol.r)?.nom : undefined;
  const manquants: { bx: number; by: number }[] = [];
  for (let by = visibles.by0; by <= visibles.by1; by++) for (let bx = visibles.bx0; bx <= visibles.bx1; bx++) {
    if (!donnees.blocs.has(cleBloc(bx, by))) manquants.push({ bx, by });
  }
  const blocPoly = ({ bx, by }: { bx: number; by: number }) => [[0, 0], [1, 0], [1, 1], [0, 1]]
    .map(([a, b]) => px(COTE_BLOC * (bx + a! ) - 0.5, COTE_BLOC * (by + b!) - 0.5)).map((p) => `${p.x},${p.y}`).join(' ');
  const l = RACINE_3 * vue.s;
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
  const cielVide = !premier && !echec && systemes.length === 0 && etoiles.length === 0;
  const grille = cielVide ? null : boiteGrille(boiteZoneConnue(systemes, [...donnees.zones.values()], etoiles.map(([q, r]) => ({ q, r }))));
  const coinG = grille && { a: { x: (grille.x0 - vue.vx) * vue.s + taille.w / 2, y: (grille.y0 - vue.vy) * vue.s + taille.h / 2 }, b: { x: (grille.x1 - vue.vx) * vue.s + taille.w / 2, y: (grille.y1 - vue.vy) * vue.s + taille.h / 2 } };
  // Names: the defined systems first, a drawn star as « Étoile q, r », a name giving way when its box meets a kept one.
  const candidats: CandidatNom[] = [];
  for (const s of systemes) {
    const p = px(s.q, s.r);
    if (p.x < -60 || p.y < -60 || p.x > taille.w + 60 || p.y > taille.h + 60) continue;
    candidats.push({ cle: `s:${s.cle}`, x: p.x, y: p.y + rayonEtoile(s.taille) + 3, texte: abreger(s.nom), priorite: 0, taille: s.taille });
  }
  for (const [q, r, t] of etoiles) {
    const p = px(q, r);
    if (p.x < -60 || p.y < -60 || p.x > taille.w + 60 || p.y > taille.h + 60) continue;
    candidats.push({ cle: `g:${q},${r}`, x: p.x, y: p.y + rayonEtoile(t) + 3, texte: `Étoile ${q}, ${r}`, priorite: 1, taille: t });
  }
  const noms = nomsVisibles(candidats, { s: vue.s });
  // Zones drawn (the chosen one stays), and the name of each at its anchor: kept only when its rectangle lies inside the zone.
  const cleChoisie = selection?.k === 'zone' ? selection.cle : null;
  const cleesAffichees = new Set(zonesAffichees(zonesLues, choixZones, cleChoisie));
  const affichees = zonesLues.filter((z) => cleesAffichees.has(cleDeZone(z)));
  const formeDe = (z: ZoneCarte): FormeZone => z.plages
    ? { plages: z.plages, plan: { x0: decal.x, y0: decal.y, rayon: vue.s } }
    : { contour: z.contour.map(([q, r]) => { const p = px(q, r); return [p.x, p.y] as const; }) };
  const corpsNoms: CorpsEtiquette[] = [];
  const nomsZones = new Map<string, { x: number; y: number; texte: string }>();
  {
    const ancres = affichees.flatMap((z) => { const a = ancreDeZone(formeDe(z)); return a ? [{ z, a }] : []; });
    for (const { z, a } of ancres) corpsNoms.push({ cle: `z:${z.id}`, genre: 'zone', nom: `${z.nom}${z.secret ? ' · Secret' : ''}`, x: a.x, y: a.y, rayon: 0 });
    for (const x of systemes) { const p = px(x.q, x.r); corpsNoms.push({ cle: `s:${x.cle}`, genre: 'etoile', nom: '', x: p.x, y: p.y, rayon: rayonEtoile(x.taille) + 3 }); }
    const placees = placerEtiquettes(corpsNoms, { largeur: taille.w, hauteur: taille.h }, (t) => ({ largeur: [...t].length * 7, hauteur: 14 }));
    for (const { z } of ancres) {
      const e = placees.find((x) => x.cle === `z:${z.id}`);
      if (e?.visible && rectDansZone(e, formeDe(z))) nomsZones.set(cleDeZone(z), { x: e.x + e.largeur / 2, y: e.y + e.hauteur / 2, texte: e.texte });
    }
  }
  const ligne = chemin.map((c) => px(c.q, c.r)).map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div
      className={`gx-carte conteneur-carte${mode ? ' en-geste' : ''}`}
      ref={cadre}
      style={plein.etat === 'page' && hauteur !== undefined ? { height: hauteur } : undefined}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && surEchap && !document.querySelector('[role="dialog"], [role="alertdialog"]') && surEchap()) e.preventDefault();
      }}
      onPointerDownCapture={() => { cadrageAuto.current = false; gesteLecteur.current = true; }} onKeyDownCapture={() => { cadrageAuto.current = false; gesteLecteur.current = true; }}>
      {pret && <FondGalaxie cle={`galaxie-${galaxie.id}`} vx={vue.vx} vy={vue.vy} s={vue.s} w={taille.w} h={taille.h} zones={zonesLues} />}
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
          <pattern id="gx-grille" patternUnits="userSpaceOnUse" width={l} height={3 * vue.s} patternTransform={`translate(${decal.x} ${decal.y})`}>
            {[[0, 0], [l, 0], [0, 3 * vue.s], [l, 3 * vue.s], [l / 2, 1.5 * vue.s]].map(([cx, cy]) => <path key={`${cx}-${cy}`} d={hexPath(cx!, cy!)} className="gx-grille" />)}
          </pattern>
          <pattern id="gx-hachure" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" className="gx-hachure" />
          </pattern>
        </defs>
        {coinG && <rect x={coinG.a.x} y={coinG.a.y} width={coinG.b.x - coinG.a.x} height={coinG.b.y - coinG.a.y} fill="url(#gx-grille)" className="gx-zone-connue" />}
        {manquants.map((m) => <polygon key={cleBloc(m.bx, m.by)} points={blocPoly(m)} fill="url(#gx-hachure)" className="gx-manquant" />)}
        {affichees.map((z) => {
          const st = styleDeZone(ANCIENNES[z.couleur] ?? z.couleur);
          const cle = cleDeZone(z);
          const choisie = z.cle !== undefined && selection?.k === 'zone' && selection.cle === z.cle;
          const nom = nomsZones.get(cle);
          const cible = z.cle !== undefined && !mode;
          const choisir = (e: React.MouseEvent) => { e.stopPropagation(); if (!geste.current.bouge) onSelection({ k: 'zone', cle: z.cle! }); };
          const etiquette = nom && (
            <text className={cible ? 'gx-zone-nom cible' : 'gx-zone-nom'} x={nom.x} y={nom.y} textAnchor="middle" dominantBaseline="central"
              onClick={cible ? choisir : undefined}>{nom.texte}</text>
          );
          const style = { '--zf': st.fond, '--zs': st.contour } as React.CSSProperties;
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
        {avecRoutes && [...donnees.routes.values()].filter((r) => selection?.k !== 'systeme' || r.depuis.cle === selection.cle || r.vers.cle === selection.cle).map((r) => {
          const a = px(r.depuis.q, r.depuis.r);
          const b = px(r.vers.q, r.vers.r);
          const prive = r.publique === false;
          const famille = typeDeRoute(r.type_lien);
          const trait = traitDeRoute(famille, r.publique);
          return (
            <g key={r.id} data-famille={famille} style={{ '--rc': trait.couleur, '--rw': trait.epaisseur === 'fine' ? 1 : 2 } as React.CSSProperties} className={`gx-route${prive ? ' privee' : ''}${selection?.k === 'route' && selection.id === r.id ? ' choisie' : ''}`}
              data-route={r.id}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeDasharray={trait.trait || undefined} />
              {r.publique !== undefined && !mode && (
                <line className="gx-route-touche" x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                  onClick={(e) => { e.stopPropagation(); if (!geste.current.bouge) onSelection({ k: 'route', id: r.id }); }} />
              )}
              {prive && <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 6} textAnchor="middle">{MARQUE_NON_PUBLIQUE.mot}</text>}
              {r.type_lien && vue.s >= SEUIL_ETIQUETTES && (() => {
                const court = abregerType(r.type_lien);
                const c = placerEtiquetteType(a, b, [...court].length * 7, 14);
                return (
                  <text className="gx-route-type" x={c.x} y={c.y} textAnchor="middle" dominantBaseline="central" style={mode ? { pointerEvents: 'none' } : undefined}
                    onClick={mode ? undefined : (e) => { e.stopPropagation(); if (!geste.current.bouge && r.publique !== undefined) onSelection({ k: 'route', id: r.id }); }}>
                    <title>{r.type_lien.replace(/\s+/g, ' ').trim()}</title>
                    {court}
                  </text>
                );
              })()}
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
        {etoiles.map(([q, r, t, lettre]) => {
          const p = px(q, r);
          if (p.x < -40 || p.y < -40 || p.x > taille.w + 40 || p.y > taille.h + 40) return null;
          const fond = couleurEtoile(null, lettre, classes);
          return (
            <g key={`${q},${r}`}>
              <circle className="gx-genere gx-disque" cx={p.x} cy={p.y} r={rayonEtoile(t)} style={fond ? { fill: fond } : undefined} data-genere={`${q},${r}`} data-classe={lettre} />
              {avecNoms && noms.has(`g:${q},${r}`) && <text className="gx-nom-genere" x={p.x} y={p.y + rayonEtoile(t) + 3 + 10} textAnchor="middle">{`Étoile ${q}, ${r}`}</text>}
            </g>
          );
        })}
        {systemes.map((s) => {
          const p = px(s.q, s.r);
          if (p.x < -60 || p.y < -60 || p.x > taille.w + 60 || p.y > taille.h + 60) return null;
          const choisi = selection?.k === 'systeme' && selection.cle === s.cle;
          const rr = rayon(s.taille);
          const lettre = s.classe ?? tirees.get(`${s.cle}|${s.taille}`);
          const fond = couleurEtoile(s.couleur, lettre, classes);
          return (
            <g
              key={s.cle}
              className={`gx-systeme${choisi ? ' choisi' : ''}${s.secret ? ' secret' : ''}`}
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
              {choisi && <circle className="gx-halo" cx={p.x} cy={p.y} r={rr + 5} />}
              {mode?.k === 'route' && mode.depart?.cle === s.cle && <circle className="gx-halo" cx={p.x} cy={p.y} r={rr + 5} />}
              {mesure?.cle === s.cle && <circle className="gx-depart" cx={p.x} cy={p.y} r={rr + 3} />}
              <circle className="gx-point" cx={p.x} cy={p.y} r={rr} style={fond ? { fill: fond } : undefined} data-classe={lettre} />
              {avecNoms && (noms.has(`s:${s.cle}`) || choisi) && <text x={p.x} y={p.y + rr + 3 + 10} textAnchor="middle">{abreger(s.nom)}</text>}
              {avecNoms && s.secret && (noms.has(`s:${s.cle}`) || choisi) && (
                <g className="gx-marque-mj" aria-hidden="true">
                  <rect x={p.x - 26} y={p.y + rr + 18} width={52} height={16} rx={8} />
                  <text x={p.x} y={p.y + rr + 30} textAnchor="middle">MJ seul</text>
                </g>
              )}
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
        hautGauche={perdue && plein.etat !== 'page' ? (
          <div className="cc-pile"><p className="gx-perdue echec" role="status">Connexion perdue.</p>{commandes}</div>
        ) : commandes}
        hautDroite={(
          <ColonneZoom
            zoom={vue.s}
            zoomMin={sMin + 1e-6}
            zoomMax={sMax}
            pleinEcran={plein.etat !== 'page'}
            sansZoom={(premier && !echec) || cielVide || (donnees.systemes.size === 1 && donnees.zones.size === 0)}
            sansPleinEcran={echec && plein.etat === 'page'}
            onZoomAvant={() => setVueUtilisateur((v) => ({ ...v, s: borne(v.s * 1.4) }))}
            onZoomArriere={() => setVueUtilisateur((v) => ({ ...v, s: borne(v.s / 1.4) }))}
            onRecentrer={() => setVue(cadrage())}
            onPleinEcran={() => plein.basculer(cadre.current ?? undefined)}
          />
        )}
        basGauche={(
          <div className={`gx-bas-gauche${barreVoyage ? ' en-voyage' : ''}`}>
          <div className="gx-legende-zone">
            <Bouton className="gx-legende-bouton" aria-expanded={legende} onClick={() => setLegende((o) => !o)}>Légende</Bouton>
            <ul className={`gx-legende${legende ? ' ouverte' : ''}`} aria-label="Légende">
              <li><span className="gx-p systeme" />Système</li>
              <li><span className="gx-p choisi" />Sélectionné</li>
              <li><span className="gx-p depart" />Départ / arrivée</li>
              {LEGENDE_ROUTES.map(([f, texte]) => <li key={f}><Trait famille={f} />{texte}</li>)}
              {galaxie.niveau === 'mj' && <li><Trait famille="public" marque />MJ seul</li>}
              <li><span className="gx-p zone" />Zone</li>
              {[...classes].map(([lettre, c]) => <li key={lettre}><span className="gx-p" style={{ background: c }} />Étoile {lettre}</li>)}
            </ul>
          </div>
          <LigneEtatCarte survol={caseSurvol ? texteSurvolCase(caseSurvol.q, caseSurvol.r, nomSurCase) : null} />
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

const LEGENDE_ROUTES: readonly [FamilleRoute, string][] = [['public', 'Route · type public'], ['private', 'Route · type privé'], ['pirate', 'Route · type pirate'], ['autre', 'Route · autre type']];

/** A 24 px legend segment that reproduces the stroke of a family (or the mark of a GM-only route) exactly. */
function Trait({ famille, marque }: { famille: FamilleRoute; marque?: boolean }) {
  const t = STYLE_ROUTE[famille];
  const dash = marque ? MARQUE_NON_PUBLIQUE.trait : t.trait;
  return (
    <svg className="gx-trait" width="24" height="8" aria-hidden="true">
      <line x1="0" y1="4" x2="24" y2="4" style={{ stroke: marque ? 'var(--mj)' : t.couleur, strokeWidth: t.epaisseur === 'fine' && !marque ? 1 : 2 }} strokeDasharray={dash || undefined} />
    </svg>
  );
}
