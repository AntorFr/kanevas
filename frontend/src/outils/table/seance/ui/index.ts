// The components of the session table. Importing this file brings the palette, the styles and the font of the plates: import from
// here, never from a component's file. `planche.tsx` (the control board) is not exported: no screen shows it.
import '@fontsource/orbitron/700.css';
import './ui.css';

export * from './racine';
export * from './touche-table';
export * from './panneau-table';
