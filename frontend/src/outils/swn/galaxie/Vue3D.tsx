// The 3D view of a planet or a moon (carte-allure): the core paints the body's maps in the page's worker, small first then
// sharp, and WebGL2 turns it under its star's light (`vue-3d-gl.ts`). A drag turns round it, the wheel or a pinch comes
// closer, the arrows and + − do the same from the keyboard; it turns slowly by itself until touched, never under reduced motion.
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { Alerte, Bouton, BoutonIcone } from '../../../ui';
import { versionRendu } from '../../../wasm/coeur';
import { enFond } from '../../../wasm/rendu-fond';
import { approcher, camera, distanceDepart, distanceInitiale, distanceMaxPlanete, graineCiel, lireCartes, COTE_LUNE_3D, LUNES_MAX, lunesDeScene, placerLunes, poseLune, tourner, type Lune3D, type Orbite } from './vue-3d';
import { emprunter } from './contexte-3d';
import type { Rendu3D } from './vue-3d-gl';

/** The sides of the maps: a small set to show at once, then the sharp one, then, on a large screen, a finer one once the camera
 *  comes close (`PRES`, in radii of the body). */
const COTE_APERCU_3D = 128;
const COTE_NET_3D = 512;
const COTE_FIN_3D = 1024;
const PRES = 2.2;
/** The side of the sky's cube: 1024, 512 on a small screen. */
const coteCiel = (petit: boolean) => (petit ? 512 : 1024);

type Etat = { k: 'retire' } | { k: 'chargement' } | { k: 'pret'; net: boolean } | { k: 'echec' } | { k: 'sans-webgl' };

interface Props {
  /** The body, `{type, aspect}` (`entreeCartes`). */
  entree: string;
  angle?: number;
  lumiere?: string;
  /** « Vue 3D de <nom>, <type> ». */
  libelle: string;
  /** A planet's moons, drawn round it (`placerLunes`), and the planet's size on the map that sizes them. */
  lunes?: readonly Lune3D[];
  taille?: number;
  /** A moon seen before its planet, in the planet's scene (AD-vue3d-3): the planet's maps' input (`entreeCartes`), its moons and
   *  its size on the map (`placerLunes`) — and, in `rang`, which of them `entree` is. Absent, or a moon that `placerLunes` does
   *  not place: the body is seen alone. */
  mere?: { entree: string; lunes: readonly Lune3D[]; taille: number };
  rang?: number;
  /** The window's buttons, at the end of the view's row (« Voir la photo », « Fermer »). */
  actions?: ReactNode;
  /** The panel's form (AD-vue3d-2): over the photograph, shown once the sharp maps are in, a horizontal drag and the arrows turn,
   *  no zoom, no button, no message; the loop draws only while the canvas is seen. */
  compact?: boolean;
  /** The panel's: whether the 3D view covers the photograph now (then its « Illustration indisponible. » is not shown). */
  surCouvre?: (couvre: boolean) => void;
}

export default function Vue3D({ entree, angle, lumiere, libelle, lunes = [], taille = 1, mere, rang, actions, compact = false, surCouvre }: Props) {
  const hote = useRef<HTMLDivElement | null>(null);
  const toile = useRef<HTMLCanvasElement | null>(null);
  const rendu = useRef<Rendu3D | null>(null);
  const orbite = useRef<Orbite>({ lacet: 0, tangage: 0, distance: distanceInitiale(false) });
  const initiale = useRef<Orbite>(orbite.current);
  const touche = useRef(false);
  const derive = useRef(0);
  const demande = useRef<() => void>(() => {});
  /** Asks the finest maps, once, when the camera comes close; set once the sharp ones are in. */
  const affiner = useRef<(() => void) | null>(null);
  const [etat, setEtat] = useState<Etat>({ k: 'chargement' });
  const clavierNatif = useRef<(e: KeyboardEvent) => void>(() => {});
  const [essai, setEssai] = useState(0);
  const retire = etat.k === 'retire';
  const couvre = compact && etat.k === 'pret' && etat.net;
  useEffect(() => { surCouvre?.(couvre); }, [couvre, surCouvre]);

  // The page's projector (AD-vue3d-1), the loop and the sizes of the canvas. `essai` borrows it again (a retry, the dialog giving it back).
  useEffect(() => {
    const h = hote.current;
    if (!h) return;
    let emprunt: ReturnType<typeof emprunter>;
    let retire = false;
    let image = 0;
    let stop = () => {};
    // Another view takes the canvas (the dialog): this one stops drawing and listening at once, and shows its photograph.
    const surRetrait = () => { retire = true; stop(); setEtat({ k: 'retire' }); };
    try {
      emprunt = emprunter(h, surRetrait, () => setEssai((n) => n + 1));
    } catch {
      setEtat({ k: 'sans-webgl' });
      return;
    }
    const { toile: c, rendu: r } = emprunt;
    toile.current = c;
    rendu.current = r;
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', libelle);
    c.tabIndex = 0;
    const touches = (e: KeyboardEvent) => clavierNatif.current(e);
    c.addEventListener('keydown', touches);
    const calme = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let vu = true;
    let avant = performance.now();
    let attente = false;
    const actif = () => vu && document.visibilityState !== 'hidden';
    const peindre = (t: number) => {
      image = 0;
      attente = false;
      const dt = Math.min(0.1, (t - avant) / 1000);
      avant = t;
      if (retire || !actif()) return;
      if (!calme) {
        derive.current += dt * 0.012;
        if (!touche.current) orbite.current = { ...orbite.current, lacet: orbite.current.lacet + dt * 0.06 };
      }
      r.dessiner(camera(orbite.current), derive.current);
      if (!calme && r.pret) { attente = true; image = requestAnimationFrame(peindre); }
    };
    demande.current = () => {
      if (retire || image || attente || !actif()) return;
      attente = true;
      avant = performance.now();
      image = requestAnimationFrame(peindre);
    };
    const taille = () => {
      if (retire) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.max(1, Math.round(c.clientWidth * dpr));
      c.height = Math.max(1, Math.round(c.clientHeight * dpr));
      demande.current();
    };
    const obs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(taille) : null;
    obs?.observe(c);
    // The loop turns for nobody: the canvas scrolled away, closed or covered, the tab hidden. It picks up where it was.
    const vue = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((es) => { vu = es[es.length - 1]!.intersectionRatio > 0; if (vu) demande.current(); })
      : null;
    vue?.observe(c);
    const visible = () => { if (document.visibilityState !== 'hidden') demande.current(); };
    document.addEventListener('visibilitychange', visible);
    taille();
    const perdu = () => setEtat({ k: 'echec' });
    c.addEventListener('webglcontextlost', perdu);
    setEtat((e) => (e.k === 'retire' ? { k: 'chargement' } : e));
    stop = () => {
      obs?.disconnect();
      vue?.disconnect();
      document.removeEventListener('visibilitychange', visible);
      c.removeEventListener('webglcontextlost', perdu);
      c.removeEventListener('keydown', touches);
      if (image) cancelAnimationFrame(image);
      image = 0;
      demande.current = () => {};
      rendu.current = null;
      toile.current = null;
    };
    return () => { stop(); emprunt.rendre(); };
  }, [essai, libelle]);

  // The maps: the small set, then the sharp one; and the sky.
  useEffect(() => {
    const r = rendu.current;
    if (!r || retire) return;
    let vivant = true;
    setEtat({ k: 'chargement' });
    const petit = Math.min(window.screen?.width ?? 1024, window.screen?.height ?? 1024) < 700;
    void (async () => {
      try {
        const version = await versionRendu();
        const ciel = enFond({ genre: 'ciel-cube', graine: graineCiel(entree), cote: coteCiel(petit), version });
        // Nobody may be waiting for it (a moon's early return): its failure is then not an unhandled rejection.
        ciel.catch(() => {});
        // A moon before its planet: the planet's sharp maps first (the scene's frame and light are its), then the moon's.
        if (mere) {
          const planete = lireCartes(await enFond({ genre: 'cartes', entree: mere.entree, cote: COTE_NET_3D, version, angle, lumiere }));
          if (!vivant) return;
          const triees = [...mere.lunes].sort((a, b) => a.rang - b.rang);
          const i = triees.findIndex((l) => l.rang === rang);
          const places = placerLunes(planete.parametres, mere.taille, mere.lunes);
          const scene = i >= 0 ? lunesDeScene(places, i) : undefined;
          const place = scene?.corps;
          if (scene && place) {
            const autres = scene.autres.map((p) => triees[places.indexOf(p)]!);
            const pose = poseLune(place.centre, place.rayon);
            orbite.current = pose;
            initiale.current = pose;
            r.chargerLunes([]);
            r.chargerCartes(planete);
            r.chargerCiel(await ciel, coteCiel(petit));
            // The other moons of the planet, drawn at their places with their small maps as soon as they are in.
            void Promise.all(autres.map((l) => enFond({ genre: 'cartes', entree: l.entree, cote: COTE_LUNE_3D, version, angle, lumiere }).then(lireCartes)))
              .then((cartes) => { if (vivant) { r.chargerLunes(cartes.map((c, k) => ({ cartes: c, ...scene.autres[k]! }))); demande.current(); } }, () => { /* the moon alone */ });
            if (!compact) {
              const apercuLune = lireCartes(await enFond({ genre: 'cartes', entree, cote: COTE_APERCU_3D, version, angle, lumiere }));
              if (!vivant) return;
              r.chargerCorps({ cartes: apercuLune, ...place });
              setEtat({ k: 'pret', net: false });
              demande.current();
            }
            const netLune = lireCartes(await enFond({ genre: 'cartes', entree, cote: COTE_NET_3D, version, angle, lumiere }));
            if (!vivant) return;
            r.chargerCorps({ cartes: netLune, ...place });
            setEtat({ k: 'pret', net: true });
            demande.current();
            return;
          }
        }
        r.chargerCorps(null);
        r.chargerLunes([]);
        const apercu = lireCartes(await enFond({ genre: 'cartes', entree, cote: COTE_APERCU_3D, version, angle, lumiere }));
        if (!vivant) return;
        const anneau = apercu.parametres.anneau !== null;
        const places = placerLunes(apercu.parametres, taille, lunes).slice(0, LUNES_MAX);
        orbite.current = { lacet: 0, tangage: 0, distance: distanceDepart(anneau, places), max: distanceMaxPlanete(places) };
        initiale.current = orbite.current;
        r.chargerCiel(await ciel, coteCiel(petit));
        if (!vivant) return;
        if (!compact) {
          r.chargerCartes(apercu);
          setEtat({ k: 'pret', net: false });
          demande.current();
        }
        if (lunes.length > 0) {
          const tries = [...lunes].sort((a, b) => a.rang - b.rang).slice(0, places.length);
          const cartes = await Promise.all(tries.map((l) => enFond({ genre: 'cartes', entree: l.entree, cote: COTE_LUNE_3D, version, angle, lumiere }).then(lireCartes)));
          if (!vivant) return;
          r.chargerLunes(cartes.map((c, i) => ({ cartes: c, ...places[i]! })));
          if (!compact) demande.current();
        }
        const net = lireCartes(await enFond({ genre: 'cartes', entree, cote: COTE_NET_3D, version, angle, lumiere }));
        if (!vivant) return;
        r.chargerCartes(net);
        setEtat({ k: 'pret', net: true });
        demande.current();
        if (!petit && !compact) {
          affiner.current = () => {
            affiner.current = null;
            void enFond({ genre: 'cartes', entree, cote: COTE_FIN_3D, version, angle, lumiere }).then((o) => {
              if (!vivant) return;
              r.chargerCartes(lireCartes(o));
              demande.current();
            }, () => { /* the sharp maps stay */ });
          };
          if (orbite.current.distance < PRES) affiner.current();
        }
      } catch {
        if (vivant) setEtat({ k: 'echec' });
      }
    })();
    return () => { vivant = false; affiner.current = null; };
    // The moons are read by value: a new list of the same moons draws nothing again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entree, angle, lumiere, essai, retire, compact, JSON.stringify(lunes), taille, JSON.stringify(mere), rang]);

  const changer = useCallback((f: (o: Orbite) => Orbite) => {
    touche.current = true;
    orbite.current = f(orbite.current);
    if (orbite.current.distance < PRES) affiner.current?.();
    demande.current();
  }, []);

  // Pointers: one drags round the body, two pinch.
  useEffect(() => {
    const c = toile.current;
    if (!c || retire) return;
    const points = new Map<number, { x: number; y: number }>();
    let ecart = 0;
    const bas = (e: PointerEvent) => {
      c.setPointerCapture(e.pointerId);
      points.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (points.size === 2) { const [a, b] = [...points.values()]; ecart = Math.hypot(a!.x - b!.x, a!.y - b!.y); }
    };
    const bouge = (e: PointerEvent) => {
      const p = points.get(e.pointerId);
      if (!p) return;
      if (points.size === 1) {
        const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
        changer((o) => tourner(o, dx, compact ? 0 : dy, c.clientHeight));
      }
      points.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (points.size === 2 && !compact) {
        const [a, b] = [...points.values()];
        const n = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        if (ecart > 0) changer((o) => approcher(o, n / ecart));
        ecart = n;
      }
    };
    const haut = (e: PointerEvent) => { points.delete(e.pointerId); ecart = 0; };
    const molette = (e: WheelEvent) => { e.preventDefault(); changer((o) => approcher(o, Math.exp(-e.deltaY * 0.0015))); };
    c.addEventListener('pointerdown', bas);
    c.addEventListener('pointermove', bouge);
    c.addEventListener('pointerup', haut);
    c.addEventListener('pointercancel', haut);
    if (!compact) c.addEventListener('wheel', molette, { passive: false });
    return () => {
      c.removeEventListener('pointerdown', bas);
      c.removeEventListener('pointermove', bouge);
      c.removeEventListener('pointerup', haut);
      c.removeEventListener('pointercancel', haut);
      c.removeEventListener('wheel', molette);
    };
  }, [changer, essai, libelle, retire, compact]);

  const clavier = (e: KeyboardEvent) => {
    const h = toile.current?.clientHeight ?? 400;
    const pas = h / 24;
    const geste: Record<string, (o: Orbite) => Orbite> = {
      ArrowLeft: (o) => tourner(o, -pas, 0, h),
      ArrowRight: (o) => tourner(o, pas, 0, h),
      ...(compact ? {} : {
        ArrowUp: (o: Orbite) => tourner(o, 0, -pas, h),
        ArrowDown: (o: Orbite) => tourner(o, 0, pas, h),
        '+': (o: Orbite) => approcher(o, 1.2),
        '=': (o: Orbite) => approcher(o, 1.2),
        '-': (o: Orbite) => approcher(o, 1 / 1.2),
      }),
      Home: () => initiale.current,
    };
    const g = geste[e.key];
    if (!g) return;
    e.preventDefault();
    changer(g);
  };
  clavierNatif.current = clavier;

  if (compact) {
    // Over the photograph: nothing to say when it cannot run (the photograph stays), the canvas faded in once the sharp maps are in.
    if (etat.k === 'sans-webgl' || etat.k === 'echec') return null;
    return <div ref={hote} className={`cs-3d-panneau${etat.k === 'pret' && etat.net ? ' pret' : ''}`} />;
  }
  if (etat.k === 'sans-webgl') return <><p role="status" className="gx-note">Ce navigateur n’affiche pas la vue 3D.</p><div className="boite-actions">{actions}</div></>;
  return (
    <>
      <div ref={hote} className="cs-grande cs-3d" />
      {etat.k === 'chargement' && <p role="status" className="gx-note">Préparation de la vue 3D…</p>}
      {etat.k === 'echec' && (
        <Alerte action={<Bouton petit onClick={() => setEssai((n) => n + 1)}>Réessayer</Bouton>}>Vue 3D indisponible.</Alerte>
      )}
      {etat.k === 'pret' && <p className="gx-note">Glisser pour tourner autour, molette ou pincer pour approcher (au clavier : flèches, + et −).</p>}
      <div className="boite-actions cs-3d-actions">
        <BoutonIcone etiquette="Approcher (+)" infobulle="+" icone={Plus} onClick={() => changer((o) => approcher(o, 1.25))} />
        <BoutonIcone etiquette="Reculer (−)" infobulle="−" icone={Minus} onClick={() => changer((o) => approcher(o, 1 / 1.25))} />
        <BoutonIcone etiquette="Recentrer" infobulle="Recentrer" icone={RotateCcw} onClick={() => changer(() => initiale.current)} />
        {actions}
      </div>
    </>
  );
}
