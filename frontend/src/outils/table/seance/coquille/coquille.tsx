// The shell of the game screen of a session (card of the navigation, « L'écran de séance »): the bar at the top, its tabs,
// the centre and the place of the right-hand column — and nothing of a game. What fills it comes from the registry
// (`registre.ts`); what it reads comes from the provider (`donnees/contexte.tsx`).
//
// The measures of the reference tablet (1366 × 1024): the bar is 65 px high, its hairline included; the column is 344 px
// wide; the centre is what remains, 1022 × 959 (`coquille.css`).
//
// Under the surface frame the bar is drawn IN the top row of the frame, between the pill and the commands (`CentreSurface`,
// the centre variant), and the frame's root takes the palette of the table for as long. Outside a surface frame (a test,
// a board) the bar is drawn in place, at the top of the shell.
import { CircleStop, LayoutList, RotateCcw, Users } from 'lucide-react';
import { lazy, Suspense, useCallback, useMemo, useRef, useState, type ComponentType } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { useTitreAriane } from '../../../../cadre-contexte';
import { useEtatDeVue, useQuitterSurface } from '../../../../cadre/retour';
import { CentreSurface, CommandesSurface } from '../../../../cadre/surface';
import { Onglets, PageIntrouvable, idOnglet, idPanneau, type EntreeMenu } from '../../../../ui';
import { porteDeLApp, useOuverture, useReessayer } from '../donnees/contexte';
import { commandeSocle } from '../gestes';
import { journalDe } from '../journal/tenue';
import { CHEMIN_ACCUEIL_APP, CHEMIN_SEANCES } from '../modes';
import type { ComposantCharge } from '../modules';
import { OuvrirSeance } from '../regie/ouvrir';
import { PANNEAU_CLORE } from '../regie/registre';
import { CLASSE_RACINE, RacineTable, ToucheTable } from '../ui';
import { ContexteCoquille, ContexteSelection, type EtatCoquille, type SelectionDeVue } from './etat';
import { LIBELLES_ONGLETS, adresseDeLOnglet, ongletDeLAdresse, ongletsMontres, type CleOnglet } from './onglets';
import { COQUILLE, aUneCourse, type RegistreCoquille } from './registre';
import './coquille.css';

/** The base of the ids of the tabs and of the place they control (`idOnglet`, `idPanneau`). */
const PREFIXE = 'seance';
/** The classes the frame's root takes while the bar is in its top row: the palette of the table, and the height of the bar. */
const CLASSE_CADRE = `${CLASSE_RACINE} ts-coquille-cadre`;

// One lazy component per loader, whatever the number of renders.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const charges = new WeakMap<ComposantCharge<any>, ComponentType<any>>();
function composantDe<P>(charger: ComposantCharge<P>): ComponentType<P> {
  let composant = charges.get(charger) as ComponentType<P> | undefined;
  if (!composant) {
    composant = lazy(charger) as unknown as ComponentType<P>;
    charges.set(charger, composant);
  }
  return composant;
}

/** What the shell is told by the address. `registre` is what fills it: the registry of the page, unless a test hands its own. */
export interface PropsCoquille {
  /** The universe as the address names it (its id or its key): for the addresses the shell leads to. */
  univers: string;
  /** The key of the session, as the address names it. */
  cible: string;
  registre?: RegistreCoquille;
}

/**
 * The shell. It must be under a provider of the session (`FournisseurSeance`) and under a router.
 *
 * - While the session opens, and when it could not be opened, the shell is drawn all the same, with a message in the centre
 *   (and « Réessayer » after a failure): the screen keeps its measures.
 * - A session that is prepared and was never opened is offered to its GM to open (`regie/ouvrir.tsx`): the shell is drawn
 *   around the offer, without a column. Closing a session, and opening a closed one again, are in the menu « … ».
 * - A session that does not exist for this reader, and a reader who is not its GM, get « Page introuvable. »: the screen
 *   never says which of the two it is.
 * - « Changer de séance » leads to the list of the sessions of the universe; in the app, to its home (`CHEMIN_ACCUEIL_APP`).
 */
export function Coquille({ univers, cible, registre = COQUILLE }: PropsCoquille) {
  const ouverture = useOuverture();
  const reessayer = useReessayer();
  const ouverte = ouverture.etat === 'ouverte' ? ouverture : null;
  const location = useLocation();
  const navigate = useNavigate();
  const { quitterSurface } = useQuitterSurface();
  const [panneau, setPanneau] = useState<string | null>(null);
  const [montrable, setMontrable] = useState(false);
  const lireSelection = useRef<(() => readonly string[]) | null>(null);
  const [rendue, setRendue] = useState<readonly string[] | null>(null);
  // Read once: the tag does not change while the page lives.
  const [dansLApp] = useState(() => porteDeLApp() !== null);

  useTitreAriane(ouverte?.seance.entete.titre ?? (ouverture.etat === 'preparee' ? ouverture.seance.entete.titre : undefined));

  const course = aUneCourse(registre, ouverte);
  const onglets = useMemo(() => ongletsMontres(course), [course]);
  const onglet = ongletDeLAdresse(location.search, onglets);
  const { pathname, search, state } = location;
  const allerA = useCallback((o: CleOnglet) => {
    if (!onglets.includes(o)) return;
    setRendue(null);
    const suite = adresseDeLOnglet(search, o);
    if (suite !== (search === '?' ? '' : search)) navigate({ pathname, search: suite }, { replace: true, state });
  }, [onglets, navigate, pathname, search, state]);

  const ouvrable = useCallback((cle: string, visible: boolean) => registre.panneaux.some((p) => p.cle === cle && !(visible && p.auMj)), [registre]);
  const ouvrir = useCallback((cle: string) => { if (ouvrable(cle, montrable)) setPanneau(cle); }, [ouvrable, montrable]);
  const fermer = useCallback(() => setPanneau(null), []);
  const rendreMontrable = useCallback((m: boolean) => {
    setMontrable(m);
    if (m) setPanneau(null);
  }, []);

  // What « Retour à la séance » gives back: the tab rides in the address; the open panel, and what is open in the part, ride in the
  // state of the view. The part is not there yet when the state is read: it takes its share when it mounts.
  useEtatDeVue(
    'la séance',
    () => {
      const selection = lireSelection.current?.() ?? [];
      return { ...(panneau ? { panneau: { ouvert: true, onglet: panneau } } : {}), ...(selection.length > 0 ? { selection: [...selection] } : {}) };
    },
    (e) => {
      if (e.panneau?.ouvert && e.panneau.onglet && ouvrable(e.panneau.onglet, false)) setPanneau(e.panneau.onglet);
      if (e.selection?.length) setRendue(e.selection);
    },
  );

  const etat = useMemo<EtatCoquille>(
    () => ({ onglet, onglets, allerA, panneau, ouvrir, fermer, montrable, rendreMontrable }),
    [onglet, onglets, allerA, panneau, ouvrir, fermer, montrable, rendreMontrable],
  );

  const selection = useMemo<SelectionDeVue>(() => ({ lire: lireSelection, rendue, prendre: () => setRendue(null) }), [rendue]);

  // The one series of commands of the surface: no part, no panel declares another.
  // The status as the menu reads it: only the GM of a session that is read closes it or opens it again.
  const acces = ouverte && ouverte.seance.role === 'mj' ? ouverte.acces : null;
  const statut = acces ? ouverte!.seance.entete.statut : null;
  const secondaires = useMemo<EntreeMenu[]>(() => {
    return [
      // Closing asks first, over the centre: what it says is the GM's, so it is not offered while the tablet is shown to the players.
      ...(statut === 'ouverte' && !montrable ? [{ libelle: 'Clore la séance', icone: CircleStop, onChoisir: () => ouvrir(PANNEAU_CLORE) }] : []),
      // Through the store of the journal: a refusal is said by its message.
      ...(statut === 'close' ? [{ libelle: 'Rouvrir la séance', icone: RotateCcw, onChoisir: () => { if (acces) void journalDe(acces).jouer([commandeSocle('rouvrir')]); } }] : []),
      // The app holds its sessions itself: its home lists them. Online, the list of the universe does.
      dansLApp
        ? { libelle: 'Changer de séance', icone: LayoutList, onChoisir: () => navigate(CHEMIN_ACCUEIL_APP) }
        : { libelle: 'Changer de séance', icone: LayoutList, onChoisir: () => quitterSurface(CHEMIN_SEANCES.replace(':id', encodeURIComponent(univers))) },
    ];
  }, [acces, statut, montrable, ouvrir, dansLApp, navigate, quitterSurface, univers]);

  if ((ouverture.etat === 'echec' && ouverture.code === 'introuvable') || (ouverte && ouverte.seance.role !== 'mj')) return <PageIntrouvable />;

  const Scene = ouverte && registre.scene ? composantDe(registre.scene) : null;
  const Regie = ouverte && registre.regie ? composantDe(registre.regie) : null;
  const Messages = ouverte && registre.messages ? composantDe(registre.messages) : null;
  const messages = Messages && <Suspense fallback={null}><Messages /></Suspense>;
  const Moment = ouverte && registre.moment ? composantDe(registre.moment) : null;
  const moment = Moment && <Suspense fallback={null}><Moment /></Suspense>;
  const partie = ouverte ? registre.parties[onglet] : undefined;
  const Partie = partie ? composantDe(partie.charger) : null;
  const ouvert = ouverte ? registre.panneaux.find((p) => p.cle === panneau) : undefined;
  const Panneau = ouvert ? composantDe(ouvert.charger) : null;
  // While the tablet is shown to the players the bar keeps one key, the way back: no panel is opened from it.
  const touches = ouverte && !montrable ? registre.panneaux.filter((p) => p.touche) : [];

  return (
    <RacineTable className="ts-coquille" data-onglet={onglet} data-ouverture={ouverture.etat} data-montrable={montrable ? '' : undefined}>
      <ContexteCoquille.Provider value={etat}>
        <div className="ts-coquille-tete">
          <CentreSurface classe={CLASSE_CADRE}>
            <div className="ts-barre">
              <div className="ts-barre-gauche">
                {Scene && <Suspense fallback={null}><Scene /></Suspense>}
              </div>
              <div className="ts-barre-onglets">
                <Onglets etiquette="Parties de la séance" prefixe={PREFIXE} onglets={onglets.map((id) => ({ id, libelle: LIBELLES_ONGLETS[id] }))} actif={onglet} onChange={allerA} />
              </div>
              <div className="ts-barre-droite">
                {ouverte && !montrable && (
                  <ToucheTable forme="icone" variante="fantome" icone={Users} nom="Cacher ce qui est au MJ, pour montrer la tablette aux joueurs" choisie={false} onClick={() => rendreMontrable(true)} />
                )}
                {ouverte && montrable && (
                  <ToucheTable variante="table" icone={Users} nom="Tablette montrable aux joueurs : revenir à mon écran" choisie onClick={() => rendreMontrable(false)}>Montrable</ToucheTable>
                )}
                {touches.map((p) => (
                  <ToucheTable key={p.cle} forme="icone" variante="fantome" icone={p.touche!.icone} nom={p.touche!.nom} ouverte={panneau === p.cle} onClick={() => (panneau === p.cle ? fermer() : ouvrir(p.cle))} />
                ))}
                <CommandesSurface secondaires={secondaires} />
              </div>
            </div>
          </CentreSurface>
        </div>
        <div className="ts-corps">
          <main className="ts-centre">
            <div className="ts-partie" role="tabpanel" id={idPanneau(PREFIXE, onglet)} aria-labelledby={idOnglet(PREFIXE, onglet)}>
              {ouverture.etat === 'ouverture' && <p className="ts-message" role="status">Ouverture de la séance…</p>}
              {ouverture.etat === 'echec' && (
                <div className="ts-message" role="alert">
                  <p>Impossible d’ouvrir la séance.</p>
                  <ToucheTable icone={RotateCcw} onClick={reessayer}>Réessayer</ToucheTable>
                </div>
              )}
              {ouverture.etat === 'preparee' && <OuvrirSeance acces={ouverture.acces} seance={ouverture.seance} preparation={ouverture.preparation} onRelire={reessayer} />}
              {Partie && <ContexteSelection.Provider value={selection}><Suspense fallback={null}><Partie key={onglet} /></Suspense></ContexteSelection.Provider>}
            </div>
            {Panneau && <Suspense fallback={null}><Panneau key={ouvert!.cle} onFermer={fermer} /></Suspense>}
          </main>
          <aside className={Regie ? 'ts-colonne' : 'ts-colonne ts-colonne-vide'} aria-label="Régie de la séance">
            {Regie ? <Suspense fallback={null}><Regie messages={messages} moment={moment} /></Suspense> : messages}
          </aside>
        </div>
      </ContexteCoquille.Provider>
    </RacineTable>
  );
}
