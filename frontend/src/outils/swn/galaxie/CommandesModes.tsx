import { Compass, ListTree, Pencil, Route } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import { ModesSurface, type CommandeSurface, type ModeDeCadre } from '../../../cadre/surface';

import { Bouton, Case, PuceFiltre, Segments } from '../../../ui';
import { GroupeCommandes } from '../../../ui/commandes-carte';
import { modeCadre, modesCadre, type Mode, type ModeCadre } from './mode';
import type { ChoixZones } from './zones-affichage';

/** The two modes of the frame's control (AD-cartes-rendu-2), for `ModesSurface`. */
export const MODES_DU_CADRE: Record<ModeCadre, ModeDeCadre> = {
  explorer: { cle: 'explorer', libelle: 'Explorer', icone: Compass },
  editer: { cle: 'editer', libelle: 'Éditer', icone: Pencil },
};

/** « Explorer | Éditer » for a map whose modes `useMode` holds: choosing « Éditer » is `edition`, « Explorer » from « Éditer » is `consulter`. */
export function ModesDeLaCarte({ modes, mode, onChoisir }: { modes: readonly Mode[]; mode: Mode; onChoisir: (m: Mode) => void }) {
  const ouverts = useMemo(() => modesCadre(modes).map((m) => MODES_DU_CADRE[m]), [modes]);
  return <ModesSurface modes={ouverts} valeur={modeCadre(mode)} onChoisir={(cle) => onChoisir(cle === 'editer' ? 'edition' : 'consulter')} />;
}

/** « Voyage » (AD-cartes-rendu-2): a toggle among the commands of « Explorer », for every reader. */
export const commandeVoyage = (mode: Mode, onChoisir: (m: Mode) => void): CommandeSurface => ({
  libelle: 'Voyage', icone: Route, appuye: mode === 'voyage', onChoisir: () => onChoisir(mode === 'voyage' ? 'consulter' : 'voyage'),
});

/** « Contenu » (AD-cartes-rendu-4): the panel of a system's bodies, elements and zones; icon only, pressed while the panel shows it, for every role. */
export const commandeContenu = (appuye: boolean, onChoisir: () => void): CommandeSurface => ({
  libelle: 'Contenu', icone: ListTree, compacte: true, appuye, onChoisir,
});

/** The tools of the Consult mode, for a map: only the controls passed in are drawn. */
export function OutilsConsulter({ recherche, noms, orbites, heures, routes, zones, grille, generes, vueLarge }: {
  recherche?: ReactNode;
  /** The galaxy's « Grille » and « Non définis » (the reference's « grille », « non définis »), and its « Vue large ». */
  grille?: { valeur: boolean; onChange: (v: boolean) => void };
  generes?: { valeur: boolean; onChange: (v: boolean) => void };
  vueLarge?: () => void;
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

/** The top-left stack: the tools of the mode (nothing in the modes whose tools come with their own task). */
export function PileCommandes({ mode, outils, edition, avant }: {
  mode: Mode; outils: ReactNode; edition?: ReactNode; avant?: ReactNode;
}) {
  return (
    <div className="cc-pile">
      {avant}
      {mode !== 'edition' && outils}
      {mode === 'edition' && edition && <GroupeCommandes nom="Outils de la carte" className="cc-outils cc-edition">{edition}</GroupeCommandes>}
    </div>
  );
}
