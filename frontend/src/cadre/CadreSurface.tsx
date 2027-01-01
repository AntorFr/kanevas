import { useLocation } from 'react-router-dom';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { refUniversDeLAdresse, universDeRef } from '../adresse-univers';
import { useConnexionPerdue } from '../api';
import { useUnivers, useVue } from '../cadre-contexte';
import { Bandeau } from '../ui';
import { AnnexeFournisseur } from './annexe';
import { BarreCommandes } from './BarreCommandes';
import { ControleModes, useBasculerMode } from './ControleModes';
import { TELEPHONE, useMedia } from './media';
import { controleDessine, modesOuverts, type ModeOutil } from './modes';
import { useBudgetPastille } from './budget-pastille';
import { PastilleCadre } from './PastilleCadre';
import { ContexteSurface, useNoeuds, type CentreDeclare, type CommandeSurface, type CommandesDeclarees, type LiaisonsMode, type ModesDeclares } from './surface';
import './surface.css';

/**
 * The commands row, and its fold in the centre variant (`CentreSurface`): the middle of the row is then the screen's, so everything
 * of the commands but the assistant is a line of « Commandes », as `BarreCommandes` does below 760 px — the mode control first, then
 * the commands the screen declared for the row, then its secondary ones. Below 760 px `BarreCommandes` folds them itself. One
 * component in both cases: the row (and the assistant's slot in it) is not remounted when a screen takes or leaves the centre.
 */
function RangeeCommandes({ replie, commandes, modesCadre, modes, role, ...reste }: Parameters<typeof BarreCommandes>[0] & { replie: boolean }) {
  const { mode } = useVue();
  const plie = !useMedia(TELEPHONE) && replie;
  const ouverts = useMemo(() => (plie ? modesOuverts(modes, role, mode === 'joueur') : []), [plie, modes, role, mode]);
  const { basculerMode, courant, occupe } = useBasculerMode(ouverts);
  const repliees = useMemo<CommandesDeclarees | null>(() => {
    if (!plie) return commandes;
    const controle = controleDessine(ouverts)
      ? <ControleModes ouverts={ouverts} courant={courant} occupe={occupe} onBasculer={basculerMode} />
      : modesCadre
        ? <ControleModes ouverts={modesCadre.modes.map((m) => ({ ...m, chemin: '' }))} courant={modesCadre.valeur} occupe={false} onBasculer={(m) => { if (m.cle !== modesCadre.valeur) modesCadre.onChoisir(m.cle); }} />
        : null;
    return {
      principales: [],
      secondaires: [
        ...(controle ? [{ contenu: controle }] : []),
        ...(commandes?.principales ?? []).map((c) => ({ libelle: c.libelle, icone: c.icone, onChoisir: c.onChoisir, impossible: c.impossible, coche: c.appuye })),
        ...(commandes?.secondaires ?? []),
      ],
    };
  }, [plie, ouverts, courant, occupe, basculerMode, modesCadre, commandes]);
  return <BarreCommandes {...reste} commandes={repliees} modesCadre={modesCadre} modes={plie ? undefined : modes} role={role} />;
}

/**
 * The surface frame (AD-surfaces-2): the whole window, in this DOM and keyboard order — the pill, the commands, the panels, the banners,
 * the surface (the screen's component) and the foot slot. No `main.principal`, margin, breadcrumb or tree. It is its own stacking context
 * (CSS), under the menus, the veils and the toasts; the screen reaches the layers through `surface.tsx`.
 *
 * The centre variant: while a screen fills the middle of the top row (`CentreSurface`), that place exists between the pill and the
 * commands, the root says `avec-centre` (and the classes the screen named), and the commands are folded (`RangeeCommandes`).
 * Nothing of it exists otherwise: the frame of every other surface is unchanged.
 */
export function CadreSurface({ outil, modes, role, surPied, children }: { outil: string | undefined; modes?: ModeOutil[]; role?: 'mj' | 'joueur'; surPied?: (pied: HTMLDivElement | null) => void; children: ReactNode }) {
  const [noeuds, refs] = useNoeuds();
  const racine = useRef<HTMLDivElement>(null);
  const [commandes, setCommandes] = useState<CommandesDeclarees | null>(null);
  const [modesCadre, setModesCadre] = useState<ModesDeclares | null>(null);
  const [dernier, setDernier] = useState<CommandeSurface | null>(null);
  // The centre variant: a screen fills the middle of the top row (`CentreSurface`).
  const [centre, setCentre] = useState<CentreDeclare | null>(null);
  // The screen says the lost connection itself (`useSigneConnexionPropre`): the frame's band stays away.
  const [signePropre, setSignePropre] = useState(false);
  const pied = useRef<HTMLDivElement | null>(null);
  // The foot slot is handed to the frame around, which draws the sounds' bar in it (B-174).
  const poserPied = useCallback((el: HTMLDivElement | null) => {
    pied.current = el;
    surPied?.(el);
  }, [surPied]);
  const perdue = useConnexionPerdue();
  const { mode, bascule } = useVue();
  const { pathname } = useLocation();
  const serre = useBudgetPastille(racine);
  const universRef = refUniversDeLAdresse(pathname) ?? '';
  // The links of a sheet's body name the universe by its id or its key, whichever the address uses: the annex knows both.
  const { univers } = useUnivers();
  const lu = univers.etat === 'ok' ? universDeRef(univers.valeur, universRef) : undefined;
  const universRefs = useMemo(() => [...new Set([universRef, ...(lu ? [String(lu.id), ...(lu.cle ? [lu.cle] : [])] : [])])], [universRef, lu]);
  const declarer = useCallback((c: CommandesDeclarees | null) => setCommandes(c), []);
  const liaisons = useRef<LiaisonsMode>({ vue: { current: null }, avant: { current: null }, etat: { current: null } });
  const valeur = useMemo(
    () => ({ noeuds, declarer, liaisons: liaisons.current, racine, declarerModes: setModesCadre, declarerDernier: setDernier, declarerCentre: setCentre, declarerSigneConnexion: setSignePropre }),
    [noeuds, declarer],
  );

  // The page does not scroll behind a surface.
  useEffect(() => {
    document.documentElement.classList.add('avec-surface');
    return () => document.documentElement.classList.remove('avec-surface');
  }, []);
  // The panels stop above the foot slot (the sounds' bar), whatever its height.
  useEffect(() => {
    const el = pied.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const mesurer = () => racine.current?.style.setProperty('--h-pied', `${el.offsetHeight}px`);
    mesurer();
    const obs = new ResizeObserver(mesurer);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // The left of the map's floating places starts under the banners, whatever their height.
  useEffect(() => {
    const el = racine.current?.querySelector<HTMLElement>('.bandeaux-surface');
    if (!el || typeof ResizeObserver === 'undefined') return;
    const mesurer = () => racine.current?.style.setProperty('--h-bandeaux', el.childElementCount > 0 ? `${el.offsetHeight + 8}px` : '0px');
    mesurer();
    const obs = new ResizeObserver(mesurer);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <ContexteSurface.Provider value={valeur}>
      <AnnexeFournisseur universRef={universRef} universRefs={universRefs} joueur={role === 'mj' && mode === 'joueur'} racine={racine}>
      <div className={centre ? `cadre-surface avec-centre${centre.classe ? ` ${centre.classe}` : ''}` : 'cadre-surface'} ref={racine}>
        <PastilleCadre outil={outil} />
        {centre && <div className="centre-surface" ref={refs.centre} />}
        <RangeeCommandes replie={centre !== null} serre={serre} commandes={commandes} modesCadre={modesCadre} dernier={dernier} modes={modes} role={role} refModes={refs.modes} refOutil={refs.outil} />
        <div className="panneaux-surface" ref={refs.panneaux} />
        <div className="bandeaux-surface" ref={refs.bandeaux}>
          {perdue && !signePropre && (
            <Bandeau sorte="perdue" flottant>
              Connexion perdue. Ce que vous voyez peut être dépassé ; rien n’est enregistré tant qu’elle ne revient pas.
            </Bandeau>
          )}
          {bascule && mode === 'joueur' && (
            <Bandeau sorte="joueur" flottant>
              Mode Joueur : vous voyez ce que voit un joueur.
            </Bandeau>
          )}
        </div>
        <div className="surface">{children}</div>
        <div id="pied-cadre" ref={poserPied} />
      </div>
      </AnnexeFournisseur>
    </ContexteSurface.Provider>
  );
}
