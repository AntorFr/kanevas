import { BookOpen, Dices, Images, Map as Carte, Rocket, Swords, UsersRound, WandSparkles, type LucideIcon } from 'lucide-react';
import { astreDeLAdresse } from './swn/galaxie/adresse-astre';
import type { ComponentType } from 'react';

import { ErreurApi, lire } from '../api';
import type { ModeOutil } from '../cadre/modes';
import { MODES_BATTLEMAP } from './battlemap/modes';
import { MODES_SEANCE } from './table/seance/modes';
import type { PropsOutil, PropsSection } from './types';

/**
 * The client side of the tools (AD-133): `module/outil` → its icon and a lazy `import()` of its
 * component. The code of a tool is requested only after the server has described it to the caller;
 * an entry of the bar whose key is absent here is not shown. A module adds its lines here — and
 * touches neither the router nor the bar.
 */
export interface OutilClient {
  icone: LucideIcon;
  /** The frame of the tool's screens (AD-menu-2, AD-surfaces-1; default `documents`): a value, or read from the route's params and the query. */
  nature?: 'documents' | 'surface' | ((p: Readonly<Record<string, string | undefined>>, q: URLSearchParams) => 'documents' | 'surface');
  /** The tool is reached from the menu line of that name (`cartes`), never from a line of its own. */
  ligne?: string;
  /** The tool's modes (AD-surfaces-3): the frame's control switches between their addresses, keeping the view. */
  modes?: ModeOutil[];
  /**
   * Asked together with the description, before `charger`: a refusal (404, 403) stops the page and the
   * tool's code is never requested. Only for tools whose address carries a target.
   */
  verifier?: (universId: number, cible: string | undefined, suffixe: string) => Promise<unknown>;
  charger: () => Promise<{ default: ComponentType<PropsOutil> }>;
}

export const OUTILS_CLIENT: Record<string, OutilClient> = {
  'essai/a': { icone: Carte, charger: () => import('./essai/a') },
  'essai/b': { icone: BookOpen, charger: () => import('./essai/b') },
  'swn/galaxie': {
    icone: Carte,
    ligne: 'cartes',
    // A galaxy's map is a surface (E-21, AD-cartes-rendu-1); the tool's own address (the gallery) stays a document.
    nature: (p) => (p.cible ? 'surface' : 'documents'),
    // The address of a system's inside (`…/:cible/interieur/:q/:r`, with `/astre/:astre` after it for a body, E-23) is read through its own route: the read is the check.
    verifier: (universId, cible, suffixe) => {
      const base = `/api/univers/${universId}/outils/swn/galaxie/galaxies/${encodeURIComponent(cible ?? '')}`;
      // The settings screen (E-24) is read through its own route: a player, a non-member, an unknown galaxy get « Page introuvable. ».
      if (/\/reglages\/?$/.test(window.location.pathname)) return lire(`${base}/reglages${suffixe}`);
      const m = /\/interieur\/([^/]+)\/([^/]+)(?:\/astre\/[^/]+)?\/?$/.exec(window.location.pathname);
      if (!m) return lire(`${base}${suffixe}`);
      const lu = lire<{ astres: { cle: string }[] }>(`${base}/interieur/${encodeURIComponent(m[1] ?? '')}/${encodeURIComponent(m[2] ?? '')}${suffixe}`);
      // A body the system does not carry is the answer of an unknown system (B-119): refused here, before the screen's frame is built.
      const astre = astreDeLAdresse(window.location.pathname);
      if (!/\/astre\/[^/]+\/?$/.test(window.location.pathname)) return lu;
      return lu.then((i) => {
        if (astre === null || !i.astres.some((a) => a.cle === astre)) throw new ErreurApi(404, 'Introuvable.');
        return i;
      });
    },
    charger: () => import('./swn/galaxie'),
  },
  'swn/vaisseaux': {
    icone: Rocket,
    // A design is a surface (E-22, B-162); the list stays a document.
    nature: (_p, q) => (q.has('fiche') ? 'surface' : 'documents'),
    // A design opened by its address (`?fiche=`) is read before the tool's code is requested: unreadable = « Page introuvable. ».
    verifier: (universId, _cible, suffixe) => {
      const fiche = new URLSearchParams(window.location.search).get('fiche');
      if (fiche === null) return Promise.resolve(undefined);
      return lire(`/api/univers/${universId}/outils/swn/vaisseaux/conceptions/${encodeURIComponent(fiche)}${suffixe}`);
    },
    charger: () => import('./swn/vaisseaux'),
  },
  // The screen answers its own address (`ecrans/battlemap-assets.tsx`); this entry makes « Bibliothèque » show in the bar.
  'battlemap/assets': { icone: Images, charger: () => import('./battlemap/assets') },
  // The editor of a composed map (E-28). The map is read before the code is requested: a player, a GM in Player mode, an unknown or
  // hidden map all end on « Page introuvable. » (the 403 of Player mode included).
  'battlemap/cartes': {
    icone: Carte,
    ligne: 'cartes',
    nature: 'surface',
    modes: MODES_BATTLEMAP,
    verifier: async (universId, cible, suffixe) => {
      try {
        const carte = await lire<{ peutEcrire: boolean }>(`/api/univers/${universId}/outils/battlemap/cartes/${encodeURIComponent(cible ?? '')}${suffixe}`);
        if (!carte.peutEcrire || suffixe) throw new ErreurApi(404, 'Introuvable.');
        return carte;
      } catch (e) {
        throw e instanceof ErreurApi && e.statut === 403 ? new ErreurApi(404, 'Introuvable.') : e;
      }
    },
    charger: () => import('./battlemap/cartes'),
  },
  // E-45 in reading: the list and a character (`…/personnages/:id`) read themselves, so « Page introuvable. » and the errors are the screen's own.
  'swn/personnages': { icone: UsersRound, charger: () => import('./swn/personnages') },
  // The two catalogues of the session rules (NPC profiles, combat sheets of ships): a page of documents, `?onglet=` then `&element=`.
  'swn/seance': { icone: Swords, charger: () => import('./swn/seance/catalogues') },
  'essai/g': { icone: WandSparkles, charger: () => import('./essai/g') },
  // The session of play: the list and the page of a session answer the generic addresses (documents); the game screen and the players' screen
  // answer their own (`ecrans/seance-jeu.tsx`, `ecrans/seance-affichage.tsx`). The modes are the same list on every screen of the tool.
  'table/seance': { icone: Dices, modes: MODES_SEANCE, charger: () => import('./table/seance') },
};

export const outilClient = (cle: string): OutilClient | undefined => (Object.hasOwn(OUTILS_CLIENT, cle) ? OUTILS_CLIENT[cle] : undefined);
