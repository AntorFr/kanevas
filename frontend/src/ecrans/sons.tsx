import type { Ecran } from '../registre';
import { FicheSon } from './sons/fiche';
import { ListeDesSons } from './sons/liste';
import './sons/sons.css';

/**
 * E-31 (the library) and E-32 (a sound): one screen file, four addresses (B-101 gives the precedent) — a universe's and a
 * system's library (AD-sons-9); the components read which one from the address.
 */
const ecrans: Ecran[] = [
  { chemin: '/univers/:id/sons', composant: ListeDesSons },
  { chemin: '/univers/:id/sons/:cle', composant: FicheSon },
  { chemin: '/systemes/:sid/sons', composant: ListeDesSons },
  { chemin: '/systemes/:sid/sons/:cle', composant: FicheSon },
];

export default ecrans;
