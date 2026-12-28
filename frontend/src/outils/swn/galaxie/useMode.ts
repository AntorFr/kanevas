/** The mode of the map and the display choices a browser remembers (AD-modes-1): the only reader of the address and of the storage for them. */
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { ecrireModeAdresse, modeInitial, modesDe, type Mode, type RoleCarte } from './mode';
import { CLE_MEMOIRE, ecrireMemoire, lireMemoire, type MemoireCarte } from './memoire';

/** What the controller touches of the browser; a hand-written fake plays it in tests. */
export interface EnvMode {
  /** The current `location.search`. */
  adresse(): string;
  /** `history.replaceState` with the new search (path and hash kept by the implementation). */
  remplacerAdresse(search: string): void;
  /** `localStorage`, or `null` where it is refused; every call may throw. */
  stockage(): Pick<Storage, 'getItem' | 'setItem'> | null;
}

export interface EtatMode extends MemoireCarte {
  modes: Mode[];
}

export interface ControleurMode {
  etat(): EtatMode;
  /** A mode the role does not offer is ignored. */
  choisirMode(mode: Mode): void;
  choisir(partie: Partial<Omit<MemoireCarte, 'mode'>>): void;
  /** The role or the Player mode changed: the modes are recomputed, a mode no longer offered becomes `consulter`. */
  majRole(role: RoleCarte | null | undefined, modeJoueur: boolean): void;
  abonner(f: () => void): () => void;
}

export function creerMode(env: EnvMode, role: RoleCarte | null | undefined, modeJoueur: boolean): ControleurMode {
  const lireTexte = (): string | null => { try { return env.stockage()?.getItem(CLE_MEMOIRE) ?? null; } catch { return null; } };
  const ecrire = (m: MemoireCarte): void => { try { env.stockage()?.setItem(CLE_MEMOIRE, ecrireMemoire(m)); } catch { /* private mode: the choice stays for the page */ } };
  const suivreAdresse = (mode: Mode): void => {
    const avant = env.adresse();
    const apres = ecrireModeAdresse(avant, mode);
    if (apres !== avant) env.remplacerAdresse(apres);
  };

  const ecoute = new Set<() => void>();
  let modes = modesDe(role, modeJoueur);
  const memoire = lireMemoire(lireTexte());
  let courant: EtatMode;
  const poser = (m: MemoireCarte): void => { courant = { ...m, modes }; ecoute.forEach((f) => f()); };

  const depart = modeInitial(env.adresse(), memoire.mode, modes);
  suivreAdresse(depart);
  courant = { ...memoire, mode: depart, modes };

  return {
    etat: () => courant,
    choisirMode(mode) {
      if (!modes.includes(mode)) return;
      const m = { ...courant, mode };
      suivreAdresse(mode);
      ecrire(m);
      poser(m);
    },
    choisir(partie) {
      const m = { ...courant, ...partie };
      ecrire(m);
      poser(m);
    },
    majRole(r, mj) {
      const nouveaux = modesDe(r, mj);
      if (nouveaux.length === modes.length && nouveaux.every((x, i) => x === modes[i])) return;
      modes = nouveaux;
      if (modes.includes(courant.mode)) { poser(courant); return; }
      suivreAdresse('consulter');
      poser({ ...courant, mode: 'consulter' });
    },
    abonner(f) { ecoute.add(f); return () => { ecoute.delete(f); }; },
  };
}

/** The browser's address and `localStorage`. */
export function envNavigateur(): EnvMode {
  return {
    adresse: () => window.location.search,
    remplacerAdresse: (search) => window.history.replaceState(window.history.state, '', `${window.location.pathname}${search}${window.location.hash}`),
    stockage: () => { try { return window.localStorage; } catch { return null; } },
  };
}

export function useMode(role: RoleCarte | null | undefined, modeJoueur: boolean) {
  const c = useMemo(() => creerMode(envNavigateur(), role, modeJoueur), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { c.majRole(role, modeJoueur); }, [c, role, modeJoueur]);
  const etat = useSyncExternalStore(c.abonner, c.etat, c.etat);
  return { ...etat, choisirMode: c.choisirMode, choisir: c.choisir };
}
