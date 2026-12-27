import type { Ecran } from '../registre';
import { FicheSon } from './sons/fiche';
import { SonsGlobale } from './sons/globale';
import './sons/sons.css';

/**
 * E-33 (the global sound library) and E-32 from it: one screen file, two addresses outside any universe. An account
 * that is a GM nowhere gets « Page introuvable. » from the components (the API's 404 is the same answer).
 */
const ecrans: Ecran[] = [
  { chemin: '/sons', composant: SonsGlobale },
  { chemin: '/sons/:cle', composant: FicheSon },
];

export default ecrans;
