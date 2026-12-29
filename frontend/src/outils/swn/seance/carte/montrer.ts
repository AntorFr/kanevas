// The map shown to the players, on the GM's side: one gesture of the session shows it (`montrer`, undone as any other), then what the
// GM frames, opens, touches and points at follows live, journalled nowhere. What the players may read of it is decided by the core
// (`carte-montree.ts`), never here.
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';

import type { CoeurCarte } from '../../../../../../src/outils/swn/carte/coeur';
import { FORMAT_CARTE, type PaquetCarte, type PaquetGalaxie } from '../../../../../../src/outils/swn/carte/paquet';
import { MODULE_CARTE, poseMontrable, type PoseCarte, type RectPlan } from '../../../../../../src/outils/swn/seance/carte-montree';
import { useEcritureOuverte, useSeance } from '../../../table/seance/donnees/contexte';
import { estErreurAcces, type AccesSeance } from '../../../table/seance/donnees/port';
import { useGestesEcran } from '../../../table/seance/joueurs/gestes';

/** The gap between two messages: each is a whole view, which the players' screen slides to (`GLISSE_MS`). The site goes through the network. */
const PAS_APP_MS = 90;
const PAS_SITE_MS = 150;
const RELANCE_MS = 1500;

const pasDe = (acces: AccesSeance): number => (acces.etat().mode === 'serveur' ? PAS_SITE_MS : PAS_APP_MS);

/** What is framed now, and of which place: told by the map at each move, without drawing the whole screen again. */
export interface Cadrage {
  lire(): { lieu: string; rect: RectPlan } | null;
  poser(lieu: string, rect: RectPlan): void;
  abonner(f: () => void): () => void;
}
export function tenirCadrage(): Cadrage {
  let ici: { lieu: string; rect: RectPlan } | null = null;
  const abonnes = new Set<() => void>();
  return {
    lire: () => ici,
    poser: (lieu, rect) => { ici = { lieu, rect }; for (const f of [...abonnes]) f(); },
    abonner: (f) => { abonnes.add(f); return () => { abonnes.delete(f); }; },
  };
}
export const useCadrage = (c: Cadrage) => useSyncExternalStore(c.abonner, c.lire, c.lire);

/**
 * Sends the last pose, one at a time and never faster than `pas`: what comes in between is replaced, not queued. A pose sent twice goes
 * once. Without an answer it is tried again; refused, it is dropped, and the next move tries again.
 */
export function suivreEnDirect(envoyer: (pose: PoseCarte) => Promise<void>, pas: number): { poser(pose: PoseCarte): void; finir(): void } {
  let attendue: PoseCarte | null = null;
  let partie = '';
  let enVol = false;
  let fini = false;
  let minuterie: ReturnType<typeof setTimeout> | null = null;
  const armer = (ms: number): void => { minuterie = setTimeout(() => { minuterie = null; void pousser(); }, ms); };
  async function pousser(): Promise<void> {
    if (enVol || minuterie !== null || attendue === null) return;
    const pose = attendue, texte = JSON.stringify(pose);
    attendue = null;
    if (texte === partie) return;
    enVol = true;
    let attente = pas;
    try { await envoyer(pose); partie = texte; } catch (e) {
      if (!fini && estErreurAcces(e, 'indisponible')) { attendue ??= pose; attente = RELANCE_MS; }
    }
    enVol = false;
    if (!fini) armer(attente);
  }
  return {
    poser(pose) { attendue = pose; void pousser(); },
    // The screen goes (another tab): the last move leaves all the same, or the players would stay one step behind.
    finir() {
      fini = true;
      if (minuterie !== null) clearTimeout(minuterie);
      if (attendue !== null && JSON.stringify(attendue) !== partie) void envoyer(attendue).catch(() => undefined);
      attendue = null;
    },
  };
}

/** Why the map cannot be shown as it is, for the GM; `null` when it can. */
export type Empechement = 'galaxie' | 'systeme' | null;

export interface MontrerCarte {
  montree: boolean;
  empeche: Empechement;
  ouvert: boolean;
  echec: string | null;
  /** Shows the map as it is framed now. */
  montrer(): void;
  /** Gives back the screen the players had before. */
  remettre(): void;
}

/** `pose`: what the GM has now, without the framing, which `cadrage` holds. `lieu`: the place it is of. */
export function useMontrerCarte({ coeur, galaxie, lieu, pose, cadrage }: {
  coeur: CoeurCarte; galaxie: PaquetGalaxie; lieu: string; pose: Omit<PoseCarte, 'vue'>; cadrage: Cadrage;
}): MontrerCarte {
  const { acces, fil } = useSeance();
  const { faire, echec } = useGestesEcran();
  const ouvert = useEcritureOuverte();
  const { vue, garde } = fil.etat.ecran;
  const montree = vue.genre === 'outil' && vue.module === MODULE_CARTE;
  const carte: PaquetCarte = { format: FORMAT_CARTE, galaxies: [galaxie] };
  const empeche: Empechement = !poseMontrable(coeur, carte, { ...pose, systeme: null }) ? 'galaxie' : poseMontrable(coeur, carte, pose) ? null : 'systeme';

  const dite = useRef({ pose, lieu });
  dite.current = { pose, lieu };
  /** The pose with its framing; nothing while the map just opened has not said its own. */
  const lire = useCallback((): PoseCarte | null => {
    const c = cadrage.lire(), { pose: p, lieu: l } = dite.current;
    return c?.lieu === l ? { ...p, vue: c.rect } : null;
  }, [cadrage]);

  const suite = useRef<ReturnType<typeof suivreEnDirect> | null>(null);
  const suit = montree && ouvert && empeche === null;
  useEffect(() => {
    if (!suit) return;
    const s = suivreEnDirect((p) => acces.montrerEnDirect(MODULE_CARTE, p), pasDe(acces));
    suite.current = s;
    const pousser = () => { const p = lire(); if (p) s.poser(p); };
    pousser();
    const lacher = cadrage.abonner(pousser);
    return () => { lacher(); suite.current = null; s.finir(); };
  }, [suit, acces, cadrage, lire]);
  const texte = JSON.stringify(pose);
  useEffect(() => { const p = lire(); if (p) suite.current?.poser(p); }, [texte, lieu, lire]);

  return {
    montree, empeche, ouvert, echec,
    montrer: () => { const p = lire(); if (p) void faire('montrer', { vue: { genre: 'outil', module: MODULE_CARTE, reglages: { ...p } } }); },
    remettre: () => void (garde === null ? faire('masquer', {}) : faire('remettre_ecran', {})),
  };
}
