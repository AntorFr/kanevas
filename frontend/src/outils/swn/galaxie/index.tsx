import { Eye, EyeOff, FileText, KeyRound, MapPin, Spline, Shapes, SlidersHorizontal, MapPinPlus, Pencil, PenLine, Route as IconeRoute, Settings2, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { ErreurApi, appeler, lire, useConnexionPerdue } from '../../../api';
import { useTitreAriane } from '../../../cadre-contexte';
import { Bouton, Menu, PageIntrouvable, PanneauLateral, Pastille, type EntreeMenu } from '../../../ui';
import type { PropsOutil } from '../../types';
import { CarteHex, type ObjetsCarte } from './Carte';
import { DialogueDocument, DialogueGraine, DialogueRenommer, DialogueSuppression } from './Dialogues';
import { FormRoute, FormSysteme, FormZone, brouillonSystemeVide, brouillonZoneVide, type BrouillonSysteme, type BrouillonZone } from './Formulaires';
import { PanneauRoute, PanneauZone, RetraitSysteme } from './PanneauxEcriture';
import Reglages from './Reglages';
import Systeme from './Systeme';
import { PanneauSystemeVue, Recherche, Trajet, type EtatPanneau } from './Panneaux';
import { ANCIENNES, CONFLIT, couleurServeur } from './ecriture';
import { OutilsConsulter, PileCommandes, ModesDeLaCarte, commandeVoyage } from './CommandesModes';
import { BandeauSurface, CommandesSurface } from '../../../cadre/surface';
import { vueInitiale as rectDeLEntree } from '../../../cadre/etat-de-vue';
import { etatDeLEntree, oublierVueDeLEntree, useEtatDeVue } from '../../../cadre/retour';
import { clesDeSelectionGalaxie, selectionGalaxieDesCles } from './etat-vue-cartes';
import { modeCadre } from './mode';
import { useMode } from './useMode';
import { teinteZone } from './ciel-galaxie';
import { cleDeZone, lireExceptionsZones, type ChoixZones } from './zones-affichage';
import type { Geste, PanneauSysteme, Reference, Resultat, Selection, SystemeCarte, Touche, VueGalaxie, VueTrajet } from './types';
import { ecrireVueRetour, effacerVueRetour, lireVueRetour, stockageSession } from './vue-retour';
import './galaxie.css';


type Formulaire =
  | { k: 'systeme'; mode: 'nouveau' | 'promouvoir' | 'modifier'; q: number; r: number; brouillon: BrouillonSysteme; cle?: string; version?: number; nbRoutes: number; n: number }
  | { k: 'route'; depart: SystemeCarte; arrivee: SystemeCarte }
  | { k: 'zone'; points: [number, number][] };
type Dialogue = 'renommer' | 'graine' | 'supprimer' | 'document' | 'retirer';

const POINTS_MAX = 64;

/** True below 760 px, where the controls fold into « Modifier la carte ▾ ». */
function useEtroit(): boolean {
  const lire = () => typeof window !== 'undefined' && window.matchMedia?.('(max-width: 759px)').matches === true;
  const [etroit, setEtroit] = useState(lire);
  useEffect(() => {
    const m = window.matchMedia?.('(max-width: 759px)');
    if (!m) return;
    const f = () => setEtroit(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return etroit;
}

/** E-21: reading (P-18 steps 1–3) and, for the GM outside Player mode, writing (steps 4–5). */
export default function Galaxie(props: PropsOutil) {
  // The address of a system's inside carries its own read (`verifier`): that screen is E-23, not the map.
  if (props.prealable !== null && typeof props.prealable === 'object' && 'astres' in props.prealable) return <Systeme {...props} />;
  // The settings screen (E-24): its `verifier` read the settings, which carry `densite_defaut`.
  if (props.prealable !== null && typeof props.prealable === 'object' && 'densite_defaut' in props.prealable) return <Reglages {...props} />;
  return <CarteGalaxie {...props} />;
}

function CarteGalaxie({ universId, cible, prealable, suffixeMode }: PropsOutil) {
  const [galaxie, setGalaxie] = useState(prealable as VueGalaxie);
  // Player mode toggled: the tool screen reads again and hands the new read in without remounting, so the zoom and the place stay (CG-29).
  const premierePrealable = useRef(prealable);
  useEffect(() => {
    if (premierePrealable.current === prealable) return;
    premierePrealable.current = prealable;
    setGalaxie(prealable as VueGalaxie);
    setRev((n) => n + 1);
    setEssai((n) => n + 1);
  }, [prealable]);
  const suffixe = suffixeMode ?? '';
  const baseNue = `/api/univers/${universId}/outils/swn/galaxie/galaxies/${galaxie.id}`;
  const base = baseNue;
  const perdue = useConnexionPerdue();
  const navigate = useNavigate();
  const etroit = useEtroit();
  const [params, setParams] = useSearchParams();
  const lien = params.get('systeme');
  // The mode and the display choices (AD-modes-1): the address `?mode=`, remembered by the browser. « Routes » is view state, never remembered.
  const modeCarte = useMode(galaxie.niveau === 'mj' ? 'mj' : 'joueur', suffixe !== '');
  const [routes, setRoutes] = useState(true);
  // The reference's « grille » and « non définis » (view state, as « Routes »), and its « Vue large » (a request to the map).
  const [grille, setGrille] = useState(true);
  const [generes, setGeneres] = useState(true);
  const [large, setLarge] = useState(0);
  // The boxes of the zones' menu ticked or unticked by hand, remembered by the browser for this galaxy (as the reference's
  // `store.set('zones')`); « Tout », « Rien », « Par défaut » set the three choices back and clear them.
  const cleExceptions = `kanevas.carte.zones.${galaxie.id}`;
  const [exceptionsZones, setExceptionsEtat] = useState<Record<string, boolean>>(() => { try { return lireExceptionsZones(localStorage.getItem(cleExceptions)); } catch { return {}; } });
  const setExceptions = (e: Record<string, boolean>) => { setExceptionsEtat(e); try { localStorage.setItem(cleExceptions, JSON.stringify(e)); } catch { /* private mode: the choice stays for the page */ } };
  // The view left when a system was entered (read once here, erased by the first effect; AD-apercus-1), else the system left
  // as the system screen names it, which the galaxy then selects and centres.
  const { state: etatAdresse, key: cleEntree } = useLocation();
  // The state the frame kept on this entry (« Retour à la galaxie ») comes before that memory and before `?systeme=` (AD-cartes-rendu-6).
  const [duCadre] = useState(() => {
    const rect = rectDeLEntree();
    return { rect, present: rect !== null || etatDeLEntree(etatAdresse, cleEntree) !== null };
  });
  const [retour] = useState(() => (duCadre.present ? null : lireVueRetour(stockageSession(), galaxie.id, Date.now())));
  const [quitteHex] = useState(() => {
    const h = (etatAdresse as { quitte?: { q?: unknown; r?: unknown } } | null)?.quitte;
    return !duCadre.present && retour === null && typeof h?.q === 'number' && typeof h.r === 'number' ? { q: h.q, r: h.r } : null;
  });
  const [quitte, setQuitte] = useState<Reference | null>(retour?.quitte ?? null);
  const vueCourante = useRef<{ q: number; r: number; zoom: number } | null>(null);
  useEffect(() => { effacerVueRetour(stockageSession(), galaxie.id); }, [galaxie.id]);
  const [selection, setSelection] = useState<Selection | null>(
    retour ? retour.selection : quitteHex ? { k: 'genere', q: quitteHex.q, r: quitteHex.r } : lien ? { k: 'systeme', cle: lien } : null);
  const [panneau, setPanneau] = useState<EtatPanneau>({ k: 'chargement' });
  const [essai, setEssai] = useState(0);
  const [centrer, setCentrer] = useState<{ q: number; r: number; n: number } | null>(quitteHex ? { ...quitteHex, n: 1 } : null);
  const [depart, setDepart] = useState<Resultat | null>(null);
  const [arrivee, setArrivee] = useState<Resultat | null>(null);
  const [resultat, setResultat] = useState<VueTrajet | null>(null);
  const [introuvable, setIntrouvable] = useState(false);
  const [vide, setVide] = useState(false);
  const [rev, setRev] = useState(0);
  const [objets, setObjets] = useState<ObjetsCarte>({ systemes: new Map(), routes: new Map(), zones: new Map() });
  const [geste, setGeste] = useState<Geste | null>(null);
  const [avis, setAvis] = useState<string>();
  const [formulaire, setFormulaire] = useState<Formulaire | null>(null);
  const [brouillonZone, setBrouillonZone] = useState<BrouillonZone>(brouillonZoneVide);
  const [dialogue, setDialogue] = useState<Dialogue | null>(null);
  const [echecVisible, setEchecVisible] = useState<string | null>(null);
  const panneauRef = useRef<HTMLDivElement>(null);
  // A selection restored by the frame that is no longer readable is dropped in silence, like any selection once the map is on screen.
  const premiereLecture = useRef(!duCadre.present);
  const mj = galaxie.niveau === 'mj';
  const voyage = modeCarte.mode === 'voyage';
  // The writes of E-21 exist only in « Créer / modifier » (AD-modes-4), besides the GM's right: two conditions, neither replaces the other.
  const ecrit = mj && modeCarte.mode === 'edition';

  // Leaving « Créer / modifier » abandons the gesture in progress (place, route, zone, move) and closes the writing form, without writing.
  useEffect(() => {
    if (modeCarte.mode === 'edition') return;
    setGeste(null); setAvis(undefined); setFormulaire(null); setDialogue(null);
    setSelection((x) => (x?.k === 'route' || x?.k === 'zone' ? null : x));
  }, [modeCarte.mode]);

  // Leaving « Voyage » clears the journey, its path and its marks (AD-modes-3).
  useEffect(() => {
    if (voyage) { setSelection((x) => (x?.k === 'systeme' || x?.k === 'genere' ? null : x)); return; }
    setDepart(null); setArrivee(null); setResultat(null);
  }, [voyage]);

  useTitreAriane(galaxie.titre, 'Cartes');

  // The panel of a defined system; the first one comes from the address (`?systeme=`).
  const cleSysteme = selection?.k === 'systeme' ? selection.cle : null;
  useEffect(() => {
    if (cleSysteme === null) return;
    let actif = true;
    setPanneau({ k: 'chargement' });
    lire<PanneauSysteme>(`${base}/systemes/${encodeURIComponent(cleSysteme)}${suffixe}`).then(
      (s) => {
        if (!actif) return;
        setPanneau({ k: 'ok', s });
        if (premiereLecture.current && lien && !retour && !quitteHex) setCentrer({ q: s.q, r: s.r, n: 1 });
        premiereLecture.current = false;
      },
      (e: unknown) => {
        if (!actif) return;
        if (e instanceof ErreurApi && e.statut === 404) {
          // A GM in Player mode (or once the map is on screen) who selected what a player cannot read only
          // drops the selection; the page stays. A plain deep link to an unknown system is still « not found ».
          if (premiereLecture.current && suffixe === '') return setIntrouvable(true);
          setSelection(null);
          return;
        }
        setPanneau({ k: 'erreur' });
      },
    );
    return () => { actif = false; };
  }, [cleSysteme, base, suffixe, essai]);

  // The address always holds a link to read (G-7).
  useEffect(() => {
    const voulu = cleSysteme;
    if ((params.get('systeme') ?? null) === voulu) return;
    // The address itself, not the router's copy: the mode was written by `history.replaceState`.
    const p = new URLSearchParams(window.location.search);
    if (voulu === null) p.delete('systeme'); else p.set('systeme', voulu);
    setParams(p, { replace: true });
  }, [cleSysteme]); // eslint-disable-line react-hooks/exhaustive-deps

  const choisir = useCallback((s: Selection | null) => {
    setSelection(s);
    setGeste((g) => (g?.k === 'placer' && s ? null : g));
    if (s && window.matchMedia?.('(max-width: 759px)').matches) {
      setTimeout(() => panneauRef.current?.scrollIntoView({ block: 'nearest' }), 0);
    }
  }, []);

  /** In « Voyage », a click on a system of the map sets the departure, then the arrival (then replaces the arrival). */
  const choisirCarte = useCallback((s: Selection | null) => {
    // In « Voyage » a system is an end, not a selection: its panel would cover the travel bar.
    if (!voyage || s?.k !== 'systeme') { choisir(s); return; }
    const sys = objets.systemes.get(s.cle);
    if (!sys) return;
    const r: Resultat = { cle: sys.cle, nom: sys.nom, q: sys.q, r: sys.r };
    setResultat(null);
    if (depart === null) setDepart(r);
    else setArrivee(r);
  }, [choisir, voyage, objets, depart]);

  // A drawn hexagon the GM has just anchored (hidden) is now a defined system: the panel follows it.
  useEffect(() => {
    if (selection?.k !== 'genere') return;
    for (const s of objets.systemes.values()) {
      if (s.q === selection.q && s.r === selection.r) { setSelection({ k: 'systeme', cle: s.cle, secret: s.secret }); return; }
    }
  }, [objets, selection]);

  // No record: the system left, once the map knows it, is the reference of the distances.
  useEffect(() => {
    if (quitte !== null || quitteHex === null) return;
    for (const s of objets.systemes.values()) if (s.q === quitteHex.q && s.r === quitteHex.r) { setQuitte({ cle: s.cle, nom: s.nom, q: s.q, r: s.r }); return; }
  }, [objets, quitte, quitteHex]);

  /** Notes the view before a system is entered, for « Galaxie » to bring back. */
  const memoriser = useCallback((q: number, r: number) => {
    const v = vueCourante.current;
    if (!v) return;
    let ici: Reference = { cle: '', nom: `Hexagone ${q}, ${r}`, q, r };
    for (const s of objets.systemes.values()) if (s.q === q && s.r === r) { ici = { cle: s.cle, nom: s.nom, q, r }; break; }
    const sel = selection?.k === 'systeme' || selection?.k === 'genere' ? selection : null;
    ecrireVueRetour(stockageSession(), galaxie.id, { q: v.q, r: v.r, zoom: v.zoom, selection: sel, quitte: ici }, Date.now());
    oublierVueDeLEntree();
  }, [objets, selection, galaxie.id]);

  const surIntrouvable = useCallback(() => setIntrouvable(true), []);

  // ---- Writing: every success reads the map and the galaxy again.
  const relireGalaxie = useCallback(async () => {
    try { setGalaxie(await lire<VueGalaxie>(`${base}${suffixe}`)); } catch (e) {
      if (e instanceof ErreurApi && e.statut === 404) setIntrouvable(true);
    }
  }, [base, suffixe]);
  const rafraichir = useCallback(() => {
    setRev((n) => n + 1);
    setEssai((n) => n + 1);
    void relireGalaxie();
  }, [relireGalaxie]);

  const abandonner = useCallback(() => {
    setGeste(null);
    setAvis(undefined);
    setFormulaire(null);
  }, []);

  useEffect(() => {
    if (!geste) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[role="dialog"], [role="alertdialog"]')) abandonner();
    };
    document.addEventListener('keydown', touche);
    return () => document.removeEventListener('keydown', touche);
  }, [geste, abandonner]);

  function commencer(g: Geste) {
    setFormulaire(null);
    setAvis(undefined);
    setGeste(g);
    if (g.k === 'zone') setBrouillonZone(brouillonZoneVide());
  }

  function toucher(t: Touche) {
    if (!geste) return;
    setAvis(undefined);
    if (geste.k === 'placer' && t.k === 'hex') {
      setGeste(null);
      return setFormulaire({ k: 'systeme', mode: t.genere ? 'promouvoir' : 'nouveau', q: t.q, r: t.r, brouillon: brouillonSystemeVide(), nbRoutes: 0, n: 0 });
    }
    if (geste.k === 'route' && t.k === 'systeme') {
      if (!geste.depart) return setGeste({ k: 'route', depart: t.systeme });
      if (geste.depart.cle === t.systeme.cle) return setAvis('Choisissez deux systèmes différents.');
      setFormulaire({ k: 'route', depart: geste.depart, arrivee: t.systeme });
      return setGeste(null);
    }
    if (geste.k === 'zone' && t.k === 'hex') {
      if (geste.points.length >= POINTS_MAX) return setAvis('Un contour compte 64 points au plus.');
      const dernier = geste.points[geste.points.length - 1];
      if (dernier && dernier[0] === t.q && dernier[1] === t.r) return;
      return setGeste({ k: 'zone', points: [...geste.points, [t.q, t.r]] });
    }
    if (geste.k === 'deplacer' && t.k === 'hex') {
      setGeste(null);
      setFormulaire((f) => (f && f.k === 'systeme' ? { ...f, q: t.q, r: t.r } : f));
    }
  }

  const modifier = useCallback((s: PanneauSysteme, cle: string) => {
    setGeste(null);
    setFormulaire({
      k: 'systeme', mode: 'modifier', q: s.q, r: s.r, cle, version: s.version, nbRoutes: s.routes.length,
      brouillon: { nom: s.nom, taille: s.taille, classe: s.classe ?? '', couleur: s.couleur ?? '', notes: s.notes, secret: s.secret === true },
      n: Date.now(),
    });
  }, []);

  /** « Recharger » on a system: the fields are replaced by the stored ones. */
  async function rechargerSysteme(cle: string) {
    try {
      const s = await lire<PanneauSysteme>(`${base}/systemes/${encodeURIComponent(cle)}`);
      modifier(s, cle);
      rafraichir();
    } catch (e) {
      if (e instanceof ErreurApi && e.statut === 404) setIntrouvable(true);
    }
  }

  async function basculerVisible() {
    setEchecVisible(null);
    try {
      await appeler('PATCH', base, { visible: !galaxie.visible, version: galaxie.version });
      await relireGalaxie();
    } catch (e) {
      if (e instanceof ErreurApi && e.statut === 404) return setIntrouvable(true);
      if (e instanceof ErreurApi && e.code === 'donnee_modifiee') return setEchecVisible(CONFLIT.galaxie!);
      if (e instanceof ErreurApi && e.statut === 0) return;
      setEchecVisible('L’enregistrement a échoué. Réessayez.');
    }
  }

  const mesure: Reference | null = depart ?? quitte ?? galaxie.reference;
  const chemin = useMemo(() => (resultat?.trouve ? resultat.etapes : []), [resultat]);

  // « Retour à la galaxie » (AD-cartes-rendu-6): keys only. Declared after the effects that clear a selection by mode, so it wins at mount.
  const [aRetrouver, setARetrouver] = useState<{ q: number; r: number } | null>(null);
  useEtatDeVue(
    'la galaxie',
    () => ({ selection: clesDeSelectionGalaxie(selection), panneau: { ouvert: selection !== null }, ...(suffixe !== '' ? { modeJoueur: true } : {}) }),
    (e) => {
      if (!e.selection) return;
      const s = selectionGalaxieDesCles(e.selection);
      setSelection(s);
      if (s?.k === 'genere') setARetrouver({ q: s.q, r: s.r });
    },
  );
  const surRetrouve = useCallback((tiree: { lettre: string | null } | null) => {
    setARetrouver(null);
    setSelection((x) => (x?.k !== 'genere' || x.q !== aRetrouver?.q || x.r !== aRetrouver.r ? x : tiree ? { ...x, lettre: tiree.lettre } : null));
  }, [aRetrouver]);

  if (introuvable) return <PageIntrouvable />;

  const entrees: EntreeMenu[] = [
    { libelle: 'Placer un système', icone: MapPinPlus, onChoisir: () => commencer({ k: 'placer' }) },
    { libelle: 'Tracer une route', icone: IconeRoute, onChoisir: () => commencer({ k: 'route', depart: null }) },
    { libelle: 'Dessiner une zone', icone: PenLine, onChoisir: () => commencer({ k: 'zone', points: [] }) },
  ];
  function galaxieEntrees(): EntreeMenu[] {
    return [
      { libelle: 'Renommer', icone: Pencil, impossible: perdue, onChoisir: () => setDialogue('renommer') },
      { libelle: galaxie.visible ? 'Cacher aux joueurs' : 'Rendre visible', icone: galaxie.visible ? EyeOff : Eye, impossible: perdue, onChoisir: () => void basculerVisible() },
      { libelle: 'Document MJ…', icone: FileText, impossible: perdue, onChoisir: () => setDialogue('document') },
      { libelle: 'Graine…', icone: KeyRound, impossible: perdue, onChoisir: () => setDialogue('graine') },
      { libelle: 'Réglages du générateur…', icone: SlidersHorizontal, impossible: perdue, onChoisir: () => navigate(`/univers/${universId}/outils/swn/galaxie/${galaxie.id}/reglages`) },
      { separateur: true },
      { libelle: 'Supprimer la galaxie…', icone: Trash2, danger: true, impossible: perdue, onChoisir: () => setDialogue('supprimer') },
    ];
  }

  const systemeSel = selection?.k === 'systeme' && panneau.k === 'ok' ? panneau.s : null;
  const routeSel = selection?.k === 'route' ? objets.routes.get(selection.id) : undefined;
  const zoneSel = selection?.k === 'zone' ? [...objets.zones.values()].find((z) => z.cle === selection.cle) : undefined;
  const surFini = () => { setFormulaire(null); rafraichir(); };

  // The one panel over the map: a writing form first, else what is selected (AD-pleinecran-2).
  const contenuPanneau = (() => {
    if (ecrit && formulaire) {
      if (formulaire.k === 'systeme') return { nom: 'Système', libelle: 'Système', icone: MapPin };
      if (formulaire.k === 'route') return { nom: 'Nouvelle route', libelle: 'Route', icone: IconeRoute };
      return { nom: 'Nouvelle zone', libelle: 'Zone', icone: Shapes };
    }
    if (selection && (selection.k === 'systeme' || selection.k === 'genere')) return { nom: 'Système', libelle: 'Système', icone: MapPin };
    if (ecrit && routeSel && selection?.k === 'route') return { nom: 'Route', libelle: 'Route', icone: Spline };
    if (ecrit && zoneSel && selection?.k === 'zone') return { nom: 'Zone', libelle: 'Zone', icone: Shapes };
    return null;
  })();
  const fermerPanneau = () => { if (ecrit && formulaire) abandonner(); else setSelection(null); };
  /** Escape reaching the map (full screen included): the panel, a form or a gesture goes first; the page stays as it is. */
  const surEchap = () => {
    if (contenuPanneau) { fermerPanneau(); return true; }
    return geste !== null;
  };

  return (
    <div className="gx">
      <ModesDeLaCarte modes={modeCarte.modes} mode={modeCarte.mode} onChoisir={modeCarte.choisirMode} />
      <CommandesSurface
        principales={modeCadre(modeCarte.mode) === 'explorer' ? [commandeVoyage(modeCarte.mode, modeCarte.choisirMode)] : undefined}
        secondaires={ecrit ? galaxieEntrees() : undefined}
      />
      <BandeauSurface>
        {mj && galaxie.visible === false && <p className="gx-marque"><Pastille sens="mj">MJ seul</Pastille></p>}
        {echecVisible && (
          <p className="echec" role="alert">{echecVisible}{' '}
            {echecVisible === CONFLIT.galaxie && <Bouton petit onClick={() => { setEchecVisible(null); void relireGalaxie(); }}>Recharger</Bouton>}
          </p>
        )}
      {ecrit && geste && (
        <div className="gx-geste" role="status">
          <p>
            {geste.k === 'placer' && 'Touchez un hexagone.'}
            {geste.k === 'route' && (geste.depart ? `Départ : ${geste.depart.nom}. Touchez le système d’arrivée.` : 'Touchez le système de départ, puis celui d’arrivée.')}
            {geste.k === 'zone' && 'Touchez les sommets du contour, puis « Terminer ».'}
            {geste.k === 'deplacer' && 'Touchez le nouvel hexagone.'}
            {avis && <> <span className="echec">{avis}</span></>}
            {geste.k === 'zone' && geste.points.length > 0 && geste.points.length < 3 && <> Un contour compte au moins 3 points.</>}
          </p>
          {geste.k === 'zone' && (
            <>
              <Bouton disabled={geste.points.length === 0} onClick={() => setGeste({ k: 'zone', points: geste.points.slice(0, -1) })}>Annuler le dernier point</Bouton>
              <Bouton variante="principal" disabled={geste.points.length < 3} onClick={() => { setFormulaire({ k: 'zone', points: geste.points }); setGeste(null); }}>Terminer</Bouton>
            </>
          )}
          <Bouton onClick={() => { if (geste.k === 'deplacer') { setGeste(null); setAvis(undefined); } else abandonner(); }}>Annuler</Bouton>
        </div>
      )}
      {vide && <p className="gx-note" role="status">{mj ? 'Aucun système défini. Placez-en un ou promouvez un système généré.' : 'Rien à voir sur cette carte pour l’instant.'}</p>}
      </BandeauSurface>
      <div className="gx-corps">
        <CarteHex
          base={base} suffixe={suffixe} galaxie={galaxie} selection={selection} onSelection={choisirCarte} mesure={mesure}
          extremites={voyage ? { depart, arrivee } : undefined}
          barreVoyage={voyage ? (
            <Trajet
              base={base} suffixe={suffixe} mj={mj} porteeSaut={galaxie.porteeSaut} depart={depart} arrivee={arrivee}
              onDepart={(r) => { setDepart(r); setResultat(null); }} onArrivee={(r) => { setArrivee(r); setResultat(null); }}
              resultat={resultat} onResultat={setResultat}
            />
          ) : undefined}
          onEntrer={(q, r) => { memoriser(q, r); navigate(`/univers/${universId}/outils/swn/galaxie/${galaxie.id}/interieur/${q}/${r}`); }}
          vueInitiale={retour} rectInitial={duCadre.rect} aRetrouver={aRetrouver} onRetrouve={surRetrouve} vueCourante={vueCourante}
          chemin={voyage ? chemin : []} centrer={centrer} onIntrouvable={surIntrouvable} onVide={setVide}
          rev={rev} zones={modeCarte.zones} noms={modeCarte.noms} routes={routes} grille={grille} generes={generes} large={large} exceptionsZones={exceptionsZones}
          commandes={(
            <PileCommandes mode={modeCarte.mode}
              edition={ecrit ? (etroit ? (
                <Menu etiquette="Modifier la carte" classe="gx-menu" aligne="debut" desactive={perdue} icone={Settings2}
                  declencheur={<>Modifier la carte ▾</>} entrees={entrees} />
              ) : (
                <>
                  <Bouton variante="mj" icone={MapPinPlus} ecrit onClick={() => commencer({ k: 'placer' })}>Placer un système</Bouton>
                  <Bouton variante="mj" icone={IconeRoute} ecrit onClick={() => commencer({ k: 'route', depart: null })}>Tracer une route</Bouton>
                  <Bouton variante="mj" icone={PenLine} ecrit onClick={() => commencer({ k: 'zone', points: [] })}>Dessiner une zone</Bouton>
                </>
              )) : undefined}
              outils={(
                <OutilsConsulter
                  recherche={<Recherche base={base} suffixe={suffixe} onChoisir={(r) => { setCentrer({ q: r.q, r: r.r, n: Date.now() }); choisir({ k: 'systeme', cle: r.cle }); }} />}
                  noms={{ valeur: modeCarte.noms, onChange: (v) => modeCarte.choisir({ noms: v }) }}
                  routes={{ valeur: routes, onChange: setRoutes }}
                  grille={{ valeur: grille, onChange: setGrille }}
                  generes={{ valeur: generes, onChange: setGeneres }}
                  vueLarge={() => setLarge((n) => n + 1)}
                  zones={{
                    valeur: modeCarte.zones, desactive: objets.zones.size === 0, exceptions: exceptionsZones,
                    onChange: (z: ChoixZones) => { setExceptions({}); modeCarte.choisir({ zones: z }); },
                    onZone: (cle, affichee) => setExceptions({ ...exceptionsZones, [cle]: affichee }),
                    liste: [...objets.zones.values()].map((z) => ({ cle: cleDeZone(z), nom: z.nom, couleur: teinteZone(ANCIENNES[z.couleur] ?? z.couleur).col, defaut: z.affichage_defaut !== false, secret: z.secret === true })),
                  }} />
              )} />
          )} geste={ecrit ? geste : null} onToucher={toucher} onObjets={setObjets}
          surEchap={surEchap}
        >
          {contenuPanneau && (
            <PanneauLateral ancre nom={contenuPanneau.nom} libelle={contenuPanneau.libelle} icone={contenuPanneau.icone} onFermer={fermerPanneau} echap={!dialogue}>
              <div ref={panneauRef}>
                {ecrit && formulaire?.k === 'systeme' && (
                  <FormSysteme
                    key={`${formulaire.mode}-${formulaire.cle ?? ''}-${formulaire.n}`} base={base} mode={formulaire.mode} q={formulaire.q} r={formulaire.r}
                    brouillon={formulaire.brouillon} version={formulaire.version} cle={formulaire.cle} nbRoutes={formulaire.nbRoutes}
                    onFini={(cle) => { surFini(); setCentrer({ q: formulaire.q, r: formulaire.r, n: Date.now() }); choisir({ k: 'systeme', cle }); }}
                    onAnnuler={abandonner}
                    onDeplacer={(b) => { setFormulaire({ ...formulaire, brouillon: b }); setGeste({ k: 'deplacer', cle: formulaire.cle ?? '' }); }}
                    onRecharger={() => void rechargerSysteme(formulaire.cle!)} onIntrouvable={surIntrouvable}
                  />
                )}
                {ecrit && formulaire?.k === 'route' && (
                  <FormRoute base={base} depart={formulaire.depart} arrivee={formulaire.arrivee} onFini={surFini} onAnnuler={abandonner} onIntrouvable={surIntrouvable} />
                )}
                {ecrit && formulaire?.k === 'zone' && (
                  <FormZone base={base} points={formulaire.points} brouillon={brouillonZone} onFini={surFini} onAnnuler={abandonner} onIntrouvable={surIntrouvable}
                    onCorriger={(b) => { setBrouillonZone(b); setGeste({ k: 'zone', points: formulaire.points }); setFormulaire(null); }} />
                )}
                {selection && (selection.k === 'systeme' || selection.k === 'genere') && (
                  <PanneauSystemeVue
                    selection={selection} etat={panneau} secret={selection.k === 'systeme' ? selection.secret : undefined} mesure={mesure}
                    onDepuis={(r) => { setDepart(r); setResultat(null); modeCarte.choisirMode('voyage'); }} onVers={(r) => { setArrivee(r); setResultat(null); modeCarte.choisirMode('voyage'); }}
                    onReessayer={() => setEssai((n) => n + 1)}
                    base={base} suffixe={suffixe} universId={universId} zones={[...objets.zones.values()]} systemes={[...objets.systemes.values()]}
                    onChoisir={(cle) => choisir({ k: 'systeme', cle })}
                    surEntrer={memoriser}
                    adresseInterieur={(q, r) => `/univers/${universId}/outils/swn/galaxie/${galaxie.id}/interieur/${q}/${r}`}
                    gestes={ecrit ? {
                      onModifier: () => systemeSel && selection.k === 'systeme' && modifier(systemeSel, selection.cle),
                      onRetirer: () => setDialogue('retirer'),
                      masque: {
                        universId, galaxieId: galaxie.id, versionGalaxie: galaxie.version, onFait: rafraichir,
                        onRecharger: () => { setEssai((n) => n + 1); rafraichir(); }, onIntrouvable: surIntrouvable,
                      },
                      onPromouvoir: (q, r) => setFormulaire({ k: 'systeme', mode: 'promouvoir', q, r, brouillon: brouillonSystemeVide(), nbRoutes: 0, n: Date.now() }),
                    } : undefined}
                  />
                )}
                {ecrit && routeSel && selection?.k === 'route' && (
                  <PanneauRoute base={base} route={routeSel} systemes={objets.systemes}
                    onFini={() => { setSelection(null); rafraichir(); }} onRecharger={rafraichir} onIntrouvable={surIntrouvable} />
                )}
                {ecrit && zoneSel && selection?.k === 'zone' && (
                  <PanneauZone base={base} zone={zoneSel}
                    onFini={() => { setSelection(null); rafraichir(); }} onRecharger={rafraichir} onIntrouvable={surIntrouvable} />
                )}
              </div>
            </PanneauLateral>
          )}
          {ecrit && dialogue && dialogue !== 'retirer' && (() => {
            const commun = {
              base, galaxie, onFermer: () => setDialogue(null), onChange: rafraichir, onIntrouvable: surIntrouvable, onRecharger: () => void relireGalaxie(),
            };
            if (dialogue === 'renommer') return <DialogueRenommer {...commun} />;
            if (dialogue === 'graine') return <DialogueGraine {...commun} />;
            if (dialogue === 'document') return <DialogueDocument {...commun} universId={universId} />;
            return <DialogueSuppression {...commun} onSupprimee={() => navigate(`/univers/${universId}/cartes`)} />;
          })()}
          {ecrit && dialogue === 'retirer' && systemeSel && selection?.k === 'systeme' && systemeSel.version !== undefined && (
            <RetraitSysteme base={base} systeme={{ cle: selection.cle, nom: systemeSel.nom }} nbRoutes={systemeSel.routes.length} version={systemeSel.version}
              onFini={() => { setDialogue(null); setSelection(null); rafraichir(); }} onFermer={() => setDialogue(null)}
              onRecharger={() => { setEssai((n) => n + 1); }} onIntrouvable={surIntrouvable} />
          )}
        </CarteHex>
      </div>
    </div>
  );
}
