import { ligneDeOutil, modesDeOutil, natureDeOutil } from '../outils/declaration';
import type { Ecran } from '../registre';
import { OutilEcran } from './outil';

/** The address of a body (B-119): the inside of its system with that body chosen, `…/interieur/:q/:r/astre/:astre`; a surface like the system's. */
export default { chemin: '/univers/:id/outils/:module/:outil/:cible/interieur/:q/:r/astre/:astre', composant: OutilEcran, nature: natureDeOutil, outil: ligneDeOutil, modes: modesDeOutil } satisfies Ecran;
