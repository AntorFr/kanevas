// What fills the shell of the game screen (card of the navigation: « il expose un registre de parties, un dossier par
// onglet »). The shell draws the bar, the tabs, the centre and the place of the right-hand column, and NOTHING of a game:
// each tab, each panel, the place of the scene in the bar and the column are filled by a line of this registry.
//
// WHO WRITES WHERE. A slice writes its components in its own folder and NAMES its line in its assembly sheet. The lines of
// the core (`SOCLE_COQUILLE`) are written here; the lines of a tool are written in its own registry
// (`outils/<system>/seance/registre.ts`, member `coquille`), which `modules.ts` lists. Both are for the hand that assembles a wave.
//
// What a registered component receives: nothing but what its line says. It reads the session with the hooks of
// `donnees/contexte.tsx` (`useSeance`, `useEtats`, `useEcritureOuverte`) and the state of the shell with `useCoquille`
// (`etat.ts`). It mounts neither `CommandesSurface` nor `CentreSurface` nor `useEtatDeVue`: the shell does, once;
// a part says what is open in it with `useSelectionDeVue` (`etat.ts`).
import { Dices, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import type { SeanceOuverte } from '../donnees/contexte';
import { OUTILS_SEANCE, type ComposantCharge } from '../modules';
import { COQUILLE_NOTES } from '../notes/registre';
import { COQUILLE_REGIE } from '../regie/registre';
import { PANNEAUX_REPORT } from '../report/registre';
import { ONGLETS, type CleOnglet } from './onglets';

/** The shape of the key of a panel: lower case, digits and hyphens (it rides in the state of the view, `EtatVue.panneau.onglet`). */
const MOTIF_CLE_PANNEAU = /^[a-z][a-z0-9-]*$/;

/**
 * A part of the game screen: what ONE tab shows in the centre (1022 × 959 on the reference tablet). One part per tab.
 *
 * - `charger`: the component, loaded when its tab is first shown. It fills the centre and lays itself out.
 * - `presente`: whether THIS session has the part. Read for the tab « Course » only, which exists when a race does; the
 *   five other tabs are always shown.
 */
export interface PartieSeance {
  onglet: CleOnglet;
  charger: ComposantCharge<object>;
  presente?: (seance: SeanceOuverte) => boolean;
}

/** What a panel receives: how to close itself. It draws a `PanneauTable` (`ui/`), which lays itself over the centre only. */
export interface PropsPanneauSeance {
  onFermer: () => void;
}

/**
 * A panel over the centre, one at a time (the shell holds which one, `useCoquille().ouvrir(cle)`).
 *
 * - `touche`: its key in the bar, an icon alone with its accessible name; the same key closes it. Absent: a part opens it.
 *   While the tablet is shown to the players the bar draws no key of a panel.
 * - `auMj`: what it shows is the GM's: while the tablet is shown to the players, it does not open, whoever asks.
 */
export interface PanneauSeance {
  cle: string;
  charger: ComposantCharge<PropsPanneauSeance>;
  touche?: { nom: string; icone: LucideIcon };
  auMj?: boolean;
}

/** What the column receives, already mounted: the brief messages, and the block a tool adds under the block of the moment. */
export interface PropsRegieSeance {
  messages?: ReactNode;
  moment?: ReactNode;
}

/**
 * What the core or ONE tool brings to the shell. Everything is optional.
 *
 * - `parties`: its tabs. - `panneaux`: its panels.
 * - `scene`: the left of the bar, where we are in the session (the scene under way; it opens the panel it wants).
 * - `regie`: the right-hand column, 344 px wide, the whole height under the bar. It draws its own ground, and lays the
 *   messages it is given (`PropsRegieSeance`).
 * - `messages`: the brief messages, mounted once in the column whatever the tab and the panel: over the centre they would
 *   cover the keys of a part.
 * - `moment`: one block of the column, under the block of the moment. It says by itself when it has nothing to show.
 */
export interface CoquilleOutil {
  parties?: readonly PartieSeance[];
  panneaux?: readonly PanneauSeance[];
  scene?: ComposantCharge<object>;
  regie?: ComposantCharge<PropsRegieSeance>;
  messages?: ComposantCharge<object>;
  moment?: ComposantCharge<object>;
}

/** Everything that fills the shell, gathered: one part per tab at most, the panels in order, one scene, one column, one place for the messages. */
export interface RegistreCoquille {
  parties: Readonly<Partial<Record<CleOnglet, PartieSeance>>>;
  panneaux: readonly PanneauSeance[];
  scene: ComposantCharge<object> | null;
  regie: ComposantCharge<PropsRegieSeance> | null;
  messages: ComposantCharge<object> | null;
  moment: ComposantCharge<object> | null;
}

/**
 * Gathers the lines of the core, then of each tool. It throws, when the page loads, on a tab filled twice, on a panel key
 * that is not one or is registered twice, and on a second scene, a second column or a second place for the messages: a slip of
 * assembly, never a state of play.
 */
export function rassemblerCoquille(socle: CoquilleOutil, outils: readonly { outil: string; coquille?: CoquilleOutil }[]): RegistreCoquille {
  const parties: Partial<Record<CleOnglet, PartieSeance>> = {};
  const panneaux: PanneauSeance[] = [];
  let scene: ComposantCharge<object> | null = null;
  let regie: ComposantCharge<PropsRegieSeance> | null = null;
  let messages: ComposantCharge<object> | null = null;
  let moment: ComposantCharge<object> | null = null;
  const poser = (c: CoquilleOutil, qui: string): void => {
    for (const p of c.parties ?? []) {
      if (!(ONGLETS as readonly string[]).includes(p.onglet)) throw new Error(`Shell registry: « ${p.onglet} » (${qui}) is not a tab.`);
      if (parties[p.onglet]) throw new Error(`Shell registry: the tab ${p.onglet} is filled twice (${qui}).`);
      parties[p.onglet] = p;
    }
    for (const p of c.panneaux ?? []) {
      if (!MOTIF_CLE_PANNEAU.test(p.cle)) throw new Error(`Shell registry: « ${p.cle} » (${qui}) is not a panel key.`);
      if (panneaux.some((x) => x.cle === p.cle)) throw new Error(`Shell registry: the panel ${p.cle} is registered twice (${qui}).`);
      panneaux.push(p);
    }
    if (c.scene) {
      if (scene) throw new Error(`Shell registry: the place of the scene is filled twice (${qui}).`);
      scene = c.scene;
    }
    if (c.regie) {
      if (regie) throw new Error(`Shell registry: the right-hand column is filled twice (${qui}).`);
      regie = c.regie;
    }
    if (c.messages) {
      if (messages) throw new Error(`Shell registry: the place of the messages is filled twice (${qui}).`);
      messages = c.messages;
    }
    if (c.moment) {
      if (moment) throw new Error(`Shell registry: the block of the moment of a tool is filled twice (${qui}).`);
      moment = c.moment;
    }
  };
  poser(socle, 'core');
  for (const o of outils) if (o.coquille) poser(o.coquille, o.outil);
  return { parties, panneaux, scene, regie, messages, moment };
}

/**
 * The lines of the core itself: the notes and the scene of the bar (`notes/`), the panel of the dice and of the journal and the
 * brief messages (`journal/`), the enlarged players' screen (`joueurs/`), the column with its panels (`regie/`) and the report
 * on the sheets (`report/`). Each slice names its line in its assembly sheet.
 */
export const SOCLE_COQUILLE: CoquilleOutil = {
  parties: [...COQUILLE_NOTES.parties],
  panneaux: [
    ...COQUILLE_NOTES.panneaux,
    { cle: 'journal', charger: () => import('../journal/panneau'), touche: { nom: 'Dés et journal', icone: Dices }, auMj: true },
    // The key the block of the column opens (`PANNEAU_ECRAN` of `joueurs/bloc-ecran.tsx`), written out: this file loads no screen.
    { cle: 'ecran-joueurs', charger: () => import('../joueurs/panneau-ecran'), auMj: true },
    ...COQUILLE_REGIE.panneaux,
    ...PANNEAUX_REPORT,
  ],
  scene: COQUILLE_NOTES.scene,
  regie: COQUILLE_REGIE.regie,
  messages: () => import('../journal/bandeau'),
};

/** What fills the shell of the game screen: the lines of the core, then those of each tool that brings session modules. */
export const COQUILLE: RegistreCoquille = rassemblerCoquille(SOCLE_COQUILLE, OUTILS_SEANCE);

/** Whether a session shows the tab « Course »: a part fills it, and says the session has a race (or says nothing). */
export function aUneCourse(registre: RegistreCoquille, seance: SeanceOuverte | null): boolean {
  const partie = registre.parties.course;
  if (!partie || !seance) return false;
  return partie.presente ? partie.presente(seance) : true;
}
