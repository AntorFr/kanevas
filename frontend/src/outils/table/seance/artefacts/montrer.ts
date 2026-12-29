// The settings a display is shown with when the GM touches its key: those its author prepared in an action, never none. A display whose
// manifest demands a setting would be refused without them.
import type { DonneesSocle } from '../../../../../../src/outils/table/seance/elements';
import type { PreparationJouee } from '../donnees/port';

/** The settings of the first action that shows this display, the scene under way first; `{}` when no action does. */
export function reglagesPrepares(p: Pick<PreparationJouee, 'elements' | 'scenes'>, artefact: string, scene: string | null): Record<string, unknown> {
  const section = p.scenes.find((s) => s.cle === scene)?.section;
  const ici = (e: { section: string | null }): number => (e.section !== null && e.section === section ? 0 : 1);
  const actions = p.elements.filter((e) => e.genre === 'action').sort((a, b) => ici(a) - ici(b) || a.position - b.position);
  for (const a of actions) {
    for (const e of (a.donnees as unknown as DonneesSocle['action']).effets) if (e.effet === 'montrer' && e.vue.genre === 'artefact' && e.vue.artefact === artefact) return e.vue.reglages;
  }
  return {};
}
