import { useCallback, useEffect, useRef, useState } from 'react';
import { matchPath, useLocation, useNavigate } from 'react-router-dom';

import { ChoixSegmente } from '../ui';
import { cheminDuMode, type ModeOutil } from './modes';
import { useSurface } from './surface';

/**
 * The change of mode (AD-surfaces-3): waits for the screen's `useAvantBascule` if it has one (the control stays on the requested mode,
 * busy; a rejection leaves the screen where it is), then replaces the history entry by the other address, `?mode=joueur` kept, the
 * view's rectangle (`useVueSurface`) in the navigation state. Returns the mode asked while it is pending.
 */
export function useBasculerMode(ouverts: readonly ModeOutil[]) {
  const surface = useSurface();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [demande, setDemande] = useState<string | null>(null);
  const actif = useRef(true);
  const enCours = useRef(false);
  useEffect(() => {
    actif.current = true;
    return () => {
      actif.current = false;
    };
  }, []);
  // The current mode is the one whose address the location answers; its params fill the address of the others.
  let courant: ModeOutil | undefined;
  let params: Readonly<Record<string, string | undefined>> = {};
  for (const m of ouverts) {
    const trouve = matchPath({ path: m.chemin, end: true }, pathname);
    if (trouve) {
      courant = m;
      params = trouve.params;
      break;
    }
  }
  courant ??= ouverts[0];

  const basculerMode = useCallback(
    async (mode: ModeOutil) => {
      if (enCours.current || mode.cle === courant?.cle) return;
      enCours.current = true;
      setDemande(mode.cle);
      try {
        const avant = surface?.liaisons?.avant.current;
        if (avant) await avant();
        const rect = surface?.liaisons?.vue.current?.() ?? null;
        if (!actif.current) return;
        const joueur = new URLSearchParams(search).get('mode') === 'joueur';
        navigate(`${cheminDuMode(mode, params)}${joueur ? '?mode=joueur' : ''}`, { replace: true, state: rect ? { vue: rect } : null });
      } catch {
        // A refusal of the screen: it stays where it is, the control goes back to its mode.
      } finally {
        enCours.current = false;
        if (actif.current) setDemande(null);
      }
    },
    [surface, navigate, search, params, courant?.cle],
  );
  return { basculerMode, courant: demande ?? courant?.cle, occupe: demande !== null };
}

/** The mode control (AD-surfaces-3): a floating variant of `ChoixSegmente`, an icon and a label per segment. */
export function ControleModes({ ouverts, courant, occupe, onBasculer }: { ouverts: readonly ModeOutil[]; courant: string | undefined; occupe: boolean; onBasculer: (m: ModeOutil) => void }) {
  return (
    <ChoixSegmente
      etiquette="Mode de l’outil"
      flottant
      occupe={occupe}
      valeur={courant ?? ouverts[0]!.cle}
      options={ouverts.map((m) => ({ valeur: m.cle, libelle: m.libelle, icone: m.icone }))}
      onChange={(cle) => {
        const m = ouverts.find((o) => o.cle === cle);
        if (m) onBasculer(m);
      }}
    />
  );
}
