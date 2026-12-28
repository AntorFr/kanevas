// The components of the session table. Importing this file brings the palette, the styles and the font of the plates: import from
// here, never from a component's file. `planche.tsx` (the control board) is not exported: no screen shows it.
import '@fontsource/orbitron/700.css';
import './ui.css';
import './primitives.css';
import './structure.css';

export * from './racine';
export * from './touche-table';
export * from './panneau-table';

// The primitives.
export * from './bulle';
export * from './etiquette';
export * from './mot';
export * from './repere';
export * from './de';
export * from './touche-son';
export * from './segments-table';
export * from './onglets-table';
export * from './saisie';
export * from './chiffres';
export * from './effort';
export * from './capacite';
export * from './portrait';
export * from './camp';
export * from './choix-visibilite';
export * from './choix-cible';
export * from './clavier-nombre';
export * from './blocs-table';

// The components of structure. `garder-visible.ts` is not exported: no screen takes it.
export * from './regie';
export * from './regie-ecran';
export * from './regie-tour';
export * from './regie-journal';
export * from './regie-sons';
export * from './selecteur-scene';
export * from './ruban';
export * from './ordre-combat';
export * from './ordre-egalites';
export * from './journal-seance';
export * from './chemin-etapes';
export * from './facon-de-faire';
export * from './moities';
export * from './a-lire';
export * from './action-poste';
export * from './propre-seance';
