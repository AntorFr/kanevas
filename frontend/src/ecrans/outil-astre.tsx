import type { Ecran } from '../registre';
import { OutilEcran } from './outil';

/** The address of a body (B-119): the inside of its system with that body chosen, `…/interieur/:q/:r/astre/:astre`. */
export default { chemin: '/univers/:id/outils/:module/:outil/:cible/interieur/:q/:r/astre/:astre', composant: OutilEcran } satisfies Ecran;
