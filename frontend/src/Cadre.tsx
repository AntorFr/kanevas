import { PanelLeft } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';

import { refUniversDeLAdresse, universDeRef } from './adresse-univers';
import { useConnexionPerdue } from './api';
import { Barre, Compte } from './Barre';
import { useUnivers, useVue } from './cadre-contexte';
import { Arbre } from './cadre/Arbre';
import { Ariane } from './cadre/Ariane';
import { BarreHaute } from './cadre/BarreHaute';
import { BasculeMode } from './cadre/BasculeMode';
import { CadreSurface } from './cadre/CadreSurface';
import type { ModeOutil } from './cadre/modes';
import { changementDeCadre, FournisseurRefus, oublierIntrouvable } from './cadre/refus';
import { TELEPHONE, useMedia } from './cadre/media';
import { FournisseurOuverture } from './cadre/OuvertureRapide';
import { saisieEnCours, useRaccourciRecherche } from './cadre/raccourci';
import { declarationDe } from './registre';
import { Bandeau, PageIntrouvable } from './ui';
import { BarreLecteur } from './ui/barre-lecteur';
import './cadre.css';

// The crumbs and the keyboard rules moved to `cadre/`; these names stay importable from the frame.
export { maillons } from './cadre/maillons';
export { saisieEnCours, useRaccourciRecherche };

const bouchon = typeof document !== 'undefined' && document.querySelector('meta[name="kanevas-bouchon"]') !== null;

/** The banners under the top bar: connection lost above the player-mode one. */
function Bandeaux() {
  const perdue = useConnexionPerdue();
  const { mode, bascule } = useVue();
  if (!perdue && !(bascule && mode === 'joueur')) return null;
  return (
    <div className="bandeaux">
      {perdue && (
        <Bandeau sorte="perdue">
          Connexion perdue. Ce que vous voyez peut être dépassé ; rien n’est enregistré tant qu’elle ne revient pas.
        </Bandeau>
      )}
      {bascule && mode === 'joueur' && <Bandeau sorte="joueur">Mode Joueur : vous voyez ce que voit un joueur.</Bandeau>}
    </div>
  );
}

/** Registers the `/` key inside the documents frame, under the provider of E-44. */
function Raccourci() {
  useRaccourciRecherche();
  return null;
}

/** The frame of a universe's documents (E-9 and its kin): top bar and its menu, the tree when the screen asks, the reading column, the foot slot. */
function CadreDocuments({ refUnivers, role }: { refUnivers: number | string; role: 'mj' | 'joueur' | undefined }) {
  const { pathname, search } = useLocation();
  const declaration = declarationDe({ pathname, search });
  const avecArbre = declaration?.arbre === true;
  const telephone = useMedia(TELEPHONE);
  const [tiroir, setTiroir] = useState(false);
  const bouton = useRef<HTMLButtonElement>(null);
  const colonne = useRef<HTMLElement>(null);
  const entete = useRef<HTMLDivElement>(null);
  const racine = useRef<HTMLDivElement>(null);
  const ouvert = tiroir && telephone && avecArbre;
  const fermer = (rendreFocus: boolean) => {
    setTiroir(false);
    if (rendreFocus) bouton.current?.focus();
  };
  useEffect(() => setTiroir(false), [pathname]);
  useEffect(() => {
    if (!ouvert) return;
    colonne.current?.focus();
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fermer(true);
    };
    document.addEventListener('keydown', touche);
    return () => document.removeEventListener('keydown', touche);
  }, [ouvert]);
  // The tree sticks under the bar and its banners, whatever their height.
  useEffect(() => {
    const el = entete.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const mesurer = () => racine.current?.style.setProperty('--h-entete', `${el.offsetHeight}px`);
    mesurer();
    const obs = new ResizeObserver(mesurer);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div className="cadre-documents" ref={racine}>
      <div className="entete-documents" ref={entete}>
        <BarreHaute outil={declaration?.outil} arbre={avecArbre} arbreOuvert={ouvert} onArbre={() => setTiroir(!tiroir)} boutonArbre={bouton} />
        <Bandeaux />
      </div>
      <div className={`corps-documents${avecArbre ? ' avec-arbre' : ''}`}>
        {avecArbre && (
          <>
            <div id="arbre" className={`colonne-arbre${ouvert ? ' ouverte' : ''}`}>
              <aside ref={colonne} className="arbre" tabIndex={-1} aria-label="Arbre">
                <Arbre refUnivers={refUnivers} role={role} onChoix={() => fermer(false)} />
              </aside>
            </div>
            <div className={`voile-tiroir${ouvert ? ' ouvert' : ''}`} onClick={() => fermer(true)} aria-hidden="true" />
          </>
        )}
        <main className="principal">
          <Outlet />
        </main>
      </div>
      <div id="pied-cadre" />
    </div>
  );
}

/** The surface frame of a universe (AD-surfaces-2): the whole window, E-44 and the `/` key like the documents frame. */
function CadreSurfaceUnivers({ outil, modes, role, surPied }: { outil: string | undefined; modes: ModeOutil[] | undefined; role: 'mj' | 'joueur' | undefined; surPied: (pied: HTMLDivElement | null) => void }) {
  return (
    <CadreSurface outil={outil} modes={modes} role={role} surPied={surPied}>
      <Outlet />
    </CadreSurface>
  );
}

/** The frame outside a universe: the sidebar and the top bar of the home, the systems' spaces, the administration. */
function CadreHorsUnivers({ refuse = false }: { refuse?: boolean }) {
  const [tiroir, setTiroir] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  const { bascule } = useVue();
  const fermer = (rendreFocus: boolean) => {
    setTiroir(false);
    if (rendreFocus) menu.current?.focus();
  };
  return (
    <div className="app">
      <Barre tiroir={tiroir} fermer={fermer} />
      <div className="zone-principale">
        <header className="haute">
          <button
            type="button"
            ref={menu}
            className="bouton-icone bouton-menu"
            aria-label="Menu"
            aria-expanded={tiroir}
            aria-controls="barre"
            onClick={() => setTiroir(!tiroir)}
          >
            <PanelLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
          <Ariane />
          {bascule && <BasculeMode />}
          <Compte />
        </header>
        <Bandeaux />
        <main className="principal">{refuse ? <PageIntrouvable /> : <Outlet />}</main>
      </div>
    </div>
  );
}

/** The frame around every screen but the broadcast: inside a universe the documents frame, else the outside one (docs/ecrans.md). */
export function Cadre() {
  const { pathname, search } = useLocation();
  const { univers } = useUnivers();
  const ref = refUniversDeLAdresse(pathname);
  const lu = univers.etat === 'ok' ? universDeRef(univers.valeur, ref) : undefined;
  // Inside a universe only if the account has it: an unknown universe, or one without a role, gets the outside frame (the refusal state).
  const dedans = ref !== null && (univers.etat !== 'ok' || lu !== undefined);
  // A refusal page (« Page introuvable. », the tool's generic error) is the documents frame's, whatever the screen declares: it says so
  // for this address, and the frame stays that one until the address changes.
  const adresse = pathname + search;
  const [refuse, setRefuse] = useState<string | null>(null);
  const refuseRef = useRef<string | null>(null);
  refuseRef.current = refuse;
  // The address whose screen already said « Page introuvable. » under the documents frame, while the universes were still loading: if they
  // then say the account has no such universe, the outside frame draws the refusal at once instead of mounting the screen again (it would
  // show « Chargement… » and bring the refusal back).
  const [refusDedans, setRefusDedans] = useState<string | null>(null);
  const dedansRef = useRef(dedans);
  dedansRef.current = dedans;
  useLayoutEffect(() => setRefusDedans((a) => (a === adresse ? a : null)), [adresse]);
  const signaler = useCallback((sorte?: 'introuvable') => {
    if (sorte === 'introuvable' && dedansRef.current) setRefusDedans(adresse);
    if (refuseRef.current !== adresse) changementDeCadre.en = true;
    setRefuse(adresse);
  }, [adresse]);
  useEffect(() => {
    changementDeCadre.en = false;
  }, [refuse]);
  // The GM turns the Mode toggle: the screen is read again, and its refusal with it (« Mode MJ » reopens the battle map's editor on the same address).
  const { mode: modeGM } = useVue();
  const modePrecedent = useRef(modeGM);
  useEffect(() => {
    if (modePrecedent.current === modeGM) return;
    modePrecedent.current = modeGM;
    oublierIntrouvable();
    setRefusDedans(null);
    if (refuseRef.current === null) return;
    changementDeCadre.en = true;
    setRefuse(null);
  }, [modeGM]);
  const declaration = dedans ? declarationDe({ pathname, search }) : undefined;
  const [piedSurface, setPiedSurface] = useState<HTMLDivElement | null>(null);
  const surface = declaration?.nature === 'surface' && refuse !== adresse;
  // A move between the two frames of a universe (a design opened from its list) remounts the screen: the GM's Mode survives it, like a refusal's.
  const cadrePrecedent = useRef<{ dedans: boolean; surface: boolean }>({ dedans, surface });
  useLayoutEffect(() => {
    const p = cadrePrecedent.current;
    cadrePrecedent.current = { dedans, surface };
    if (p.dedans && dedans && p.surface !== surface) changementDeCadre.en = true;
  }, [dedans, surface]);
  useEffect(() => {
    changementDeCadre.en = false;
  }, [dedans, surface]);
  return (
    <div className={`cadre${bouchon ? ' avec-bouchon' : ''}`}>
      {bouchon && <Bandeau sorte="bouchon">Mode bouchon — les comptes sont fictifs. Ne jamais l’ouvrir en production.</Bandeau>}
      <FournisseurRefus signaler={signaler}>
        {dedans ? (
          // One provider for both frames of a universe: E-44 and the `/` key survive the move of a refusal from the surface to the documents.
          <FournisseurOuverture>
            <Raccourci />
            {surface ? <CadreSurfaceUnivers outil={declaration?.outil} modes={declaration?.modes} role={lu?.role} surPied={setPiedSurface} /> : <CadreDocuments refUnivers={lu ? (lu.cle ?? lu.id) : ref!} role={lu?.role} />}
          </FournisseurOuverture>
        ) : (
          <CadreHorsUnivers refuse={ref !== null && refusDedans === adresse} />
        )}
      </FournisseurRefus>
      {/* Mounted once, whatever the frame: the bar spans the window's foot and survives a move between frames (AD-sons-5). */}
      <BarreLecteur hote={piedSurface} />
    </div>
  );
}
