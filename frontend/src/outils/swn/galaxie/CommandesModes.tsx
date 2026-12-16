import { useEffect, useState, type ReactNode } from 'react';

import { Case, PuceFiltre, Segments } from '../../../ui';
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
export function OutilsConsulter({ recherche, noms, orbites, heures, routes, zones, halo }: {
  recherche?: ReactNode;
  /** The galaxy's rings of grid around the known space, as the reference's « Halo : − 3 + » (0 to 20). */
  halo?: { valeur: number; onChange: (v: number) => void };
  noms: { valeur: boolean; onChange: (v: boolean) => void };
  orbites?: { valeur: boolean; onChange: (v: boolean) => void };
  heures?: { valeur: boolean; onChange: (v: boolean) => void };
  routes: { valeur: boolean; onChange: (v: boolean) => void };
  zones?: { valeur: ChoixZones; onChange: (v: ChoixZones) => void; desactive?: boolean };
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
      {zones && (
        <div className="gx-zones">
          <span aria-hidden="true">Zones</span>
          <Segments<ChoixZones> flottante legende="Zones" disabled={zones.desactive} valeur={zones.valeur} onChange={zones.onChange}
            options={[{ valeur: 'toutes', libelle: 'Toutes' }, { valeur: 'aucune', libelle: 'Aucune' }, { valeur: 'defaut', libelle: 'Par défaut' }]} />
        </div>
      )}
    </GroupeCommandes>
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
