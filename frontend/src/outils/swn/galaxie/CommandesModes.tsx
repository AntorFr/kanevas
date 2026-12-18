import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import { Bouton, Case, PuceFiltre, Segments } from '../../../ui';
import { GroupeCommandes } from '../../../ui/commandes-carte';
import type { Mode } from './mode';
import type { ChoixZones } from './zones-affichage';

const LIBELLES: Record<Mode, string> = { consulter: 'Consulter', voyage: 'Voyage', edition: 'Créer / modifier' };

/** True while a dialog is open anywhere in the page (a node `role="dialog"` or `"alertdialog"`). */
function useDialogueOuvert(): boolean {
  const lire = () => typeof document !== 'undefined' && document.querySelector('[role="dialog"], [role="alertdialog"]') !== null;
  const [ouvert, setOuvert] = useState(lire);
  useEffect(() => {
    const o = new MutationObserver(() => setOuvert(lire()));
    o.observe(document.body, { childList: true, subtree: true });
    setOuvert(lire());
    return () => o.disconnect();
  }, []);
  return ouvert;
}

/** The mode switch (AD-modes-2): one segment per offered mode; « Créer / modifier » is absent, never disabled, when the role does not offer it. Not reachable while a dialog is open. */
export function InterrupteurModes({ modes, mode, onChoisir }: { modes: readonly Mode[]; mode: Mode; onChoisir: (m: Mode) => void }) {
  const dialogue = useDialogueOuvert();
  return (
    <GroupeCommandes nom="Modes">
      <div className="cc-modes" inert={dialogue}>
        <Segments<Mode> flottante legende="Modes" valeur={mode} onChange={onChoisir}
          options={modes.map((m) => ({ valeur: m, libelle: LIBELLES[m], ...(m === 'edition' ? { ton: 'mj' as const } : {}) }))} />
      </div>
    </GroupeCommandes>
  );
}

/** The tools of the Consult mode, for a map: only the controls passed in are drawn. */
export function OutilsConsulter({ recherche, noms, orbites, heures, routes, zones, halo, grille, generes, vueLarge }: {
  recherche?: ReactNode;
  /** The galaxy's « Grille » and « Non définis » (the reference's « grille », « non définis »), and its « Vue large ». */
  grille?: { valeur: boolean; onChange: (v: boolean) => void };
  generes?: { valeur: boolean; onChange: (v: boolean) => void };
  vueLarge?: () => void;
  /** The galaxy's rings of grid around the known space, as the reference's « Halo : − 3 + » (0 to 20). */
  halo?: { valeur: number; onChange: (v: number) => void };
  noms: { valeur: boolean; onChange: (v: boolean) => void };
  orbites?: { valeur: boolean; onChange: (v: boolean) => void };
  heures?: { valeur: boolean; onChange: (v: boolean) => void };
  routes: { valeur: boolean; onChange: (v: boolean) => void };
  zones?: { valeur: ChoixZones; onChange: (v: ChoixZones) => void; desactive?: boolean;
    /** The zones' menu of the reference (carte-allure): one box per zone the reader reads, over the three choices. */
    liste?: readonly ZoneMenu[]; exceptions?: Readonly<Record<string, boolean>>; onZone?: (cle: string, affichee: boolean) => void };
}) {
  return (
    <GroupeCommandes nom="Outils de la carte" className="cc-outils">
      {halo && (
        <div className="gx-halo-reglage" role="group" aria-label="Halo de la grille">
          <span aria-hidden="true">Halo</span>
          <button type="button" aria-label="Halo plus petit" disabled={halo.valeur <= 0} onClick={() => halo.onChange(Math.max(0, halo.valeur - 1))}>−</button>
          <b aria-live="polite">{halo.valeur}</b>
          <button type="button" aria-label="Halo plus grand" disabled={halo.valeur >= 20} onClick={() => halo.onChange(Math.min(20, halo.valeur + 1))}>+</button>
        </div>
      )}
      {recherche}
      <Case etiquette="Noms" checked={noms.valeur} onChange={(e) => noms.onChange(e.target.checked)} />
      {orbites && <Case etiquette="Orbites" checked={orbites.valeur} onChange={(e) => orbites.onChange(e.target.checked)} />}
      {heures && <Case etiquette="Heures" checked={heures.valeur} onChange={(e) => heures.onChange(e.target.checked)} />}
      <PuceFiltre actif={routes.valeur} onChange={routes.onChange}>Routes</PuceFiltre>
      {generes && <Case etiquette="Non définis" checked={generes.valeur} onChange={(e) => generes.onChange(e.target.checked)} />}
      {grille && <Case etiquette="Grille" checked={grille.valeur} onChange={(e) => grille.onChange(e.target.checked)} />}
      {zones && zones.liste && zones.onZone ? (
        <MenuZones liste={zones.liste} choix={zones.valeur} exceptions={zones.exceptions ?? {}} desactive={zones.desactive}
          onChoix={zones.onChange} onZone={zones.onZone} />
      ) : zones && (
        <div className="gx-zones">
          <span aria-hidden="true">Zones</span>
          <Segments<ChoixZones> flottante legende="Zones" disabled={zones.desactive} valeur={zones.valeur} onChange={zones.onChange}
            options={[{ valeur: 'toutes', libelle: 'Toutes' }, { valeur: 'aucune', libelle: 'Aucune' }, { valeur: 'defaut', libelle: 'Par défaut' }]} />
        </div>
      )}
      {vueLarge && <Bouton petit onClick={vueLarge}>Vue large</Bouton>}
    </GroupeCommandes>
  );
}

/** A zone as the zones' menu lists it: its key, name, colour (a `#rrggbb` of the data), shown at the opening, GM only. */
export interface ZoneMenu { cle: string; nom: string; couleur: string; defaut: boolean; secret: boolean }

/**
 * The reference's « Zones ▾ » (carte-allure): one box per zone with its swatch, « MJ seul » on a zone the players do not read,
 * then « Tout », « Rien », « Par défaut ». A disclosure, not a menu: Escape or a press outside closes it, the focus back on its
 * button.
 */
function MenuZones({ liste, choix, exceptions, desactive, onChoix, onZone }: {
  liste: readonly ZoneMenu[]; choix: ChoixZones; exceptions: Readonly<Record<string, boolean>>; desactive?: boolean;
  onChoix: (v: ChoixZones) => void; onZone: (cle: string, affichee: boolean) => void;
}) {
  const [ouvert, setOuvert] = useState(false);
  const racine = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e: PointerEvent) => { if (!racine.current?.contains(e.target as Node)) setOuvert(false); };
    const echap = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOuvert(false); racine.current?.querySelector<HTMLButtonElement>('button')?.focus(); } };
    document.addEventListener('pointerdown', dehors);
    racine.current?.addEventListener('keydown', echap);
    const r = racine.current;
    return () => { document.removeEventListener('pointerdown', dehors); r?.removeEventListener('keydown', echap); };
  }, [ouvert]);
  const affichee = (z: ZoneMenu) => (Object.hasOwn(exceptions, z.cle) ? exceptions[z.cle] === true : choix === 'toutes' || (choix === 'defaut' && z.defaut));
  return (
    <div className="gx-zones" ref={racine}>
      <Bouton petit disabled={desactive} aria-expanded={ouvert} aria-controls={id} onClick={() => setOuvert((o) => !o)}>Zones ▾</Bouton>
      {ouvert && (
        <div id={id} className="gx-zones-menu" role="group" aria-label="Zones affichées">
          {liste.map((z) => (
            <label key={z.cle} className="case gx-zones-ligne">
              <input type="checkbox" checked={affichee(z)} onChange={(e) => onZone(z.cle, e.target.checked)} />
              <span className="gx-zones-pastille" style={{ '--zs': z.couleur } as CSSProperties} aria-hidden="true" />
              <span>{z.nom}{z.secret && <small> MJ seul</small>}</span>
            </label>
          ))}
          <div className="gx-zones-tout">
            <Bouton petit onClick={() => onChoix('toutes')}>Tout</Bouton>
            <Bouton petit onClick={() => onChoix('aucune')}>Rien</Bouton>
            <Bouton petit onClick={() => onChoix('defaut')}>Par défaut</Bouton>
          </div>
        </div>
      )}
    </div>
  );
}

/** The top-left stack: the switch, then the tools of the mode (nothing in the modes whose tools come with their own task). */
export function PileCommandes({ modes, mode, onMode, outils, edition, avant }: {
  modes: readonly Mode[]; mode: Mode; onMode: (m: Mode) => void; outils: ReactNode; edition?: ReactNode; avant?: ReactNode;
}) {
  return (
    <div className="cc-pile">
      {avant}
      <InterrupteurModes modes={modes} mode={mode} onChoisir={onMode} />
      {mode === 'consulter' && outils}
      {mode === 'edition' && edition && <GroupeCommandes nom="Outils de la carte" className="cc-outils cc-edition">{edition}</GroupeCommandes>}
    </div>
  );
}
