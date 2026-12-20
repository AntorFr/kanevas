import { Copy, Minus, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { Alerte, Bouton, BoutonIcone, Fenetre, Pastille, useToasts } from '../../../ui';
import { ValeurCopiable } from '../../../ui/valeur-copiable';
import { chargerModule } from '../../../wasm/charger';
import { versionRendu } from '../../../wasm/coeur';
import { enFond } from '../../../wasm/rendu-fond';
import { dessineurDuCoeur } from './carte-sprites';
import { aspectDe, disposer, type Plan } from './carte-geometrie';
import { chargerClasses, eclairages, type Eclairage } from './lumiere-corps';
import { nomAstre, nomElement, placeAstre, typeAstre } from './systeme-libelles';
import { adresseFiche, LigneFiche } from './Liens';
import { useEdition } from './Edition';
import type { AstreSysteme, InterieurSysteme } from './types';
import { entreeCartes, type Lune3D } from './vue-3d';

/** The 3D view, loaded when first asked: its WebGL projector stays out of the panel's bundle. */
const Vue3D = lazy(() => import('./Vue3D'));

type Image =
  | { k: 'chargement' }
  | { k: 'ok'; url: string }
  | { k: 'indisponible' }
  | { k: 'introuvable' };

/** The route's picture of a body at `cote` px (AD-carte-2): `introuvable` for a 404, `indisponible` for anything else. */
function useImage(adresse: string, actif: boolean, essai: number): Image {
  const [etat, setEtat] = useState<Image>({ k: 'chargement' });
  useEffect(() => {
    if (!actif) return;
    setEtat({ k: 'chargement' });
    const arret = new AbortController();
    let url: string | null = null;
    fetch(adresse, { credentials: 'same-origin', signal: arret.signal }).then(
      async (r) => {
        if (r.status === 404) return setEtat({ k: 'introuvable' });
        if (!r.ok) return setEtat({ k: 'indisponible' });
        const blob = await r.blob();
        if (arret.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setEtat({ k: 'ok', url });
      },
      () => { if (!arret.signal.aborted) setEtat({ k: 'indisponible' }); },
    ).catch(() => { if (!arret.signal.aborted) setEtat({ k: 'indisponible' }); });
    return () => { arret.abort(); if (url) URL.revokeObjectURL(url); };
  }, [adresse, actif, essai]);
  return etat;
}

/** The preview's side: drawn by the core in the browser (about 25 ms), close enough to the sharp picture that the frame never shows
 *  pixels while the route's image arrives (a render can take a second on the server). */
export const COTE_APERCU = 256;

/** The kinds a photograph is taken of: the core's planets (a moon takes the same kinds). */
const PLANETES = new Set(['tellurique', 'verrouillee', 'glace', 'rocheux', 'lave', 'gazeuse']);

/** The input of a body's photograph, as the illustration route builds it (carte-allure): a star, a comet, a planet or a moon of a
 *  planet's kind, a moon with the planet it turns round as `mere`. Null for any other body: its picture stays its own drawing on
 *  transparency. */
export function entreeScene(astre: AstreSysteme, interieur: InterieurSysteme | undefined): string | null {
  if (astre.genre !== 'etoile' && astre.genre !== 'comete' && !PLANETES.has(astre.type)) return null;
  const parent = PLANETES.has(astre.type) && astre.genre === 'lune' && astre.parent_cle !== null ? interieur?.astres.find((a) => a.cle === astre.parent_cle) : undefined;
  const mere = parent && PLANETES.has(parent.type) ? { type: parent.type, taille: parent.taille, aspect: parent.aspect ?? {} } : undefined;
  return JSON.stringify({ type: astre.type, taille: astre.taille, aspect: astre.aspect ?? {}, ...(mere ? { mere } : {}) });
}

/** The preview: the core's own drawing at `COTE_APERCU` — or, for a planet or a moon, its photograph `COTE_APERCU` wide, 4 for
 *  3, as the route's —, as a data URL (never a flat disc). Null when the core cannot draw. */
function useApercu(aspect: string, scene: string | null, pret: boolean, e: Eclairage | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!pret) return;
    let vivant = true;
    setUrl(null);
    const [l, h] = scene ? [COTE_APERCU, (COTE_APERCU * 3) / 4] : [COTE_APERCU, COTE_APERCU];
    const dessin = scene
      ? versionRendu().then((version) => enFond({ genre: 'scene', entree: scene, largeur: l, hauteur: h, version, angle: e?.angle, lumiere: e?.lumiere }))
      : dessineurDuCoeur(aspect, COTE_APERCU, e?.angle, e?.lumiere);
    dessin.then(
      (octets) => {
        if (!vivant) return;
        const c = document.createElement('canvas');
        c.width = l;
        c.height = h;
        c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(octets.buffer, octets.byteOffset, octets.byteLength).slice(), l, h), 0, 0);
        setUrl(c.toDataURL());
      },
      () => { /* the frame stays empty, the sharp version and the messages still work */ },
    );
    return () => { vivant = false; };
  }, [aspect, scene, pret, e?.angle, e?.lumiere]);
  return url;
}

const COTE_PANNEAU = 512;

/** The route of a body's picture at `cote`, lit as the map lights it. */
function adresseIllustration(base: string, q: number, r: number, cle: string, cote: number, e: Eclairage | undefined, suffixe: string): string {
  return `${base}/interieur/${q}/${r}/astres/${encodeURIComponent(cle)}/illustration?cote=${cote}${e ? `&angle=${e.angle}&lumiere=${(e.lumiere ?? '').replace('#', '')}` : ''}${suffixe ? `&${suffixe.slice(1)}` : ''}`;
}

/** Once a system is open, asks the route for every body's panel picture, one at a time: the server renders and keeps them, and
 *  the browser keeps its copy, so a click later costs a revalidation instead of a render (about a second in production). */
export function usePrechauffage(interieur: InterieurSysteme, base: string, suffixe: string) {
  useEffect(() => {
    let vivant = true;
    const arret = new AbortController();
    const minuteur = setTimeout(() => {
      void (async () => {
        try {
          const c = await chargerModule('coeur');
          await chargerClasses();
          const plan: Plan = (rr: number, h: number): [number, number] => { const v = c.orbite_heure_vers_plan(rr, h); return [v[0]!, v[1]!]; };
          const lumieres = eclairages(disposer(interieur, plan).corps);
          for (const a of interieur.astres) {
            if (!vivant) return;
            const reponse = await fetch(adresseIllustration(base, interieur.q, interieur.r, a.cle, COTE_PANNEAU, lumieres.get(a.cle), suffixe), { credentials: 'same-origin', signal: arret.signal });
            await reponse.blob();
          }
        } catch { /* a warm-up that fails costs nothing: the panel asks again when it opens */ }
      })();
    }, 800);
    return () => { vivant = false; clearTimeout(minuteur); arret.abort(); };
  }, [interieur, base, suffixe]);
}
/** The side of the dialog's picture: what fits the window (device pixels), 64 to 2048. */
function coteFenetre(): number {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const dispo = Math.min(window.innerWidth * 0.9, window.innerHeight * 0.65);
  return Math.max(64, Math.min(2048, Math.round(dispo * dpr)));
}

/** The light of one body, the same value as the map's (E-23): `pret` once the core's plan and class colours are read. */
function useEclairage(astre: AstreSysteme, interieur: InterieurSysteme | undefined): { pret: boolean; e: Eclairage | undefined } {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [classes, setClasses] = useState(false);
  useEffect(() => {
    let vivant = true;
    chargerModule('coeur').then((c) => {
      if (vivant) setPlan(() => (r: number, h: number): [number, number] => { const v = c.orbite_heure_vers_plan(r, h); return [v[0]!, v[1]!]; });
    }, () => { if (vivant) setPlan(null); });
    void chargerClasses().then(() => { if (vivant) setClasses(true); });
    return () => { vivant = false; };
  }, []);
  return useMemo(() => {
    if (!interieur) return { pret: true, e: undefined };
    if (!plan || !classes) return { pret: false, e: undefined };
    return { pret: true, e: eclairages(disposer(interieur, plan).corps).get(astre.cle) };
  }, [astre.cle, interieur, plan, classes]);
}

interface Props {
  astre: AstreSysteme;
  /** The system the body belongs to: its star gives the lit side and the light. */
  interieur?: InterieurSysteme;
  q: number;
  r: number;
  /** `…/galaxies/:gid`, the tool's base. */
  base: string;
  /** `?mode=joueur` or empty. */
  suffixe: string;
  /** The GM's gestures (« Retirer l'astre »…), after « Voir l'illustration »: nothing for a player. */
  actions?: ReactNode;
  /** The deep link of this body (B-119), without `?mode=`: « Copier l'adresse » copies it. */
  lien?: string;
  /** Selects another body of the system (the bodies « Autour » or « En orbite »). */
  onChoisir?: (cle: string) => void;
}

/** E-23, the panel of a body: the same for a GM and a player, plus the GM's `actions`. The rows are those of E-21's `gx-panneau`. */
export default function PanneauCorps({ astre, interieur, q, r, base, suffixe, actions, lien, onChoisir }: Props) {
  const { toast } = useToasts();
  const [refuse, setRefuse] = useState(false);
  async function copierAdresse() {
    if (lien === undefined) return;
    try {
      await navigator.clipboard.writeText(lien);
      setRefuse(false);
      toast('Adresse copiée.');
    } catch {
      setRefuse(true);
    }
  }
  const aspect = aspectDe(astre);
  const scene = useMemo(() => entreeScene(astre, interieur), [astre, interieur]);
  const { pret, e } = useEclairage(astre, interieur);
  const flou = useApercu(aspect, scene, pret, e);
  const [essai, setEssai] = useState(0);
  const [couvre, setCouvre] = useState(false);
  const [ouverte, setOuverte] = useState<false | 'photo' | '3d'>(false);
  const adresse = (cote: number) => adresseIllustration(base, q, r, astre.cle, cote, e, suffixe);
  const [coteHd] = useState(coteFenetre);
  const net = useImage(adresse(COTE_PANNEAU), pret, essai);
  const [essaiHd, setEssaiHd] = useState(0);
  const hd = useImage(adresse(coteHd), ouverte !== false && pret, essaiHd);
  // A planet or a moon of a planet's kind turns in 3D: a star, a comet and a formation's kind have no maps.
  const cartes = astre.genre !== 'etoile' && astre.genre !== 'comete' && PLANETES.has(astre.type) ? entreeCartes(astre.type, astre.taille, astre.aspect) : null;
  // A planet's moons of a planet's kind turn round it in its 3D view, nearest first, at their bearing on the map.
  const lunes = useMemo<Lune3D[]>(() => (cartes === null || astre.genre === 'lune' ? [] : (interieur?.astres ?? [])
    .filter((x) => x.genre === 'lune' && x.parent_cle === astre.cle && PLANETES.has(x.type))
    .sort((a, b) => (a.orbite ?? 0) - (b.orbite ?? 0) || a.cle.localeCompare(b.cle))
    .map((x, i) => ({ entree: entreeCartes(x.type, x.taille, x.aspect), rang: i + 1, heure: x.heure, taille: x.taille }))), [cartes, astre, interieur]);
  // A moon of a planet's kind whose planet is of a planet's kind (`entreeScene`'s rule) is seen in its planet's scene: the planet, its
  // moons as above, and this moon's rank among them.
  const mere = useMemo(() => {
    if (cartes === null || astre.genre !== 'lune' || astre.parent_cle === null) return undefined;
    const parent = interieur?.astres.find((x) => x.cle === astre.parent_cle);
    if (!parent || !PLANETES.has(parent.type)) return undefined;
    const soeurs = interieur!.astres
      .filter((x) => x.genre === 'lune' && x.parent_cle === parent.cle && PLANETES.has(x.type))
      .sort((a, b) => (a.orbite ?? 0) - (b.orbite ?? 0) || a.cle.localeCompare(b.cle));
    const i = soeurs.findIndex((x) => x.cle === astre.cle);
    if (i < 0) return undefined;
    return { rang: i + 1, mere: { entree: entreeCartes(parent.type, parent.taille, parent.aspect), taille: parent.taille, lunes: soeurs.map((x, k): Lune3D => ({ entree: entreeCartes(x.type, x.taille, x.aspect), rang: k + 1, heure: x.heure, taille: x.taille })) } };
  }, [cartes, astre, interieur]);
  const nom = nomAstre(astre);
  const type = typeAstre(astre);
  const description = typeof (astre as { description?: unknown }).description === 'string' ? (astre as { description: string }).description : '';
  const fermer = useCallback(() => setOuverte(false), []);

  return (
    <section className="gx-bloc gx-panneau cs-panneau" aria-label="Corps sélectionné">
      <div className="gx-tete"><h2 title={nom} className="cs-nom">{nom}</h2></div>
      <p className="gx-sous">{situation(astre, interieur)}</p>
      <Cadre flou={flou} net={net} libelle={`Illustration de ${nom}, ${type}`} surCouvre={setCouvre}
        vue3d={cartes !== null && pret ? { entree: cartes, angle: e?.angle, lumiere: e?.lumiere, libelle: `Vue 3D de ${nom}, ${type}`, lunes, taille: astre.taille, mere: mere?.mere, rang: mere?.rang } : undefined} />
      {net.k === 'indisponible' && !couvre && (
        <Alerte action={<Bouton petit onClick={() => setEssai((n) => n + 1)}>Réessayer</Bouton>}>Illustration indisponible.</Alerte>
      )}
      {astre.fiche?.resume && <p className="gx-notes cs-resume">{astre.fiche.resume}</p>}
      <LigneFiche fiche={astre.fiche} libelle={astre.fiche?.resume !== undefined ? 'Lire la fiche' : undefined} />
      {description !== '' && <p className="gx-notes cs-description">{description}</p>}
      <Autour astre={astre} interieur={interieur} onChoisir={onChoisir} />
      <Lieux astre={astre} interieur={interieur} />
      <div className="gx-actions">
        <Bouton disabled={ouverte === 'photo' && hd.k === 'chargement'} onClick={() => setOuverte('photo')}>Voir l’illustration</Bouton>
        {cartes !== null && <Bouton onClick={() => setOuverte('3d')}>Voir en 3D</Bouton>}
        {lien !== undefined && <Bouton icone={Copy} onClick={() => void copierAdresse()}>Copier l’adresse</Bouton>}
        {actions}
      </div>
      {refuse && lien !== undefined && (
        <ValeurCopiable etiquette="Adresse de l’astre" valeur={lien} messageCopie="Adresse copiée." echecCopie="Copie impossible : sélectionnez l’adresse." />
      )}
      {/* At the page's level, not inside the anchored panel: the panel's layer stays under the header and the menu. */}
      {ouverte && createPortal(
        <FenetreImage titre={nom} libelle={`Illustration de ${nom}, ${type}`} flou={net.k === 'ok' ? net.url : flou} hd={hd} onFermer={fermer} onReessayer={() => setEssaiHd((n) => n + 1)}
          vue3d={cartes !== null ? { entree: cartes, angle: e?.angle, lumiere: e?.lumiere, libelle: `Vue 3D de ${nom}, ${type}`, lunes, taille: astre.taille, mere: mere?.mere, rang: mere?.rang } : undefined}
          mode={ouverte} onMode={setOuverte} />,
        document.body,
      )}
    </section>
  );
}

/** The 4/3 frame: the preview first, the sharp one over it in a fade (none under reduced motion, see the CSS), then the 3D view over
 *  both (AD-vue3d-2) when the body has one. */
interface Vue3DProps { entree: string; angle?: number; lumiere?: string; libelle: string; lunes: Lune3D[]; taille: number; mere?: { entree: string; lunes: readonly Lune3D[]; taille: number }; rang?: number }

function Cadre({ flou, net, libelle, vue3d, surCouvre }: { flou: string | null; net: Image; libelle: string; vue3d?: Vue3DProps; surCouvre: (couvre: boolean) => void }) {
  const [charge, setCharge] = useState(false);
  useEffect(() => setCharge(false), [net]);
  return (
    <div className="cs-illustration" role="img" aria-label={libelle}>
      {flou && <img className="cs-flou" src={flou} alt="" />}
      {net.k === 'ok' && <img className={`cs-net${charge ? ' pret' : ''}`} src={net.url} alt="" onLoad={() => setCharge(true)} />}
      {vue3d && (
        <Suspense fallback={null}>
          <Vue3D compact entree={vue3d.entree} angle={vue3d.angle} lumiere={vue3d.lumiere} libelle={vue3d.libelle} lunes={vue3d.lunes} taille={vue3d.taille} mere={vue3d.mere} rang={vue3d.rang} surCouvre={surCouvre} />
        </Suspense>
      )}
    </div>
  );
}

function FenetreImage({ titre, libelle, flou, hd, onFermer, onReessayer, vue3d, mode, onMode }: {
  titre: string; libelle: string; flou: string | null; hd: Image; onFermer: () => void; onReessayer: () => void;
  /** The body's 3D view, when it has one. */
  vue3d?: Vue3DProps;
  mode: 'photo' | '3d';
  onMode: (m: 'photo' | '3d') => void;
}) {
  const [zoom, setZoom] = useState(1);
  const pas = (f: number) => setZoom((z) => Math.min(4, Math.max(1, z * f)));
  if (mode === '3d' && vue3d) {
    // One row, as the photo's: the view's own buttons, then these.
    const actions = <><Bouton onClick={() => onMode('photo')}>Voir la photo</Bouton><Bouton onClick={onFermer}>Fermer</Bouton></>;
    return (
      <Fenetre titre={titre} onFermer={onFermer} image>
        <Suspense fallback={<><p role="status" className="gx-note">Préparation de la vue 3D…</p><div className="boite-actions">{actions}</div></>}>
          <Vue3D entree={vue3d.entree} angle={vue3d.angle} lumiere={vue3d.lumiere} libelle={vue3d.libelle} lunes={vue3d.lunes} taille={vue3d.taille} mere={vue3d.mere} rang={vue3d.rang} actions={actions} />
        </Suspense>
      </Fenetre>
    );
  }
  return (
    <Fenetre titre={titre} onFermer={onFermer} image>
      {hd.k === 'introuvable' ? (
        <>
          <p role="alert">Page introuvable.</p>
          <div className="boite-actions"><Bouton onClick={onFermer}>Fermer</Bouton></div>
        </>
      ) : (
        <>
          <div className="cs-grande" role="img" aria-label={libelle}>
            {hd.k === 'ok'
              ? <img className="cs-net pret" src={hd.url} alt="" style={{ transform: `scale(${zoom})` }} />
              : flou && <img className="cs-flou" src={flou} alt="" />}
          </div>
          {hd.k === 'chargement' && <p role="status" className="gx-note">Chargement de l’illustration…</p>}
          {hd.k === 'indisponible' && (
            <Alerte action={<Bouton petit onClick={onReessayer}>Réessayer</Bouton>}>Illustration indisponible.</Alerte>
          )}
          <div className="boite-actions">
            {hd.k === 'ok' && (
              <>
                <BoutonIcone etiquette="Zoom avant (+)" infobulle="+" icone={Plus} onClick={() => pas(1.5)} />
                <BoutonIcone etiquette="Zoom arrière (−)" infobulle="−" icone={Minus} onClick={() => pas(1 / 1.5)} />
              </>
            )}
            {vue3d && <Bouton onClick={() => onMode('3d')}>Voir en 3D</Bouton>}
            <Bouton onClick={onFermer}>Fermer</Bouton>
          </div>
        </>
      )}
    </Fenetre>
  );
}

/** CS-9: the elements put on this body, by name, each a link to its sheet when the reader reads it; no section without any, never a count. */
/** « Verrouillée · orbite 0,7 · 2,5 h », « Lune · Rocheux · autour de Varn I · orbite 1 · 4 h », « Étoile jaune · au centre du système ». */
function situation(a: AstreSysteme, interieur?: InterieurSysteme): string {
  const parent = a.parent_cle ? interieur?.astres.find((x) => x.cle === a.parent_cle) : undefined;
  const ou = a.genre === 'etoile' && a.etoile_rang === 0 ? 'au centre du système' : placeAstre(a).replace(/^Orbite/, 'orbite').replace(/^Autour de sa planète/, 'autour de sa planète');
  return [typeAstre(a), parent ? `autour de ${nomAstre(parent)}` : null, ou].filter((x) => x !== null).join(' · ');
}

/** The bodies around this one: a planet's moons (« Autour »), a star's planets and comets (« En orbite »). Each selects its body. */
function Autour({ astre, interieur, onChoisir }: { astre: AstreSysteme; interieur?: InterieurSysteme; onChoisir?: (cle: string) => void }) {
  const astres = interieur?.astres ?? [];
  const etoile = astre.genre === 'etoile';
  const autour = etoile
    ? astres.filter((x) => (x.genre === 'planete' || x.genre === 'comete') && x.etoile_rang === astre.etoile_rang)
    : astres.filter((x) => x.genre === 'lune' && x.parent_cle === astre.cle);
  if (autour.length === 0 && !etoile) return null;
  const titre = etoile ? 'En orbite' : 'Autour';
  return (
    <section className="cs-autour" aria-label={titre}>
      <h3>{titre}</h3>
      {autour.length === 0 ? <p className="gx-note">—</p> : (
        <ul>{autour.map((x) => (
          <li key={x.cle}>{onChoisir
            ? <button type="button" className="gx-lien-voisin" onClick={() => onChoisir(x.cle)}>{nomAstre(x)}</button>
            : nomAstre(x)}</li>
        ))}</ul>
      )}
    </section>
  );
}

function Lieux({ astre, interieur }: { astre: AstreSysteme; interieur?: InterieurSysteme }) {
  const { place } = useEdition();
  const lieux = (interieur?.elements ?? []).filter((e) => e.sur === astre.cle)
    .map((e) => ({ e, nom: nomElement(e) })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  if (lieux.length === 0) return null;
  return (
    <section className="cs-lieux" aria-labelledby={`lieux-${astre.cle}`}>
      <h3 id={`lieux-${astre.cle}`}>Lieux</h3>
      <ul>
        {lieux.map(({ e, nom }) => (
          <li key={e.cle}>{e.fiche ? <Link to={adresseFiche(place.universId, e.fiche.id)}>{nom}</Link> : nom}{e.reserve && <> <Pastille sens="mj">MJ seul</Pastille></>}</li>
        ))}
      </ul>
    </section>
  );
}
