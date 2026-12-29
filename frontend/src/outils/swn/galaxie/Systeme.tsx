import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { useCharge, useTitreAriane } from '../../../cadre-contexte';
import type { UniversListe } from '../../../types';
import { ListTree, MapPin, Pencil, Move, Shapes } from 'lucide-react';
import { CommandesSurface } from '../../../cadre/surface';
import { TELEPHONE, useMedia } from '../../../cadre/media';
import { useEtatDeVue } from '../../../cadre/retour';
import { clesDeSelectionSysteme, selectionSystemeDesCles } from './etat-vue-cartes';
import { Bouton, EtatVide, PageIntrouvable, PanneauLateral, Pastille } from '../../../ui';
import type { PropsOutil } from '../../types';
import CarteSysteme from './CarteSysteme';
import { FournisseurEdition, useEdition } from './Edition';
import { lireEtatMasque } from './ecriture';
import { FormulaireDeplacerElement, FormulaireModifierElement, FormulairePoserSurAstre, DialogueAjouterElement } from './FormulairesElements';
import PanneauElement, { ActionsElement } from './PanneauElement';
import { ActionsLien } from './Liens';
import { useEntreesSysteme } from './MenuSysteme';
import { OutilsConsulter, PileCommandes, ModesDeLaCarte, commandeContenu, commandeVoyage } from './CommandesModes';
import { modeCadre } from './mode';
import { useMode } from './useMode';
import { Recherche } from './Panneaux';
import VoyageSysteme from './VoyageSysteme';
import type { SautOuvert } from './CarteSaut';
import { detruire as detruireVue3D } from './contexte-3d';
import PanneauCorps, { usePrechauffage } from './PanneauCorps';
import { adresseAstre } from './adresse-astre';
import PanneauFormation from './PanneauFormation';
import { DialogueAjouterAstre, DialogueAjouterZone, FormulaireDeplacer, FormulaireModifierAstre, FormulaireModifierZone } from './FormulairesEdition';
import BoutonRetirer from './Retrait';
import { libelleGenreElement, nomAstre, nomElement, nomFormation, placeAstre, placeElement, placeFormation, typeAstre, typeFormation } from './systeme-libelles';
import type { InterieurSysteme } from './types';
import './galaxie.css';

/**
 * E-23, text version (AD-systeme-5): the bodies and zones of a system as rows. Read by the tool's `verifier` before
 * this code is requested, so loading, error with « Réessayer » and « Page introuvable. » are the tool screen's own.
 * « Connexion perdue. » is the shared frame's banner alone. The counts are those of the answer, never of what is hidden.
 */
export default function Systeme({ universId, cible, astre, prealable, suffixeMode }: PropsOutil) {
  // An address naming a body the system does not carry is the answer of an unknown system (B-119).
  if (astre !== undefined && !(prealable as InterieurSysteme).astres.some((a) => a.cle === astre)) return <PageIntrouvable />;
  const base = `/api/univers/${universId}/outils/swn/galaxie/galaxies/${cible ?? ''}`;
  return (
    <FournisseurEdition initial={prealable as InterieurSysteme} base={base} suffixe={suffixeMode ?? ''}>
      <Page universId={universId} cible={cible} astre={astre} base={base} suffixeMode={suffixeMode} />
    </FournisseurEdition>
  );
}

function Page({ universId, cible, astre, base, suffixeMode }: { universId: number; cible?: string; astre?: string; base: string; suffixeMode?: string }) {
  // The GM outside Player mode reads as a GM (the answer carries `peutEcrire` for him only); in Player mode he reads what a player reads.
  const { interieur: s, peutEcrire: peutMJ, place, oublierDeplacement } = useEdition();
  const mj = peutMJ;
  usePrechauffage(s, base, suffixeMode ?? '');
  // The page's one WebGL context (AD-vue3d-1) goes with the page.
  useEffect(() => detruireVue3D, []);
  // The flag is the GM's own read (B-97): a player's answer never carries it, and a player never reaches a hidden system.
  const [secret, setSecret] = useState(false);
  useEffect(() => {
    if (!mj) { setSecret(false); return; }
    let actif = true;
    lireEtatMasque(place).then((e) => actif && setSecret(e.secret), () => undefined);
    return () => { actif = false; };
  }, [mj, place, s.etat, s.versionSysteme]);
  // The mode of the map and the display choices (AD-modes-1, AD-modes-2); « Routes » is a view state of the page, never remembered.
  const modeCarte = useMode(mj ? 'mj' : 'joueur', (suffixeMode ?? '') !== '');
  const [routes, setRoutes] = useState(true);
  // The writes of E-23 exist only in « Créer / modifier » (AD-modes-4), besides the GM's right: two conditions, neither replaces the other.
  const ecrit = mj && modeCarte.mode === 'edition';
  // « Voyage » (AD-modes-3): the neighbour picked on a jump point's card; leaving the mode forgets it with the bar.
  const [arriveePrise, setArriveePrise] = useState<SautOuvert | null>(null);
  const voyage = modeCarte.mode === 'voyage';
  useEffect(() => { if (!voyage) setArriveePrise(null); }, [voyage]);
  const titre = s.nom !== null && s.nom !== '' ? s.nom : `Système sans nom (${s.q}, ${s.r})`;
  useTitreAriane(titre, 'Cartes');
  const elements = s.elements ?? [];
  const vide = s.astres.length === 0 && s.formations.length === 0 && elements.length === 0;
  // The selected body (a key of the answer): set by the canvas, a list row or the keyboard; the panel (next task) reads it.
  const [selection, setSelection] = useState<string | null>(astre ?? null);
  const choisi = selection === null ? null : s.astres.find((a) => a.cle === selection) ?? null;
  const [selectionZone, setSelectionZone] = useState<string | null>(null);
  const zoneChoisie = selectionZone === null ? null : s.formations.find((f) => f.cle === selectionZone) ?? null;
  // An element is selected like a body is (never both): a change of selection closes the form. A element the reader no longer reads is no longer selected.
  const [selectionElement, setSelectionElement] = useState<string | null>(null);
  const elementChoisi = selectionElement === null ? null : elements.find((e) => e.cle === selectionElement) ?? null;
  // What opened the panel, for the focus (AD-cartes-rendu-4): the rows of « Contenu » are unmounted while a selection holds the
  // panel, so a row is found again by its `data-ligne`; `panneau` is where the focus stays meanwhile.
  const ouvreur = useRef<{ element: HTMLElement | null; ligne: string | null; panneau: HTMLElement | null } | null>(null);
  const aRendre = useRef(false);
  const retenirOuvreur = () => {
    const element = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    const panneau = element?.closest<HTMLElement>('.panneau-lateral') ?? null;
    const ligne = element?.dataset.ligne ?? null;
    // A link inside a selection's own panel: what opened the first one stays.
    if (panneau !== null && ligne === null) return;
    ouvreur.current = { element, ligne, panneau };
  };
  const choisirCorps = (cle: string | null) => { if (cle !== null) retenirOuvreur(); setSelection(cle); setSelectionElement(null); setFormulaire(null); if (cle !== null) setSelectionZone(null); };
  const choisirZone = (cle: string | null) => { if (cle !== null) retenirOuvreur(); setSelectionZone(cle); if (cle !== null) { setSelection(null); setSelectionElement(null); } setFormulaire(null); };
  const choisirElement = (cle: string | null) => { if (cle !== null) retenirOuvreur(); setSelectionElement(cle); setSelection(null); setFormulaire(null); if (cle !== null) setSelectionZone(null); };
  // The form that replaces the panel (« Déplacer », « Modifier… ») and the dialog of « Ajouter » on show; a change of selection closes the form.
  const [formulaire, setFormulaire] = useState<'deplacer' | 'modifier' | 'poser' | null>(null);
  const [ajout, setAjout] = useState<'astre' | 'zone' | 'element' | null>(null);
  const fermerFormulaire = () => setFormulaire(null);
  // The mode left « Créer / modifier »: the form, the « Ajouter » dialog and the undo of the last move go with it (AD-modes-4).
  useEffect(() => {
    if (modeCarte.mode === 'edition') return;
    setFormulaire(null); setAjout(null); oublierDeplacement();
  }, [modeCarte.mode, oublierDeplacement]);
  const apresAjout = (genre: 'astre' | 'zone') => (cle: string | undefined) => {
    if (cle === undefined) return;
    if (genre === 'astre') { setSelection(cle); setSelectionZone(null); } else { setSelectionZone(cle); setSelection(null); }
    setSelectionElement(null);
    setFormulaire(null);
  };
  const apresAjoutElement = (cle: string | undefined) => { if (cle !== undefined) choisirElement(cle); };
  // « Contenu » (AD-cartes-rendu-4): pressed at the opening from 760 px, released below; the panel shows it while nothing is chosen.
  const etroit = useMedia(TELEPHONE);
  const [contenu, setContenu] = useState(!etroit);
  // « Retour à la carte du système » (AD-cartes-rendu-6): keys only, checked against this read; « Contenu » is the panel's state.
  useEtatDeVue(
    'la carte du système',
    () => ({
      selection: clesDeSelectionSysteme({ corps: choisi?.cle ?? null, element: elementChoisi?.cle ?? null, zone: zoneChoisie?.cle ?? null }),
      panneau: { ouvert: contenu },
      ...((suffixeMode ?? '') !== '' ? { modeJoueur: true } : {}),
    }),
    (e) => {
      if (e.panneau) setContenu(e.panneau.ouvert);
      if (!e.selection) return;
      const x = selectionSystemeDesCles(e.selection, {
        corps: new Set(s.astres.map((a) => a.cle)), element: new Set(elements.map((a) => a.cle)), zone: new Set(s.formations.map((f) => f.cle)),
      });
      setSelection(x.corps);
      setSelectionElement(x.element);
      setSelectionZone(x.zone);
    },
  );
  const selecteur = (() => {
    if (elementChoisi) return { nom: 'Élément', libelle: 'Élément', icone: MapPin };
    if (choisi) return { nom: 'Astre', libelle: 'Astre', icone: MapPin };
    if (zoneChoisie) return { nom: 'Zone', libelle: 'Zone', icone: Shapes };
    return null;
  })();
  const contenuPanneau = selecteur ?? (contenu ? { nom: 'Contenu', libelle: 'Contenu', icone: ListTree } : null);
  // A writing form closes first, then the selection (the panel).
  const fermerPanneau = () => {
    if (ecrit && formulaire) { setFormulaire(null); return; }
    if (selecteur === null) {
      ouvreur.current = { element: document.querySelector<HTMLElement>('.commandes [aria-label="Contenu"], .commandes [aria-label="Commandes"]'), ligne: null, panneau: null };
      setContenu(false);
      return;
    }
    aRendre.current = true;
    setSelection(null); setSelectionZone(null); setSelectionElement(null);
  };
  // Before the paint: the focus stays in the panel when the row it was on goes, and goes back to the opener on « Fermer » or Escape.
  useLayoutEffect(() => {
    const o = ouvreur.current;
    if (selecteur !== null) {
      if (o?.panneau?.isConnected && document.activeElement === document.body) o.panneau.focus({ preventScroll: true });
      return;
    }
    if (!aRendre.current) return;
    aRendre.current = false;
    const cible = o?.element?.isConnected ? o.element
      : o?.ligne ? document.querySelector<HTMLElement>(`[data-ligne="${CSS.escape(o.ligne)}"]`) : null;
    cible?.focus();
  }, [selection, selectionZone, selectionElement]);
  /** Escape reaching the map (full screen included): the panel goes first, the page stays as it is. */
  const surEchap = () => {
    if (selecteur === null) return false;
    fermerPanneau();
    return true;
  };
  const navigate = useNavigate();
  // « Autre système… » (E-23): the tool's search over the map; a chosen result opens that system's map, Escape closes.
  const [recherche, setRecherche] = useState(false);
  const boutonRecherche = useRef<HTMLButtonElement>(null);
  const fermerRecherche = () => { setRecherche(false); queueMicrotask(() => boutonRecherche.current?.focus()); };
  const adresseVoisin = `/univers/${universId}/outils/swn/galaxie/${cible ?? ''}/interieur/`;
  // The writes of the system are lines of the frame's « Commandes » in « Éditer » (AD-cartes-rendu-1).
  const { entrees: entreesSysteme, dialogue: dialogueRayon } = useEntreesSysteme({ onAjouterAstre: () => setAjout('astre'), onAjouterZone: () => setAjout('zone'), onAjouterElement: () => setAjout('element') });

  return (
    <div className="gx-systeme-page">
      <ModesDeLaCarte modes={modeCarte.modes} mode={modeCarte.mode} onChoisir={modeCarte.choisirMode} />
      <CommandesSurface
        principales={[
          ...(modeCadre(modeCarte.mode) === 'explorer' ? [commandeVoyage(modeCarte.mode, modeCarte.choisirMode)] : []),
          commandeContenu(contenu, () => { ouvreur.current = null; setContenu((c) => !c); }),
        ]}
        secondaires={ecrit ? entreesSysteme : undefined}
      />
      {ecrit && dialogueRayon}
      <CarteSysteme
        interieur={s}
        decritPar={contenuPanneau && selecteur === null && s.astres.length > 0 ? 'gx-liste-corps' : undefined}
        base={base}
        adresseVoisin={adresseVoisin}
        suffixe={suffixeMode ?? ''}
        selection={selection}
        onSelection={choisirCorps}
        selectionElement={selectionElement}
        selectionZone={selectionZone}
        onSelectionZone={choisirZone}
        onSelectionElement={choisirElement}
        surEchap={surEchap}
        barreVoyage={voyage ? <VoyageSysteme base={base} suffixe={suffixeMode ?? ''} mj={mj} interieur={s} saut={arriveePrise} /> : undefined}
        surArrivee={voyage ? (x) => setArriveePrise({ ...x }) : undefined}
        affichage={{ noms: modeCarte.noms, orbites: modeCarte.orbites, heures: modeCarte.heures, routes }}
        modeEdition={modeCarte.mode === 'edition'}
        commandes={(
          <PileCommandes mode={modeCarte.mode}
            outils={(
              <OutilsConsulter
                noms={{ valeur: modeCarte.noms, onChange: (v) => modeCarte.choisir({ noms: v }) }}
                orbites={{ valeur: modeCarte.orbites, onChange: (v) => modeCarte.choisir({ orbites: v }) }}
                heures={{ valeur: modeCarte.heures, onChange: (v) => modeCarte.choisir({ heures: v }) }}
                routes={{ valeur: routes, onChange: setRoutes }} />
            )} />
        )}
        barreBas={(
      <div className="gx-barre-zone">
        {recherche && (
          <div className="gx-autre-systeme" onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fermerRecherche(); } }}>
            <Recherche base={base} suffixe={suffixeMode ?? ''} autoFocus
              onChoisir={(r) => { setRecherche(false); navigate(`${adresseVoisin}${r.q}/${r.r}${suffixeMode ?? ''}`); }} />
          </div>
        )}
        <div className="gx-barre-bas" role="toolbar" aria-label="Barre de la carte">
          <Link className="bouton" to={`/univers/${universId}/outils/swn/galaxie/${cible ?? ''}`} state={{ quitte: { q: s.q, r: s.r } }}>Galaxie</Link>
          <button ref={boutonRecherche} type="button" className="bouton" aria-expanded={recherche} onClick={() => (recherche ? fermerRecherche() : setRecherche(true))}>Autre système…</button>
        </div>
      </div>
        )}
      >
        {contenuPanneau && (
          <PanneauLateral ancre garderFocus nom={contenuPanneau.nom} libelle={contenuPanneau.libelle} icone={contenuPanneau.icone} onFermer={fermerPanneau} echap={ajout === null}
            retour={() => (ouvreur.current?.element?.isConnected ? ouvreur.current.element : null)}>
            {selecteur === null && (
              <div className="gx-contenu">
                <div className="gx-contenu-tete">
                  <Pastille sens="neutre">{s.etat === 'tire' ? 'Tiré' : 'Défini'}</Pastille>
                  {mj && secret && <Pastille sens="mj">MJ seul</Pastille>}
                  <Pastille sens="neutre">Hexagone {s.q}, {s.r}</Pastille>
                </div>
      {vide && (
        <EtatVide titre={mj ? 'Ce système est vide.' : 'Rien à voir dans ce système pour l’instant.'}>
          {ecrit && <Bouton variante="mj" ecrit onClick={() => setAjout('astre')}>Ajouter un astre…</Bouton>}
        </EtatVide>
      )}
          {s.astres.length > 0 && (
            <section>
              <h2>Corps ({s.astres.length})</h2>
              <ul className="gx-lignes" id="gx-liste-corps" aria-label="Corps du système">
                {s.astres.map((a) => (
                  <li key={a.cle} title={nomAstre(a)} className={`cliquable${a.genre === 'lune' ? ' lune' : ''}${selection === a.cle ? ' choisi' : ''}`}>
                    <button type="button" className="ligne-corps" data-ligne={`corps:${a.cle}`} aria-pressed={selection === a.cle} onClick={() => choisirCorps(a.cle)}>
                      <span className={a.nom ? 'nom' : 'nom vide'}>{nomAstre(a)}</span>{' '}
                      <span className="place">{placeAstre(a)}</span>
                      <span className="meta">{typeAstre(a)}</span>
                      {a.fiche && <span className="meta gx-fiche">Fiche : {a.fiche.titre}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {elements.length > 0 && (
            <section>
              <h2>Éléments ({elements.length})</h2>
              <ul className="gx-lignes" aria-label="Éléments du système">
                {elements.map((e) => (
                  <li key={e.cle} title={nomElement(e)} className={`cliquable${selectionElement === e.cle ? ' choisi' : ''}`}>
                    <button type="button" className="ligne-corps" data-ligne={`element:${e.cle}`} aria-pressed={selectionElement === e.cle} onClick={() => choisirElement(e.cle)}>
                      <span className="nom">{nomElement(e)}{e.reserve && <> <Pastille sens="mj">MJ seul</Pastille></>}</span>
                      <span className="place">{placeElement(e, s.astres)}</span>
                      <span className="meta">{libelleGenreElement(e.genre)}</span>
                      {e.fiche && <span className="meta gx-fiche">Fiche : {e.fiche.titre}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {s.formations.length > 0 && (
            <section>
              <h2>Zones ({s.formations.length})</h2>
              <ul className="gx-lignes" aria-label="Zones du système">
                {s.formations.map((f) => (
                  <li key={f.cle} title={nomFormation(f)} className={`cliquable${selectionZone === f.cle ? ' choisi' : ''}`}>
                    <button type="button" className="ligne-corps" data-ligne={`zone:${f.cle}`} aria-pressed={selectionZone === f.cle}
                      onClick={() => choisirZone(f.cle)}>
                      <span className={f.nom ? 'nom' : 'nom vide'}>{nomFormation(f)}</span>
                      <span className="place">{placeFormation(f)}</span>
                      <span className="meta">{typeFormation(f)}</span>
                      {f.fiche && <span className="meta gx-fiche">Fiche : {f.fiche.titre}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
              </div>
            )}
            {elementChoisi && ecrit && formulaire === 'deplacer' && <FormulaireDeplacerElement key={`ed-${elementChoisi.cle}`} element={elementChoisi} onFermer={fermerFormulaire} />}
            {elementChoisi && ecrit && formulaire === 'poser' && <FormulairePoserSurAstre key={`ep-${elementChoisi.cle}`} element={elementChoisi} onFermer={fermerFormulaire} />}
            {elementChoisi && ecrit && formulaire === 'modifier' && <FormulaireModifierElement key={`em-${elementChoisi.cle}`} element={elementChoisi} onFermer={fermerFormulaire} />}
            {elementChoisi && !(ecrit && formulaire) && (
              <PanneauElement key={elementChoisi.cle} element={elementChoisi} interieur={s}
                actions={ecrit && (
                  <ActionsElement element={elementChoisi} onOuvrir={setFormulaire} onRetire={() => setSelectionElement(null)}>
                    <ActionsLien cible={{ k: 'element', element: elementChoisi }} />
                  </ActionsElement>
                )} />
            )}
            {choisi && ecrit && formulaire === 'deplacer' && <FormulaireDeplacer key={`d-${choisi.cle}`} astre={choisi} onFermer={fermerFormulaire} />}
            {choisi && ecrit && formulaire === 'modifier' && <FormulaireModifierAstre key={`m-${choisi.cle}`} astre={choisi} onFermer={fermerFormulaire} />}
            {choisi && !(ecrit && formulaire) && (
              <PanneauCorps key={choisi.cle} astre={choisi} lien={adresseAstre(universId, cible ?? '', s.q, s.r, choisi.cle, window.location.origin)} interieur={s} q={s.q} r={s.r} base={base} suffixe={suffixeMode ?? ''} onChoisir={choisirCorps}
                actions={ecrit && (
                  <>
                    <Bouton variante="mj" ecrit icone={Move} data-ouvreur="deplacer" onClick={() => setFormulaire('deplacer')}>Déplacer</Bouton>
                    <Bouton variante="mj" ecrit icone={Pencil} data-ouvreur="modifier" onClick={() => setFormulaire('modifier')}>Modifier…</Bouton>
                    <ActionsLien cible={{ k: 'astre', astre: choisi }} />
                    <BoutonRetirer cible={{ k: 'astre', astre: choisi }} onRetire={() => setSelection(null)} />
                  </>
                )} />
            )}
            {!choisi && zoneChoisie && ecrit && formulaire === 'modifier' && <FormulaireModifierZone key={`z-${zoneChoisie.cle}`} zone={zoneChoisie} onFermer={fermerFormulaire} />}
            {!choisi && zoneChoisie && !(ecrit && formulaire) && (
              <PanneauFormation key={zoneChoisie.cle} zone={zoneChoisie} q={s.q} r={s.r} interieur={s}
                actions={ecrit && (
                  <>
                    <Bouton variante="mj" ecrit icone={Pencil} data-ouvreur="modifier" onClick={() => setFormulaire('modifier')}>Modifier…</Bouton>
                    <ActionsLien cible={{ k: 'zone', zone: zoneChoisie }} />
                    <BoutonRetirer cible={{ k: 'zone', zone: zoneChoisie }} onRetire={() => setSelectionZone(null)} />
                  </>
                )} />
            )}
          </PanneauLateral>
        )}
        {ecrit && ajout === 'astre' && <DialogueAjouterAstre onFermer={() => setAjout(null)} onAjoute={apresAjout('astre')} />}
        {ecrit && ajout === 'element' && <DialogueAjouterElement onFermer={() => setAjout(null)} onAjoute={apresAjoutElement} />}
        {ecrit && ajout === 'zone' && <DialogueAjouterZone onFermer={() => setAjout(null)} onAjoute={apresAjout('zone')} />}
      </CarteSysteme>
    </div>
  );
}
